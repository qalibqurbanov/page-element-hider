import { h } from '../shared/dom-helpers.js';
import { icon } from '../shared/icons.js';

/**
 * A designed replacement for <select> (the native list cannot be styled).
 *
 * `createDropdown` returns the trigger <button>. It behaves like a select for callers:
 * `.value` reads/sets the selected value (setting it does not fire events) and a bubbling
 * `change` event fires when the user picks an option. The list is a popover, so it sits above
 * everything (including modal dialogs), flips upward near the bottom of the window, and closes
 * on outside click or Escape. Keyboard: Arrow keys, Home/End, Enter/Space, type-ahead.
 *
 * @param {{ id?: string, options: {value: string, label: string, icon?: () => Node}[], value?: string, ariaLabel?: string, leading?: SVGElement }} config
 * @returns {HTMLButtonElement}
 */
let counter = 0;

export function createDropdown({ id, options, value, ariaLabel, leading }) {
  const listId = `dd-list-${++counter}`;
  const label = h('span', { class: 'dd-label' });
  const lead = h('span', { class: 'dd-lead' }, leading);
  const trigger = h(
    'button',
    { class: 'dd', type: 'button', id, role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': listId, 'aria-label': ariaLabel },
    lead,
    label,
    h('span', { class: 'dd-chevron' }, icon('chevron-down', 14, 2.2)),
  );
  const list = h('div', { class: 'dd-list', id: listId, role: 'listbox', tabindex: '-1' });
  const usesPopover = typeof list.showPopover === 'function';
  if (usesPopover) list.setAttribute('popover', 'auto');
  else list.hidden = true;

  let current = value ?? options[0]?.value;
  let active = -1;
  let isOpen = false;
  let typed = '';
  let typedTimer = 0;

  const optionEls = () => [...list.children];

  function renderOptions() {
    list.replaceChildren(
      ...options.map((option, index) =>
        h(
          'div',
          { class: 'dd-option', role: 'option', id: `${listId}-${index}`, 'data-index': String(index), 'aria-selected': String(option.value === current) },
          h('span', { class: 'dd-opt' }, option.icon?.(), h('span', { text: option.label })),
          h('span', { class: 'dd-check' }, icon('check', 14, 2.4)),
        ),
      ),
    );
    const selected = options.find((option) => option.value === current);
    label.textContent = selected?.label ?? '';
    lead.replaceChildren(...[selected?.icon ? selected.icon() : leading].filter(Boolean)); // e.g. the flag
  }

  function setActive(index) {
    active = Math.max(0, Math.min(options.length - 1, index));
    optionEls().forEach((el, i) => el.toggleAttribute('data-active', i === active));
    const el = optionEls()[active];
    list.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView({ block: 'nearest' });
  }

  function place() {
    const anchor = trigger.getBoundingClientRect();
    list.style.minWidth = `${Math.max(anchor.width, 176)}px`;
    list.style.maxHeight = '';
    list.style.left = '0px';
    list.style.top = '0px';
    const box = list.getBoundingClientRect();
    const room = { below: window.innerHeight - anchor.bottom - 14, above: anchor.top - 14 };
    const below = room.below >= Math.min(box.height, 280) || room.below >= room.above;
    list.style.maxHeight = `${Math.max(120, Math.min(280, below ? room.below : room.above))}px`;
    const height = Math.min(box.height, Number.parseFloat(list.style.maxHeight));
    list.style.top = `${Math.round(below ? anchor.bottom + 6 : anchor.top - height - 6)}px`;
    list.style.left = `${Math.round(Math.min(Math.max(anchor.left, 8), window.innerWidth - box.width - 8))}px`;
    list.dataset.side = below ? 'bottom' : 'top';
  }

  function open() {
    if (isOpen || options.length === 0) return;
    isOpen = true;
    // inside a modal <dialog> everything outside the dialog is inert, so the list must live in it
    (trigger.closest('dialog') ?? document.body).append(list);
    if (usesPopover) list.showPopover();
    else list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    place();
    setActive(Math.max(0, options.findIndex((option) => option.value === current)));
    list.focus({ preventScroll: true });
    setTimeout(() => list.classList.add('is-open'), 16);
    if (!usesPopover) document.addEventListener('pointerdown', onOutside, true);
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    list.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    if (usesPopover) {
      if (list.matches(':popover-open')) list.hidePopover();
    } else {
      list.hidden = true;
      document.removeEventListener('pointerdown', onOutside, true);
    }
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function onOutside(event) {
    if (!list.contains(event.target) && !trigger.contains(event.target)) close({ restoreFocus: false });
  }

  function choose(index) {
    const next = options[index];
    close();
    if (!next || next.value === current) return;
    current = next.value;
    renderOptions();
    trigger.dispatchEvent(new Event('change', { bubbles: true }));
  }

  trigger.addEventListener('click', (event) => {
    if (event.detail === 0) return; // keyboard activation is handled in keydown
    if (isOpen) close();
    else open();
  });
  trigger.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      open();
    }
  });

  list.addEventListener('toggle', (event) => {
    if (event.newState === 'closed' && isOpen) close(); // light dismiss (outside click / Esc)
  });
  list.addEventListener('pointermove', (event) => {
    const el = event.target.closest('.dd-option');
    if (el) setActive(Number(el.dataset.index));
  });
  list.addEventListener('click', (event) => {
    const el = event.target.closest('.dd-option');
    if (el) choose(Number(el.dataset.index));
  });
  list.addEventListener('keydown', (event) => {
    const keys = { ArrowDown: () => setActive(active + 1), ArrowUp: () => setActive(active - 1), Home: () => setActive(0), End: () => setActive(options.length - 1) };
    if (keys[event.key]) {
      event.preventDefault();
      keys[event.key]();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation(); // do not also close a dialog around the dropdown
      close();
    } else if (event.key === 'Tab') {
      close({ restoreFocus: false });
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typed += event.key.toLowerCase();
      clearTimeout(typedTimer);
      typedTimer = setTimeout(() => (typed = ''), 600);
      const found = options.findIndex((option) => option.label.toLowerCase().startsWith(typed));
      if (found >= 0) setActive(found);
    }
  });
  window.addEventListener('resize', () => close({ restoreFocus: false }));

  Object.defineProperty(trigger, 'value', {
    get: () => current,
    set(next) {
      current = next;
      renderOptions();
    },
  });

  renderOptions();
  return trigger;
}
