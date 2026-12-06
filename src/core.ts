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
	return (typeof p === 'string' ? p : '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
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
	const safePrefix = (prefix || 'vault-backup').trim().replace(/[^A-Za-z0-9_-]/g, '-') || 'vault-backup';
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

export function buildSnapshotManifest(
	files: SnapshotEntry[],
	options: { prefix: string; isoDate: string; excludePrefixes: string[] },
): SnapshotManifest {
	const cleanExcludes = (options.excludePrefixes || []).map(normalizeVaultPath).filter(Boolean);
	const entries: SnapshotEntry[] = [];
	let totalBytes = 0;
	for (const f of Array.isArray(files) ? files : []) {
		if (!f || typeof f.path !== 'string') continue;
		const norm = normalizeVaultPath(f.path);
		if (!shouldIncludePath(norm, cleanExcludes)) continue;
		const size = Number.isFinite(f.size) && f.size >= 0 ? Math.round(f.size) : 0;
		const mtime = Number.isFinite(f.mtime) && f.mtime >= 0 ? Math.round(f.mtime) : 0;
		entries.push({ path: norm, size, mtime });
		totalBytes += size;
	}
	entries.sort((a, b) => a.path.localeCompare(b.path));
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
			currentMap.set(norm, { path: norm, size: f.size, mtime: f.mtime });
		}
	}
	const manifestMap = new Map<string, SnapshotEntry>();
	const missing: string[] = [];
	const modified: string[] = [];
	for (const entry of manifest.entries) {
		const norm = normalizeVaultPath(entry.path);
		manifestMap.set(norm, entry);
		const live = currentMap.get(norm);
		if (!live) {
			missing.push(norm);
		} else if (live.size !== entry.size || live.mtime !== entry.mtime) {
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
