// The rules of a page, and the pages a site must have: About with the texts on
// data and terms, and the release notes.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readReleases, root, SERVER_PROGRAMS, VERSION } from '../build.mjs';
import { readJsonFile, ROBOTS, ROBOTS_OPEN, SIGNED_IN, DOCS, cargoFile, classesOfTag, elementsOf, homesmVersion, dist, fail, step, isFile, tagsOf, docRanges, URL_ATTRS, BANNED_TAGS, LINK_RELS, loads, hasScheme, addressesOf, outsideGate, assetsOf, RULES, linkAllowed, testSheet, testPage, testSite, proves } from './common.mjs';

// Checks every page of a built site against the rules; `fail` is told each
// problem. Returns counts for the report.
export const checkPages = (site, fail, rules = RULES) => {
  const { files, pages } = site;
  const fileSet = new Set(files);
  const parsed = new Map();
  for (const [url, html] of pages) {
    const tags = tagsOf(html);
    const ids = new Set();
    for (const tag of tags) {
      if (!('id' in tag.attrs)) continue;
      if (ids.has(tag.attrs.id)) fail(`${url}: the id "${tag.attrs.id}" is used twice`);
      ids.add(tag.attrs.id);
    }
    parsed.set(url, { tags, ids });
  }
  let links = 0;
  let outside = 0;
  // Links into /docs/ that the stand-in documents cannot hold to a page.
  let unchecked = 0;
  for (const [where, html] of pages) {
    const { tags, ids } = parsed.get(where);
    const count = (name) => tags.filter((tag) => tag.name === name).length;
    const headEnd = html.indexOf('</head>');
    // What the page says to search engines.
    const words = rules.index === 'open' && where !== '/404.html' && !outsideGate(where) ? ROBOTS_OPEN : ROBOTS;
    const robots = tags.filter((tag) => tag.name === 'meta' && tag.attrs.name === 'robots');
    if (robots.length !== 1 || robots[0].attrs.content !== words) fail(`${where}: the robots meta tag is missing or not "${words}"`);
    const canonical = tags.filter((tag) => tag.name === 'link' && tag.attrs.rel === 'canonical');
    if (canonical.length !== 1 || canonical[0].attrs.href !== `${rules.origin}${where}`) fail(`${where}: the canonical address is not ${rules.origin}${where}`);
    if (!html.startsWith('<!doctype html>')) fail(`${where}: no doctype`);
    if (!tags.some((tag) => tag.name === 'html' && tag.attrs.lang)) fail(`${where}: no language on <html>`);
    if (!tags.some((tag) => tag.name === 'meta' && tag.attrs.name === 'viewport')) fail(`${where}: no viewport meta tag`);
    if (!/<title>[^<]+<\/title>/.test(html)) fail(`${where}: no title`);
    for (const landmark of ['header', 'main', 'footer', 'h1']) if (count(landmark) !== 1) fail(`${where}: ${count(landmark)} <${landmark}>, expected one`);
    // No page holds script text. /signed-in/ runs one file of its own and
    // nothing else; every other page runs the site's files from /assets/:
    // theme.js in the head, before the page is drawn, language.js there on the
    // pages that name other languages, and the others deferred.
    for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) if (m[1].trim()) fail(`${where}: a <script> with text of its own`);
    const scripts = tags.filter((tag) => tag.name === 'script');
    if (where === SIGNED_IN) {
      if (scripts.length !== 1) fail(`${where}: ${scripts.length} <script> elements, expected one`);
      for (const tag of scripts) {
        const names = Object.keys(tag.attrs).sort().join(' ');
        if (names !== 'defer src') fail(`${where}: a <script> with the attributes "${names}", expected src and defer`);
      }
    } else {
      for (const tag of scripts) {
        const src = tag.attrs.src ?? '';
        const names = Object.keys(tag.attrs).sort().join(' ');
        const name = /^\/assets\/([a-z0-9-]+)\.[0-9a-f]{10}\.js$/.exec(src)?.[1];
        if (!name || !isFile(join(root, 'site', 'scripts', `${name}.js`))) fail(`${where}: the script "${src}" is not a file of the site's scripts under /assets/`);
        else if (name === 'theme') {
          if (names !== 'src' || tag.at > headEnd) fail(`${where}: theme.js is not a plain <script src> in the head`);
        } else if (name === 'language') {
          const alternates = tags.filter((other) => other.name === 'link' && other.attrs.rel === 'alternate');
          const sheet = tags.find((other) => other.name === 'link' && other.attrs.rel === 'stylesheet');
          if (names !== 'src' || tag.at > headEnd || !alternates.length || alternates.some((other) => other.at > tag.at) || (sheet && sheet.at < tag.at)) fail(`${where}: language.js is not a plain <script src> in the head, after the hreflang links and before the style sheets`);
        } else if (names !== 'defer src') fail(`${where}: the script ${src} has the attributes "${names}", expected src and defer`);
      }
    }
    const inLanguages = tags.some((tag) => tag.name === 'link' && tag.attrs.rel === 'alternate');
    const opening = scripts.filter((tag) => /\/language\.[0-9a-f]{10}\.js$/.test(tag.attrs.src ?? '')).length;
    if (opening !== (inLanguages ? 1 : 0)) fail(`${where}: loads language.js ${opening} times, ${inLanguages ? 'expected once, as it names its other languages' : 'and names no other language'}`);
    // The style sheets: the shared one first, from the page's own assets
    // folder, then the sheet of each page-<name> its body class holds that
    // has one, and no other.
    const folder = assetsOf(where);
    const sheets = tags.filter((tag) => tag.name === 'link' && tag.attrs.rel === 'stylesheet').map((tag) => tag.attrs.href ?? '');
    const classes = (tags.find((tag) => tag.name === 'body')?.attrs.class ?? '').split(/\s+/).filter(Boolean);
    const sheetName = (href) => (href.startsWith(folder) ? /^([a-z0-9-]+)\.[0-9a-f]{10}\.css$/.exec(href.slice(folder.length))?.[1] : undefined);
    if (sheetName(sheets[0] ?? '') !== 'site') fail(`${where}: the first style sheet is ${sheets[0] ?? 'missing'}, not the shared one, ${folder}site.<hash>.css`);
    for (const href of sheets.slice(1)) {
      const name = sheetName(href);
      if (!name || name === 'site' || !classes.includes(`page-${name}`)) fail(`${where}: the style sheet ${href} is not the sheet of a page-<name> its body class holds`);
    }
    if (new Set(sheets).size !== sheets.length) fail(`${where}: a style sheet is loaded twice`);
    for (const name of classes) {
      if (!name.startsWith('page-')) continue;
      const own = new RegExp(`^${folder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${name.slice(5)}\\.[0-9a-f]{10}\\.css$`);
      if (files.some((url) => own.test(url)) && !sheets.some((href) => own.test(href))) fail(`${where}: its body class is ${name}, and it does not load that page's sheet`);
    }
    for (const tag of tags) {
      if (BANNED_TAGS.includes(tag.name)) fail(`${where}: a <${tag.name}> element`);
      if (tag.name === 'meta' && 'http-equiv' in tag.attrs) fail(`${where}: a meta http-equiv tag`);
      if (tag.name === 'nav' && !tag.attrs['aria-label']) fail(`${where}: a <nav> without a name`);
      if (tag.name === 'img' && !('alt' in tag.attrs)) fail(`${where}: an <img> without alt`);
      if (tag.name === 'link' && !LINK_RELS.includes(tag.attrs.rel)) fail(`${where}: a <link rel="${tag.attrs.rel}">`);
      if (tag.name === 'link' && tag.attrs.rel === 'alternate' && !tag.attrs.hreflang) fail(`${where}: a <link rel="alternate"> without hreflang`);
      for (const name of Object.keys(tag.attrs)) {
        if (name === 'style' || name.startsWith('on')) fail(`${where}: the attribute ${name} on <${tag.name}>`);
      }
    }
    const ranges = docRanges(html);
    const inDocs = (at) => ranges.some(([from, to]) => at > from && at < to);
    for (const tag of tags) {
      for (const attr of URL_ATTRS) {
        if (!(attr in tag.attrs)) continue;
        for (let value of addressesOf(attr, tag.attrs[attr])) {
          links++;
          const absolute = tag.name === 'link' && ['canonical', 'alternate'].includes(tag.attrs.rel);
          if (absolute) {
            // The head names the page's own address and its other languages in full.
            if (!value.startsWith(`${rules.origin}/`)) {
              fail(`${where}: <link rel="${tag.attrs.rel}" href="${value}"> is not an address of ${rules.origin}`);
              continue;
            }
            value = value.slice(rules.origin.length);
          } else if (hasScheme(value)) {
            const isLink = tag.name === 'a' && attr === 'href';
            const isDocLink = isLink && inDocs(tag.at) && /^(https?:\/\/|mailto:)/i.test(value);
            if (isLink && (isDocLink || linkAllowed(value, rules))) outside++;
            else fail(`${where}: <${tag.name} ${attr}="${value}"> points to another host${isLink ? ' that site/data/links.json does not list' : ''}`);
            continue;
          }
          if (value.startsWith('#')) {
            let id = value.slice(1);
            try {
              id = decodeURIComponent(id);
            } catch {
              /* kept as written */
            }
            // A link kept as a placeholder until its address exists
            // (Download's buttons to GitHub) is # and marked so.
            if (!id && tag.attrs['data-placeholder'] !== undefined) continue;
            if (!id || !ids.has(id)) fail(`${where}: ${value} names nothing on the page`);
            continue;
          }
          if (!value.startsWith('/') || value.includes('?')) {
            fail(`${where}: <${tag.name} ${attr}="${value}"> is not an address from the site's root`);
            continue;
          }
          const [path, anchor] = value.split('#');
          let target = path;
          try {
            target = decodeURIComponent(path);
          } catch {
            /* kept as written */
          }
          if (!fileSet.has(target)) {
            if (rules.standInDocs && target.startsWith('/docs/')) unchecked++;
            else fail(`${where}: ${value} leads nowhere`);
            continue;
          }
          if (anchor !== undefined && !(parsed.get(target)?.ids.has(decodeURIComponent(anchor)) ?? false)) fail(`${where}: ${value} names no heading on that page`);
          if (loads(tag) && !path.startsWith(assetsOf(where))) {
            fail(`${where}: ${value} is loaded from outside ${assetsOf(where)}${outsideGate(where) ? ', and a page outside the preview gate loads only files outside it' : ''}`);
          }
        }
      }
    }
  }
  return { links, outside, unchecked, parsed };
};

