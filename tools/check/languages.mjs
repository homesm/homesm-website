// The languages of a built site, the list of languages on a page, and the
// texts of a page, which all come from site/i18n.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { readLocales } from '../lib/texts.mjs';
import { fail, step, tagsOf, textsOf, readJsonFile, RULES, proves } from './common.mjs';
import { checkPages } from './pages.mjs';

// The languages of a built site: every page module that is localized exists
// in every live language; html lang and dir are the page's language; and a
// localized page names all its languages and x-default, each of which names
// it back. A page in one language only names none.
export const languageProblems = (site, { live, modules, origin }) => {
  const found = [];
  const english = live.find((locale) => locale.tag === 'en');
  const segments = live.filter((locale) => locale !== english).map((locale) => ({ locale, prefix: `/${locale.tag.toLowerCase()}/` }));
  const languageOf = (url) => segments.find(({ prefix }) => url.startsWith(prefix))?.locale ?? english;
  const addressIn = (locale, path) => (locale === english ? path : `/${locale.tag.toLowerCase()}${path}`);
  const localized = modules.filter((module) => module.localized).map((module) => module.path);
  const alternatesOf = (url) =>
    tagsOf(site.pages.get(url) ?? '')
      .filter((tag) => tag.name === 'link' && tag.attrs.rel === 'alternate')
      .map((tag) => `${tag.attrs.hreflang} ${tag.attrs.href}`)
      .sort();
  for (const path of localized) for (const locale of live) if (!site.pages.has(addressIn(locale, path))) found.push(`${addressIn(locale, path)}: the page ${path} is missing in ${locale.tag}`);
  for (const [url, html] of site.pages) {
    const locale = languageOf(url);
    const root = tagsOf(html).find((tag) => tag.name === 'html');
    if (root?.attrs.lang !== locale.tag || root?.attrs.dir !== locale.dir) found.push(`${url}: <html lang="${root?.attrs.lang}" dir="${root?.attrs.dir}">, expected lang="${locale.tag}" dir="${locale.dir}"`);
    const path = locale === english ? url : url.slice(`/${locale.tag.toLowerCase()}`.length);
    const has = alternatesOf(url);
    if (!localized.includes(path) || live.length < 2) {
      if (has.length) found.push(`${url}: hreflang links on a page in one language`);
      continue;
    }
    const expected = [...live.map((other) => `${other.tag} ${origin}${addressIn(other, path)}`), `x-default ${origin}${path}`].sort();
    if (JSON.stringify(has) !== JSON.stringify(expected)) found.push(`${url}: the hreflang links are ${has.join(', ') || 'none'}, expected ${expected.join(', ')}`);
    for (const other of live) {
      const there = addressIn(other, path);
      if (there !== url && site.pages.has(there) && !alternatesOf(there).includes(`${locale.tag} ${origin}${url}`)) found.push(`${there} does not name ${url} back as ${locale.tag}`);
    }
  }
  return found;
};

// A page of the pseudo-language en-XA holds no text that did not come from
// the texts: no run of three plain letters outside translate="no" and code.
// A text that no element marks (the title, the description, the Open Graph
// texts, a data-* text a script shows) may hold the names of the glossary of
// site/i18n/context.json, which are never translated, and the blanks a
// script fills ({count}).
export const GLOSSARY = readJsonFile(join(root, 'site', 'i18n', 'context.json')).glossary ?? [];
const withoutNames = (text, names) => names.reduce((rest, name) => rest.split(name).join(' '), text).replace(/\{[A-Za-z0-9_]+\}/g, ' ');
export const hardCodedProblems = (html, url, names = GLOSSARY) =>
  textsOf(html)
    .filter(({ text, kept, unmarked }) => !kept && /[A-Za-z]{3}/.test(unmarked ? withoutNames(text, names) : text))
    .map(({ text, where }) => `${url}: "${text.length > 70 ? `${text.slice(0, 69)}…` : text}" (${where}) is not from site/i18n, or a name not marked translate="no"`);

