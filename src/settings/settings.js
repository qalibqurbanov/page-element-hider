import { DEFAULT_LANGUAGE, LANGUAGES, initI18n, localizeDocument, t, tn } from '../shared/i18n.js';
import { isValidSelector } from '../selectors/selector-resolver.js';
import { installTooltips } from '../shared/tooltip.js';
import { normalizeRule } from '../storage/rule-model.js';
import { RuleStore } from '../storage/rule-store.js';
import { MAX_IMPORT_BYTES, buildExport, exportFileName, parseImport } from '../storage/rule-transfer.js';
import { SettingsStore } from '../storage/settings-store.js';
import { confirmAction } from './confirm-dialog.js';
import { createDropdown } from './dropdown.js';
import { flag } from './flags.js';
import { HotkeysView } from './hotkeys-view.js';
import { icon } from '../shared/icons.js';
import { editRule } from './rule-edit-dialog.js';
import { RuleListView } from './rule-list-view.js';

/**
 * Settings page controller: loads data, applies the search filter, and turns user actions
 * into store calls. Rendering lives in rule-list-view.js, persistence in the stores.
 */

await initI18n();
localizeDocument();
installTooltips();

const ruleStore = new RuleStore();
const settingsStore = new SettingsStore();

const elements = {
  globalToggle: document.getElementById('global-toggle'),
  globalIcon: document.getElementById('global-icon'),
  globalState: document.getElementById('global-state'),
  search: document.getElementById('search'),
  addRule: document.getElementById('add-rule'),
  hotkeyTable: document.getElementById('hotkey-table'),
  deleteAll: document.getElementById('delete-all'),
  exportRules: document.getElementById('export-rules'),
  importRules: document.getElementById('import-rules'),
  importFile: document.getElementById('import-file'),
  rulesCount: document.getElementById('rules-count'),
  pageTitle: document.getElementById('page-title'),
  layout: document.getElementById('layout'),
  sidebarToggle: document.getElementById('sidebar-toggle'),
  list: document.getElementById('rule-list'),
};

elements.deleteAll.replaceChildren(icon('trash-stack', 18));

const state = { rules: [], settings: { enabled: true, pausedHostnames: [] }, query: '' };

const view = new RuleListView(elements.list, {
  onToggleRule: (rule, enabled) => run(() => ruleStore.setEnabled(rule.id, enabled)),
  onEditRule: async (rule) => {
    const changes = await editRule(rule);
    if (changes) await run(() => ruleStore.update(rule.id, changes));
  },
  onDeleteRule: async (rule) => {
    const confirmed = await confirmAction({
      title: t('deleteRuleTitle'),
      message: t('deleteRuleMessage', rule.description || rule.selector, rule.hostname),
      confirmLabel: t('deleteRuleConfirm'),
      danger: true,
    });
    if (confirmed) await run(() => ruleStore.remove(rule.id));
  },
  onToggleSite: (hostname, active) => run(() => settingsStore.setSitePaused(hostname, !active)),
  onDeleteSite: async (hostname, count) => {
    const confirmed = await confirmAction({
      title: t('deleteSiteTitle', hostname),
      message: tn('deleteSiteMessage', count, hostname),
      warning: t('deleteSiteWarning'),
      confirmLabel: tn('deleteSiteConfirm', count),
      danger: true,
    });
    if (confirmed) await run(() => ruleStore.removeForHostname(hostname));
  },
});

// ---- language -----------------------------------------------------------------------
elements.language = createDropdown({
  id: 'language-select',
  ariaLabel: t('settingsLanguage'),
  value: DEFAULT_LANGUAGE,
  options: LANGUAGES.map((language) => ({ value: language.code, label: language.name, icon: () => flag(language.code) })),
});
elements.language.dataset.tip = t('settingsLanguageTip');
document.getElementById('language-slot').replaceWith(elements.language);
elements.language.addEventListener('change', async () => {
  // Saved in settings: the popup, in-page dialogs and badge pick it up from there.
  await settingsStore.setLanguage(elements.language.value);
  location.reload(); // re-render this page in the new language
});

// ---- hotkeys table -------------------------------------------------------------------
const hotkeysView = new HotkeysView(elements.hotkeyTable, {
  onSave: (action, combo) => run(() => settingsStore.setHotkey(action, combo)),
  onReset: (action) => run(() => settingsStore.resetHotkeys(action)),
});

// ---- add a rule by hand --------------------------------------------------------------
elements.addRule.addEventListener('click', async () => {
  const blank = normalizeRule({ id: crypto.randomUUID(), createdOnPath: '/' });
  const changes = await editRule(blank, { create: true });
  if (!changes) return;
  await run(async () => {
    const { added } = await ruleStore.addMany([normalizeRule({ ...blank, ...changes })]);
    if (added === 0) {
      await confirmAction({ title: t('addDuplicateTitle'), message: t('addDuplicateMessage'), confirmLabel: t('dialogOk') });
    }
  });
});

elements.globalToggle.addEventListener('change', () => run(() => settingsStore.setEnabled(elements.globalToggle.checked)));
elements.search.addEventListener('input', () => {
  state.query = elements.search.value;
  render();
});
elements.deleteAll.addEventListener('click', async () => {
  if (state.rules.length === 0) return;
  const siteCount = new Set(state.rules.map((rule) => rule.hostname)).size;
  const confirmed = await confirmAction({
    title: t('deleteAllTitle'),
    message: t('deleteAllMessage', state.rules.length, siteCount),
    warning: t('deleteAllWarning'),
    confirmLabel: t('deleteAllConfirm'),
    danger: true,
  });
  if (confirmed) await run(() => ruleStore.removeAll());
});