// The release notes on a built site: /releases/, the page of every version of
// HomeSM that the notes hold and of `version`, and the page of the servers
// with a part for each of its entries and an entry of each program. Returns
// the problems.
export const releasesProblems = (base, notes, version) => {
  const found = [];
  const page = (url) => join(base, url, 'index.html');
  if (!isFile(page('/releases/'))) found.push('the page /releases/ is missing');
  for (const entry of notes.home.entries) if (!isFile(page(entry.url))) found.push(`the page ${entry.url} of HomeSM ${entry.version} is missing`);
  if (!VERSION.test(version)) found.push(`"${version}" is not a version of HomeSM`);
  else if (!isFile(page(`/releases/${version}/`))) found.push(`HomeSM ${version}, the version of the HomeSM tree the site is built with, has no page /releases/${version}/: its notes go into site/releases.md`);
  const servers = page('/releases/servers/');
  if (!isFile(servers)) return [...found, 'the page /releases/servers/ is missing'];
  const ids = new Set(tagsOf(readFileSync(servers, 'utf8')).flatMap((tag) => (tag.attrs.id ? [tag.attrs.id] : [])));
  for (const entry of notes.servers.entries) if (!ids.has(entry.id)) found.push(`/releases/servers/ has no part #${entry.id}`);
  for (const program of SERVER_PROGRAMS) {
    if (![...ids].some((id) => id.startsWith(`${program}-`) && VERSION.test(id.slice(program.length + 1)))) found.push(`/releases/servers/ has no notes of ${program}`);
  }
  return found;
};