// The list of languages is written once on a page, however many languages
// are live: in its body each live language's link (an <a hreflang>) once, in
// the alphabetical order of the languages' names in English, and none while
// only one language is live.
export const languageListProblems = (html, url, live) => {
  const counts = new Map();
  for (const tag of tagsOf(html.slice(Math.max(0, html.search(/<body\b/i))))) if (tag.name === 'a' && tag.attrs.hreflang) counts.set(tag.attrs.hreflang, (counts.get(tag.attrs.hreflang) ?? 0) + 1);
  if (live.length < 2) return counts.size ? [`${url}: a list of languages while only one is live`] : [];
  const problems = live.filter((locale) => counts.get(locale.tag) !== 1).map((locale) => `${url}: the link to ${locale.tag} is in the page ${counts.get(locale.tag) ?? 0} times, not once`);
  const order = [...counts.keys()].filter((tag) => live.some((locale) => locale.tag === tag));
  const sorted = [...live].sort((a, b) => a.english.localeCompare(b.english, 'en')).map((locale) => locale.tag);
  if (!problems.length && order.join() !== sorted.join()) problems.push(`${url}: the list of languages is not in the order of their names in English (${order.join(', ')})`);
  return problems;
};

// The texts of a language folder as one map, key to value: each file
// <namespace>.json, its nested keys joined with dots ("home.hero.title"). A
// list of texts is one value.
export const flatTexts = (dir) => {
  const out = new Map();
  const add = (value, key) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) for (const [name, inner] of Object.entries(value)) add(inner, `${key}.${name}`);
    else out.set(key, value);
  };
  if (!existsSync(dir)) return out;
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json')).sort()) add(readJsonFile(join(dir, file)), file.slice(0, -'.json'.length));
  return out;
};

// A plural text's sibling keys (requirements 7, docs/languages.md): items_one,
// items_other, and items_zero, _two, _few, _many where a language has them.
export const PLURAL_KEY = /^(.+)_(zero|one|two|few|many|other)$/;
const blanksOf = (text) => [...new Set([...text.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((m) => m[1]))].sort();
const linksOf = (text) => [...new Set([...text.matchAll(/\[[^\]]+\]\(([A-Za-z0-9_-]+)\)/g)].map((m) => m[1]))].sort();
const named = (names) => (names.length ? names.join(', ') : 'none');

