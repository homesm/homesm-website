// What every part of the check shares: the robots words, the preview gate,
// the list of problems and the steps, the readers of a built page, the
// rules of what a page may link to, and the test pages each rule is first
// run on (proves).

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { DEMO_URL, docsFolder, isOwnError, isServiceHost, root } from '../build.mjs';
import { demoSettings } from '../lib/demo.mjs';

// What every page and every response must say to search engines and crawlers
// while the site is closed to them, and the one text of robots.txt then: the
// group for every crawler and the group for the AI-training token. With
// index open, the pages say "index, follow" and robots.txt is the open text,
// which still forbids the AI-training token. They are written out here on
// purpose: a change to headers.json, to site/robots.txt or to the build that
// weakens them fails this check.
export const ROBOTS = 'noindex, nofollow, noarchive, nosnippet, noimageindex';
export const ROBOTS_OPEN = 'index, follow';
export const ROBOTS_TXT = 'User-agent: *\nDisallow: /\n\nUser-agent: __usage_ai-training\nDisallow: /\n';
export const ROBOTS_TXT_OPEN = (origin) => `User-agent: *\nAllow: /\n\nUser-agent: __usage_ai-training\nDisallow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
// What the preview gate never asks a name and password for, and the one page
// that runs a script of its own. Written out here for the same reason: a
// change to edge.json that puts more outside the gate, or less, fails this check.
export const OUTSIDE_GATE = [{ path: '/robots.txt' }, { prefix: '/signed-in/' }];
export const SIGNED_IN = '/signed-in/';

// The service's names in a text: every host under the brand domain is one the
// service has; no page gives an e-mail address under the brand domain or the
// homes' domain; and the homes' domain is never an address by itself, only a
// home's name under it is.
export const namesProblems = (text) => [
  ...[...text.matchAll(/(?<![a-z0-9.@-])((?:[a-z0-9-]+\.)+)home-sm\.com\b/gi)]
    .filter((match) => !isServiceHost(match[1].slice(0, -1)))
    .map((match) => `${match[0]}, a host the service does not have`),
  ...[...text.matchAll(/[a-z0-9._%+-]+@(?:[a-z0-9-]+\.)*(?:my)?home-sm\.com\b/gi)]
    .map((match) => `${match[0]}, an e-mail address: the site gives none`),
  ...[...text.matchAll(/:\/\/myhome-sm\.com\b|(?<![a-z0-9.-])myhome-sm\.com(?=\/)/gi)].map((match) => `${match[0]}, the homes' domain as an address of its own`),
];
// The version of HomeSM whose release notes must be on the site: the one a
// release of the HomeSM tree the site is built with carries, which is what
// its Cargo.toml names (the infrastructure's release script reads it so).
// The documents are HomeSM's, or the public stand-in of tests/fixture/docs
// when they are not here (docsFolder): then a link into /docs/ is held to the
// pages the stand-in has only where it has them, and the stand-in names no
// version of HomeSM.
export const DOCS = docsFolder(process.env);
export const docsDir = DOCS.dir;
export const cargoFile = join(docsDir, '..', 'Cargo.toml');
export const homesmVersion =
  process.env.HOMESM_VERSION || (existsSync(cargoFile) ? (/^version = "(.*)"/m.exec(readFileSync(cargoFile, 'utf8'))?.[1] ?? '') : '');

export const dist = join(root, 'dist');
export const problems = [];
export const fail = (message) => problems.push(message);

// A step of the check: its title and what it runs. tools/check.mjs runs
// them in order and says of each whether it found a problem.
export const step = (title, run) => ({ title, run });
// A step that stops (a build aside the site refuses, such as one in a state
// whose texts a live language lacks) is a problem of its own, and the steps
// after it still run.
export const runStep = async ({ title, run }, context = {}) => {
  const before = problems.length;
  let note = '';
  try {
    note = await run(context);
  } catch (error) {
    const place = isOwnError(error) ? '' : String(error?.stack ?? '').split('\n').find((line) => /^\s+at /.test(line))?.trim();
    fail(`${title.split(':')[0]}: it stopped: ${error?.message ?? error}${place ? ` (${place})` : ''}`);
  }
  console.log(`${problems.length === before ? '  ok    ' : '  FAILED'} ${title}${note ? `: ${note}` : ''}`);
};

export const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
    .sort();
