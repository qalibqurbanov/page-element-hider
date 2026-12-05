import { api } from '../shared/browser-api.js';
import { h } from '../shared/dom-helpers.js';
import { icon } from '../shared/icons.js';
import { splitRuleName } from '../shared/rule-name.js';
import { getSelectionState, setSelectionMode } from '../shared/selection-control.js';
import { initI18n, localizeDocument, t, tn } from '../shared/i18n.js';
import { formatCombo } from '../shared/hotkeys.js';
import { fillSiteIcon } from '../shared/site-icon.js';
import { installTooltips } from '../shared/tooltip.js';
import { parsePageUrl } from '../shared/url-matcher.js';
import { RuleStore } from '../storage/rule-store.js';
import { SettingsStore } from '../storage/settings-store.js';

await initI18n();

const MESSAGES = Object.freeze({
  RELOAD_NEEDED: t('popupReload'),
});

const ruleStore = new RuleStore();
const settingsStore = new SettingsStore();

const elements = {
  enabledToggle: document.getElementById('enabled-toggle'),
  selectButton: document.getElementById('select-button'),
  siteToggle: document.getElementById('site-toggle'),
  siteName: document.getElementById('site-name'),
  siteTile: document.getElementById('site-tile'),
  selectLabel: document.getElementById('select-label'),
  siteMeta: document.getElementById('site-meta'),
  ruleList: document.getElementById('rule-list'),
  removeArea: document.getElementById('remove-area'),
  removeButton: document.getElementById('remove-button'),
  removeConfirm: document.getElementById('remove-confirm'),
  removeQuestion: document.getElementById('remove-question'),
  removeCancel: document.getElementById('remove-cancel'),
  removeYes: document.getElementById('remove-yes'),
  status: document.getElementById('status'),
  settingsButton: document.getElementById('settings-button'),
};

/** @type {{ tabId: number|undefined, page: {hostname: string, path: string}|null }} */
const context = { tabId: undefined, page: null, iconHint: undefined, siteRuleIds: [] };

async function init() {
  localizeDocument();
  installTooltips();
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  context.tabId = tab?.id;
  context.page = tab?.url ? parsePageUrl(tab.url) : null;
  context.iconHint = tab?.favIconUrl || undefined;

  elements.removeButton.prepend(icon('trash-stack', 15));
  bindEvents();
  await render();
}

function bindEvents() {
  elements.enabledToggle.addEventListener('change', async () => {
    await settingsStore.setEnabled(elements.enabledToggle.checked);
    await render();
  });
  elements.siteToggle.addEventListener('change', async () => {
    await settingsStore.setSitePaused(context.page.hostname, !elements.siteToggle.checked);
    await render();
  });
  elements.selectButton.addEventListener('click', handleSelectClick);
  elements.removeButton.addEventListener('click', (event) => {
    event.preventDefault(); // the button sits inside the site row's label; don't flip the switch
    setRemoveStep('confirm');
  });
  elements.removeCancel.addEventListener('click', () => setRemoveStep('idle'));
  elements.removeYes.addEventListener('click', async () => {
    await ruleStore.removeMany(context.siteRuleIds);
    setRemoveStep('idle');
    await render();
  });
  elements.settingsButton.addEventListener('click', () => {
    api.runtime.openOptionsPage();
    window.close();
  });
}

async function handleSelectClick() {
  const { available, selecting } = await getSelectionState(context.tabId);
  if (!available) {
    showStatus(MESSAGES.RELOAD_NEEDED, true);
    return;
  }
  const delivered = await setSelectionMode(context.tabId, !selecting);
  if (!delivered) {
    showStatus(MESSAGES.RELOAD_NEEDED, true);
    return;
  }
  if (selecting) await render();
  else window.close(); // get out of the way so the user can pick an element
}

async function render() {
  const settings = await settingsStore.get();
  const page = context.page;

  elements.enabledToggle.checked = settings.enabled;
  elements.siteToggle.disabled = !page;
  elements.siteToggle.checked = page ? !settings.pausedHostnames.includes(page.hostname) : false;
  elements.siteName.textContent = page ? page.hostname : t('popupNoSite');
  fillSiteIcon(elements.siteTile, page?.hostname, { hint: context.iconHint });
  elements.selectButton.dataset.tip = t('popupSelectTip', formatCombo(settings.hotkeys.toggle));

  const isActiveHere = Boolean(page) && SettingsStore.isActiveFor(settings, page.hostname);
  document.body.classList.toggle('is-off', !settings.enabled);
  document.body.classList.toggle('is-paused', settings.enabled && Boolean(page) && !isActiveHere);
  elements.selectButton.disabled = !isActiveHere;

  // Disabled and paused are shown visually (is-off / is-paused classes), not with text.
  showStatus('');

  await renderSelectionState(isActiveHere);
  await renderCounts(page);
}

async function renderSelectionState(isActiveHere) {
  if (!isActiveHere || context.tabId === undefined) {
    elements.selectLabel.textContent = t('popupSelect');
    return;
  }
  const { selecting } = await getSelectionState(context.tabId);
  elements.selectLabel.textContent = selecting ? t('popupExitSelect') : t('popupSelect');
}

async function renderCounts(page) {
  const siteRules = page ? await ruleStore.getForHostname(page.hostname) : [];
  elements.siteMeta.textContent = page ? tn('listRuleCount', siteRules.length) : t('popupNoSiteHint');

  context.siteRuleIds = siteRules.map((rule) => rule.id);
  elements.removeButton.hidden = siteRules.length === 0;
  elements.removeQuestion.textContent = tn('popupRemoveAsk', siteRules.length);
  if (siteRules.length === 0) setRemoveStep('idle');
  renderRules(siteRules);
}

/** One row per rule of this site; the trash button removes just that rule. */
function renderRules(rules) {
  elements.ruleList.hidden = rules.length === 0;
  elements.ruleList.replaceChildren(
    ...rules.map((rule) => {
      const { text } = splitRuleName(rule.description);
      return h(
        'li',
        { class: `rule-row${rule.enabled ? '' : ' is-disabled'}` },
        h(
          'button',
          { class: 'rule-remove', type: 'button', 'data-tip': t('popupRemoveRule'), 'aria-label': t('popupRemoveRule'), onClick: () => removeRule(rule) },
          icon('trash', 15),
        ),
        h('span', { class: 'rule-row-text', 'data-tip': rule.description || rule.selector, text: text || rule.selector }),
      );
    }),
  );
}

async function removeRule(rule) {
  await ruleStore.remove(rule.id); // the page picks the change up and shows the element again
  await render();
}

/** The remove control has two steps: the button, then a "Remove N rules?" confirmation in its place. */
function setRemoveStep(step) {
  const confirming = step === 'confirm';
  elements.removeArea.hidden = !confirming;
  if (confirming) elements.removeCancel.focus(); // the safe choice is focused first
}

function showStatus(text, isError = false) {
  elements.status.textContent = text;
  elements.status.hidden = !text;
  elements.status.classList.toggle('is-error', isError);
}

init().catch((error) => {
  console.error('[Page Element Hider] popup failed to initialise', error);
  showStatus(t('popupError'), true);
});
