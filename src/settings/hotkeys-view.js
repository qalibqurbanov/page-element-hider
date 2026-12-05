import { DEFAULT_HOTKEYS } from '../shared/constants.js';
import { h, replaceChildren } from '../shared/dom-helpers.js';
import { comboParts, eventToCombo, heldModifiers, isModifierKey, isSafeGlobalCombo } from '../shared/hotkeys.js';
import { t } from '../shared/i18n.js';
import { icon } from '../shared/icons.js';

/** One table row per customisable shortcut. `global` ones must be safe to press while typing. */
const ROWS = Object.freeze([
  { action: 'toggle', name: 'hotkeyToggle', tip: 'hotkeyToggleTip', global: true },
  { action: 'cancel', name: 'hotkeyCancel', tip: 'hotkeyCancelTip' },
  { action: 'parent', name: 'hotkeyParent', tip: 'hotkeyParentTip' },
  { action: 'child', name: 'hotkeyChild', tip: 'hotkeyChildTip' },
  { action: 'confirm', name: 'hotkeyConfirm', tip: 'hotkeyConfirmTip' },
]);

/**
 * The hotkeys table: action | current keys | change / reset.
 * "Change" records the next key combination; the view validates it, then calls `onSave`.
 *
 * @typedef {{ onSave: (action: string, combo: string) => void, onReset: (action?: string) => void }} Handlers
 */
export class HotkeysView {
  #container;
  #handlers;
  #hotkeys = { ...DEFAULT_HOTKEYS };
  #recording = null; // { action, held: string[] }
  #error = null; // { action, message }

  /** @param {HTMLElement} container @param {Handlers} handlers */
  constructor(container, handlers) {
    this.#container = container;
    this.#handlers = handlers;
  }

  render(hotkeys) {
    this.#hotkeys = hotkeys;
    const isCustomised = ROWS.some(({ action }) => hotkeys[action] !== DEFAULT_HOTKEYS[action]);

    replaceChildren(
      this.#container,
      h(
        'table',
        { class: 'hotkeys' },
        h('thead', {}, h('tr', {}, h('th', { text: t('hotkeyColAction') }), h('th', {}, h('span', { class: 'has-tip', 'data-tip': t('hotkeyNote'), text: t('hotkeyColKeys') })), h('th', { class: 'hotkeys-actions-col' }))),
        h('tbody', {}, ROWS.map((row) => this.#renderRow(row))),
      ),
      h(
        'div',
        { class: 'hotkeys-foot' },
        h('button', { class: 'button', type: 'button', text: t('hotkeyResetAll'), disabled: !isCustomised, onClick: () => this.#handlers.onReset() }),
      ),
    );
  }

  #renderRow({ action, name, tip }) {
    const recording = this.#recording?.action === action;
    const error = this.#error?.action === action ? this.#error.message : '';
    const isDefault = this.#hotkeys[action] === DEFAULT_HOTKEYS[action];

    return h(
      'tr',
      { class: recording ? 'is-recording' : '' },
      h('td', { class: 'hotkey-name' }, h('span', { class: 'has-tip', 'data-tip': t(tip), text: t(name) })),
      h(
        'td',
        { class: 'hotkey-keys' },
        recording ? this.#renderRecording() : this.#renderKeys(this.#hotkeys[action], !isDefault),
        error && h('span', { class: 'hotkey-error', role: 'alert', text: error }),
      ),
      h(
        'td',
        { class: 'hotkey-buttons' },
        recording
          ? button('close', t('hotkeyCancelEdit'), () => this.#stopRecording())
          : [
              !isDefault && button('reset', t('hotkeyReset'), () => this.#handlers.onReset(action)),
              button('edit', t('hotkeyChange'), () => this.#startRecording(action)),
            ],
      ),
    );
  }

  #renderKeys(combo, customised) {
    return h(
      'span',
      { class: `keycaps${customised ? ' is-custom' : ''}` },
      comboParts(combo).flatMap((part, index) => [index > 0 && h('span', { class: 'plus', text: '+' }), h('kbd', { text: part })]),
    );
  }

  #renderRecording() {
    const held = this.#recording.held;
    return h(
      'span',
      { class: 'keycaps recording' },
      held.length > 0
        ? held.flatMap((part, index) => [index > 0 && h('span', { class: 'plus', text: '+' }), h('kbd', { text: part })])
        : h('span', { class: 'recording-hint', text: t('hotkeyPress') }),
    );
  }

  // ---- recording a new combination -----------------------------------------------------

  #startRecording(action) {
    this.#stopRecording({ silent: true });
    this.#recording = { action, held: [] };
    this.#error = null;
    window.addEventListener('keydown', this.#onKeyDown, true);
    window.addEventListener('keyup', this.#onKeyUp, true);
    this.render(this.#hotkeys);
  }

  #stopRecording({ silent = false } = {}) {
    window.removeEventListener('keydown', this.#onKeyDown, true);
    window.removeEventListener('keyup', this.#onKeyUp, true);
    if (!this.#recording) return;
    this.#recording = null;
    if (!silent) this.render(this.#hotkeys);
  }

  #onKeyDown = (event) => {
    if (!this.#recording) return;
    event.preventDefault();
    event.stopPropagation();

    if (isModifierKey(event)) {
      this.#recording.held = comboParts(heldModifiers(event).join('+') || '').filter(Boolean);
      this.render(this.#hotkeys);
      return;
    }

    const combo = eventToCombo(event);
    const { action } = this.#recording;
    const problem = this.#validate(action, combo);
    if (problem) {
      this.#error = { action, message: problem };
      this.#recording.held = [];
      this.render(this.#hotkeys);
      return;
    }

    this.#error = null;
    this.#stopRecording({ silent: true });
    if (combo !== this.#hotkeys[action]) this.#handlers.onSave(action, combo);
    else this.render(this.#hotkeys);
  };

  #onKeyUp = (event) => {
    if (!this.#recording || !isModifierKey(event)) return;
    this.#recording.held = heldModifiers(event).length > 0 ? comboParts(heldModifiers(event).join('+')) : [];
    this.render(this.#hotkeys);
  };

  /** @returns {string} a message, or '' when the combination is fine */
  #validate(action, combo) {
    const row = ROWS.find((candidate) => candidate.action === action);
    if (row.global && !isSafeGlobalCombo(combo)) return t('hotkeyErrModifier');

    const clash = ROWS.find((other) => other.action !== action && this.#hotkeys[other.action] === combo);
    return clash ? t('hotkeyErrUsed', t(clash.name)) : '';
  }
}

function button(iconName, label, onClick) {
  return h('button', { class: 'icon-btn', type: 'button', 'data-tip': label, 'aria-label': label, onClick }, icon(iconName));
}
