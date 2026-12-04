import { App, Notice, Plugin, PluginSettingTab } from 'obsidian';
import { renderProValueCard, PRO_TOOLS_URL, PRO_STARTER_VAULT_URL, PRO_MONTHLY_CHECKOUT_URL } from './license/pro-value-card';
export * from './core';

export default class VaultZipSnapshotBackupPlugin extends Plugin {
	async onload(): Promise<void> {
		this.addCommand({
			id: 'open-vault-zip-snapshot-backup',
			name: 'Open Vault Zip Snapshot Backup',
			callback: () => { new Notice('Vault Zip Snapshot Backup is ready in your vault.'); },
		});
		this.addSettingTab(new SettingsTab(this.app, this));
	}
	onunload(): void {}
}

class SettingsTab extends PluginSettingTab {
	plugin: VaultZipSnapshotBackupPlugin;
	constructor(app: App, plugin: VaultZipSnapshotBackupPlugin) { super(app, plugin); this.plugin = plugin; }
	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl('h2', { text: 'Vault Zip Snapshot Backup' });
		renderProValueCard(containerEl, { pluginId: 'vault-zip-snapshot-backup', surface: 'settings', proFeatures: ["Filter backup snapshots by glob exclusions and max file size", "Generate SHA-256 restore verification manifests per snapshot", "Schedule automatic pre-edit backup checkpoints locally"] });
		const links = containerEl.createDiv({ cls: 'pf-notemods-links' });
		links.createEl('a', { text: 'Free Obsidian web tools', href: PRO_TOOLS_URL });
		links.createEl('span', { text: ' | ' });
		links.createEl('a', { text: 'Starter vaults', href: PRO_STARTER_VAULT_URL });
		links.createEl('span', { text: ' | ' });
		links.createEl('a', { text: 'Monthly option ($9)', href: PRO_MONTHLY_CHECKOUT_URL });
	}
}
