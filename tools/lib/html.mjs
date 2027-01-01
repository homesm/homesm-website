// The site's one template system: a tagged template that escapes what it is
// given, unless the value is itself the result of html or of raw().
//
//   html`<p class="${name}">${text}</p>`   text and name are escaped
//   html`<ul>${items.map((i) => html`<li>${i}</li>`)}</ul>`   arrays are joined
//   raw(markup)                            markup that is already safe, put in as it is
//
// null, undefined and false put nothing in. A component is a function that
// returns an html result; a page's body is one.

const BRAND = Symbol.for('homesm-website.html');

class Html {
  constructor(value) {
    this.value = value;
    this[BRAND] = true;
  }
  toString() {
    return this.value;
  }
}

export const isHtml = (value) => Boolean(value && value[BRAND]);

export const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const render = (value) => {
  if (value === null || value === undefined || value === false) return '';
  if (isHtml(value)) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return esc(value);
};

// A value that stands right after href=" or src=" is an address, and it must
// be one a page may link to or load (safeHref): javascript:, data: or http:
// from a row of data fails the build where it is written.
const ADDRESS = /\b(href|src)="$/i;
const address = (part, value) => {
  if (ADDRESS.test(part) && !Array.isArray(value) && value !== null && value !== undefined && value !== false) safeHref(String(isHtml(value) ? value.value : value), `The ${ADDRESS.exec(part)[1].toLowerCase()} of a tag`);
  return value;
};

export const html = (strings, ...values) => new Html(strings.reduce((out, part, i) => out + part + (i < values.length ? render(address(part, values[i])) : ''), ''));

// Markup that is safe as it is: rendered documents, a page kept as HTML.
export const raw = (markup) => new Html(String(markup ?? ''));

// Joins html results and texts with a separator, escaping the texts.
export const join = (items, separator = '') => new Html(items.map(render).join(render(separator)));

// An address a page may link to: a page of the site (/…, but not //…), a
// part of the page (#…), an address on the web (https://…) or, for a site
// tried out with a demo on the same machine (HOMESM_WEBSITE_DEMO),
// http://127.0.0.1:<port>. Anything else, such as javascript:, data: or
// mailto: (the site gives no e-mail address), fails the build.
const LOCAL = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
export const safeHref = (href, where = 'a page') => {
  const value = String(href ?? '');
  if (/^\/(?![/\\])/.test(value) || value.startsWith('#') || /^https:\/\/[^\s/]/i.test(value) || LOCAL.test(value)) return value;
  throw new Error(`${where} links to "${value}": a link leads to /…, #… or https://…`);
};

// Text that is never translated: a product or brand name, code, a unit. It is
// marked translate="no", so the check can tell it from a forgotten sentence.
export const nt = (text) => html`<span translate="no">${text}</span>`;
