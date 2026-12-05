import { SELECTOR_LIMITS } from '../shared/constants.js';
import { describeElement } from './element-name.js';
import { stableClasses, stableId } from './stability-heuristics.js';

/** Human-readable labels and the fingerprint stored next to a rule. */

const MAX_LABEL_CLASSES = 2;
const MAX_LABEL_LENGTH = 70;

function truncate(text, maxLength) {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

/**
 * The first words a person would actually SEE inside the element.
 *
 * `innerText` is used on purpose, not `textContent`: pages keep hidden messages in the DOM
 * (error toasts, templates, screen-reader text), and `textContent` would put that invisible text
 * in the rule's name. `innerText` only returns rendered text. When nothing readable is shown
 * (an avatar, an icon button), the element's own label is used instead.
 */
export function getTextSnippet(element) {
  const rendered = (element.innerText ?? element.textContent ?? '').replace(/\s+/g, ' ').trim();
  return truncate(rendered || describedBy(element), SELECTOR_LIMITS.MAX_TEXT_SNIPPET_LENGTH);
}

const EMAIL_PATTERN = /\S+@\S+\.\S+/;

/**
 * aria-label / alt / title of the element, or of the first descendant that has one.
 * Labels containing an e-mail address (e.g. an account button) are skipped: a rule's name is
 * stored, shown and exported in backups, so personal data must not end up in it.
 */
function describedBy(element) {
  const read = (node) => {
    const label = (node.getAttribute('aria-label') || node.getAttribute('alt') || node.getAttribute('title') || '').trim();
    return EMAIL_PATTERN.test(label) ? '' : label;
  };
  return read(element) || read(element.querySelector('[aria-label], [alt], [title]') ?? element);
}

/** Short CSS-like label such as "div#sidebar.widget.dark". Used for tooltips and the modal. */
export function buildLabel(element) {
  const id = element.id ? `#${element.id}` : '';
  const classes = Array.from(element.classList)
    .slice(0, MAX_LABEL_CLASSES)
    .map((name) => `.${name}`)
    .join('');
  return truncate(`${element.localName}${id}${classes}`, MAX_LABEL_LENGTH);
}

/**
 * The stored rule name: "<code label> — <what it is>", e.g. "div.sidebar — Related posts" or
 * "div.Q3DXx — Account". The part after the dash is always a readable name (see element-name.js).
 */
export function buildDescription(element, chosenName = '') {
  // a name typed by the user always wins over the automatic suggestion
  return `${buildLabel(element)} — ${truncate(chosenName.trim(), 120) || describeElement(element)}`;
}

/** Facts about the element at creation time (informational + used to sanity-check fallbacks). */
export function buildFingerprint(element) {
  return {
    tag: element.localName,
    id: stableId(element),
    classes: stableClasses(element),
    text: getTextSnippet(element),
  };
}
