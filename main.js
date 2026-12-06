"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  buildSnapshotManifest: () => buildSnapshotManifest,
  buildSnapshotName: () => buildSnapshotName,
  default: () => VaultZipSnapshotBackupPlugin,
  formatByteSize: () => formatByteSize,
  normalizeVaultPath: () => normalizeVaultPath,
  parseExcludePrefixes: () => parseExcludePrefixes,
  shouldIncludePath: () => shouldIncludePath,
  verifySnapshotAgainstVault: () => verifySnapshotAgainstVault
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/core.ts
function normalizeVaultPath(p) {
  return (typeof p === "string" ? p : "").trim().replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^(?:\.\/)+/, "").replace(/^\/+|\/+$/g, "");
}
function parseExcludePrefixes(raw) {
  if (typeof raw !== "string") return [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const part of raw.split(/[\n,]+/)) {
    const norm = normalizeVaultPath(part.trim());
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
    }
  }
  return result;
}
function shouldIncludePath(filePath, excludePrefixes) {
  const norm = normalizeVaultPath(filePath);
  if (!norm) return false;
  for (const ex of excludePrefixes || []) {
    const nex = normalizeVaultPath(ex);
    if (nex && (norm === nex || norm.startsWith(nex + "/"))) return false;
  }
  return true;
}
function buildSnapshotName(prefix, isoDate) {
  const safePrefix = (prefix || "vault-backup").trim().replace(/[^A-Za-z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "") || "vault-backup";
  const safeDate = (isoDate || "2026-12-05").replace(/[^0-9-]/g, "").slice(0, 10) || "2026-12-05";
  return `${safePrefix}-${safeDate}.zip`;
}
function formatByteSize(bytes) {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe < 1024) return `${Math.round(safe)} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
function normalizeStatNumber(value) {
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
}
function buildSnapshotManifest(files, options) {
  const cleanExcludes = Array.from(new Set((options.excludePrefixes || []).map(normalizeVaultPath).filter(Boolean)));
  const entryMap = /* @__PURE__ */ new Map();
  for (const f of Array.isArray(files) ? files : []) {
    if (!f || typeof f.path !== "string") continue;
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
    createdAt: options.isoDate || (/* @__PURE__ */ new Date()).toISOString(),
    excludedPrefixes: cleanExcludes,
    fileCount: entries.length,
    totalBytes,
    entries
  };
}
function verifySnapshotAgainstVault(manifest, currentFiles) {
  if (!manifest || !Array.isArray(manifest.entries)) {
    return { missing: [], modified: [], added: [] };
  }
  const currentMap = /* @__PURE__ */ new Map();
  for (const f of Array.isArray(currentFiles) ? currentFiles : []) {
    if (!f || typeof f.path !== "string") continue;
    const norm = normalizeVaultPath(f.path);
    if (shouldIncludePath(norm, manifest.excludedPrefixes || [])) {
      currentMap.set(norm, {
        path: norm,
        size: normalizeStatNumber(f.size),
        mtime: normalizeStatNumber(f.mtime)
      });
    }
  }
  const manifestMap = /* @__PURE__ */ new Map();
  const missing = [];
  const modified = [];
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
  const added = [];
  for (const path of currentMap.keys()) {
    if (!manifestMap.has(path)) {
      added.push(path);
    }
  }
  return {
    missing: missing.sort(),
    modified: modified.sort(),
    added: added.sort()
  };
}

// src/license/pro-value-card.ts
var TIER2_CUTOFF_MS = Date.parse("2026-12-04T00:00:00Z");
var PRO_VALUE_HEADLINE = "One $29 payment unlocks lifetime Pro across 278+ NoteMods plugins";
var PRO_VALUE_CTA_TEXT = "Unlock lifetime Pro ($29 once)";
var PRO_MONTHLY_CTA_TEXT = "Subscribe monthly ($9/mo, cancel anytime)";
var PRO_VALUE_PRICE_LOCK = "Current price is $29 once (next tier $49, final $79) or $9/mo (cancel anytime).";
var PRO_SPONSOR_CHECKOUT_URL = "https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565&frequency=one-time";
var PRO_MONTHLY_CHECKOUT_URL = "https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564&frequency=recurring";
var PRO_BRAT_CTA_TEXT = "Install 133+ Bases and MCP plugins via BRAT";
var PRO_BRAT_INSTALL_URL = "https://notemods.com/install-now/";
var PRO_TOOLS_URL = "https://notemods.com/tools/";
var PRO_STARTER_VAULT_URL = "https://notemods.com/starter-vault/";
var PRO_GO_BASE_URL = "https://notemods.com/pro/go";
function proValueCardUrl(pluginId, surface = "settings") {
  const p = pluginId.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60) || "site";
  const s = surface.toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 32) || "settings";
  return `${PRO_GO_BASE_URL}?p=${p}&s=${s}`;
}
function renderProValueCard(containerEl, options) {
  const card = containerEl.createDiv({ cls: "pf-pro-value-card" });
  card.setAttribute("role", "region");
  card.setAttribute("aria-label", "NoteMods Pro options");
  card.createEl("p", { text: PRO_VALUE_HEADLINE, cls: "pf-pro-value-card-headline" });
  if (options.proFeatures && options.proFeatures.length > 0) {
    const ul = card.createEl("ul", { cls: "pf-pro-value-card-features" });
    for (const feat of options.proFeatures) {
      ul.createEl("li", { text: feat });
    }
  }
  card.createEl("p", { text: PRO_VALUE_PRICE_LOCK, cls: "pf-pro-value-card-price-lock" });
  const actions = card.createDiv({ cls: "pf-pro-value-card-actions" });
  actions.createEl("a", {
    text: PRO_VALUE_CTA_TEXT,
    cls: "pf-pro-value-card-cta-primary",
    href: PRO_SPONSOR_CHECKOUT_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  actions.createEl("a", {
    text: PRO_MONTHLY_CTA_TEXT,
    cls: "pf-pro-value-card-cta-secondary",
    href: PRO_MONTHLY_CHECKOUT_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  actions.createEl("a", {
    text: "Compare all 278+ Pro plugins",
    cls: "pf-pro-value-card-cta",
    href: proValueCardUrl(options.pluginId, options.surface ?? "settings"),
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  card.createEl("p", {
    text: "Activate instantly with GitHub sign-in below after sponsoring. No license keys to copy.",
    cls: "pf-pro-value-card-activate"
  });
  card.createEl("a", {
    text: PRO_BRAT_CTA_TEXT,
    cls: "pf-pro-value-card-brat",
    href: PRO_BRAT_INSTALL_URL,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  return card;
}

// src/main.ts
var DEFAULT_SETTINGS = {
  snapshotPrefix: "vault-backup",
  excludePrefixesText: ".trash, _backups",
  manifestFolder: "_backups"
};
var VaultZipSnapshotBackupPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.activeModal = null;
  }
  async onload() {
    await this.loadSettings();
    this.addRibbonIcon("archive", "Open Vault Zip Snapshot Backup", () => {
      this.openSnapshotModal();
    });
    this.addCommand({
      id: "open-vault-zip-snapshot-backup",
      name: "Open Vault Zip Snapshot Backup",
      callback: () => {
        this.openSnapshotModal();
      }
    });
    this.addSettingTab(new SettingsTab(this.app, this));
  }
  onunload() {
    if (this.activeModal) {
      this.activeModal.close();
      this.activeModal = null;
    }
  }
  openSnapshotModal() {
    if (this.activeModal) {
      this.activeModal.close();
    }
    this.activeModal = new VaultSnapshotModal(this.app, this, () => {
      this.activeModal = null;
    });
    this.activeModal.open();
  }
  collectVaultEntries() {
    const files = this.app.vault.getFiles();
    const entries = [];
    for (const file of files) {
      try {
        entries.push({
          path: file.path,
          size: file.stat?.size ?? 0,
          mtime: file.stat?.mtime ?? 0
        });
      } catch {
      }
    }
    return entries;
  }
  async writeManifestToVault(manifest) {
    const folder = normalizeVaultPath(this.settings.manifestFolder || "_backups");
    const baseName = manifest.snapshotName.replace(/\.zip$/i, "");
    const targetPath = (0, import_obsidian.normalizePath)(folder ? `${folder}/${baseName}.manifest.json` : `${baseName}.manifest.json`);
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder);
    }
    const payload = JSON.stringify(manifest, null, 2);
    const existing = this.app.vault.getAbstractFileByPath(targetPath);
    if (existing instanceof import_obsidian.TFile) {
      await this.app.vault.modify(existing, payload);
      return existing;
    }
    return await this.app.vault.create(targetPath, payload);
  }
  async loadLatestManifest() {
    const folder = normalizeVaultPath(this.settings.manifestFolder || "_backups");
    const candidates = this.app.vault.getFiles().filter((f) => f.path.endsWith(".manifest.json") && (!folder || f.path.startsWith(`${folder}/`))).sort((a, b) => (b.stat?.mtime ?? 0) - (a.stat?.mtime ?? 0));
    const latest = candidates[0];
    if (!latest) return null;
    try {
      const raw = await this.app.vault.read(latest);
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.entries)) return null;
      return { file: latest, manifest: parsed };
    } catch {
      return null;
    }
  }
  async loadSettings() {
    try {
      const loaded = await this.loadData();
      this.settings = {
        snapshotPrefix: typeof loaded?.snapshotPrefix === "string" && loaded.snapshotPrefix.trim() ? loaded.snapshotPrefix.trim() : DEFAULT_SETTINGS.snapshotPrefix,
        excludePrefixesText: typeof loaded?.excludePrefixesText === "string" ? loaded.excludePrefixesText : DEFAULT_SETTINGS.excludePrefixesText,
        manifestFolder: typeof loaded?.manifestFolder === "string" ? loaded.manifestFolder.trim() : DEFAULT_SETTINGS.manifestFolder
      };
    } catch {
      this.settings = { ...DEFAULT_SETTINGS };
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
};
var VaultSnapshotModal = class extends import_obsidian.Modal {
  constructor(app, plugin, onClosedCallback) {
    super(app);
    this.previewEl = null;
    this.statusEl = null;
    this.plugin = plugin;
    this.onClosedCallback = onClosedCallback;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("vzsb-modal");
    contentEl.setAttribute("role", "dialog");
    contentEl.setAttribute("aria-modal", "true");
    contentEl.setAttribute("aria-label", "Vault Zip Snapshot Backup");
    contentEl.createEl("h2", { text: "Vault Zip Snapshot Backup" });
    this.previewEl = contentEl.createDiv({ cls: "vzsb-summary-grid" });
    this.previewEl.setAttribute("role", "region");
    this.previewEl.setAttribute("aria-label", "Snapshot preview metrics");
    const form = contentEl.createEl("form", { cls: "vzsb-form" });
    const prefixField = form.createDiv({ cls: "vzsb-field" });
    prefixField.createEl("label", { text: "Snapshot prefix", cls: "vzsb-label", attr: { for: "vzsb-prefix-input" } });
    const prefixInput = prefixField.createEl("input", {
      cls: "vzsb-input",
      attr: { id: "vzsb-prefix-input", type: "text", value: this.plugin.settings.snapshotPrefix }
    });
    const excludeField = form.createDiv({ cls: "vzsb-field" });
    excludeField.createEl("label", {
      text: "Excluded folders or paths (comma separated)",
      cls: "vzsb-label",
      attr: { for: "vzsb-exclude-input" }
    });
    const excludeInput = excludeField.createEl("input", {
      cls: "vzsb-input",
      attr: { id: "vzsb-exclude-input", type: "text", value: this.plugin.settings.excludePrefixesText }
    });
    const buildCurrentManifest = () => {
      const entries = this.plugin.collectVaultEntries();
      const excludes = parseExcludePrefixes(excludeInput.value);
      return buildSnapshotManifest(entries, {
        prefix: prefixInput.value,
        isoDate: (/* @__PURE__ */ new Date()).toISOString(),
        excludePrefixes: excludes
      });
    };
    const refreshPreview = () => {
      if (!this.previewEl) return;
      this.previewEl.empty();
      const allFiles = this.plugin.collectVaultEntries();
      const manifest = buildCurrentManifest();
      const excludedCount = Math.max(0, allFiles.length - manifest.fileCount);
      const metrics = [
        { label: "Included files", value: String(manifest.fileCount) },
        { label: "Excluded", value: String(excludedCount) },
        { label: "Total size", value: formatByteSize(manifest.totalBytes) },
        { label: "Archive name", value: manifest.snapshotName }
      ];
      for (const item of metrics) {
        const card = this.previewEl.createDiv({ cls: "vzsb-metric-card" });
        card.createDiv({ text: item.label, cls: "vzsb-metric-label" });
        card.createDiv({ text: item.value, cls: "vzsb-metric-value" });
      }
    };
    prefixInput.addEventListener("input", refreshPreview);
    excludeInput.addEventListener("input", refreshPreview);
    refreshPreview();
    const actions = form.createDiv({ cls: "vzsb-actions" });
    actions.createEl("button", {
      text: "Save snapshot manifest",
      cls: "mod-cta vzsb-btn",
      attr: { type: "submit" }
    });
    const verifyBtn = actions.createEl("button", {
      text: "Verify latest manifest",
      cls: "vzsb-btn",
      attr: { type: "button" }
    });
    const copyBtn = actions.createEl("button", {
      text: "Copy manifest JSON",
      cls: "vzsb-btn",
      attr: { type: "button" }
    });
    this.statusEl = contentEl.createDiv({ cls: "vzsb-status" });
    this.statusEl.setAttribute("role", "status");
    this.statusEl.setAttribute("aria-live", "polite");
    form.addEventListener("submit", async (evt) => {
      evt.preventDefault();
      try {
        this.plugin.settings.snapshotPrefix = prefixInput.value.trim() || "vault-backup";
        this.plugin.settings.excludePrefixesText = excludeInput.value;
        await this.plugin.saveSettings();
        const manifest = buildCurrentManifest();
        const saved = await this.plugin.writeManifestToVault(manifest);
        this.setStatus(`Saved ${manifest.fileCount} files (${formatByteSize(manifest.totalBytes)}) to ${saved.path}.`);
        new import_obsidian.Notice(`Snapshot manifest saved to ${saved.path}.`);
      } catch {
        this.setStatus("Could not save the snapshot manifest. Check your backup folder setting.");
      }
    });
    verifyBtn.addEventListener("click", async () => {
      const latest = await this.plugin.loadLatestManifest();
      if (!latest) {
        this.setStatus("No valid snapshot manifest found yet. Save one first.");
        return;
      }
      const result = verifySnapshotAgainstVault(latest.manifest, this.plugin.collectVaultEntries());
      this.setStatus(
        `Verified ${latest.file.basename}: ${result.missing.length} missing, ${result.modified.length} modified, ${result.added.length} added.`
      );
    });
    copyBtn.addEventListener("click", async () => {
      const manifest = buildCurrentManifest();
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(JSON.stringify(manifest, null, 2));
          this.setStatus("Snapshot manifest JSON copied to clipboard.");
          new import_obsidian.Notice("Snapshot manifest JSON copied.");
        } else {
          this.setStatus("Clipboard unavailable in this environment.");
        }
      } catch {
        this.setStatus("Could not copy manifest JSON to clipboard.");
      }
    });
    prefixInput.focus();
  }
  setStatus(message) {
    if (this.statusEl) {
      this.statusEl.setText(message);
    }
  }
  onClose() {
    this.contentEl.empty();
    this.previewEl = null;
    this.statusEl = null;
    this.onClosedCallback();
  }
};
var SettingsTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Vault Zip Snapshot Backup" });
    new import_obsidian.Setting(containerEl).setName("Snapshot filename prefix").setDesc("Prefix used when generating timestamped archive and manifest names.").addText(
      (text) => text.setPlaceholder("vault-backup").setValue(this.plugin.settings.snapshotPrefix).onChange(async (value) => {
        this.plugin.settings.snapshotPrefix = value.trim() || "vault-backup";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Excluded folders or paths").setDesc("Comma-separated paths omitted from snapshot manifests.").addText(
      (text) => text.setPlaceholder(".trash, _backups").setValue(this.plugin.settings.excludePrefixesText).onChange(async (value) => {
        this.plugin.settings.excludePrefixesText = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Manifest folder").setDesc("Vault folder where snapshot manifest JSON files are stored.").addText(
      (text) => text.setPlaceholder("_backups").setValue(this.plugin.settings.manifestFolder).onChange(async (value) => {
        this.plugin.settings.manifestFolder = value.trim() || "_backups";
        await this.plugin.saveSettings();
      })
    );
    renderProValueCard(containerEl, {
      pluginId: "vault-zip-snapshot-backup",
      surface: "settings",
      proFeatures: [
        "Filter backup snapshots by glob exclusions and max file size",
        "Generate SHA-256 restore verification manifests per snapshot",
        "Schedule automatic pre-edit backup checkpoints locally"
      ]
    });
    const links = containerEl.createDiv({ cls: "pf-notemods-links" });
    links.createEl("a", { text: "Free Obsidian web tools", href: PRO_TOOLS_URL, attr: { target: "_blank", rel: "noopener noreferrer" } });
    links.createEl("span", { text: " | " });
    links.createEl("a", { text: "Starter vaults", href: PRO_STARTER_VAULT_URL, attr: { target: "_blank", rel: "noopener noreferrer" } });
    links.createEl("span", { text: " | " });
    links.createEl("a", { text: "Monthly option ($9/mo)", href: PRO_MONTHLY_CHECKOUT_URL, attr: { target: "_blank", rel: "noopener noreferrer" } });
  }
};
