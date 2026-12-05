import { SELECTOR_LIMITS } from '../shared/constants.js';
import { t } from '../shared/i18n.js';

/**
 * A name a person understands for an element ("Cookie notice", "Search", "Account"), used as the
 * title of a rule. The technical label (`div.Q3DXx.Efnghe`) is kept separately as a small tag.
 *
 * Order of preference:
 *   1. the element's own label (aria-label / alt / title)
 *   2. the text actually visible inside it
 *   3. what the page itself calls it (id / class / role words such as "cookie", "sidebar", "ad")
 *   4. a label found on something inside it
 *   5. what kind of element it is (Image, Button, Link ...)
 */

const EMAIL_PATTERN = /\S+@\S+\.\S+/;

/** Words in an id / class / role that tell what a block is. `contains`: substring; `tokens`: whole word. */
const PURPOSES = Object.freeze([
  { key: 'nameCookie', contains: ['cookie', 'consent', 'gdpr'] },
  { key: 'nameNewsletter', contains: ['newsletter', 'subscribe', 'signup'] },
  { key: 'namePopup', contains: ['popup', 'modal', 'overlay', 'lightbox'], tokens: ['dialog'] },
  { key: 'nameAd', contains: ['advert', 'sponsor'], tokens: ['ad', 'ads', 'adslot', 'promo', 'promoted'] },
  { key: 'nameSidebar', contains: ['sidebar'], tokens: ['aside', 'rail'] },
  { key: 'nameFooter', contains: ['footer'] },
  { key: 'nameHeader', contains: ['masthead', 'topbar', 'navbar', 'header'] },
  { key: 'nameBreadcrumbs', contains: ['breadcrumb'] },
  { key: 'nameComments', contains: ['comment'] },
  { key: 'nameShare', contains: ['share', 'social'] },
  { key: 'nameSearch', contains: ['search'] },
  { key: 'nameAccount', contains: ['avatar', 'profile', 'account', 'signin', 'login'], tokens: ['user'] },
  { key: 'nameChat', contains: ['chat', 'messenger'] },
  { key: 'nameRelated', contains: ['related', 'recommend', 'suggest'] },
  { key: 'nameGallery', contains: ['gallery', 'carousel', 'slider'] },
  { key: 'nameVideo', contains: ['video'], tokens: ['player'] },
  { key: 'nameNotification', contains: ['notification', 'snackbar'], tokens: ['toast', 'alert'] },
  { key: 'nameBanner', contains: ['banner'], tokens: ['hero'] },
  { key: 'nameMenu', contains: ['menu', 'toolbar'], tokens: ['nav'] },
]);

const ROLES = Object.freeze({
  banner: 'nameHeader',
  navigation: 'nameMenu',
  complementary: 'nameSidebar',
  contentinfo: 'nameFooter',
  search: 'nameSearch',
  dialog: 'namePopup',
  alertdialog: 'namePopup',
  alert: 'nameNotification',
  status: 'nameNotification',
  img: 'nameImage',
  button: 'nameButton',
  link: 'nameLink',
  textbox: 'nameInput',
  searchbox: 'nameSearch',
  combobox: 'nameInput',
  list: 'nameList',
  form: 'nameForm',
  region: 'nameSection',
});

const TAGS = Object.freeze({
  img: 'nameImage',
  picture: 'nameImage',
  svg: 'nameIcon',
  video: 'nameVideo',
  audio: 'nameAudio',
  iframe: 'nameEmbedded',
  embed: 'nameEmbedded',
  object: 'nameEmbedded',
  button: 'nameButton',
  a: 'nameLink',
  input: 'nameInput',
  textarea: 'nameInput',
  select: 'nameInput',
  form: 'nameForm',
  nav: 'nameMenu',
  header: 'nameHeader',
  footer: 'nameFooter',
  aside: 'nameSidebar',
  dialog: 'namePopup',
  ul: 'nameList',
  ol: 'nameList',
  table: 'nameTable',
  section: 'nameSection',
  article: 'nameArticle',
  h1: 'nameHeading',
  h2: 'nameHeading',
  h3: 'nameHeading',
  h4: 'nameHeading',
  h5: 'nameHeading',
  h6: 'nameHeading',
  p: 'nameText',
});

function clean(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function truncate(text) {
  const max = SELECTOR_LIMITS.MAX_TEXT_SNIPPET_LENGTH;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * aria-label / alt / title of one node. A label with an e-mail address in it (an account button:
 * "Google Account: Name (name@mail.com)") must not end up in a stored, exportable rule name, so
 * only the part before the colon is kept ("Google Account").
 */
function labelOf(node) {
  const raw = clean(node.getAttribute('aria-label') || node.getAttribute('alt') || node.getAttribute('title') || '');
  if (!raw || !EMAIL_PATTERN.test(raw)) return raw;
  const head = raw.split(':')[0].trim();
  return head !== raw && head.length <= 40 && !EMAIL_PATTERN.test(head) ? head : '';
}

/** Text a person can see (innerText skips hidden messages that pages keep in the DOM). */
function visibleText(element) {
  return clean(element.innerText ?? element.textContent ?? '');
}

function words(element) {
  const raw = `${element.id} ${element.getAttribute('class') ?? ''} ${element.getAttribute('role') ?? ''}`.toLowerCase();
  const tokens = raw.split(/[^a-z0-9]+/).filter(Boolean);
  return { flat: tokens.join(''), tokens: new Set(tokens), raw };
}

function purposeOf(element) {
  const role = element.getAttribute('role');
  if (role && ROLES[role] && ['banner', 'navigation', 'complementary', 'contentinfo', 'search', 'dialog', 'alertdialog'].includes(role)) {
    return t(ROLES[role]);
  }
  const { flat, tokens, raw } = words(element);
  for (const purpose of PURPOSES) {
    if (purpose.contains.some((word) => raw.includes(word) || flat.includes(word))) return t(purpose.key);
    if (purpose.tokens?.some((word) => tokens.has(word))) return t(purpose.key);
  }
  return '';
}

function kindOf(element) {
  const role = element.getAttribute('role');
  const key = (role && ROLES[role]) || TAGS[element.localName];
  return key ? t(key) : '';
}

/** @returns {string} a short, human-readable name (never empty) */
export function describeElement(element) {
  const own = labelOf(element);
  if (own) return truncate(own);

  const text = visibleText(element);
  if (text) return truncate(text);

  const purpose = purposeOf(element);
  if (purpose) return purpose;

  const inner = element.querySelector('[aria-label], [alt], [title]');
  const innerLabel = inner ? labelOf(inner) : '';
  if (innerLabel) return truncate(innerLabel);

  const kind = kindOf(element);
  if (kind) return kind;

  const child = element.querySelector('img, svg, video, iframe, button, a, input');
  return (child && kindOf(child)) || t('nameElement');
}
