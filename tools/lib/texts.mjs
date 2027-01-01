// The site's languages and texts.
//
// site/i18n/locales.json lists every language: { tag, name (in the language
// itself), dir, status: live | draft | planned }. A language's texts are
// site/i18n/<tag>/<namespace>.json, nested objects addressed by dotted keys
// whose first part is the namespace: t('home.hero.title') is the value at
// hero.title in home.json. A text is a string with named blanks ({count}) and
// marked links ([the docs](docs)) whose addresses the page gives, or a list
// of strings, which t.list reads. Plural forms are sibling keys, as i18next
// writes them: items_one, items_other, and items_few, items_many ... where a
// language has those forms; t.n('home.items', 3) picks one.
//
// t.html(key, { parts, links, vars, count }) is the one way to put markup in
// a text: the text is cut at its blanks and its marked links, each piece of
// text is escaped, a blank named in `parts` gets that part (an html result as
// it is, a plain string escaped), one named in `vars` its value as text. No
// mark is filled in and searched for again, so no character of a translation
// can be taken for a part.
//
// English is the source and lives at the root of the site; another language
// under /<tag in lower case>/. Live languages are built and linked; draft ones
// are built only with HOMESM_WEBSITE_DRAFTS=1 and never linked; planned ones
// are not built. With HOMESM_WEBSITE_PSEUDO=1 the build also makes two
// languages from English, en-XA (accented and longer) and ar-XB (the same,
// right to left), to show a text that does not come from the texts.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { esc, html, raw, safeHref } from './html.mjs';
import { readJson } from './files.mjs';

export const STATUSES = ['live', 'draft', 'planned'];
// The namespaces every page has.
export const ALWAYS = ['common', 'facts'];

export const PSEUDO_LOCALES = [
  { tag: 'en-XA', name: 'English (accented)', english: 'English (accented)', dir: 'ltr', status: 'live', pseudo: true, intl: 'en' },
  { tag: 'ar-XB', name: 'English (mirrored)', english: 'English (mirrored)', dir: 'rtl', status: 'live', pseudo: true, intl: 'en' },
];

// The languages: every one of locales.json (`all`), those built (`built`)
// and those linked from the pages (`live`).
export function readLocales(i18nDir, { pseudo = false, drafts = false } = {}) {
  const file = join(i18nDir, 'locales.json');
  const list = readJson(file);
  if (!Array.isArray(list) || !list.length) throw new Error(`${file}: a list of languages`);
  const seen = new Set();
  const all = list.map((entry, i) => {
    const where = `${file}, language ${i + 1}`;
    if (!entry || typeof entry.tag !== 'string' || !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(entry.tag)) throw new Error(`${where}: a tag such as "de" or "zh-Hans"`);
    if (seen.has(entry.tag.toLowerCase())) throw new Error(`${where}: ${entry.tag} is there twice`);
    seen.add(entry.tag.toLowerCase());
    if (typeof entry.name !== 'string' || !entry.name) throw new Error(`${where}: ${entry.tag} has no name`);
    if (typeof entry.english !== 'string' || !entry.english) throw new Error(`${where}: ${entry.tag} has no english, its name in English`);
    if (!['ltr', 'rtl'].includes(entry.dir)) throw new Error(`${where}: ${entry.tag}'s dir is ltr or rtl`);
    if (!STATUSES.includes(entry.status)) throw new Error(`${where}: ${entry.tag}'s status is one of ${STATUSES.join(', ')}`);
    // intl: the tag Intl writes the language's numbers, dates and lists in,
    // when it is not the language's own tag ("en-GB" for the site's English).
    if (entry.intl !== undefined && (typeof entry.intl !== 'string' || !Intl.NumberFormat.supportedLocalesOf([entry.intl]).length)) throw new Error(`${where}: ${entry.tag}'s intl is a tag Intl knows, such as "en-GB"`);
    return { tag: entry.tag, name: entry.name, english: entry.english, dir: entry.dir, status: entry.status, intl: entry.intl ?? entry.tag };
  });
  if (all[0].tag !== 'en' || all[0].status !== 'live') throw new Error(`${file}: English, "en", comes first and is live`);
  // A pseudo-language writes its numbers, dates and lists as English does.
  const withPseudo = pseudo ? [...all, ...PSEUDO_LOCALES.map((locale) => ({ ...locale, intl: all[0].intl }))] : all;
  const built = withPseudo.filter((locale) => locale.status === 'live' || (drafts && locale.status === 'draft'));
  for (const locale of built) locale.segment = locale.tag === 'en' ? '' : locale.tag.toLowerCase();
  const live = built.filter((locale) => locale.status === 'live');
  return { all, built, live, english: built[0] };
}