export const toUrl = (file, base = dist) => {
  const path = `/${relative(base, file).split(sep).join('/')}`;
  return path.endsWith('/index.html') ? path.slice(0, -'index.html'.length) : path;
};
export const isFile = (file) => existsSync(file) && statSync(file).isFile();
export const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
export const tagsOf = (html) =>
  [...html.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)].map((m) => ({
    name: m[1].toLowerCase(),
    at: m.index,
    attrs: Object.fromEntries([...m[2].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((a) => [a[1].toLowerCase(), decode(a[2] ?? a[3] ?? a[4] ?? '')])),
  }));
// The stretches of a page that were rendered from the main project's documents.
export const docRanges = (html) => {
  const ranges = [];
  for (const m of html.matchAll(/<!--docs:start-->/g)) ranges.push([m.index, html.indexOf('<!--docs:end-->', m.index)]);
  return ranges;
};
export const sha10 = (content) => createHash('sha256').update(content).digest('hex').slice(0, 10);
export const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
export const readJsonFile = (file) => JSON.parse(readFileSync(file, 'utf8'));

// A text of n characters that gzip cannot make much smaller (hex digits,
// always the same), for the cases of the weight.
export const noise = (n) => {
  let out = '';
  for (let i = 0; out.length < n; i++) out += createHash('sha256').update(String(i)).digest('hex');
  return out.slice(0, n);
};

// The text of a page, element by element: each piece of text in <body> with
// whether it stands inside an element marked translate="no" or inside code,
// kbd, samp or pre (`kept`), and the same for the attributes a person reads
// (alt, title, aria-label, placeholder). Beside them what a person reads that
// no element can mark translate="no", each with `unmarked: true`: the head's
// <title>, its description and its Open Graph texts (ogText); and the data-*
// attributes that a script of site/scripts shows as text (TEXT_DATA), which
// translate="no" does not cover.
export const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
export const KEPT_TAGS = new Set(['code', 'kbd', 'samp', 'pre']);
export const READ_ATTRS = ['alt', 'title', 'aria-label', 'placeholder'];
// The data-* attributes a script shows as text, and the script that does.
// Every data-* attribute a script of site/scripts reads is either here or in
// DATA_NOT_TEXT; the check of the scripts fails on one that is in neither.
export const TEXT_DATA = {
  'data-copied': 'site.js and signed-in.js: said after a copy',
  'data-failed': 'site.js and signed-in.js: said when a copy is refused',
  'data-demo-wait': 'demo.js: said while the browser works for the demo\'s password',
  'data-demo-ready': 'demo.js: the title over the demo\'s password',
  'data-demo-silent': 'demo.js: said when the demo does not answer',
  'data-demo-busy': 'demo.js: said when the demo is asked too often',
  'data-pause': 'film-player.js: the words of the pause button of a film',
  'data-replay': 'film-player.js: the words of the button that plays a film again',
  'data-time': 'film-player.js: the name of the time bar of a film',
};
export const DATA_NOT_TEXT = ['data-lang-wanted', 'data-lang-offer', 'data-demo-door', 'data-demo-work', 'data-house-tag', 'data-homes-tag', 'data-load-script', 'data-depth', 'data-theme', 'data-depth-value', 'data-platform', 'data-copy', 'data-rail-on', 'data-turning', 'data-tabs-motion', 'data-player', 'data-name', 'data-js', 'data-words', 'data-lang', 'data-css', 'data-pics', 'data-film-wanted', 'data-on'];
// The Open Graph properties that hold text a person reads (a shared link's
// card); og:type, og:url, og:locale and the pictures' addresses do not.
export const ogText = (property) => /^og:/.test(property) && !/^og:(type|url|locale|(image|video|audio)(?!:alt$))/.test(property);
export const textsOf = (html) => {
  const out = [];
  const stack = [];
  const token = /<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>|<([a-zA-Z][a-zA-Z0-9-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
  for (const m of html.matchAll(token)) {
    const inBody = stack.some((element) => element.name === 'body');
    const kept = stack.some((element) => element.kept);
    if (m[1]) {
      const name = m[1].toLowerCase();
      const at = stack.map((element) => element.name).lastIndexOf(name);
      if (at >= 0) stack.length = at;
    } else if (m[2]) {
      const name = m[2].toLowerCase();
      const [tag] = tagsOf(`<${m[2]}${m[3]}>`);
      const itself = tag.attrs.translate === 'no' || KEPT_TAGS.has(name);
      if (inBody || name === 'body') {
        for (const attr of READ_ATTRS) if (tag.attrs[attr]) out.push({ text: tag.attrs[attr], kept: kept || itself, where: `${attr} of <${name}>` });
        for (const attr of Object.keys(TEXT_DATA)) if (tag.attrs[attr]) out.push({ text: tag.attrs[attr], kept: kept || KEPT_TAGS.has(name), where: `${attr} of <${name}>`, unmarked: true });
      } else if (name === 'meta') {
        if (tag.attrs.name === 'description') out.push({ text: tag.attrs.content ?? '', kept: false, where: 'the description', unmarked: true });
        else if (ogText(tag.attrs.property ?? '')) out.push({ text: tag.attrs.content ?? '', kept: false, where: tag.attrs.property, unmarked: true });
      }
      if (!VOID.has(name) && !m[4]) stack.push({ name, kept: itself });
    } else if (m[5] !== undefined && !inBody && stack.at(-1)?.name === 'title') {
      out.push({ text: decode(m[5]).trim(), kept: false, where: 'the title', unmarked: true });
    } else if (m[5] !== undefined && inBody && !stack.some((element) => ['script', 'style'].includes(element.name))) {
      const text = decode(m[5]).trim();
      if (text) out.push({ text, kept, where: 'text' });
    }
  }
  return out;
};
// Every element of a page with the elements it stands in: { tag, ancestors },
// each a tag as tagsOf reads it, the outermost ancestor first. Comments are
// passed over.
export const elementsOf = (html) => {
  const out = [];
  const stack = [];
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>|<([a-zA-Z][a-zA-Z0-9-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g)) {
    if (m[1]) {
      const at = stack.map((tag) => tag.name).lastIndexOf(m[1].toLowerCase());
      if (at >= 0) stack.length = at;
    } else if (m[2]) {
      const [tag] = tagsOf(`<${m[2]}${m[3]}>`);
      tag.at = m.index;
      out.push({ tag, ancestors: [...stack] });
      if (!VOID.has(tag.name) && !m[4]) stack.push(tag);
    }
  }
  return out;
};
export const classesOfTag = (tag) => (tag.attrs.class ?? '').split(/\s+/).filter(Boolean);

// The text of a page's body as blocks (paragraphs, list items, cells,
// headings), each with its inline markup taken out.
export const blocksOf = (html) =>
  decode(
    (/<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html)
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<\/?(p|li|td|th|h[1-6]|dd|dt|div|section|article|aside|header|footer|main|nav|ul|ol|table|tr|figure|figcaption|blockquote|pre|details|summary)\b[^>]*>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, ''),
  )
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

export const URL_ATTRS = ['href', 'src', 'srcset', 'imagesrcset', 'poster', 'action', 'formaction', 'data', 'cite', 'manifest', 'ping', 'background'];
export const BANNED_TAGS = ['style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'base', 'audio', 'video', 'track', 'applet'];
export const LINK_RELS = ['stylesheet', 'icon', 'canonical', 'alternate'];
// The tags whose address the browser fetches as the page loads.
export const loads = (tag) => ['img', 'script', 'source'].includes(tag.name) || (tag.name === 'link' && ['stylesheet', 'icon'].includes(tag.attrs.rel));
export const hasScheme = (value) => /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//');
// The addresses an attribute holds: a srcset holds several.
export const addressesOf = (attr, value) => (attr.endsWith('srcset') ? value.split(',').map((part) => part.trim().split(/\s+/)[0]).filter(Boolean) : [value]);
// Whether the preview gate leaves a path alone, and the folder a page loads
// its files from: /assets/, or its own folder for a page outside the gate,
// because /assets/ is behind it.
export const outsideGate = (path) => OUTSIDE_GATE.some((entry) => (entry.path ? path === entry.path : path.startsWith(entry.prefix)));
export const assetsOf = (page) => `${OUTSIDE_GATE.find((entry) => entry.prefix && page.startsWith(entry.prefix))?.prefix ?? '/'}assets/`;
export const ASSET_FOLDERS = ['/assets/', ...OUTSIDE_GATE.flatMap((entry) => (entry.prefix ? [`${entry.prefix}assets/`] : []))];
// A page of a kind in any language: /demo/, /de/demo/.
export const isPageOf = (url, path) => url === path || new RegExp(`^/[a-z0-9-]+${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(url);
export const hostOf = (value) => {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return '';
  }
};

// What site.json and site/data/links.json say the pages may do.
export const rulesOf = (siteDir = join(root, 'site'), over = {}) => {
  const file = readJsonFile(join(siteDir, 'data', 'site.json'));
  // The demo the site is built with: site.json's, or HOMESM_WEBSITE_DEMO.
  const other = demoSettings(process.env).demo;
  const site = { ...file, ...(other ? { demo: { ...file.demo, ...other } } : {}), ...over };
  const linksFile = join(siteDir, 'data', 'links.json');
  const links = existsSync(linksFile) ? readJsonFile(linksFile).links : [];
  if (!Array.isArray(links) || !links.every((entry) => typeof entry === 'string' && (/^https:\/\/[^/\s]+(\/\S*)?$/.test(entry) || /^[a-z0-9.-]+\.[a-z]{2,}$/.test(entry)))) {
    throw new Error('site/data/links.json: "links" is a list of https:// addresses and host names');
  }
  return {
    origin: site.origin,
    index: site.index ?? 'closed',
    published: site.release?.published === true,
    demoUrl: site.demo?.url ?? DEMO_URL,
    // The one host of the policy in headers.json, whatever demo is tried.
    publicDemo: new URL(file.demo?.url ?? DEMO_URL).origin,
    liveRefresh: site.marketplace?.liveRefresh === true,
    catalogueUrl: site.marketplace?.catalogueUrl ?? '',
    links,
    // Built with the stand-in documents: a page of HomeSM's documents that
    // the stand-in does not have is not there to lead to.
    standInDocs: DOCS.standIn,
  };
};
export const RULES = rulesOf();
export const trimSlash = (value) => value.replace(/\/$/, '');
// Whether an address lies under another one, read as a browser opens it.
export const under = (value, start) => {
  try {
    return new URL(value).href.startsWith(start);
  } catch {
    return false;
  }
};
// Whether a link to another host is one the site may make.
export const linkAllowed = (value, rules) =>
  trimSlash(value) === trimSlash(rules.demoUrl) ||
  (/^https:\/\//i.test(value) && rules.links.some((entry) => (entry.endsWith('/*') ? under(value, entry.slice(0, -1)) : entry.startsWith('https://') ? trimSlash(entry) === trimSlash(value) : hostOf(value) === entry)));

// A built site as the check reads it: the address of every file, and the
// text of every page by its address.
export const readSite = (base) => {
  const files = walk(base).map((file) => toUrl(file, base));
  const pages = new Map(files.filter((url) => url.endsWith('/') || url.endsWith('.html')).map((url) => [url, readFileSync(join(base, url.endsWith('/') ? `${url}index.html` : url), 'utf8')]));
  return { base, files, pages, read: (url) => readFileSync(join(base, url)) };
};

// Test pages for the rules: a page that keeps every rule, with what a case
// puts into its head or body, and a site made of such pages. A test page
// loads the shared style sheet of its assets folder, an empty file that
// every test site has.
export const testSheet = (url) => `${assetsOf(url)}site.${sha10('')}.css`;
export const testPage = ({ url = '/', lang = 'en', dir = 'ltr', head = '', body = '', robots = ROBOTS, origin = RULES.origin, sheets = [testSheet(url)], bodyClass = '' } = {}) =>
  `<!doctype html>\n<html lang="${lang}" dir="${dir}"><head><meta name="viewport" content="width=device-width"><meta name="robots" content="${robots}"><title>Test</title>` +
  `<link rel="canonical" href="${origin}${url}">${sheets.map((href) => `<link rel="stylesheet" href="${href}">`).join('')}${head}</head><body${bodyClass ? ` class="${bodyClass}"` : ''}><header></header><main><h1>Test</h1>${body}</main><footer></footer></body></html>`;
export const testSite = (pages, files = {}) => {
  const contents = new Map([
    ...ASSET_FOLDERS.map((folder) => [`${folder}site.${sha10('')}.css`, Buffer.alloc(0)]),
    ...Object.entries(files).map(([url, text]) => [url, Buffer.from(text)]),
    ...Object.entries(pages).map(([url, text]) => [url, Buffer.from(text)]),
  ]);
  return { base: '(test)', files: [...contents.keys()].sort(), pages: new Map(Object.entries(pages)), read: (url) => contents.get(url) ?? Buffer.alloc(0) };
};
// Runs a rule on bad cases and on good ones: each bad case must be caught
// with words that hold `part`, and a good case must pass.
export const proves = (rule, what, bad, good = []) => {
  for (const [input, part] of bad) {
    const found = rule(input);
    if (!found.some((message) => message.includes(part))) fail(`the check did not catch: ${what}: ${part}${found.length ? ` (it said: ${found.join('; ')})` : ''}`);
  }
  for (const [input, name] of good) {
    const found = rule(input);
    if (found.length) fail(`the check refused ${name} (${what}): ${found.join('; ')}`);
  }
  return bad.length + good.length;
};
