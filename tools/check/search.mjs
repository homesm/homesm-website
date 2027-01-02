// What search engines are told, with index closed and open.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { ROBOTS_OPEN, ROBOTS_TXT, ROBOTS_TXT_OPEN, fail, step, decode, linkAllowed, tagsOf, RULES, proves } from './common.mjs';
import { filesProblems } from './files.mjs';
import { checkPages, DATA_TAG } from './pages.mjs';

// The structured data of each language's first page, and of no other page:
// JSON that says who HomeSM is, this site and the app, in the page's own
// words, with addresses of this site and links the site may make.
const KINDS = ['Organization', 'WebSite', 'SoftwareApplication'];
const addressesIn = (value) => (typeof value === 'string' ? (/^https?:/.test(value) ? [value] : []) : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, entry]) => (key === '@context' ? [] : addressesIn(entry))) : []);
export const structuredProblems = (site, rules = RULES) => {
  const found = [];
  for (const [url, html] of site.pages) {
    const tags = tagsOf(html);
    const firstPage = url === '/' || tags.some((tag) => tag.name === 'link' && tag.attrs.hreflang === 'x-default' && tag.attrs.href === `${rules.origin}/`);
    const blocks = html.split(DATA_TAG).slice(1).map((rest) => rest.slice(0, rest.indexOf('</script>')));
    const expected = rules.index === 'open' && firstPage ? 1 : 0;
    if (blocks.length !== expected) {
      found.push(`${url}: ${blocks.length} blocks of structured data, expected ${expected}`);
      continue;
    }
    if (!expected) continue;
    let graph;
    try {
      const read = JSON.parse(blocks[0]);
      graph = read['@context'] === 'https://schema.org' ? read['@graph'] : undefined;
    } catch {
      // said below
    }
    if (!Array.isArray(graph) || graph.map((entry) => entry['@type']).join() !== KINDS.join()) {
      found.push(`${url}: the structured data is not JSON-LD of schema.org with ${KINDS.join(', ')}`);
      continue;
    }
    const app = graph[2];
    const description = decode(tags.find((tag) => tag.name === 'meta' && tag.attrs.name === 'description')?.attrs.content ?? '');
    if (app.description !== description) found.push(`${url}: the structured data describes the app in other words than the page`);
    if (app.url !== `${rules.origin}${url}`) found.push(`${url}: the structured data names ${app.url} as the page`);
    if (app.offers?.price !== '0' || app.license !== 'https://www.apache.org/licenses/LICENSE-2.0') found.push(`${url}: the structured data does not say that the app is free and under Apache-2.0`);
    for (const address of addressesIn(graph)) {
      if (address === app.license) continue;
      const path = address.startsWith(`${rules.origin}/`) ? address.slice(rules.origin.length).replace(/#.*$/, '') : undefined;
      if (path === undefined ? !linkAllowed(address, rules) : !site.files.includes(path)) found.push(`${url}: the structured data names ${address}, which is no page or file of the site and no link it may make`);
    }
  }
  return found;
};

// llms.txt: a title, what HomeSM is, and a list of links in parts; every
// English page that search engines may index once, and no other address but
// the links the site may make.
export const llmsProblems = (site, rules = RULES) => {
  if (rules.index !== 'open') return site.files.includes('/llms.txt') ? ['llms.txt is there while index is closed'] : [];
  if (!site.files.includes('/llms.txt')) return ['there is no llms.txt while index is open'];
  const text = site.read('/llms.txt').toString('utf8');
  const found = [];
  if (!/^# HomeSM\n\n> [^\n]+\n\n[^\n]+\n\n## /.test(text)) found.push('llms.txt does not start with its title, what HomeSM is, and the first part');
  const named = [];
  for (const line of text.slice(text.indexOf('\n## ')).split('\n')) {
    if (!line || /^## [A-Z][a-z ]+$/.test(line)) continue;
    const address = /^- \[(?:[^[\]\\]|\\.)+\]\((https:\/\/[^\s()]+)\)(?:: \S.*)?$/.exec(line)?.[1];
    if (!address) found.push(`llms.txt: the line ${JSON.stringify(line.slice(0, 80))} is not a link`);
    else if (named.includes(address)) found.push(`llms.txt names ${address} twice`);
    else named.push(address);
  }
  const english = new Set();
  for (const [url, html] of site.pages) {
    const tags = tagsOf(html);
    const indexable = tags.some((tag) => tag.name === 'meta' && tag.attrs.name === 'robots' && tag.attrs.content === ROBOTS_OPEN);
    if (url !== '/' && indexable && tags.find((tag) => tag.name === 'html')?.attrs.lang === 'en') english.add(`${rules.origin}${url}`);
  }
  for (const address of english) if (!named.includes(address)) found.push(`llms.txt does not name ${address}`);
  for (const address of named) if (!english.has(address) && (address.startsWith(rules.origin) || !linkAllowed(address, rules))) found.push(`llms.txt names ${address}, which is no English page for search engines and no link the site may make`);
  return found;
};

// What search engines are told: with index closed (the default) robots.txt is
// the closed text and there is no sitemap; with index open robots.txt is the
// open text, and sitemap.xml lists exactly the pages that say "index, follow",
// each with the hreflang links its head has. The robots meta tag and the
// canonical address of each page are checked with the pages.
export const searchProblems = (site, rules = RULES) => {
  const found = [];
  const robotsTxt = site.files.includes('/robots.txt') ? site.read('/robots.txt').toString('utf8') : '';
  if (rules.index !== 'open') {
    if (robotsTxt !== ROBOTS_TXT) found.push(`robots.txt is not exactly ${JSON.stringify(ROBOTS_TXT)}`);
    if (site.files.includes('/sitemap.xml')) found.push('sitemap.xml is there while index is closed');
    return found;
  }
  if (robotsTxt !== ROBOTS_TXT_OPEN(rules.origin)) found.push(`robots.txt is not exactly ${JSON.stringify(ROBOTS_TXT_OPEN(rules.origin))}`);
  if (!site.files.includes('/sitemap.xml')) return [...found, 'there is no sitemap.xml while index is open'];
  const xml = site.read('/sitemap.xml').toString('utf8');
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">')) found.push('sitemap.xml does not start as a sitemap with hreflang links');
  const listed = new Map();
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = decode(/<loc>([^<]*)<\/loc>/.exec(m[1])?.[1] ?? '');
    if (listed.has(loc)) found.push(`sitemap.xml lists ${loc} twice`);
    listed.set(loc, [...m[1].matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((link) => `${link[1]} ${decode(link[2])}`).sort());
  }
  for (const [url, html] of site.pages) {
    const tags = tagsOf(html);
    const indexable = tags.some((tag) => tag.name === 'meta' && tag.attrs.name === 'robots' && tag.attrs.content === ROBOTS_OPEN);
    const address = `${rules.origin}${url}`;
    if (!indexable) {
      if (listed.has(address)) found.push(`sitemap.xml lists ${url}, which search engines may not index`);
      continue;
    }
    if (!listed.has(address)) {
      found.push(`sitemap.xml does not list ${url}`);
      continue;
    }
    const head = tags.filter((tag) => tag.name === 'link' && tag.attrs.rel === 'alternate').map((tag) => `${tag.attrs.hreflang} ${tag.attrs.href}`).sort();
    if (JSON.stringify(head) !== JSON.stringify(listed.get(address))) found.push(`sitemap.xml: the languages of ${url} are not those its head names`);
    listed.delete(address);
  }
  for (const loc of listed.keys()) found.push(`sitemap.xml lists ${loc}, which is not a page of the site`);
  return found;
};

// 4. Search engines, in both modes.
export const search = step(`search engines: index ${RULES.index} as built, and index open built aside: the robots words, robots.txt, sitemap.xml, llms.txt and the structured data`, ({ site, builtWith }) => {
  if (readFileSync(join(root, 'site', 'robots.txt'), 'utf8') !== ROBOTS_TXT) fail(`site/robots.txt is not exactly ${JSON.stringify(ROBOTS_TXT)}`);
  for (const problem of [...searchProblems(site), ...structuredProblems(site), ...llmsProblems(site)]) fail(`dist: ${problem}`);
  const openRules = { ...RULES, index: 'open' };
  const open = builtWith('open', { settings: { index: 'open' }, pseudo: true });
  const openPages = checkPages(open, (message) => fail(`index open: ${message}`), openRules);
  const openFound = [...searchProblems(open, openRules), ...structuredProblems(open, openRules), ...llmsProblems(open, openRules)];
  for (const problem of openFound) fail(`index open: ${problem}`);
  for (const problem of filesProblems(open, openRules)) fail(`index open: ${problem}`);
  // The rule must be able to fail.
  const sitemap = open.read('/sitemap.xml').toString('utf8');
  const altered = (files) => ({ ...open, files: [...new Set([...open.files, ...Object.keys(files)])], read: (url) => (url in files ? Buffer.from(files[url]) : open.read(url)) });
  const firstUrl = /<url>[\s\S]*?<\/url>\n/.exec(sitemap)[0];
  const cases = proves(
    (input) => searchProblems(input.site, input.rules),
    'search engines',
    [
      [{ site: altered({ '/robots.txt': ROBOTS_TXT }), rules: openRules }, 'robots.txt is not exactly'],
      [{ site: altered({ '/sitemap.xml': sitemap.replace(firstUrl, '') }), rules: openRules }, 'sitemap.xml does not list /'],
      [{ site: altered({ '/sitemap.xml': sitemap.replace('</urlset>', `<url>\n<loc>${RULES.origin}/signed-in/</loc>\n</url>\n</urlset>`) }), rules: openRules }, 'sitemap.xml lists /signed-in/, which search engines may not index'],
      [{ site: altered({ '/sitemap.xml': sitemap.replace('</urlset>', `<url>\n<loc>${RULES.origin}/nothing/</loc>\n</url>\n</urlset>`) }), rules: openRules }, 'which is not a page of the site'],
      [{ site: altered({ '/sitemap.xml': sitemap.replace(/<xhtml:link rel="alternate" hreflang="x-default"[^\n]*\n/, '') }), rules: openRules }, 'the languages of / are not those its head names'],
      [{ site: { ...open, files: open.files.filter((url) => url !== '/sitemap.xml') }, rules: openRules }, 'there is no sitemap.xml while index is open'],
      [{ site: altered({ '/sitemap.xml': sitemap }), rules: { ...RULES, index: 'closed' } }, 'robots.txt is not exactly'],
      [{ site: altered({ '/sitemap.xml': sitemap }), rules: { ...RULES, index: 'closed' } }, 'sitemap.xml is there while index is closed'],
    ],
  );
  const first = open.pages.get('/');
  const withFirst = (html, url = '/') => ({ ...open, pages: new Map([[url, html]]) });
  const closedRules = { ...RULES, index: 'closed' };
  const dataCases = proves(
    (input) => structuredProblems(input.site, input.rules ?? openRules),
    'the structured data',
    [
      [{ site: withFirst(first), rules: closedRules }, '1 blocks of structured data, expected 0'],
      [{ site: withFirst(first.replace(/<script type="application\/ld\+json">.*?<\/script>\n/, '')) }, '0 blocks of structured data, expected 1'],
      [{ site: withFirst(first.replace(/<link rel="alternate"[^>]*>\n/g, ''), '/features/') }, '/features/: 1 blocks of structured data, expected 0'],
      [{ site: withFirst(first.replace('"@context":"https://schema.org",', '"@context":"https://schema.org"')) }, 'is not JSON-LD of schema.org'],
      [{ site: withFirst(first.replace('"description":"HomeSM', '"description":"Another HomeSM')) }, 'in other words than the page'],
      [{ site: withFirst(first.replace('"price":"0"', '"price":"5"')) }, 'does not say that the app is free'],
      [{ site: withFirst(first.replace('"sameAs":[', '"sameAs":["https://brand.example/",')) }, 'names https://brand.example/, which is no page'],
      [{ site: withFirst(first.replace(`"downloadUrl":"${RULES.origin}/download/"`, `"downloadUrl":"${RULES.origin}/nowhere/"`)) }, 'names https://home-sm.com/nowhere/, which is no page'],
    ],
  );
  const llms = open.read('/llms.txt').toString('utf8');
  const llmsCases = proves(
    (input) => llmsProblems(input.site, input.rules ?? openRules),
    'llms.txt',
    [
      [{ site: open, rules: closedRules }, 'llms.txt is there while index is closed'],
      [{ site: { ...open, files: open.files.filter((url) => url !== '/llms.txt') } }, 'there is no llms.txt while index is open'],
      [{ site: altered({ '/llms.txt': llms.replace('# HomeSM\n', '') }) }, 'llms.txt does not start with its title'],
      [{ site: altered({ '/llms.txt': llms.replace(/- \[[^\]]*\]\([^)]*\/features\/\)[^\n]*\n/, '') }) }, 'llms.txt does not name https://home-sm.com/features/'],
      [{ site: altered({ '/llms.txt': `${llms}- [x](${RULES.origin}/signed-in/)\n` }) }, 'names https://home-sm.com/signed-in/, which is no English page'],
      [{ site: altered({ '/llms.txt': `${llms}- [x](https://brand.example/)\n` }) }, 'names https://brand.example/, which is no English page'],
      [{ site: altered({ '/llms.txt': `${llms}some words\n` }) }, 'is not a link'],
      [{ site: altered({ '/llms.txt': `${llms}- [x](${RULES.origin}/features/)\n` }) }, 'twice'],
    ],
  );
  return `${open.pages.size} pages with index open, ${(sitemap.match(/<url>/g) ?? []).length} in its sitemap, ${openPages.links} addresses; ${cases + dataCases + llmsCases} test cases`;
});
