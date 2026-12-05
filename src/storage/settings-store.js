import { DEFAULT_HOTKEYS, DEFAULT_SETTINGS, STORAGE_KEYS } from '../shared/constants.js';
import { hotkeyOverrides, mergeHotkeys } from '../shared/hotkeys.js';
import { DEFAULT_LANGUAGE, LANGUAGES } from '../shared/i18n.js';
import { normalizeHostname } from '../shared/url-matcher.js';
import { readValue, subscribeToKeys, writeValues } from './storage-area.js';

/**
 * Global switches:
 *  - `enabled`: master switch ("temporarily disable all hiding rules")
 *  - `pausedHostnames`: websites where hiding is paused (rules are kept, just not applied)
 *  - `language`: a supported language code (English by default)
 *  - `hotkeys`: only the shortcuts the user changed (see DEFAULT_HOTKEYS); `get()` returns them merged
 */
export class SettingsStore {
  async get() {
    const stored = await readValue(STORAGE_KEYS.SETTINGS, {});
    return {
      enabled: stored.enabled !== false,
      pausedHostnames: Array.isArray(stored.pausedHostnames)
        ? [...new Set(stored.pausedHostnames.map(normalizeHostname).filter(Boolean))]
        : [...DEFAULT_SETTINGS.pausedHostnames],
      language: LANGUAGES.some((language) => language.code === stored.language) ? stored.language : DEFAULT_LANGUAGE,
      hotkeys: mergeHotkeys(stored.hotkeys),
    };
  }

  async setEnabled(enabled) {
    const settings = await this.get();
    await this.#save({ ...settings, enabled });
  }

  async setLanguage(language) {
    const settings = await this.get();
    await this.#save({ ...settings, language });
  }

  async setHotkey(action, combo) {
    if (!(action in DEFAULT_HOTKEYS)) return;
    const settings = await this.get();
    await this.#save({ ...settings, hotkeys: { ...settings.hotkeys, [action]: combo } });
  }

  /** Restores one shortcut (or all of them when `action` is omitted) to its default. */
  async resetHotkeys(action) {
    const settings = await this.get();
    const hotkeys = action ? { ...settings.hotkeys, [action]: DEFAULT_HOTKEYS[action] } : { ...DEFAULT_HOTKEYS };
    await this.#save({ ...settings, hotkeys });
  }

  async setSitePaused(hostname, paused) {
    const target = normalizeHostname(hostname);
    const settings = await this.get();
    const others = settings.pausedHostnames.filter((name) => name !== target);
    await this.#save({ ...settings, pausedHostnames: paused ? [...others, target] : others });
  }

  /** True when hiding should be applied on `hostname` right now. */
  static isActiveFor(settings, hostname) {
    return settings.enabled && !settings.pausedHostnames.includes(normalizeHostname(hostname));
  }

  /** @returns {() => void} unsubscribe */
  onChange(callback) {
    return subscribeToKeys([STORAGE_KEYS.SETTINGS], callback);
  }

  #save(settings) {
    return writeValues({ [STORAGE_KEYS.SETTINGS]: { ...settings, hotkeys: hotkeyOverrides(settings.hotkeys) } });
  }
}
