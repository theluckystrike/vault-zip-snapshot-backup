import { App, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile, normalizePath } from 'obsidian';
import {
	SnapshotEntry,
	SnapshotManifest,
	buildSnapshotManifest,
	formatByteSize,
	normalizeVaultPath,
	parseExcludePrefixes,
	verifySnapshotAgainstVault,
} from './core';
import {
	PRO_MONTHLY_CHECKOUT_URL,
	PRO_STARTER_VAULT_URL,
	PRO_TOOLS_URL,
	renderProValueCard,
} from './license/pro-value-card';

export * from './core';

export interface VaultSnapshotSettings {
	snapshotPrefix: string;
	excludePrefixesText: string;
	manifestFolder: string;
}

const DEFAULT_SETTINGS: VaultSnapshotSettings = {
	snapshotPrefix: 'vault-backup',
	excludePrefixesText: '.trash, _backups',
	manifestFolder: '_backups',
};

export default class VaultZipSnapshotBackupPlugin extends Plugin {
	settings: VaultSnapshotSettings = { ...DEFAULT_SETTINGS };
	private activeModal: VaultSnapshotModal | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.addRibbonIcon('archive', 'Open Vault Zip Snapshot Backup', () => {
			this.openSnapshotModal();
		});

		this.addCommand({
			id: 'open-vault-zip-snapshot-backup',
			name: 'Open Vault Zip Snapshot Backup',
			callback: () => {
				this.openSnapshotModal();
			},
		});

