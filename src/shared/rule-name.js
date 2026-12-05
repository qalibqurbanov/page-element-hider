const SEPARATOR = ' — ';

/**
 * Rules created by picking an element are named "<element label> — <visible text>"
 * (see buildDescription). This splits that name so the readable text can be shown as the title
 * and the element label as a small secondary chip. Names typed by the user (or without that
 * shape) come back unchanged with an empty label.
 *
 * @returns {{ text: string, label: string }}
 */
export function splitRuleName(name) {
  const index = name.indexOf(SEPARATOR);
  const label = index > 0 ? name.slice(0, index).trim() : '';
  const text = index > 0 ? name.slice(index + SEPARATOR.length).trim() : '';
  return label && text ? { text, label } : { text: name, label: '' };
}
