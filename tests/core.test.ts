import { describe, it, expect } from 'vitest';
import { shouldIncludePath, buildSnapshotName } from '../src/core';

describe('vault-zip-snapshot-backup', () => {
	it('excludes configured folders with Windows path safety', () => {
		expect(shouldIncludePath('.trash\\old.md', ['.trash'])).toBe(false);
		expect(shouldIncludePath('Notes/Keep.md', ['.trash'])).toBe(true);
		expect(buildSnapshotName('My Vault', '2026-12-05T06:00:00Z')).toBe('My-Vault-2026-12-05.zip');
	});
});