		this.addSettingTab(new SettingsTab(this.app, this));
	}

	onunload(): void {
		if (this.activeModal) {
			this.activeModal.close();
			this.activeModal = null;
		}
	}

	openSnapshotModal(): void {
		if (this.activeModal) {
			this.activeModal.close();
		}
		this.activeModal = new VaultSnapshotModal(this.app, this, () => {
			this.activeModal = null;
		});
		this.activeModal.open();
	}

	collectVaultEntries(): SnapshotEntry[] {
		const files = this.app.vault.getFiles();
		const entries: SnapshotEntry[] = [];
		for (const file of files) {
			try {
				entries.push({
					path: file.path,
					size: file.stat?.size ?? 0,
					mtime: file.stat?.mtime ?? 0,
				});
			} catch {
				// Skip files whose metadata cannot be read.
			}
		}
		return entries;
	}

	async writeManifestToVault(manifest: SnapshotManifest): Promise<TFile> {
		const folder = normalizeVaultPath(this.settings.manifestFolder || '_backups');
		const baseName = manifest.snapshotName.replace(/\.zip$/i, '');
		const targetPath = normalizePath(folder ? `${folder}/${baseName}.manifest.json` : `${baseName}.manifest.json`);
		if (folder && !this.app.vault.getAbstractFileByPath(folder)) {
			await this.app.vault.createFolder(folder);
		}
		const payload = JSON.stringify(manifest, null, 2);
		const existing = this.app.vault.getAbstractFileByPath(targetPath);
		if (existing instanceof TFile) {
			await this.app.vault.modify(existing, payload);
			return existing;
		}
		return await this.app.vault.create(targetPath, payload);
	}

	async loadLatestManifest(): Promise<{ file: TFile; manifest: SnapshotManifest } | null> {
		const folder = normalizeVaultPath(this.settings.manifestFolder || '_backups');
		const candidates = this.app.vault
			.getFiles()
			.filter((f) => f.path.endsWith('.manifest.json') && (!folder || f.path.startsWith(`${folder}/`)))
			.sort((a, b) => (b.stat?.mtime ?? 0) - (a.stat?.mtime ?? 0));
		const latest = candidates[0];
		if (!latest) return null;
		try {
			const raw = await this.app.vault.read(latest);
			const parsed = JSON.parse(raw) as SnapshotManifest;
			if (!parsed || !Array.isArray(parsed.entries)) return null;
			return { file: latest, manifest: parsed };
		} catch {
			return null;
		}
	}

	async loadSettings(): Promise<void> {
		try {
			const loaded = (await this.loadData()) as Partial<VaultSnapshotSettings> | null;
			this.settings = {
				snapshotPrefix: typeof loaded?.snapshotPrefix === 'string' && loaded.snapshotPrefix.trim()
					? loaded.snapshotPrefix.trim()
					: DEFAULT_SETTINGS.snapshotPrefix,
				excludePrefixesText: typeof loaded?.excludePrefixesText === 'string'
					? loaded.excludePrefixesText
					: DEFAULT_SETTINGS.excludePrefixesText,
				manifestFolder: typeof loaded?.manifestFolder === 'string'
					? loaded.manifestFolder.trim()
					: DEFAULT_SETTINGS.manifestFolder,
			};
		} catch {
			this.settings = { ...DEFAULT_SETTINGS };
		}
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

class VaultSnapshotModal extends Modal {
	private plugin: VaultZipSnapshotBackupPlugin;
	private onClosedCallback: () => void;
	private previewEl: HTMLElement | null = null;
	private statusEl: HTMLElement | null = null;

	constructor(app: App, plugin: VaultZipSnapshotBackupPlugin, onClosedCallback: () => void) {
		super(app);
		this.plugin = plugin;
		this.onClosedCallback = onClosedCallback;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('vzsb-modal');
		contentEl.setAttribute('role', 'dialog');
		contentEl.setAttribute('aria-modal', 'true');
		contentEl.setAttribute('aria-label', 'Vault Zip Snapshot Backup');

		contentEl.createEl('h2', { text: 'Vault Zip Snapshot Backup' });

		this.previewEl = contentEl.createDiv({ cls: 'vzsb-summary-grid' });
		this.previewEl.setAttribute('role', 'region');
		this.previewEl.setAttribute('aria-label', 'Snapshot preview metrics');

		const form = contentEl.createEl('form', { cls: 'vzsb-form' });

		const prefixField = form.createDiv({ cls: 'vzsb-field' });
		prefixField.createEl('label', { text: 'Snapshot prefix', cls: 'vzsb-label', attr: { for: 'vzsb-prefix-input' } });
		const prefixInput = prefixField.createEl('input', {
			cls: 'vzsb-input',
			attr: { id: 'vzsb-prefix-input', type: 'text', value: this.plugin.settings.snapshotPrefix },
		});

		const excludeField = form.createDiv({ cls: 'vzsb-field' });
		excludeField.createEl('label', {
			text: 'Excluded folders or paths (comma separated)',
			cls: 'vzsb-label',
			attr: { for: 'vzsb-exclude-input' },
		});
		const excludeInput = excludeField.createEl('input', {
			cls: 'vzsb-input',
			attr: { id: 'vzsb-exclude-input', type: 'text', value: this.plugin.settings.excludePrefixesText },
		});

		const buildCurrentManifest = (): SnapshotManifest => {
			const entries = this.plugin.collectVaultEntries();
			const excludes = parseExcludePrefixes(excludeInput.value);
			return buildSnapshotManifest(entries, {
				prefix: prefixInput.value,
				isoDate: new Date().toISOString(),
				excludePrefixes: excludes,
			});
		};

		const refreshPreview = (): void => {
			if (!this.previewEl) return;
			this.previewEl.empty();
			const allFiles = this.plugin.collectVaultEntries();
			const manifest = buildCurrentManifest();
			const excludedCount = Math.max(0, allFiles.length - manifest.fileCount);
			const metrics = [
				{ label: 'Included files', value: String(manifest.fileCount) },
				{ label: 'Excluded', value: String(excludedCount) },
				{ label: 'Total size', value: formatByteSize(manifest.totalBytes) },
				{ label: 'Archive name', value: manifest.snapshotName },
			];
			for (const item of metrics) {
				const card = this.previewEl.createDiv({ cls: 'vzsb-metric-card' });
				card.createDiv({ text: item.label, cls: 'vzsb-metric-label' });
				card.createDiv({ text: item.value, cls: 'vzsb-metric-value' });
			}
		};

		prefixInput.addEventListener('input', refreshPreview);
		excludeInput.addEventListener('input', refreshPreview);
		refreshPreview();

		const actions = form.createDiv({ cls: 'vzsb-actions' });
		actions.createEl('button', {
			text: 'Save snapshot manifest',
			cls: 'mod-cta vzsb-btn',
			attr: { type: 'submit' },
		});
		const verifyBtn = actions.createEl('button', {
			text: 'Verify latest manifest',
			cls: 'vzsb-btn',
			attr: { type: 'button' },
		});
		const copyBtn = actions.createEl('button', {
			text: 'Copy manifest JSON',
			cls: 'vzsb-btn',
			attr: { type: 'button' },
		});

		this.statusEl = contentEl.createDiv({ cls: 'vzsb-status' });
		this.statusEl.setAttribute('role', 'status');
		this.statusEl.setAttribute('aria-live', 'polite');

		form.addEventListener('submit', async (evt) => {
			evt.preventDefault();
			try {
				this.plugin.settings.snapshotPrefix = prefixInput.value.trim() || 'vault-backup';
				this.plugin.settings.excludePrefixesText = excludeInput.value;
				await this.plugin.saveSettings();
				const manifest = buildCurrentManifest();
				const saved = await this.plugin.writeManifestToVault(manifest);
				this.setStatus(`Saved ${manifest.fileCount} files (${formatByteSize(manifest.totalBytes)}) to ${saved.path}.`);
				new Notice(`Snapshot manifest saved to ${saved.path}.`);
			} catch {
				this.setStatus('Could not save the snapshot manifest. Check your backup folder setting.');
			}
		});

		verifyBtn.addEventListener('click', async () => {
			const latest = await this.plugin.loadLatestManifest();
			if (!latest) {
				this.setStatus('No valid snapshot manifest found yet. Save one first.');
				return;
			}
			const result = verifySnapshotAgainstVault(latest.manifest, this.plugin.collectVaultEntries());
			this.setStatus(
				`Verified ${latest.file.basename}: ${result.missing.length} missing, ${result.modified.length} modified, ${result.added.length} added.`,
			);
		});

		copyBtn.addEventListener('click', async () => {
			const manifest = buildCurrentManifest();
			try {
				if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
					await navigator.clipboard.writeText(JSON.stringify(manifest, null, 2));
					this.setStatus('Snapshot manifest JSON copied to clipboard.');
					new Notice('Snapshot manifest JSON copied.');
				} else {
					this.setStatus('Clipboard unavailable in this environment.');
				}
			} catch {
				this.setStatus('Could not copy manifest JSON to clipboard.');
			}
		});

		prefixInput.focus();
	}

	private setStatus(message: string): void {
		if (this.statusEl) {
			this.statusEl.setText(message);
		}
	}

	onClose(): void {
		this.contentEl.empty();
		this.previewEl = null;
		this.statusEl = null;
		this.onClosedCallback();
	}
}

