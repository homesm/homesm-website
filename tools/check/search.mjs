// What search engines are told, with index closed and open.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { ROBOTS_OPEN, ROBOTS_TXT, ROBOTS_TXT_OPEN, fail, step, decode, tagsOf, RULES, proves } from './common.mjs';
import { filesProblems } from './files.mjs';
import { checkPages } from './pages.mjs';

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
export const search = step(`search engines: index ${RULES.index} as built, and index open built aside: the robots words, robots.txt and sitemap.xml`, ({ site, builtWith }) => {
  if (readFileSync(join(root, 'site', 'robots.txt'), 'utf8') !== ROBOTS_TXT) fail(`site/robots.txt is not exactly ${JSON.stringify(ROBOTS_TXT)}`);
  for (const problem of searchProblems(site)) fail(`dist: ${problem}`);
  const openRules = { ...RULES, index: 'open' };
  const open = builtWith('open', { settings: { index: 'open' }, pseudo: true });
  const openPages = checkPages(open, (message) => fail(`index open: ${message}`), openRules);
  const openFound = searchProblems(open, openRules);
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
  return `${open.pages.size} pages with index open, ${(sitemap.match(/<url>/g) ?? []).length} in its sitemap, ${openPages.links} addresses; ${cases} test cases`;
});
