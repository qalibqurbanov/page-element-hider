/**
 * Designed tooltips for any element with a `data-tip` attribute (replaces the browser's native
 * `title` tooltip, which cannot be styled). One floating element is shared by the whole page;
 * it follows hover and keyboard focus, flips below the target when there is no room above, and
 * stays inside the viewport. It uses the popover top layer so it also appears above open dialogs.
 * Styling lives in tooltip.css.
 *
 * Tooltip text is one sentence, optionally followed by lines that start with a marker. Each
 * marked line is shown on its own line in a separate block under the sentence:
 *   @example <text>   a sample value (monospace)
 *   @shortcut <keys>  a keyboard shortcut (monospace)
 *   @tip <text>       an extra hint
 */

import { t } from './i18n.js';

const NOTE_LABELS = Object.freeze({ example: 'tipLabelExample', shortcut: 'tipLabelShortcut', tip: 'tipLabelTip' });

function renderTip(root, text) {
  const body = document.createElement('div');
  body.className = 'tip-text';
  const notes = document.createElement('div');
  notes.className = 'tip-notes';
  const sentences = [];

  for (const line of text.split('\n')) {
    const marked = /^@(\w+)\s+(.+)$/.exec(line.trim());
    if (marked && marked[1] in NOTE_LABELS) {
      const note = document.createElement('div');
      note.className = `tip-note tip-note-${marked[1]}`;
      const label = document.createElement('span');
      label.className = 'tip-label';
      label.textContent = t(NOTE_LABELS[marked[1]]);
      const value = document.createElement(marked[1] === 'tip' ? 'span' : 'code');
      value.className = marked[1] === 'tip' ? 'tip-note-text' : 'tip-code';
      value.textContent = marked[2];
      note.append(label, value);
      notes.append(note);
    } else if (line.trim()) {
      sentences.push(line.trim());
    }
  }
  body.textContent = sentences.join(' ');
  root.replaceChildren(body, ...(notes.childElementCount > 0 ? [notes] : []));
}

const SHOW_DELAY_MS = 260;
const GAP = 8;
const MARGIN = 10;
const MAX_WIDTH = 288;

let installed = false;

export function installTooltips() {
  if (installed) return;
  installed = true;

  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.id = 'peh-tip';
  tip.setAttribute('role', 'tooltip');
  if (HTMLElement.prototype.showPopover) tip.setAttribute('popover', 'manual');
  document.body.append(tip);

  let target = null;
  let timer = 0;

  function place() {
    // Never wider than the window (the toolbar popup is only ~300px wide), and measured from the
    // corner so its width does not depend on where it was shown last.
    tip.style.maxWidth = `${Math.min(MAX_WIDTH, window.innerWidth - 2 * MARGIN)}px`;
    tip.style.left = '0px';
    tip.style.top = '0px';

    const anchor = target.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const spaceAbove = anchor.top - GAP - MARGIN;
    const spaceBelow = window.innerHeight - anchor.bottom - GAP - MARGIN;
    // Above the control if it fits there, else below if it fits, else wherever there is more room.
    const above = box.height <= spaceAbove || (box.height > spaceBelow && spaceAbove >= spaceBelow);
    const wanted = above ? anchor.top - box.height - GAP : anchor.bottom + GAP;
    // Always inside the window: a small window (the popup) clips anything outside it.
    const top = Math.min(Math.max(wanted, MARGIN), Math.max(MARGIN, window.innerHeight - box.height - MARGIN));
    const left = Math.min(Math.max(anchor.left + anchor.width / 2 - box.width / 2, MARGIN), window.innerWidth - box.width - MARGIN);
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
    // When the tip had to slide over its own control there is no side to point from.
    const overlapsControl = top < anchor.bottom && top + box.height > anchor.top;
    tip.dataset.side = overlapsControl ? 'inside' : top + box.height <= anchor.top ? 'top' : 'bottom';
    const arrowX = Math.min(Math.max(anchor.left + anchor.width / 2 - left, 16), box.width - 16);
    tip.style.setProperty('--arrow-x', `${Math.round(arrowX)}px`);
  }

  function show(element) {
    const text = element.dataset.tip;
    if (!text || !element.isConnected) return;
    target = element;
    renderTip(tip, text);
    element.setAttribute('aria-describedby', tip.id);
    tip.showPopover?.();
    place();
    setTimeout(() => tip.classList.add('is-visible'), 16); // next frame, so the fade-in runs
  }

  function hide() {
    clearTimeout(timer);
    timer = 0;
    if (target) target.removeAttribute('aria-describedby');
    target = null;
    tip.classList.remove('is-visible');
    if (tip.matches?.(':popover-open')) tip.hidePopover();
  }

  const tipOwner = (node) => (node instanceof Element ? node.closest('[data-tip]') : null);

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const owner = tipOwner(event.target);
    if (owner === target) return;
    hide();
    if (owner) timer = setTimeout(() => show(owner), SHOW_DELAY_MS);
  });
  document.addEventListener('pointerout', (event) => {
    const owner = tipOwner(event.target);
    if (owner && !owner.contains(event.relatedTarget)) hide();
  });
  document.addEventListener('focusin', (event) => {
    const owner = tipOwner(event.target);
    hide();
    if (owner) show(owner); // keyboard users get it immediately
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('keydown', hide, true);
  window.addEventListener('scroll', hide, true);
  window.addEventListener('blur', hide);
}