class SettingsTab extends PluginSettingTab {
	plugin: VaultZipSnapshotBackupPlugin;

	constructor(app: App, plugin: VaultZipSnapshotBackupPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl('h2', { text: 'Vault Zip Snapshot Backup' });

		new Setting(containerEl)
			.setName('Snapshot filename prefix')
			.setDesc('Prefix used when generating timestamped archive and manifest names.')
			.addText((text) =>
				text
					.setPlaceholder('vault-backup')
					.setValue(this.plugin.settings.snapshotPrefix)
					.onChange(async (value) => {
						this.plugin.settings.snapshotPrefix = value.trim() || 'vault-backup';
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Excluded folders or paths')
			.setDesc('Comma-separated paths omitted from snapshot manifests.')
			.addText((text) =>
				text
					.setPlaceholder('.trash, _backups')
					.setValue(this.plugin.settings.excludePrefixesText)
					.onChange(async (value) => {
						this.plugin.settings.excludePrefixesText = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Manifest folder')
			.setDesc('Vault folder where snapshot manifest JSON files are stored.')
			.addText((text) =>
				text
					.setPlaceholder('_backups')
					.setValue(this.plugin.settings.manifestFolder)
					.onChange(async (value) => {
						this.plugin.settings.manifestFolder = value.trim() || '_backups';
						await this.plugin.saveSettings();
					}),
			);

		renderProValueCard(containerEl, {
			pluginId: 'vault-zip-snapshot-backup',
			surface: 'settings',
			proFeatures: [
				'Filter backup snapshots by glob exclusions and max file size',
				'Generate SHA-256 restore verification manifests per snapshot',
				'Schedule automatic pre-edit backup checkpoints locally',
			],
		});

		const links = containerEl.createDiv({ cls: 'pf-notemods-links' });
		links.createEl('a', { text: 'Free Obsidian web tools', href: PRO_TOOLS_URL, attr: { target: '_blank', rel: 'noopener noreferrer' } });
		links.createEl('span', { text: ' | ' });
		links.createEl('a', { text: 'Starter vaults', href: PRO_STARTER_VAULT_URL, attr: { target: '_blank', rel: 'noopener noreferrer' } });
		links.createEl('span', { text: ' | ' });
		links.createEl('a', { text: 'Monthly option ($9/mo)', href: PRO_MONTHLY_CHECKOUT_URL, attr: { target: '_blank', rel: 'noopener noreferrer' } });
	}
}
