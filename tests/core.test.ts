import { describe, it, expect } from 'vitest';
import {
	buildSnapshotManifest,
	buildSnapshotName,
	formatByteSize,
	parseExcludePrefixes,
	shouldIncludePath,
	verifySnapshotAgainstVault,
} from '../src/core';
import {
	PRO_MONTHLY_CHECKOUT_URL,
	PRO_SPONSOR_CHECKOUT_URL,
	PRO_VALUE_HEADLINE,
	TIER2_CUTOFF_MS,
} from '../src/license/pro-value-card';

describe('vault-zip-snapshot-backup', () => {
	it('excludes configured folders with Windows path safety', () => {
		expect(shouldIncludePath('.trash\\old.md', ['.trash'])).toBe(false);
		expect(shouldIncludePath('Notes/Keep.md', ['.trash'])).toBe(true);
		expect(buildSnapshotName('My Vault', '2026-12-05T06:00:00Z')).toBe('My-Vault-2026-12-05.zip');
	});

	it('parses and deduplicates exclusion prefixes', () => {
		expect(parseExcludePrefixes('.trash, _backups/\n.trash, /Private/')).toEqual(['.trash', '_backups', 'Private']);
	});

	it('builds a sorted manifest and formats sizes safely', () => {
		const manifest = buildSnapshotManifest(
			[
				{ path: 'Notes/B.md', size: 1024, mtime: 200 },
				{ path: '.trash/ignored.md', size: 500, mtime: 100 },
				{ path: 'Notes/A.md', size: 2048, mtime: 300 },
			],
			{ prefix: 'daily', isoDate: '2026-12-06T12:00:00Z', excludePrefixes: ['.trash'] },
		);
		expect(manifest.fileCount).toBe(2);
		expect(manifest.totalBytes).toBe(3072);
		expect(manifest.entries.map((e) => e.path)).toEqual(['Notes/A.md', 'Notes/B.md']);
		expect(formatByteSize(3072)).toBe('3.0 KB');
	});

	it('verifies missing, modified, and added files against a manifest', () => {
		const manifest = buildSnapshotManifest(
			[
				{ path: 'Notes/Keep.md', size: 100, mtime: 10 },
				{ path: 'Notes/Changed.md', size: 100, mtime: 10 },
				{ path: 'Notes/Removed.md', size: 100, mtime: 10 },
			],
			{ prefix: 'check', isoDate: '2026-12-06T12:00:00Z', excludePrefixes: ['.trash'] },
		);
		const diff = verifySnapshotAgainstVault(manifest, [
			{ path: 'Notes/Keep.md', size: 100, mtime: 10 },
			{ path: 'Notes/Changed.md', size: 150, mtime: 20 },
			{ path: 'Notes/New.md', size: 50, mtime: 30 },
			{ path: '.trash/skip.md', size: 10, mtime: 40 },
		]);
		expect(diff.missing).toEqual(['Notes/Removed.md']);
		expect(diff.modified).toEqual(['Notes/Changed.md']);
		expect(diff.added).toEqual(['Notes/New.md']);
	});

	it('keeps Pro checkout URLs and pricing constants consistent', () => {
		expect(Number.isFinite(TIER2_CUTOFF_MS)).toBe(true);
		expect(PRO_SPONSOR_CHECKOUT_URL).toContain('tier_id=690565&frequency=one-time');
		expect(PRO_MONTHLY_CHECKOUT_URL).toContain('tier_id=690564&frequency=recurring');
		expect(PRO_VALUE_HEADLINE).toContain('278+');
	});

	it('normalizes repeated slashes, leading dot-slash segments, and duplicate entries', () => {
		expect(shouldIncludePath('./.trash//old.md', ['.trash'])).toBe(false);
		expect(buildSnapshotName('  My   Vault!! ', '2026-12-06T12:00:00Z')).toBe('My-Vault-2026-12-06.zip');

		const manifest = buildSnapshotManifest(
			[
				{ path: './Notes//Alpha.md', size: 100.4, mtime: 1000.4 },
				{ path: 'Notes\\Alpha.md', size: 120.2, mtime: 2000.3 },
			],
			{ prefix: 'daily', isoDate: '2026-12-06T12:00:00Z', excludePrefixes: ['.trash/', './.trash'] },
		);
		expect(manifest.fileCount).toBe(1);
		expect(manifest.totalBytes).toBe(120);
		expect(manifest.excludedPrefixes).toEqual(['.trash']);

		const diff = verifySnapshotAgainstVault(manifest, [
			{ path: 'Notes/Alpha.md', size: 120.2, mtime: 2000.3 },
		]);
		expect(diff).toEqual({ missing: [], modified: [], added: [] });
	});
});