// The pseudo-language's form of a text: every letter a to z, in either case,
// replaced by an accented look-alike, and the text about 35 percent longer.
// Named blanks ({count}) and the names of marked links ((docs)) stay as they are.
const ACCENTED = Object.fromEntries(
  [...'abcdefghijklmnopqrstuvwxyz'].map((letter, i) => [letter, 'àƀçðéƒĝĥîĵķļɱñöþǫŕšţûṽŵẋýž'[i]]).concat([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter, i) => [letter, 'ÀƁÇÐÉƑĜĤÎĴĶĻṀÑÖÞǪŔŠŢÛṼŴẊÝŽ'[i]])),
);
const FILLER = 'ļöŕéɱ îþšûɱ ðöļöŕ šîţ àɱéţ çöñšéçţéţûŕ àðîþîšçîñĝ éļîţ šéð ðö éîûšɱöð ţéɱþöŕ ';
const KEPT = /(\{[A-Za-z0-9_]+\}|\]\([^)\s]*\))/;
export const pseudoText = (text) => {
  if (!text) return text;
  let letters = 0;
  const accented = text
    .split(KEPT)
    .map((part, i) => {
      if (i % 2) return part;
      return part.replace(/[A-Za-z]/g, (letter) => {
        letters++;
        return ACCENTED[letter];
      });
    })
    .join('');
  const extra = Math.max(1, Math.round(letters * 0.35));
  return `${accented} ${FILLER.repeat(Math.ceil(extra / FILLER.length)).slice(0, extra).trim()}`;
};
// Only the accents, for what the build writes in a language itself, such as
// the name of a month in a date.
export const accentText = (text) => String(text).replace(/[A-Za-z]/g, (letter) => ACCENTED[letter]);
const pseudoTexts = (value) => {
  if (typeof value === 'string') return pseudoText(value);
  if (Array.isArray(value)) return value.map(pseudoTexts);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, pseudoTexts(inner)]));
  return value;
};

// The texts of every language, read when first asked for.
export function createTexts(i18nDir, english) {
  const cache = new Map();
  const namespace = (locale, name) => {
    const key = `${locale.tag}/${name}`;
    if (!cache.has(key)) {
      if (locale.pseudo) cache.set(key, pseudoTexts(namespace(english, name)));
      else {
        const file = join(i18nDir, locale.tag, `${name}.json`);
        cache.set(key, existsSync(file) ? readJson(file) : {});
      }
    }
    return cache.get(key);
  };
  return { namespace };
}

// A key's own value only: a key such as "constructor" or "toString" finds
// nothing that the object inherits.
const lookup = (object, path) => path.reduce((at, key) => (at && typeof at === 'object' && !Array.isArray(at) && Object.hasOwn(at, key) ? at[key] : undefined), object);
const LINK = /\[([^\]]+)\]\(([A-Za-z0-9_-]+)\)/g;
const BLANK = /\{([A-Za-z0-9_]+)\}/;
// The plural categories of Intl.PluralRules, which are the suffixes of a
// plural text's sibling keys (items_one, items_other).
export const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];