elements.exportRules.addEventListener('click', async () => {
  const rules = await ruleStore.getAll();
  if (rules.length === 0) {
    await confirmAction({ title: t('transferExportFailedTitle'), message: t('transferNothingToExport'), confirmLabel: t('dialogOk') });
    return;
  }
  const blob = new Blob([JSON.stringify(buildExport(rules), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});

elements.importRules.addEventListener('click', () => elements.importFile.click());
elements.importFile.addEventListener('change', async () => {
  const [file] = elements.importFile.files;
  elements.importFile.value = ''; // allow picking the same file again
  if (file) await importFromFile(file);
});

async function importFromFile(file) {
  try {
    if (file.size > MAX_IMPORT_BYTES) throw new Error(t('transferTooLarge'));
    const { rules, invalidCount } = parseImport(await file.text(), { isSelectorValid: isValidSelector });
    const { added, duplicates } = await ruleStore.addMany(rules);
    await confirmAction({
      title: t('transferImportTitle'),
      message: t('transferImportResult', added, duplicates, invalidCount),
      confirmLabel: t('dialogOk'),
    });
  } catch (error) {
    await confirmAction({ title: t('transferImportFailedTitle'), message: String(error.message ?? error), confirmLabel: t('dialogOk') });
  }
  await refresh();
}

ruleStore.onChange(refresh);
settingsStore.onChange(refresh);

/** Runs a store action, then reloads; failures are reported instead of silently ignored. */
async function run(action) {
  try {
    await action();
  } catch (error) {
    console.error('[Page Element Hider] action failed', error);
    await confirmAction({ title: t('dialogErrorTitle'), message: String(error.message ?? error), confirmLabel: t('dialogOk') });
  }
  await refresh();
}

async function refresh() {
  [state.rules, state.settings] = await Promise.all([ruleStore.getAll(), settingsStore.get()]);
  render();
}

function render() {
  const visibleRules = filterRules(state.rules, state.query);
  const siteCount = new Set(state.rules.map((rule) => rule.hostname)).size;

  elements.globalToggle.checked = state.settings.enabled;
  elements.globalIcon.replaceChildren(icon('power', 18, 2.2));
  elements.globalState.textContent = t(state.settings.enabled ? 'globalStateOn' : 'globalStateOff');
  elements.language.value = state.settings.language;
  hotkeysView.render(state.settings.hotkeys);
  document.body.classList.toggle('is-off', !state.settings.enabled);
  elements.rulesCount.textContent = String(state.rules.length);
  elements.deleteAll.disabled = state.rules.length === 0;
  elements.exportRules.disabled = state.rules.length === 0;

  view.render({ rules: visibleRules, totalCount: state.rules.length, pausedHostnames: state.settings.pausedHostnames });
}

/** Case-insensitive match against everything a user might remember about a rule. */
function filterRules(rules, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rules;
  return rules.filter((rule) =>
    [rule.hostname, rule.description, rule.selector, ...rule.fallbackSelectors, rule.createdOnPath]
      .join('\n')
      .toLowerCase()
      .includes(needle),
  );
}

// ---- pages (left menu) --------------------------------------------------------------------
const PAGES = { rules: 'settingsTabRules', backup: 'settingsTabBackup', hotkeys: 'navHotkeys', privacy: 'aboutPrivacyTitle', about: 'navAbout' };
const navItems = [...document.querySelectorAll('.nav-item[data-page]')];
const panels = [...document.querySelectorAll('.page-panel')];

for (const holder of document.querySelectorAll('[data-icon]')) {
  holder.replaceChildren(icon(holder.dataset.icon, Number(holder.dataset.iconSize) || 18, Number(holder.dataset.iconStroke) || 2));
}
for (const item of navItems) item.addEventListener('click', () => showPage(item.dataset.page));

function showPage(id) {
  const page = id in PAGES ? id : 'rules';
  for (const item of navItems) {
    if (item.dataset.page === page) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  for (const panel of panels) panel.hidden = panel.id !== `page-${page}`;
  elements.pageTitle.textContent = t(PAGES[page]);
  history.replaceState(null, '', `#${page}`);
}

// ---- collapsible menu ---------------------------------------------------------------------
const COLLAPSE_KEY = 'peh.menuCollapsed';

function readCollapsed() {
  try {
    const stored = localStorage.getItem(COLLAPSE_KEY);
    if (stored !== null) return stored === '1';
  } catch {
    // storage unavailable: fall back to the default below
  }
  return window.innerWidth < 760; // small windows start collapsed
}

function setCollapsed(collapsed, { save = true } = {}) {
  elements.layout.classList.toggle('is-collapsed', collapsed);
  const label = t(collapsed ? 'sidebarExpand' : 'sidebarCollapse');
  elements.sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
  elements.sidebarToggle.setAttribute('aria-label', label);
  elements.sidebarToggle.dataset.tip = label;
  // while only icons are visible, a tooltip names each item
  for (const item of navItems) {
    if (collapsed) item.dataset.tip = item.querySelector('.nav-label').textContent;
    else delete item.dataset.tip;
  }
  if (!save) return;
  try {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  } catch {
    // not persisted; still works for this visit
  }
}

elements.sidebarToggle.addEventListener('click', () => setCollapsed(!elements.layout.classList.contains('is-collapsed')));
setCollapsed(readCollapsed(), { save: false });
setTimeout(() => elements.layout.classList.remove('is-booting'), 80); // let the saved state paint without animating

showPage(location.hash.slice(1));
refresh();
