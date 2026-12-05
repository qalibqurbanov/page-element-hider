import { api } from './browser-api.js';

/**
 * The little logo in front of a website: its own favicon, or the extension's logo when the site
 * has none (or it cannot be loaded).
 *
 * Privacy: icons are requested straight from the site itself (`/favicon.ico`), never from a
 * third-party icon service, so no list of the user's sites is shared with anyone else. The
 * result is remembered for the lifetime of the page, so a site is only probed once.
 */

const MIN_ICON_SIZE = 8; // ignore 1x1 tracking pixels and empty images

/** hostname -> the working icon URL (or the fallback logo when nothing loads) */
const resolved = new Map();
const pending = new Map();

const fallbackUrl = () => api.runtime.getURL('assets/icons/icon32.png');

function probe(url) {
  return new Promise((resolve) => {
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    image.onload = () => resolve(image.naturalWidth >= MIN_ICON_SIZE ? url : null);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

async function findIcon(hostname, hint) {
  const candidates = [hint, `https://${hostname}/favicon.ico`, `https://www.${hostname}/favicon.ico`].filter(Boolean);
  for (const url of candidates) {
    if (await probe(url)) return url;
  }
  return fallbackUrl();
}

function iconFor(hostname, hint) {
  if (resolved.has(hostname)) return Promise.resolve(resolved.get(hostname));
  if (!pending.has(hostname)) {
    pending.set(
      hostname,
      findIcon(hostname, hint).then((url) => {
        resolved.set(hostname, url);
        return url;
      }),
    );
  }
  return pending.get(hostname);
}

/**
 * Puts the site's icon into `container`. The extension logo shows immediately and is swapped for
 * the site's own icon as soon as one loads.
 *
 * @param {HTMLElement} container
 * @param {string|undefined} hostname
 * @param {{ hint?: string }} [options] `hint`: an icon URL the browser already knows (e.g. the tab's)
 */
export function fillSiteIcon(container, hostname, { hint } = {}) {
  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.src = hostname && resolved.has(hostname) ? resolved.get(hostname) : fallbackUrl();
  container.replaceChildren(image);
  if (!hostname || resolved.has(hostname)) return;
  iconFor(hostname, hint).then((url) => {
    if (image.src !== url) image.src = url;
  });
}
