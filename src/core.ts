export interface SnapshotEntry {
	path: string;
	size: number;
	mtime: number;
}

export interface SnapshotManifest {
	snapshotName: string;
	createdAt: string;
	excludedPrefixes: string[];
	fileCount: number;
	totalBytes: number;
	entries: SnapshotEntry[];
}

export interface SnapshotVerificationResult {
	missing: string[];
	modified: string[];
	added: string[];
}

export function normalizeVaultPath(p: string): string {
	return (typeof p === 'string' ? p : '')
		.trim()
		.replace(/\\/g, '/')
		.replace(/\/+/g, '/')
		.replace(/^(?:\.\/)+/, '')
		.replace(/^\/+|\/+$/g, '');
}

export function parseExcludePrefixes(raw: string): string[] {
	if (typeof raw !== 'string') return [];
	const seen = new Set<string>();
	const result: string[] = [];
	for (const part of raw.split(/[\n,]+/)) {
		const norm = normalizeVaultPath(part.trim());
		if (norm && !seen.has(norm)) {
			seen.add(norm);
			result.push(norm);
		}
	}
	return result;
}

export function shouldIncludePath(filePath: string, excludePrefixes: string[]): boolean {
	const norm = normalizeVaultPath(filePath);
	if (!norm) return false;
	for (const ex of excludePrefixes || []) {
		const nex = normalizeVaultPath(ex);
		if (nex && (norm === nex || norm.startsWith(nex + '/'))) return false;
	}
	return true;
}

export function buildSnapshotName(prefix: string, isoDate: string): string {
	const safePrefix =
		(prefix || 'vault-backup')
			.trim()
			.replace(/[^A-Za-z0-9_-]/g, '-')
			.replace(/-+/g, '-')
			.replace(/^-+|-+$/g, '') || 'vault-backup';
	const safeDate = (isoDate || '2026-12-05').replace(/[^0-9-]/g, '').slice(0, 10) || '2026-12-05';
	return `${safePrefix}-${safeDate}.zip`;
}

export function formatByteSize(bytes: number): string {
	const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
	if (safe < 1024) return `${Math.round(safe)} B`;
	if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
	if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
	return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function normalizeStatNumber(value: number): number {
	return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
}

export function buildSnapshotManifest(
	files: SnapshotEntry[],
	options: { prefix: string; isoDate: string; excludePrefixes: string[] },
): SnapshotManifest {
	const cleanExcludes = Array.from(new Set((options.excludePrefixes || []).map(normalizeVaultPath).filter(Boolean)));
	const entryMap = new Map<string, SnapshotEntry>();
	for (const f of Array.isArray(files) ? files : []) {
		if (!f || typeof f.path !== 'string') continue;
		const norm = normalizeVaultPath(f.path);
		if (!shouldIncludePath(norm, cleanExcludes)) continue;
		const size = normalizeStatNumber(f.size);
		const mtime = normalizeStatNumber(f.mtime);
		entryMap.set(norm, { path: norm, size, mtime });
	}
	const entries = Array.from(entryMap.values()).sort((a, b) => a.path.localeCompare(b.path));
	let totalBytes = 0;
	for (const entry of entries) {
		totalBytes += entry.size;
	}
	return {
		snapshotName: buildSnapshotName(options.prefix, options.isoDate),
		createdAt: options.isoDate || new Date().toISOString(),
		excludedPrefixes: cleanExcludes,
		fileCount: entries.length,
		totalBytes,
		entries,
	};
}

export function verifySnapshotAgainstVault(
	manifest: SnapshotManifest | null | undefined,
	currentFiles: SnapshotEntry[],
): SnapshotVerificationResult {
	if (!manifest || !Array.isArray(manifest.entries)) {
		return { missing: [], modified: [], added: [] };
	}
	const currentMap = new Map<string, SnapshotEntry>();
	for (const f of Array.isArray(currentFiles) ? currentFiles : []) {
		if (!f || typeof f.path !== 'string') continue;
		const norm = normalizeVaultPath(f.path);
		if (shouldIncludePath(norm, manifest.excludedPrefixes || [])) {
			currentMap.set(norm, {
				path: norm,
				size: normalizeStatNumber(f.size),
				mtime: normalizeStatNumber(f.mtime),
			});
		}
	}
	const manifestMap = new Map<string, SnapshotEntry>();
	const missing: string[] = [];
	const modified: string[] = [];
	for (const entry of manifest.entries) {
		const norm = normalizeVaultPath(entry.path);
		const normSize = normalizeStatNumber(entry.size);
		const normMtime = normalizeStatNumber(entry.mtime);
		manifestMap.set(norm, { path: norm, size: normSize, mtime: normMtime });
		const live = currentMap.get(norm);
		if (!live) {
			missing.push(norm);
		} else if (live.size !== normSize || live.mtime !== normMtime) {
			modified.push(norm);
		}
	}
	const added: string[] = [];
	for (const path of currentMap.keys()) {
		if (!manifestMap.has(path)) {
			added.push(path);
		}
	}
	return {
		missing: missing.sort(),
		modified: modified.sort(),
		added: added.sort(),
	};
}