// The function t of one page in one language. `where` names the page in a
// message; `fallback(key)` is told of each text a draft language takes from
// English; `read(key)` of each text the page reads (the check finds a text
// no page reads so).
export function makeT({ texts, locale, english, namespaces = [], where, fallback = () => {}, read = () => {} }) {
  const allowed = new Set([...ALWAYS, ...namespaces]);
  const numbers = new Intl.NumberFormat(locale.intl);
  const plurals = new Intl.PluralRules(locale.intl);
  const find = (key) => {
    const [ns, ...path] = String(key).split('.');
    if (!allowed.has(ns) || !path.length) return { ns, value: undefined, allowed: allowed.has(ns) };
    let value = lookup(texts.namespace(locale, ns), path);
    if (value === undefined && locale.status === 'draft') {
      value = lookup(texts.namespace(english, ns), path);
      if (value !== undefined) fallback(key);
    }
    return { ns, value, allowed: true };
  };
  const get = (key) => {
    const { ns, value, allowed: ok } = find(key);
    if (!ok) throw new Error(`${where} asks for the text "${key}", but does not name the namespace "${ns}" (site/i18n/<tag>/${ns}.json) in its namespaces`);
    if (value === undefined) throw new Error(`Missing text "${key}" in ${locale.tag} (site/i18n/${locale.tag}/${ns}.json), for ${where}`);
    read(String(key));
    return value;
  };
  // A blank's value as text: a number as the language writes it.
  const value = (vars, name, blank, key) => {
    if (!vars || !Object.hasOwn(vars, name)) throw new Error(`The text "${key}" in ${locale.tag} has the blank ${blank}, which ${where} does not fill`);
    const filled = vars[name];
    return typeof filled === 'number' ? numbers.format(filled) : String(filled);
  };
  const fill = (text, vars, key) => text.replace(/\{([A-Za-z0-9_]+)\}/g, (blank, name) => value(vars, name, blank, key));
  const string = (key) => {
    const found = get(key);
    if (typeof found !== 'string') throw new Error(`The text "${key}" in ${locale.tag} is not a string${found && typeof found === 'object' && !Array.isArray(found) ? ': a text is a string, and plural forms are sibling keys (key_one, key_other), read with t.n' : ''}`);
    return found;
  };
  // The plural form of a text for a count: the sibling key of its category
  // (key_one, key_few ...), else key_other.
  const pluralKey = (key, count) => {
    const own = `${key}_${plurals.select(count)}`;
    if (find(own).value !== undefined) return own;
    if (find(`${key}_other`).value !== undefined) return `${key}_other`;
    throw new Error(`Missing text "${key}_other" in ${locale.tag}: a plural text is sibling keys, ${key}_one, ${key}_other and the other forms of the language, for ${where}`);
  };
  const plain = (text, key) => {
    if (LINK.test(text)) {
      LINK.lastIndex = 0;
      throw new Error(`The text "${key}" in ${locale.tag} holds a marked link: ${where} reads it with t.html (or t.rich)`);
    }
    return text;
  };

  const t = (key, vars) => plain(fill(string(key), vars, key), key);
  t.has = (key) => find(key).value !== undefined || find(`${key}_other`).value !== undefined;
  // A list of texts, for a key that holds an array of strings: each filled
  // and refused as t() fills and refuses one.
  t.list = (key, vars) => {
    const items = get(key);
    if (!Array.isArray(items) || !items.every((item) => typeof item === 'string')) throw new Error(`The text "${key}" in ${locale.tag} is not a list of texts`);
    return items.map((item) => plain(fill(item, vars, key), key));
  };
  // A plural text: the form for `count`, with {count} filled.
  t.n = (key, count, vars = {}) => {
    const form = pluralKey(key, count);
    return plain(fill(string(form), { count, ...vars }, form), form);
  };
  // A text as markup. parts: blanks that hold markup (nt(), code, a mark, a
  // link made by the page) or a plain string, which is escaped. links: the
  // address of each marked link; one to another host gets
  // rel="external noopener noreferrer". vars: blanks filled as text. count:
  // the text is plural and this is its count ({count} is filled). wrap: a
  // function given each run of the text between the parts, which returns
  // the markup it stands in.
  t.html = (key, { parts = {}, links = {}, vars = {}, count, wrap } = {}) => {
    const textKey = count === undefined ? key : pluralKey(key, count);
    const text = string(textKey);
    const filled = count === undefined ? vars : { count, ...vars };
    const run = (segment) => {
      const pieces = segment.split(BLANK);
      let out = '';
      let words = '';
      const flush = () => {
        if (words) out += wrap ? String(html`${wrap(words)}`) : esc(words);
        words = '';
      };
      pieces.forEach((piece, i) => {
        if (i % 2 === 0) words += piece;
        else if (Object.hasOwn(parts, piece)) {
          flush();
          out += String(html`${parts[piece]}`);
        } else words += value(filled, piece, `{${piece}}`, textKey);
      });
      flush();
      return out;
    };
    let out = '';
    let at = 0;
    for (const match of text.matchAll(LINK)) {
      out += run(text.slice(at, match.index));
      const href = links[match[2]];
      if (typeof href !== 'string') throw new Error(`The text "${textKey}" in ${locale.tag} links to "${match[2]}", which ${where} does not give`);
      safeHref(href, `The text "${textKey}" in ${locale.tag}, on ${where},`);
      const external = /^https:/i.test(href) ? ' rel="external noopener noreferrer"' : '';
      out += `<a href="${esc(href)}"${external}>${run(match[1])}</a>`;
      at = match.index + match[0].length;
    }
    out += run(text.slice(at));
    return raw(out);
  };
  // A text with marked links and no parts: t.html with links and vars.
  t.rich = (key, { links = {}, vars } = {}) => t.html(key, { links, vars });
  return t;
}
