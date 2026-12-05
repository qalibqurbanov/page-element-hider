<div align="center">
  <img src="assets/icons/icon128.png" width="80" />
  <h1>Page Element Hider</h1>
  <p>A browser extension that lets you pick any element on a webpage and hide it for good — on that website only.</p>

  ![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
  ![Firefox](https://img.shields.io/badge/Firefox-121%2B-FF7139?logo=firefoxbrowser&logoColor=white)
  ![Languages](https://img.shields.io/badge/languages-EN%20%C2%B7%20RU%20%C2%B7%20AZ-7c3aed)
</div>

---

## 🔥 The Problem

Websites are full of things you never asked for: cookie banners, pop-ups, sticky bars, "recommended" blocks, chat bubbles. Ad blockers are all-or-nothing and work from generic lists, and hiding something with the browser's developer tools lasts only until the next reload.

## ✅ The Fix

Click the element, confirm, done. The extension remembers it and hides it again every time you visit that website — even when the element is added later by the page (single-page apps, lazy-loaded content). A rule never leaves the website it was made on, so hiding `.sidebar` on one site can never touch another.

---

## ⚡ Features & How It Works

**Picking an element**

- Start from the toolbar popup (**Pick element**) or with the hotkey `Alt+Shift+H`.
- The element under your cursor is outlined. `↑` / `↓` select its parent or child, a click or `Enter` picks it, `Esc` cancels.
- While you pick, clicks are intercepted, so links are not followed, forms are not submitted and buttons do not fire.
- A "Hide this element?" popup suggests a **name** (from what the element is, such as "Cookie notice" or "Search") that you can change, and offers to hide similar elements together, for example four identical ads.

**Hiding**

- Hiding is a stylesheet (`display: none !important`): the page's own HTML is never modified, and elements inserted later are hidden by the browser before they are painted.
- A throttled `MutationObserver` and SPA navigation detection (`popstate`, `hashchange`, the Navigation API) keep rules working on dynamic sites.
- Works inside iframes and open shadow DOM.

**Rules and scope**

- Every rule belongs to one website (`www.` is ignored). Within it you choose all pages, one exact path, or a pattern such as `/blog/*`. Subdomains are opt-in.
- Selectors are built from stable ids, attributes and classes (generated, hashed class names are ignored), checked against the live page, and stored with fallbacks.

**Toolbar popup**

- A switch for the whole extension, a switch to pause the current website, and the list of elements hidden on this site, shown under the site's name with a bin button on each and a **Remove all** button.

**Settings page**

- Rules grouped by website with the site's own icon, search, enable/disable, edit, and delete one, a whole site, or everything.
- **Add rule** to write a rule yourself (site + CSS selector).
- **Backup**: export all rules to a JSON file and import them back (duplicates are skipped).
- **Hotkeys**: change every shortcut, including the keys used while picking.
- Languages: **English**, **Русский**, **Azərbaycanca**. Light and dark theme follow your system.

**Under the hood**

A content script runs in every frame and applies the rules of that website. A small background service worker only relays messages between frames and shows an "OFF" badge while the extension is switched off. Rules live in `chrome.storage.local`.

**Privacy**

No accounts, no analytics, no tracking. Rules are stored only in your browser and never uploaded. The only network requests are small ones for each site's own `/favicon.ico`, used for the icon next to its name in Settings. Permissions: `storage` and `activeTab`, plus the content script on `http` and `https` pages.

---

## 🧭 How to Use

1. Open any website and click the extension icon, then **Pick element** (or press `Alt+Shift+H`).
2. Move the mouse over the page, use `↑` / `↓` to widen or narrow the selection, and click.
3. Check the suggested name and press **Hide**. The element disappears and stays hidden on that site.
4. To bring it back, open the popup and click the bin next to it, or manage everything in **Settings** (the gear icon).

To see the original site for a moment, switch the extension off in the popup. Your rules are kept and work again when you switch it back on.

---

## 🚀 Installation

**Chrome / Edge**

1. Download this repository as a ZIP and extract it (or clone it).
2. Open `chrome://extensions/` (Edge: `edge://extensions/`).
3. Turn on **Developer mode** using the toggle in the top right corner.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Reload tabs that were already open, because extensions only attach to pages loaded after they were installed.

**Firefox (temporary)**

Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and select `manifest.json`. Firefox 121 or newer is required. It is declared compatible but has been tested less than Chrome.

---

## 🗂 Project Structure

```
manifest.json
_locales/        en, ru, az texts
assets/icons/    extension icons
src/
├── background/  service worker (message relay between frames, badge)
├── content/     per-frame app: rule applier, element picker, in-page dialogs
├── selectors/   selector generator, rule-name suggestions
├── shared/      i18n, hotkeys, tooltips, icons, theme
├── storage/     rules, settings, import/export
├── popup/       toolbar popup
└── settings/    settings page
test/            manual test pages
```