// A language's texts beside English's (`english` and `texts` are flatTexts
// maps; `locale` is { tag, intl, status }): the same keys; in each text the
// same named blanks and the same names of marked links; every plural form of
// the language's categories (Intl.PluralRules), each with the blanks of
// English's _other, though a form other than _other may leave out {count}
// ("one room"); a list as long as English's, item by item the same. A key
// the language lacks, a plural form it lacks, and a key or form English
// does not have fail, whatever the language's status in locales.json: a
// language that has texts has every line of English's.
export const textsProblems = ({ english, texts, locale }) => {
  const problems = [];
  const lacks = (message) => problems.push(message);
  const where = `site/i18n/${locale.tag}`;
  const categories = new Intl.PluralRules(locale.intl ?? locale.tag).resolvedOptions().pluralCategories;
  const groups = new Set([...english.keys()].flatMap((key) => (PLURAL_KEY.exec(key)?.[2] === 'other' ? [PLURAL_KEY.exec(key)[1]] : [])));
  const groupOf = (key) => {
    const m = PLURAL_KEY.exec(key);
    return m && groups.has(m[1]) ? { base: m[1], category: m[2] } : null;
  };
  // One text beside English's: its blanks and its links.
  const sameText = (key, text, model, { countOptional = false } = {}) => {
    if (typeof text !== 'string') return problems.push(`${where}: "${key}" is not a text${Array.isArray(text) ? ' but a list' : ''}, as English's is`);
    const want = blanksOf(model).filter((name) => !(countOptional && name === 'count' && !text.includes('{count}')));
    if (named(blanksOf(text)) !== named(want)) problems.push(`${where}: "${key}" has the blanks ${named(blanksOf(text))}, where English has ${named(want)}`);
    if (named(linksOf(text)) !== named(linksOf(model))) problems.push(`${where}: "${key}" has the marked links ${named(linksOf(text))}, where English has ${named(linksOf(model))}`);
  };
  const same = (key, value, model, options) => {
    if (!Array.isArray(model)) return sameText(key, value, model, options);
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) return problems.push(`${where}: "${key}" is not a list of texts, as English's is`);
    if (value.length !== model.length) problems.push(`${where}: "${key}" is a list of ${value.length}, where English's has ${model.length}`);
    value.forEach((item, i) => i < model.length && sameText(`${key}[${i}]`, item, model[i]));
  };
  for (const [key, model] of english) {
    if (groupOf(key)) continue;
    if (!texts.has(key)) lacks(`${where}: "${key}" is missing`);
    else same(key, texts.get(key), model);
  }
  for (const base of groups) {
    for (const category of categories) {
      const key = `${base}_${category}`;
      if (!texts.has(key)) lacks(`${where}: "${key}" is missing: the plural forms of ${locale.tag} are ${categories.join(', ')}`);
      else same(key, texts.get(key), english.get(`${base}_other`), { countOptional: category !== 'other' });
    }
  }
  for (const key of texts.keys()) {
    const group = groupOf(key);
    if (group && !categories.includes(group.category)) lacks(`${where}: "${key}" is a plural form ${locale.tag} does not have (its forms are ${categories.join(', ')})`);
    else if (!group && !english.has(key)) lacks(`${where}: "${key}" is not a text of English`);
  }
  return problems;
};

// The folders of site/i18n beside the languages of locales.json: a folder is
// the texts of a language of the list, and every language of the list but
// English has its folder, whatever its status: a language is never listed
// without its translation. `folders` are the folder names, `locales` the list.
export const foldersProblems = ({ folders, locales }) => {
  const tags = new Set(locales.map((locale) => locale.tag));
  return [
    ...folders.filter((name) => !tags.has(name)).map((name) => `site/i18n/${name}/ is not a language of locales.json`),
    ...locales.filter((locale) => locale.tag !== 'en' && !folders.includes(locale.tag)).map((locale) => `site/i18n/${locale.tag}/ is missing: ${locale.tag} is in locales.json (${locale.status}) and has no translation; translate every text of site/i18n/en/ (docs/languages.md, "Keeping languages in line")`),
  ];
};

// The lock of a language: site/i18n/<tag>.lock.json says, for each text of
// English, a short hash of the English the translation was made from and
// confirmed in line with (`node tools/i18n-sync.mjs stamp <tag>`). English
// edited since fails the language until it is translated again and stamped.
export const hashOf = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 8);
export const lockPath = (i18n, tag) => join(i18n, `${tag}.lock.json`);
export const lockOf = (english) => Object.fromEntries([...english].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, value]) => [key, hashOf(value)]));

// A language's texts beside its lock (`lock` is the parsed lock, or null) and
// English's: a text of English edited since its translation was stamped, a
// text the lock does not know, and a lock line for a text English no longer
// has. A text the language lacks is for textsProblems; a plural text counts
// as present when any of its forms is.
export const staleProblems = ({ english, texts, lock, tag }) => {
  const where = `site/i18n/${tag}.lock.json`;
  const fix = `translate it, then run: node tools/i18n-sync.mjs stamp ${tag}`;
  if (!lock || typeof lock !== 'object' || Array.isArray(lock)) return [`${where} is missing: ${tag} has texts but no lock; once every text is translated from the English as it is, run: node tools/i18n-sync.mjs stamp ${tag}`];
  const found = [];
  for (const [key, value] of english) {
    const plural = PLURAL_KEY.exec(key);
    const present = texts.has(key) || (plural && [...texts.keys()].some((name) => name.startsWith(`${plural[1]}_`)));
    if (!present) continue;
    if (!(key in lock)) found.push(`${tag}: "${key}" is not in ${where}: ${fix}`);
    else if (lock[key] !== hashOf(value)) found.push(`${tag}: "${key}" was edited in English since it was translated: ${fix}`);
  }
  for (const key of Object.keys(lock)) if (!english.has(key)) found.push(`${where}: "${key}" is not a text of English any more: run: node tools/i18n-sync.mjs stamp ${tag}`);
  return found;
};