export const pagesRule = (rules) => (site) => {
  const found = [];
  checkPages(site, (message) => found.push(message), rules);
  return found;
};

// 2. The rules of a page, shown to catch what each must, on test pages.
export const pageRules = step('the rules of a page catch scripts, tags, links and the robots words they must', () => {
  const files = { '/assets/a.0123456789.webp': 'x', '/assets/site.0123456789.js': 'x', '/assets/theme.0123456789.js': 'x', '/assets/language.0123456789.js': 'x', '/assets/home.0123456789.css': '' };
  const OTHERS = `<link rel="alternate" hreflang="en" href="${RULES.origin}/">`;
  const LANGUAGE = '<script src="/assets/language.0123456789.js"></script>';
  const bad = (url, part, { head = '', body = '', rules = RULES, robots, sheets, bodyClass } = {}) => [{ site: testSite({ [url]: testPage({ url, head, body, robots, sheets, bodyClass }) }, files), rules }, part];
  const shared = testSheet('/');
  const run = ({ site, rules }) => pagesRule(rules)(site);
  const open = { ...RULES, index: 'open' };
  const listed = { ...RULES, links: ['https://github.com/homesm', 'codeberg.org'] };
  return `${proves(
    run,
    'the rules of a page',
    [
      bad('/', 'a <script> with text of its own', { body: '<script>alert(1)</script>' }),
      bad('/', 'has the attributes "src", expected src and defer', { body: '<script src="/assets/site.0123456789.js"></script>' }),
      bad('/', 'has the attributes "async src", expected src and defer', { head: '<script src="/assets/site.0123456789.js" async></script>' }),
      bad('/', 'theme.js is not a plain <script src> in the head', { body: '<script src="/assets/theme.0123456789.js"></script>' }),
      bad('/', 'theme.js is not a plain <script src> in the head', { head: '<script src="/assets/theme.0123456789.js" defer></script>' }),
      bad('/', 'language.js is not a plain <script src> in the head, after the hreflang links and before the style sheets', { head: `${OTHERS}${LANGUAGE}` }),
      bad('/', 'loads language.js 0 times, expected once', { head: OTHERS }),
      bad('/', 'loads language.js 1 times, and names no other language', { head: LANGUAGE }),
      bad('/', 'is not a file of the site\'s scripts', { head: '<script src="/scripts/x.js" defer></script>' }),
      bad('/demo/', 'a <iframe> element', { body: `<iframe src="${RULES.demoUrl}" title="Demo"></iframe>` }),
      bad('/', 'a <link rel="preload">', { head: '<link rel="preload" href="/assets/a.0123456789.webp">' }),
      bad('/', 'is not an address of', { head: '<link rel="alternate" hreflang="de" href="https://brand.example/de/">' }),
      bad('/', 'a <link rel="alternate"> without hreflang', { head: `<link rel="alternate" href="${RULES.origin}/">` }),
      bad('/', 'points to another host that site/data/links.json does not list', { body: '<a href="https://brand.example/">out</a>' }),
      bad('/', 'points to another host that site/data/links.json does not list', { body: '<a href="https://github.com/someone-else">out</a>', rules: listed }),
      bad('/', 'points to another host that site/data/links.json does not list', { body: '<a href="https://github.com/homesm/homesm/releases/download/../../../../someone-else/x">out</a>' }),
      bad('/', 'srcset="https://cdn.brand.example/b.webp"> points to another host', { body: '<img alt="" src="/assets/a.0123456789.webp" srcset="/assets/a.0123456789.webp 1x, https://cdn.brand.example/b.webp 2x">' }),
      bad('/', '/assets/b.webp leads nowhere', { body: '<picture><source srcset="/assets/b.webp 2x"><img alt="" src="/assets/a.0123456789.webp"></picture>' }),
      bad('/', '/docs/nothing/ leads nowhere', { body: '<a href="/docs/nothing/">x</a>', rules: { ...RULES, standInDocs: false } }),
      bad('/', 'a <form> element', { body: '<form></form>' }),
      bad('/', 'a <video> element', { body: '<video></video>' }),
      bad('/', 'a <style> element', { head: '<style>p{}</style>' }),
      bad('/', 'the attribute onclick', { body: '<button onclick="x()">x</button>' }),
      bad('/', 'the canonical address is not', { head: `<link rel="canonical" href="${RULES.origin}/other/">` }),
      bad('/', 'the robots meta tag is missing or not "index, follow"', { rules: open }),
      bad('/404.html', `the robots meta tag is missing or not "${ROBOTS}"`, { rules: open, robots: ROBOTS_OPEN }),
      bad('/', `the robots meta tag is missing or not "${ROBOTS}"`, { robots: ROBOTS_OPEN }),
      bad('/', 'the first style sheet is missing, not the shared one, /assets/site.<hash>.css', { sheets: [] }),
      bad('/', 'the first style sheet is /assets/home.0123456789.css, not the shared one', { sheets: ['/assets/home.0123456789.css', shared], bodyClass: 'page-home' }),
      bad('/', 'the style sheet /assets/home.0123456789.css is not the sheet of a page-<name> its body class holds', { sheets: [shared, '/assets/home.0123456789.css'], bodyClass: 'page-features' }),
      bad('/', 'the style sheet /assets/site.0123456789.js is not the sheet of a page-<name>', { sheets: [shared, '/assets/site.0123456789.js'] }),
      bad('/', 'a style sheet is loaded twice', { sheets: [shared, '/assets/home.0123456789.css', '/assets/home.0123456789.css'], bodyClass: 'page-home' }),
      bad('/', 'its body class is page-home, and it does not load that page\'s sheet', { bodyClass: 'page-home' }),
      bad('/signed-in/', 'the first style sheet is /assets/site.', { sheets: [shared] }),
    ],
    [
      [{ site: testSite({ '/': testPage().replace('<link rel="stylesheet"', `${OTHERS}${LANGUAGE}<link rel="stylesheet"`) }, files), rules: RULES }, 'a page in several languages with language.js'],
      [{ site: testSite({ '/': testPage({ sheets: [shared, '/assets/home.0123456789.css'], bodyClass: 'page-home extra' }) }, files), rules: RULES }, 'a page with the shared style sheet and its own'],
      [{ site: testSite({ '/install/': testPage({ url: '/install/', bodyClass: 'page-install' }) }, files), rules: RULES }, 'a page whose body class names a page without a sheet of its own'],
      [{ site: testSite({ '/download/': testPage({ url: '/download/', body: '<a href="https://github.com/homesm/homesm/releases/download/v0.1.0/homesm-0.1.0-linux-x86_64.tar.gz">Download</a>' }) }), rules: RULES }, 'a link to a file of a release on GitHub (links.json)'],
      [{ site: testSite({ '/': testPage({ body: '<a href="https://github.com/homesm/">GitHub</a><a href="https://codeberg.org/x">x</a>' }) }), rules: listed }, 'links on the list of links.json'],
      [{ site: testSite({ '/': testPage({ head: '<script src="/assets/theme.0123456789.js"></script><script src="/assets/site.0123456789.js" defer></script>', body: '<picture><source srcset="/assets/a.0123456789.webp 1x, /assets/a.0123456789.webp 2x"><img alt="" src="/assets/a.0123456789.webp" loading="lazy"></picture>' }) }, { '/assets/a.0123456789.webp': 'x', '/assets/site.0123456789.js': 'x', '/assets/theme.0123456789.js': 'x' }), rules: RULES }, 'a page with the site\'s scripts and a <picture>'],
      [{ site: testSite({ '/': testPage({ robots: ROBOTS_OPEN }) }), rules: open }, 'an indexable page while index is open'],
      [{ site: testSite({ '/': testPage({ body: '<a href="/docs/nothing/">x</a>' }) }), rules: { ...RULES, standInDocs: true } }, 'a link to a document the stand-in documents do not have'],
    ],
  )} cases`;
});

