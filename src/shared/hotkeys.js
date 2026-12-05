import { DEFAULT_HOTKEYS } from './constants.js';

/**
 * Keyboard shortcuts, stored as strings such as "Alt+Shift+H", "Ctrl+K", "ArrowUp" or "Escape".
 * Modifiers always come first in the order Ctrl, Alt, Shift, Meta; the key is last.
 * Letters and digits are read from `event.code`, so a combo means the same physical key on
 * every keyboard layout and is not changed by Shift/Alt (which alter `event.key`).
 */

const MODIFIER_ORDER = ['Ctrl', 'Alt', 'Shift', 'Meta'];
const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph']);
const PRIMARY_MODIFIERS = new Set(['Ctrl', 'Alt', 'Meta']);

const KEY_LABELS = Object.freeze({
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  Plus: '+',
});

export function isModifierKey(event) {
  return MODIFIER_KEYS.has(event.key);
}

function keyName(event) {
  const { code, key } = event;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (key === ' ') return 'Space';
  if (key === '+') return 'Plus';
  return key.length === 1 ? key.toUpperCase() : key;
}

/** "Alt+Shift+H" for the event, or null while only modifier keys are held. */
export function eventToCombo(event) {
  if (isModifierKey(event)) return null;
  const parts = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  parts.push(keyName(event));
  return parts.join('+');
}

export function matchesCombo(event, combo) {
  return eventToCombo(event) === combo;
}

/** The modifiers currently held in `event` (for the live preview while recording). */
export function heldModifiers(event) {
  return MODIFIER_ORDER.filter((name) => event[`${name.toLowerCase()}Key`]);
}

export function isValidCombo(combo) {
  if (typeof combo !== 'string' || combo.length === 0 || combo.length > 40) return false;
  const parts = combo.split('+');
  const key = parts.pop();
  return Boolean(key) && parts.every((part) => MODIFIER_ORDER.includes(part)) && new Set(parts).size === parts.length;
}

/** True when the combo includes Ctrl, Alt or Meta, or is a function key - safe to use while typing. */
export function isSafeGlobalCombo(combo) {
  const parts = combo.split('+');
  const key = parts[parts.length - 1];
  return parts.slice(0, -1).some((part) => PRIMARY_MODIFIERS.has(part)) || /^F([1-9]|1[0-2])$/.test(key);
}

/** Keycap labels for display: "Alt+Shift+H" -> ["Alt", "Shift", "H"]. */
export function comboParts(combo) {
  const isMac = /mac/i.test(globalThis.navigator?.platform ?? '');
  return combo.split('+').map((part) => {
    if (part === 'Meta') return isMac ? '⌘' : 'Win';
    return KEY_LABELS[part] ?? part;
  });
}

/** Plain-text form for tooltips and labels: "Alt+Shift+H", "↑". */
export function formatCombo(combo) {
  return comboParts(combo).join('+');
}

/** The action whose combo equals `combo`, or undefined. */
export function actionForCombo(hotkeys, combo) {
  return Object.keys(hotkeys).find((action) => hotkeys[action] === combo);
}

/** Merges stored overrides over the defaults, dropping anything invalid. */
export function mergeHotkeys(overrides) {
  const merged = { ...DEFAULT_HOTKEYS };
  if (overrides && typeof overrides === 'object') {
    for (const action of Object.keys(DEFAULT_HOTKEYS)) {
      if (isValidCombo(overrides[action])) merged[action] = overrides[action];
    }
  }
  return merged;
}

/** Only the entries that differ from the defaults (what gets stored). */
export function hotkeyOverrides(hotkeys) {
  return Object.fromEntries(Object.entries(hotkeys).filter(([action, combo]) => DEFAULT_HOTKEYS[action] !== combo));
}