// site/i18n/context.json names only texts of English: a key, one of a plural
// text's forms, or the plural text itself (its key without _one, _other).
export const contextProblems = (context, english) => {
  const plurals = new Set([...english.keys()].flatMap((key) => (PLURAL_KEY.exec(key) ? [PLURAL_KEY.exec(key)[1]] : [])));
  const notes = context?.notes;
  if (!notes || typeof notes !== 'object' || Array.isArray(notes)) return ['site/i18n/context.json: "notes" is an object of a text\'s key to its note'];
  const glossary = context.glossary;
  const names = Array.isArray(glossary) && glossary.length && glossary.every((name) => typeof name === 'string' && /^[A-Za-z][A-Za-z0-9 -]*$/.test(name)) ? [] : ['site/i18n/context.json: "glossary" is a list of the names never translated, such as "HomeSM"'];
  return [...names, ...Object.entries(notes).flatMap(([key, note]) => [
    ...(english.has(key) || plurals.has(key) ? [] : [`site/i18n/context.json: a note for "${key}", which is not a text of English`]),
    ...(typeof note === 'string' && note.trim() ? [] : [`site/i18n/context.json: the note for "${key}" is not a text`]),
  ])];
};

// 5. The languages: complete, named in each other's head, and every text of
// a page from site/i18n, proven on the pseudo-languages.
export const languages = step('the languages: every page in every live language, lang and dir, hreflang complete and named back, the list of languages once on a page, no text outside site/i18n (en-XA)', ({ site, builtWith, liveOf, modules }) => {
  const live = liveOf(false);
  for (const problem of languageProblems(site, { live, modules, origin: RULES.origin })) fail(problem);
  const pseudo = builtWith('pseudo', { pseudo: true });
  const pseudoLive = liveOf(true);
  checkPages(pseudo, (message) => fail(`with the pseudo-languages: ${message}`));
  for (const problem of languageProblems(pseudo, { live: pseudoLive, modules, origin: RULES.origin })) fail(`with the pseudo-languages: ${problem}`);
  const localized = modules.filter((module) => module.localized).map((module) => `/en-xa${module.path}`);
  for (const url of localized) for (const problem of hardCodedProblems(pseudo.pages.get(url) ?? '', url)) fail(problem);
  // The list of languages, once on every page, in both builds.
  for (const [url, html] of site.pages) for (const problem of languageListProblems(html, url, live)) fail(problem);
  for (const [url, html] of pseudo.pages) for (const problem of languageListProblems(html, url, pseudoLive)) fail(`with the pseudo-languages: ${problem}`);
  // The rules must be able to fail.
  const altered = (changes) => ({ ...pseudo, pages: new Map([...pseudo.pages, ...Object.entries(changes)].filter(([url]) => changes[url] !== null)) });
  const ar = pseudo.pages.get('/ar-xb/') ?? '';
  const en = pseudo.pages.get('/') ?? '';
  const xa = pseudo.pages.get('/en-xa/') ?? '';
  const languageCases = proves(
    (input) => languageProblems(input, { live: pseudoLive, modules, origin: RULES.origin }),
    'the languages',
    [
      [altered({ '/ar-xb/': null }), '/ar-xb/: the page / is missing in ar-XB'],
      [altered({ '/ar-xb/': ar.replace('dir="rtl"', 'dir="ltr"') }), '/ar-xb/: <html lang="ar-XB" dir="ltr">'],
      [altered({ '/en-xa/': xa.replace('lang="en-XA"', 'lang="en"') }), 'expected lang="en-XA"'],
      [altered({ '/': en.replace(/<link rel="alternate" hreflang="x-default"[^>]*>\n?/, '') }), '/: the hreflang links are'],
      [altered({ '/': en.replace(/<link rel="alternate" hreflang="ar-XB"[^>]*>\n?/, '') }), '/: the hreflang links are'],
      [altered({ '/ar-xb/': ar.replace(`hreflang="en-XA" href="${RULES.origin}/en-xa/"`, `hreflang="en-XA" href="${RULES.origin}/en-xa/about/"`) }), '/ar-xb/ does not name /en-xa/ back as en-XA'],
      [altered({ '/docs/': (pseudo.pages.get('/docs/') ?? '').replace('<meta property="og:type"', `<link rel="alternate" hreflang="en" href="${RULES.origin}/docs/">\n<meta property="og:type"`) }), '/docs/: hreflang links on a page in one language'],
    ],
  );
  const textCases = proves(
    ([html, url]) => hardCodedProblems(html, url),
    'a text outside site/i18n',
    [
      [[xa.replace('</main>', '<p>A sentence written into the page.</p></main>'), '/en-xa/'], '"A sentence written into the page." (text)'],
      [[xa.replace('</main>', '<p>Ţĥîš îš ABC</p></main>'), '/en-xa/'], '"Ţĥîš îš ABC" (text)'],
      [[xa.replace('</footer>', '<p>Footer words</p></footer>'), '/en-xa/'], '"Footer words"'],
      [[xa.replace('</main>', '<img src="/x.png" alt="A picture"></main>'), '/en-xa/'], '"A picture" (alt of <img>)'],
      [[xa.replace('</main>', '<button aria-label="Close">x</button></main>'), '/en-xa/'], '"Close" (aria-label of <button>)'],
      [[xa.replace(/<title>[^<]*<\/title>/, '<title>Everything HomeSM does, written into the page</title>'), '/en-xa/'], '"Everything HomeSM does, written into the page" (the title)'],
      [[xa.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="A whole home in 50 MB">'), '/en-xa/'], '(the description)'],
      [[xa.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="HomeSM, the lean one">'), '/en-xa/'], '(og:title)'],
      [[xa.replace('</head>', '<meta property="og:image:alt" content="The app on a phone">\n</head>'), '/en-xa/'], '(og:image:alt)'],
      [[xa.replace('</main>', '<button data-copy data-copied="Copied to your clipboard" data-failed="Ţĥîš">x</button></main>'), '/en-xa/'], '"Copied to your clipboard" (data-copied of <button>)'],
      [[xa.replace('</main>', '<span translate="no" data-failed="Not copied">x</span></main>'), '/en-xa/'], '"Not copied" (data-failed of <span>)'],
      [[xa.replace('</main>', '<p data-demo-title data-demo-wait="One moment, please"></p></main>'), '/en-xa/'], '(data-demo-wait of <p>)'],
    ],
    [
      [[xa.replace('</main>', '<p><span translate="no">HomeSM</span> <code>npm ci</code> <kbd>Ctrl</kbd> <pre>sh tools/check.sh</pre> 12 MB</p><p translate="no">Milk-V <b>Duo S</b></p></main>'), '/en-xa/'], 'names, code and figures'],
      [[xa.replace(/<title>[^<]*<\/title>/, '<title>ÐöŵñļöàðHomeSM · HomeSM Remote Link · Z-Wave</title>'), '/en-xa/'], 'names of the glossary in the title'],
    ],
  );
  const menu = /<div id="lang-menu"[\s\S]*?<\/div>\n/.exec(en)?.[0] ?? '';
  if (!menu) fail('/: no list of languages (#lang-menu) with the pseudo-languages');
  const listCases = proves(
    ([html, url, languages]) => languageListProblems(html, url, languages),
    'the list of languages',
    [
      [[en.replace('</footer>', `${menu}</footer>`), '/', pseudoLive], '/: the link to en is in the page 2 times, not once'],
      [[en.replace(/<li><a href="\/ar-xb\/"[^\n]*\n/, ''), '/', pseudoLive], '/: the link to ar-XB is in the page 0 times'],
      [[(() => {
        const arXb = /<li><a href="\/ar-xb\/"[^\n]*\n/.exec(en)?.[0] ?? '';
        return en.replace(arXb, '').replace('<li><a href="/" hreflang="en"', `${arXb}<li><a href="/" hreflang="en"`);
      })(), '/', pseudoLive], '/: the list of languages is not in the order of their names in English'],
      // English alone: a list of languages while one language is live, however
      // many the site has live.
      [[en, '/', [pseudoLive[0]]], '/: a list of languages while only one is live'],
    ],
    [
      [[en, '/', pseudoLive], 'the first page with the pseudo-languages'],
      [[site.pages.get('/') ?? '', '/', live], 'the first page as built'],
    ],
  );
  return `${pseudoLive.length} languages with the pseudo-languages, ${localized.length} pages of en-XA read; ${languageCases + textCases + listCases} test cases`;
});

// 5b. The texts of every live and draft language beside English's, and the
// notes for translators.
export const texts = step('the texts: every language of locales.json has its texts in site/i18n, every line of English and in line with the English as it is now (its lock), and in each its blanks and marked links, every plural form of its own and lists as long; every folder is a language of locales.json; context.json notes only texts of English', () => {
  const i18n = join(root, 'site', 'i18n');
  const english = flatTexts(join(i18n, 'en'));
  const locales = readLocales(i18n).all;
  const folders = readdirSync(i18n, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  for (const problem of foldersProblems({ folders, locales })) fail(problem);
  const others = locales.filter((locale) => locale.tag !== 'en' && folders.includes(locale.tag));
  const said = [];
  for (const locale of others) {
    const texts = flatTexts(join(i18n, locale.tag));
    const lockFile = lockPath(i18n, locale.tag);
    const found = [...textsProblems({ english, texts, locale }), ...staleProblems({ english, texts, lock: existsSync(lockFile) ? readJsonFile(lockFile) : null, tag: locale.tag })];
    for (const problem of found) fail(problem);
    said.push(`${locale.tag} (${locale.status}, ${found.length ? `${found.length} problem${found.length === 1 ? '' : 's'}` : 'in line'})`);
  }
  for (const name of readdirSync(i18n).filter((file) => file.endsWith('.lock.json') && !locales.some((locale) => locale.tag !== 'en' && file === `${locale.tag}.lock.json`))) fail(`site/i18n/${name} is the lock of no language of locales.json`);
  for (const problem of contextProblems(readJsonFile(join(i18n, 'context.json')), english)) fail(problem);

  // The rules must be able to fail: a small English, and a Polish (one, few,
  // many, other) and an Arabic (all six forms) that keep to it.
  const en = new Map([
    ['home.note', 'Measured on {board} with {devices} devices: [the notes](notes).'],
    ['home.links', 'Read [the API](api) and [MCP](mcp).'],
    ['demo.rooms_one', '{count} room'],
    ['demo.rooms_other', '{count} rooms'],
    ['facts.steps', ['Run it.', 'Open {address}.']],
  ]);
  const pl = new Map([
    ['home.note', 'Zmierzone na {board} z {devices} urządzeniami: [uwagi](notes).'],
    ['home.links', 'Zobacz [MCP](mcp) i [API](api).'],
    ['demo.rooms_one', 'jeden pokój'],
    ['demo.rooms_few', '{count} pokoje'],
    ['demo.rooms_many', '{count} pokoi'],
    ['demo.rooms_other', '{count} pokoju'],
    ['facts.steps', ['Uruchom.', 'Otwórz {address}.']],
  ]);
  const without = (keys, base = pl) => new Map([...base].filter(([name]) => !keys.includes(name)));
  const changed = (changes, base = pl) => new Map([...base, ...Object.entries(changes)]);
  const ar = changed(Object.fromEntries(['zero', 'one', 'two', 'few', 'many', 'other'].map((category) => [`demo.rooms_${category}`, '{count} غرفة'])));
  const PL = { tag: 'pl', status: 'live' };
  const DRAFT = { tag: 'pl', status: 'draft' };
  const run = ({ texts: given, locale = PL, model = en }) => textsProblems({ english: model, texts: given, locale });
  const cases = proves(
    run,
    'a language beside English',
    [
      [{ texts: without(['home.note']) }, 'site/i18n/pl: "home.note" is missing'],
      [{ texts: changed({ 'home.note': 'Zmierzone na {board}: [uwagi](notes).' }) }, '"home.note" has the blanks board, where English has board, devices'],
      [{ texts: changed({ 'home.note': 'Zmierzone na {board} z {devices} {count}: [uwagi](notes).' }) }, '"home.note" has the blanks board, count, devices'],
      [{ texts: changed({ 'home.links': 'Zobacz [API](api) i MCP.' }) }, '"home.links" has the marked links api, where English has api, mcp'],
      [{ texts: changed({ 'home.links': 'Zobacz [API](api) i [MCP](docs).' }) }, '"home.links" has the marked links api, docs'],
      [{ texts: without(['demo.rooms_few']) }, '"demo.rooms_few" is missing: the plural forms of pl are one, few, many, other'],
      [{ texts: without(['demo.rooms_few', 'demo.rooms_many']) }, '"demo.rooms_many" is missing'],
      [{ texts: changed({ 'demo.rooms_two': '{count} pokoje' }) }, '"demo.rooms_two" is a plural form pl does not have'],
      [{ texts: changed({ 'demo.rooms_other': 'pokoje' }) }, '"demo.rooms_other" has the blanks none, where English has count'],
      [{ texts: changed({ 'facts.steps': ['Uruchom.'] }) }, '"facts.steps" is a list of 1, where English\'s has 2'],
      [{ texts: changed({ 'facts.steps': ['Uruchom.', 'Otwórz adres.'] }) }, '"facts.steps[1]" has the blanks none, where English has address'],
      [{ texts: changed({ 'facts.steps': 'Uruchom.' }) }, '"facts.steps" is not a list of texts'],
      [{ texts: changed({ 'home.note': ['Zmierzone.'] }) }, '"home.note" is not a text but a list'],
      [{ texts: changed({ 'home.extra': 'Więcej.' }) }, '"home.extra" is not a text of English'],
      [{ texts: changed({ 'home.links': 'Zobacz [API](api).' }), locale: DRAFT }, '"home.links" has the marked links api, where'],
      [{ texts: without(['home.note']), locale: DRAFT }, 'site/i18n/pl: "home.note" is missing'],
      [{ texts: without(['demo.rooms_few']), locale: DRAFT }, '"demo.rooms_few" is missing: the plural forms of pl are one, few, many, other'],
      [{ texts: without(['facts.steps']), locale: { tag: 'pl', status: 'planned' } }, 'site/i18n/pl: "facts.steps" is missing'],
      [{ texts: changed({ 'home.extra': 'Więcej.' }), locale: DRAFT }, '"home.extra" is not a text of English'],
      [{ model: english, texts: english }, 'site/i18n/pl: "home.unique.drawing.buildingTag_few" is missing'],
    ],
    [
      [{ texts: pl }, 'a Polish that keeps to English, its form one without {count}'],
      [{ texts: ar, locale: { tag: 'ar', status: 'live' } }, 'an Arabic with all six forms'],
      [{ texts: pl, locale: DRAFT }, 'a draft with every line'],
      [{ texts: pl, locale: { tag: 'pl', status: 'planned' } }, 'a planned language with every line'],
      [{ model: english, texts: english, locale: { tag: 'de', status: 'live' } }, 'English\'s texts as a German not yet translated'],
    ],
  );
  const LOCALES = [{ tag: 'en', status: 'live' }, { tag: 'de', status: 'draft' }, { tag: 'uk', status: 'planned' }];
  const folderCases = proves(
    foldersProblems,
    'the folders of site/i18n',
    [
      [{ folders: ['en', 'de', 'xx'], locales: LOCALES }, 'site/i18n/xx/ is not a language of locales.json'],
      [{ folders: ['en', 'de', 'ua'], locales: LOCALES }, 'site/i18n/ua/ is not a language of locales.json'],
      [{ folders: ['en'], locales: LOCALES }, 'site/i18n/de/ is missing: de is in locales.json (draft)'],
      [{ folders: ['en', 'de'], locales: LOCALES }, 'site/i18n/uk/ is missing: uk is in locales.json (planned)'],
    ],
    [
      [{ folders: ['en', 'de', 'uk'], locales: LOCALES }, 'every language of the list has its texts'],
    ],
  );
  // The lock: English edited, added or removed after a translation was stamped.
  const LE = new Map([['home.title', 'A home'], ['home.items_one', '{count} item'], ['home.items_other', '{count} items'], ['facts.steps', ['Run it.']]]);
  const LT = new Map([['home.title', 'Ein Zuhause'], ['home.items_one', '{count} Ding'], ['home.items_other', '{count} Dinge'], ['facts.steps', ['Starte es.']]]);
  const LL = lockOf(LE);
  const lockCases = proves(
    ({ english: model = LE, texts: given = LT, lock }) => staleProblems({ english: model, texts: given, lock, tag: 'de' }),
    'the lock of a language',
    [
      [{ lock: null }, 'site/i18n/de.lock.json is missing'],
      [{ lock: LL, english: new Map([...LE, ['home.title', 'A smart home']]) }, '"home.title" was edited in English since it was translated'],
      [{ lock: LL, english: new Map([...LE, ['home.items_other', '{count} things']]) }, '"home.items_other" was edited in English'],
      [{ lock: LL, english: new Map([...LE, ['facts.steps', ['Run it.', 'Open it.']]]) }, '"facts.steps" was edited in English'],
      [{ lock: LL, english: new Map([...LE, ['home.more', 'More.']]), texts: new Map([...LT, ['home.more', 'Mehr.']]) }, '"home.more" is not in site/i18n/de.lock.json'],
      [{ lock: { ...LL, 'home.gone': 'abcd1234' } }, '"home.gone" is not a text of English any more'],
    ],
    [
      [{ lock: LL }, 'a translation stamped from the English as it is'],
      [{ lock: LL, texts: new Map([...LT].filter(([key]) => key !== 'home.title')) }, 'a missing text, which the texts rule reports'],
      [{ lock: LL, texts: new Map([...LT].filter(([key]) => !key.startsWith('home.items_')).concat([['home.items_few', '{count} Dinge']])) }, 'a plural text that has a form of the language'],
    ],
  );
  const contextCases = proves(
    (notes) => contextProblems(notes, english),
    'the notes for translators',
    [
      [{ notes: { 'home.gone': 'A text that was removed.' } }, 'a note for "home.gone", which is not a text of English'],
      [{ notes: { 'home.unique.drawing.buildingTag_few': 'A form English does not have.' } }, 'a note for "home.unique.drawing.buildingTag_few"'],
      [{ notes: { 'common.site.title': '' } }, 'the note for "common.site.title" is not a text'],
      [{}, '"notes" is an object'],
      [{ notes: {} }, '"glossary" is a list of the names never translated'],
      [{ glossary: ['HomeSM', 3], notes: {} }, '"glossary" is a list'],
    ],
    [[{ glossary: ['HomeSM', 'Z-Wave'], notes: { 'common.site.title': 'The title.', 'home.unique.drawing.buildingTag': 'The count.', 'home.unique.drawing.buildingTag_one': 'One.' } }, 'notes on a text, a plural text and one of its forms']],
  );
  return `${others.length ? said.join(', ') : 'no language but English has texts yet'}; ${english.size} texts of English; ${cases + folderCases + lockCases + contextCases} test cases`;
});
