export function normalizeVaultPath(p: string): string {
	return (p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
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
	const safePrefix = (prefix || 'vault-backup').replace(/[^A-Za-z0-9_-]/g, '-');
	const safeDate = (isoDate || '2026-12-05').replace(/[^0-9-]/g, '').slice(0, 10) || '2026-12-05';
	return `${safePrefix}-${safeDate}.zip`;
}