// 3. The pages.
let pageCounts;
export const everyPage = step('every page: the robots meta tag, the canonical address, landmarks, the site\'s scripts only, the shared style sheet and its own, no inline styles, links', ({ site }) => {
  pageCounts = checkPages(site, fail);
  for (const needed of ['/', '/install/', '/docs/', '/remote-link/', SIGNED_IN, '/about/', '/404.html', '/releases/']) {
    if (!site.pages.has(needed)) fail(`the page ${needed} is missing`);
  }
  // The first page leads to the install guide and the documents.
  const first = tagsOf(site.pages.get('/') ?? '');
  for (const target of ['/install/', '/docs/']) if (!first.some((tag) => tag.name === 'a' && tag.attrs.href === target)) fail(`the first page does not link to ${target}`);
  if (site.files.some((url) => url.startsWith('/docs/research/'))) fail('docs/research is on the site');
  return `${site.pages.size} pages, ${pageCounts.links} addresses, ${pageCounts.outside} to other hosts (the demo, links.json's list, and links inside the documents)${pageCounts.unchecked ? `; with the stand-in documents, ${pageCounts.unchecked} links to pages of HomeSM's documents it does not have are not followed` : ''}`;
});

// What the site says about data and terms, in one place: About, in every
// language, holds the texts others link to by their ids (the account pages of
// Remote Link and Stripe's pages), with the company that provides Remote
// Link as site.json has it. There is no legal page and no page gives an e-mail
// address. A maker of devices, SMLIGHT among them, is named where hardware is
// listed and never beside the project. The non-profit association being set up
// stands on About alone, with its name and its web address from site.json.
export const ABOUT_TEXTS = ['remote-link', 'remote-link-privacy', 'remote-link-terms', 'website', 'website-privacy', 'website-terms'];
const ABOUT = /^\/(?:[a-z]{2}(?:-[a-z]+)?\/)?about\/$/i;
const OF_OTHERS = /^\/(?:docs|releases)\//;
export const dataProblems = (site, { company, association }) => {
  const found = [];
  const text = (html) => (/<body\b[\s\S]*<\/body>/.exec(html)?.[0] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const [url, html] of site.pages) {
    if (/^\/(?:[a-z]{2}(?:-[a-z]+)?\/)?legal\//i.test(url)) found.push(`${url}: a legal page; About holds the terms and the privacy`);
    if (OF_OTHERS.test(url)) continue;
    const words = text(html);
    const mail = /[a-z0-9._%+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}/i.exec(words.replace(/\bimage@\S+/g, ''));
    if (mail) found.push(`${url} gives the e-mail address ${mail[0]}`);
    if ((/non-profit|not[- ]for[- ]profit/i.test(words) || words.includes(association.name)) && !ABOUT.test(url)) found.push(`${url} speaks of a non-profit association; only About does`);
    if (/SMLIGHT/.test(words.replaceAll('SMLIGHT devices', '')) && (ABOUT.test(url) || /support of (?:the company )?SMLIGHT/i.test(words))) found.push(`${url} names SMLIGHT beside the project`);
    if (!ABOUT.test(url)) continue;
    const ids = new Set(tagsOf(html).flatMap((tag) => (tag.attrs.id ? [tag.attrs.id] : [])));
    for (const id of ABOUT_TEXTS) if (!ids.has(id)) found.push(`${url} has no part #${id}`);
    for (const line of [company.name, company.address.slice(1).join(', '), association.name, association.address]) if (!words.includes(line)) found.push(`${url} does not say "${line}", as site/data/site.json has it`);
  }
  if (![...site.pages.keys()].some((url) => ABOUT.test(url))) found.push('there is no About page');
  return found;
};
export const data = step('data and terms: About has the privacy and the terms of Remote Link and of this website in every language, no legal page, no e-mail address, SMLIGHT only as a maker of devices, an association only on About', ({ site }) => {
  for (const problem of dataProblems(site, readJsonFile(join(root, 'site', 'data', 'site.json')))) fail(problem);
  const named = { company: { name: 'Firm Ltd.', address: ['Firm Ltd.', 'Road 1', 'Town'] }, association: { name: 'Open Club', address: 'club.example' } };
  const about = (body = '', without = '') => testPage({ url: '/about/', body: `${ABOUT_TEXTS.filter((id) => id !== without).map((id) => `<p id="${id}">x</p>`).join('')}<p>Firm Ltd., Road 1, Town</p><p>Open Club (club.example)</p>${body}` });
  const pages = (more = {}) => testSite({ '/about/': about(), ...more });
  return `${proves(
    (input) => dataProblems(input, named),
    'data and terms',
    [
      [pages({ '/legal/privacy/': testPage({ url: '/legal/privacy/' }) }), '/legal/privacy/: a legal page'],
      [pages({ '/': testPage({ body: '<p>Write to hello@brand.example.</p>' }) }), '/ gives the e-mail address hello@brand.example'],
      [pages({ '/': testPage({ body: '<p>A non-profit association.</p>' }) }), '/ speaks of a non-profit association'],
      [pages({ '/': testPage({ body: '<p>By the Open Club.</p>' }) }), '/ speaks of a non-profit association'],
      [testSite({ '/about/': about().replace('club.example', '') }), '/about/ does not say "club.example"'],
      [pages({ '/': testPage({ body: '<p>Developed with the support of SMLIGHT.</p>' }) }), '/ names SMLIGHT beside the project'],
      [testSite({ '/about/': about('<p>By SMLIGHT.</p>') }), '/about/ names SMLIGHT beside the project'],
      [testSite({ '/about/': about('', 'remote-link-terms') }), '/about/ has no part #remote-link-terms'],
      [testSite({ '/about/': about().replace('Road 1, Town', 'Town') }), '/about/ does not say "Road 1, Town"'],
      [testSite({ '/': testPage({}) }), 'there is no About page'],
    ],
    [
      [pages({ '/marketplace/': testPage({ url: '/marketplace/', body: '<p>SMLIGHT devices</p>' }) }), 'SMLIGHT as a maker of devices'],
      [pages({ '/docs/x/': testPage({ url: '/docs/x/', body: '<p>user@brand.example</p>' }) }), 'an address in a document'],
    ],
  )} cases`;
});

// The release notes: the page of every version of HomeSM that
// site/releases.md holds, the page of the version the HomeSM tree names,
// which its next release carries, and the servers' page.
export const releaseNotes = step(`the release notes: a page for each version of HomeSM, one for ${homesmVersion ? `${homesmVersion}, ` : ''}the version the HomeSM tree names, and the servers' page`, () => {
  const notes = readReleases(join(root, 'site', 'releases.md'));
  // The stand-in documents have no HomeSM tree beside them: unless
  // HOMESM_VERSION names one, the newest version of the notes stands in.
  const version = homesmVersion || (DOCS.standIn ? (notes.home.entries[0]?.version ?? '') : '');
  if (!version) {
    fail(`the version of HomeSM is not known: there is no ${cargoFile} beside the documents, and HOMESM_VERSION is not set`);
    return '';
  }
  for (const problem of releasesProblems(dist, notes, version)) fail(problem);
  return `${notes.home.entries.length} of HomeSM, ${notes.servers.entries.length} of the servers${homesmVersion ? '' : `; with the stand-in documents no HomeSM tree names a version, and the newest of the notes, ${version}, stands in`}`;
});

// The markup a page's parts must keep (docs/design.md): a picture names its
// files by width (1440w) and says how wide it is drawn (sizes), so a phone
// takes the small file; at most one picture asks to load early
// (fetchpriority="high"), and it is the first screen's, inside the hero;
// and a page marks the part being read ([data-spy]) only when it loads
// spy.js.
export const markupProblems = (html, url) => {
  const found = [];
  const elements = elementsOf(html);
  const loadsSpy = elements.some(({ tag }) => tag.name === 'script' && /\/spy\.[0-9a-f]{10}\.js$/.test(tag.attrs.src ?? ''));
  const early = elements.filter(({ tag }) => tag.attrs.fetchpriority === 'high');
  if (early.length > 1) found.push(`${url}: ${early.length} pictures load with fetchpriority="high", at most one does`);
  for (const { tag, ancestors } of early) if (![...ancestors, tag].some((one) => classesOfTag(one).includes('hero'))) found.push(`${url}: a <${tag.name} fetchpriority="high"> outside the hero`);
  for (const { tag, ancestors } of elements) {
    if (['img', 'source'].includes(tag.name) && 'srcset' in tag.attrs) {
      const candidates = tag.attrs.srcset.split(',').map((candidate) => candidate.trim()).filter(Boolean);
      if (!candidates.length || !candidates.every((candidate) => /^\S+\s+\d+w$/.test(candidate))) found.push(`${url}: <${tag.name} srcset="${tag.attrs.srcset}"> does not name each file by its width (1440w)`);
      if (!tag.attrs.sizes) found.push(`${url}: <${tag.name} srcset="${tag.attrs.srcset}"> has no sizes`);
    }
    if ('data-spy' in tag.attrs && !loadsSpy) found.push(`${url}: a [data-spy] on a page that does not load spy.js`);
  }
  return found;
};

// The markup of every page, as built.
export const markup = step('the markup: every picture names its files by width with sizes, one picture at most loads early and inside the hero, the part being read is marked only where spy.js loads', ({ site }) => {
  let pictures = 0;
  for (const [url, html] of site.pages) {
    pictures += (html.match(/\ssrcset="/g) ?? []).length;
    for (const problem of markupProblems(html, url)) fail(problem);
  }
  const page = (body, head = '') => testPage({ body, head });
  const shot = (more = '') => `<img alt="" src="/a.webp" srcset="/a.webp 1440w, /b.webp 2880w" sizes="40rem"${more}>`;
  const hero = (inside) => `<section class="hero hero-split"><div class="hero-visual">${inside}</div></section>`;
  const spy = '<script src="/assets/spy.0123456789.js" defer></script>';
  const cases = proves(
    (html) => markupProblems(html, '/'),
    'the markup of a page',
    [
      [page('<img alt="" src="/a.webp" srcset="/a.webp 1x, /b.webp 2x" sizes="40rem">'), 'does not name each file by its width'],
      [page('<picture><source srcset="/b.webp 2880w" sizes="40rem"><img alt="" src="/a.webp" srcset="/a.webp" sizes="40rem"></picture>'), '<img srcset="/a.webp"> does not name each file by its width'],
      [page('<img alt="" src="/a.webp" srcset="/a.webp 1440w, /b.webp 2880w">'), 'has no sizes'],
      [page('<picture><source srcset="/b.webp 2880w"><img alt="" src="/a.webp"></picture>'), '<source srcset="/b.webp 2880w"> has no sizes'],
      [page(hero(shot(' fetchpriority="high"') + shot(' fetchpriority="high"'))), '2 pictures load with fetchpriority="high"'],
      [page(`${hero('')}${shot(' fetchpriority="high"')}`), 'a <img fetchpriority="high"> outside the hero'],
      [page('<section class="hero-side">' + shot(' fetchpriority="high"') + '</section>'), 'outside the hero'],
      [page('<nav data-spy aria-label="x"><a href="#a">a</a></nav>'), 'a [data-spy] on a page that does not load spy.js'],
    ],
    [[page(`${hero(`<picture><source srcset="/b.webp 2880w" sizes="40rem"><img alt="" src="/a.webp" srcset="/a.webp 1440w" sizes="40rem" fetchpriority="high"></picture>`)}${shot(' loading="lazy"')}<nav data-spy aria-label="x"></nav>`, spy), 'a page that keeps every rule']],
  );
  return `${site.pages.size} pages, ${pictures} pictures with srcset; ${cases} test cases`;
});
