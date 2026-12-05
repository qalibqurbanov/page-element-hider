/**
 * Small flags for the language list. They are drawn as inline SVG because Windows has no flag
 * emoji. The markup below is a fixed constant (never built from user data).
 */

const FLAGS = Object.freeze({
  // United Kingdom (English)
  en: `<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice"><clipPath id="flag-uk-clip"><path d="M30 15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30M60 0L0 30" clip-path="url(#flag-uk-clip)" stroke="#c8102e" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/></svg>`,
  // Russia
  ru: `<svg viewBox="0 0 9 6" preserveAspectRatio="none"><rect width="9" height="2" fill="#fff"/><rect y="2" width="9" height="2" fill="#0039a6"/><rect y="4" width="9" height="2" fill="#d52b1e"/></svg>`,
  // Azerbaijan
  az: `<svg viewBox="0 0 12 6" preserveAspectRatio="none"><rect width="12" height="2" fill="#00b5e2"/><rect y="2" width="12" height="2" fill="#ef3340"/><rect y="4" width="12" height="2" fill="#509e2f"/><circle cx="5.55" cy="3" r="1" fill="#fff"/><circle cx="5.85" cy="3" r="0.8" fill="#ef3340"/><path fill="#fff" d="M7.15 2.45l.14.4.42.01-.34.26.12.4-.34-.24-.34.24.12-.4-.34-.26.42-.01z"/></svg>`,
});

/** @param {string} code language code (en, ru, az) @returns {HTMLSpanElement} */
export function flag(code) {
  const span = document.createElement('span');
  span.className = 'flag';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = FLAGS[code] ?? '';
  return span;
}
