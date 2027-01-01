// The weight of what a visitor's browser fetches.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { root } from '../build.mjs';
import { readLocales } from '../lib/texts.mjs';
import { fail, step, tagsOf, kB, readJsonFile, noise, addressesOf, testSheet, testPage, testSite, proves } from './common.mjs';
import { languageListProblems } from './languages.mjs';

// The weight a visitor's browser fetches (requirements section 9), for every
// page of the site's own (not the documents under /docs/, not the release
// notes under /releases/), in bytes as the host sends them, compressed with
// gzip: a page's HTML, the style sheets it loads together, the scripts it
// loads together; and, as a file, each picture it loads at once.
// A page in another language than English may be longer: the same sentences
// take 5 to 20 percent more bytes in Greek, Ukrainian or Japanese, and the
// English page, at 35 kB, has room for the list of languages (docs/languages.md)
// and for every section of the first page in both of its versions.
export const LIMITS = { html: 35000, htmlTranslated: 42000, sheets: 20000, scripts: 8000, art: 16000, onDemand: 12000, onDemandArt: 16000, eagerPicture: 150000 };
// The attributes that name a script a page's script fetches only when it is
// wanted: a drawing that comes near the screen (data-load-script, site.js),
// the work the demo asks for (data-demo-work, demo.js) and the offers of the
// languages (data-lang-offer, site.js). Each such script
// has its own limit, kept out of the others (requirements section 9), and
// must be a file of the site.
export const ON_DEMAND = ['data-load-script', 'data-demo-work', 'data-lang-offer'];
// Of those, the scripts that only draw (the first page's animation of many
// homes): each has the larger limit of a drawing (requirements section 9).
export const ON_DEMAND_ART = ['many-homes.js'];
// The scripts that only draw (the first page's house): a page may load one,
// which starts after the page has loaded, so it is kept out of the scripts'
// limit and has its own (requirements section 9).
export const ART_SCRIPTS = ['house.js'];
// A film (requirements section 9): a block of the page (an element with
// data-film, the first page's section of the films) that loads nothing of
// its films with the page. Its own HTML has a limit of its own, kept out of
// the page's (the page is counted without it). Each film in it (an element
// with data-js) is fetched when the visitor presses Play: its script with
// the films' player (the block's data-player) together, at most the limit
// of that film (its script's name); the script of its words in the
// page's language (data-words), fetched with it, at most the limit of that
// film's words; its style sheet (data-css); each of its
// pictures (data-pics) as a file; and the block's stills, lazy, at most a
// picture's limit.
export const FILM = { block: 3000, scripts: { 'family.js': 52000, 'tech.js': 23000 }, words: { 'family.js': 4500, 'tech.js': 9500 }, sheet: 10000, picture: 180000 };
// The address prefixes of the languages other than English (/de/, /zh-hans/).
const TRANSLATED = readJsonFile(join(root, 'site', 'i18n', 'locales.json')).filter((entry) => entry.tag !== 'en').map((entry) => `/${entry.tag.toLowerCase()}/`);
export const htmlLimitOf = (url) => (TRANSLATED.some((prefix) => url.startsWith(prefix)) ? LIMITS.htmlTranslated : LIMITS.html);
const baseName = (url) => url.replace(/^.*\//, '').replace(/\.[0-9a-f]{10}\./, '.');
const laterLimit = (url) => (ON_DEMAND_ART.includes(baseName(url)) ? LIMITS.onDemandArt : LIMITS.onDemand);
// Where the element whose start tag is at `at` ends: after its closing tag,
// counting the elements of the same name inside it.
export const elementEnd = (html, at, name) => {
  const pattern = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  pattern.lastIndex = at;
  let depth = 0;
  for (let m = pattern.exec(html); m; m = pattern.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return html.length;
};
const drawing = (tag) => tag.name === 'script' && tag.attrs.src && ART_SCRIPTS.includes(baseName(tag.attrs.src));
export const gzipped = (content) => gzipSync(content).length;

// The weight of every page of the site's own (requirements section 9, not
// the documents and not the release notes): its HTML, the style sheets it
// loads together and the scripts it loads together, each file as it is and
// compressed with gzip, as the host sends it; and each picture it loads at
// once, as a file. A picture loads with the page unless it says
// loading="lazy"; a <picture> loads as its <img> says, its <source>s too;
// and a picture any other element names (an <image> of an SVG, a poster, an
// <input type="image">) loads at once, for only <img> can wait. A style
// sheet loads no picture (files.mjs).
export const PICTURE = /\.(webp|png|jpe?g|gif|svg|avif|ico|bmp)$/i;
export const ownPage = (url) => !url.startsWith('/docs/') && !url.startsWith('/releases/');
export const weightOf = (site) => {
  const fileSet = new Set(site.files);
  const sizes = new Map();
  const sizeOf = (url) => {
    if (!sizes.has(url)) {
      const content = fileSet.has(url) ? site.read(url) : Buffer.alloc(0);
      sizes.set(url, { url, raw: content.length, gz: gzipped(content), missing: !fileSet.has(url) });
    }
    return sizes.get(url);
  };
  const together = (list) => ({ files: list.map(({ url }) => url), raw: list.reduce((sum, file) => sum + file.raw, 0), gz: list.reduce((sum, file) => sum + file.gz, 0) });
  const pages = [];
  for (const [url, html] of site.pages) {
    if (!ownPage(url)) continue;
    const tags = tagsOf(html);
    const loaded = (pick) => [...new Set(tags.flatMap(pick))].map(sizeOf);
    const eager = new Set();
    const pictureRanges = [...html.matchAll(/<picture\b[\s\S]*?<\/picture>/gi)].map((m) => [m.index, m.index + m[0].length, /<img\b[^>]*\bloading="lazy"/i.test(m[0])]);
    for (const tag of tags) {
      if (['a', 'link', 'script'].includes(tag.name)) continue;
      if (['img', 'source'].includes(tag.name)) {
        const picture = pictureRanges.find(([from, to]) => tag.at > from && tag.at < to);
        const lazy = picture ? picture[2] : tag.attrs.loading === 'lazy';
        if (lazy) continue;
        for (const attr of ['src', 'srcset']) if (tag.attrs[attr]) for (const address of addressesOf(attr, tag.attrs[attr])) if (address.startsWith('/')) eager.add(address);
        continue;
      }
      for (const attr of ['src', 'href', 'xlink:href', 'srcset', 'poster']) {
        if (tag.attrs[attr]) for (const address of addressesOf(attr, tag.attrs[attr])) if (address.startsWith('/') && PICTURE.test(address.split('#')[0])) eager.add(address.split('#')[0]);
      }
    }
    // The films' blocks: counted apart, and the page without them.
    const blocks = tags.filter((tag) => 'data-film' in tag.attrs).map((tag) => [tag.at, elementEnd(html, tag.at, tag.name), tag]);
    const outer = blocks.filter(([from], i) => !blocks.some(([a, b], j) => j !== i && a < from && from < b));
    const films = outer.map(([from, to, tag]) => {
      const inside = tags.filter((other) => other.at > from && other.at < to);
      const player = tag.attrs['data-player'] ? sizeOf(tag.attrs['data-player']) : null;
      const block = Buffer.from(html.slice(from, to));
      return {
        html: { raw: block.length, gz: gzipped(block) },
        player,
        films: inside.filter((film) => film.attrs['data-js']).map((film) => ({
          script: sizeOf(film.attrs['data-js']),
          words: film.attrs['data-words'] ? sizeOf(film.attrs['data-words']) : null,
          sheet: film.attrs['data-css'] ? sizeOf(film.attrs['data-css']) : null,
          pictures: (film.attrs['data-pics'] ?? '').split(/\s+/).filter(Boolean).map(sizeOf),
        })),
        stills: [...new Set(inside.filter((still) => ['img', 'source'].includes(still.name)).flatMap((still) => ['src', 'srcset'].flatMap((attr) => (still.attrs[attr] ? addressesOf(attr, still.attrs[attr]) : []))))].map(sizeOf),
      };
    });
    let rest = html;
    for (const [from, to] of [...outer].reverse()) rest = rest.slice(0, from) + rest.slice(to);
    const body = Buffer.from(rest);
    pages.push({
      url,
      html: { raw: body.length, gz: gzipped(body) },
      films,
      sheets: together(loaded((tag) => (tag.name === 'link' && tag.attrs.rel === 'stylesheet' && tag.attrs.href ? [tag.attrs.href] : []))),
      scripts: together(loaded((tag) => (tag.name === 'script' && tag.attrs.src && !drawing(tag) ? [tag.attrs.src] : []))),
      art: loaded((tag) => (drawing(tag) ? [tag.attrs.src] : [])),
      later: loaded((tag) => ON_DEMAND.flatMap((attr) => (tag.attrs[attr] ? [tag.attrs[attr]] : []))),
      pictures: [...eager].sort().map((address) => ({ url: address, bytes: sizeOf(address).raw })),
    });
  }
  return { pages, left: [...site.pages.keys()].filter((url) => !ownPage(url)).length };
};
export const fileNames = (files) => files.map((url) => url.replace(/^.*\//, '').replace(/\.[0-9a-f]{10}\./, '.')).join(' + ');
export const weightProblems = (weight) => {
  const found = [];
  for (const page of weight.pages) {
    if (page.html.gz > htmlLimitOf(page.url)) found.push(`${page.url}: its HTML is ${kB(page.html.gz)} compressed, over ${kB(htmlLimitOf(page.url))}`);
    if (page.sheets.gz > LIMITS.sheets) found.push(`${page.url}: its style sheets are ${kB(page.sheets.gz)} compressed together (${fileNames(page.sheets.files)}), over ${kB(LIMITS.sheets)}`);
    if (page.scripts.gz > LIMITS.scripts) found.push(`${page.url}: its scripts are ${kB(page.scripts.gz)} compressed together (${fileNames(page.scripts.files)}), over ${kB(LIMITS.scripts)}`);
    if (page.art.length > 1) found.push(`${page.url} loads ${page.art.length} drawing scripts (${fileNames(page.art.map(({ url }) => url))}), more than one`);
    for (const art of page.art) if (art.gz > LIMITS.art) found.push(`${page.url}: its drawing script ${fileNames([art.url])} is ${kB(art.gz)} compressed, over ${kB(LIMITS.art)}`);
    for (const later of page.later) {
      if (later.missing) found.push(`${page.url} names ${later.url} as a script to fetch on demand, which the site does not have`);
      else if (later.gz > laterLimit(later.url)) found.push(`${page.url}: the script it fetches on demand, ${fileNames([later.url])}, is ${kB(later.gz)} compressed, over ${kB(laterLimit(later.url))}`);
    }
    for (const picture of page.pictures) if (picture.bytes > LIMITS.eagerPicture) found.push(`${page.url} loads ${picture.url} at once, ${kB(picture.bytes)}, over ${kB(LIMITS.eagerPicture)}`);
    for (const block of page.films) {
      const missing = (file) => file.missing && found.push(`${page.url}: its film block names ${file.url}, which the site does not have`);
      if (block.html.gz > FILM.block) found.push(`${page.url}: its film block is ${kB(block.html.gz)} compressed, over ${kB(FILM.block)}`);
      if (!block.player) found.push(`${page.url}: its film block names no player (data-player)`);
      else missing(block.player);
      for (const film of block.films) {
        const name = baseName(film.script.url), limit = FILM.scripts[name];
        missing(film.script);
        if (!limit) found.push(`${page.url}: the film ${name} is not one the check has a limit for (FILM.scripts)`);
        else if (film.script.gz + (block.player?.gz ?? 0) > limit) found.push(`${page.url}: the film ${name} with its player is ${kB(film.script.gz + (block.player?.gz ?? 0))} compressed, over ${kB(limit)}`);
        if (!film.words) found.push(`${page.url}: the film ${name} names no script of its words (data-words)`);
        else if (!film.words.missing && FILM.words[name] && film.words.gz > FILM.words[name]) found.push(`${page.url}: the words of the film ${name}, ${fileNames([film.words.url])}, are ${kB(film.words.gz)} compressed, over ${kB(FILM.words[name])}`);
        if (film.words) missing(film.words);
        if (!film.sheet) found.push(`${page.url}: the film ${name} names no style sheet (data-css)`);
        else if (!film.sheet.missing && film.sheet.gz > FILM.sheet) found.push(`${page.url}: the style sheet of the film ${name}, ${fileNames([film.sheet.url])}, is ${kB(film.sheet.gz)} compressed, over ${kB(FILM.sheet)}`);
        if (film.sheet) missing(film.sheet);
        for (const picture of film.pictures) {
          missing(picture);
          if (picture.raw > FILM.picture) found.push(`${page.url}: the film ${name} shows ${picture.url}, ${kB(picture.raw)}, over ${kB(FILM.picture)}`);
        }
      }
      for (const still of block.stills) {
        missing(still);
        if (still.raw > LIMITS.eagerPicture) found.push(`${page.url}: the film block's still ${still.url} is ${kB(still.raw)}, over ${kB(LIMITS.eagerPicture)}`);
      }
    }
  }
  return found;
};
// The table of the weight: each page's HTML, its sheets and its scripts, as
// they are and compressed, in kB.
export const weightTable = (weight) => {
  const width = Math.max(4, ...weight.pages.map(({ url }) => url.length));
  const cell = (part) => `${(part.raw / 1000).toFixed(1).padStart(7)} ${(part.gz / 1000).toFixed(1).padStart(6)}`;
  const head = (word) => word.padStart(14);
  const lines = [
    `  ${''.padEnd(width)}  ${head('HTML')}  ${head('style sheets')}  ${head('scripts')}`,
    `  ${'page'.padEnd(width)}  ${head('raw   gzip')}  ${head('raw   gzip')}  ${head('raw   gzip')}`,
    ...weight.pages.map((page) => `  ${page.url.padEnd(width)}  ${cell(page.html)}  ${cell(page.sheets)}  ${cell(page.scripts)}`),
  ];
  for (const page of weight.pages) for (const art of page.art) lines.push(`  ${page.url} draws with ${fileNames([art.url])} after it has loaded: ${kB(art.raw)}, ${kB(art.gz)} compressed`);
  for (const page of weight.pages) for (const later of page.later) lines.push(`  ${page.url} fetches ${fileNames([later.url])} on demand: ${kB(later.raw)}, ${kB(later.gz)} compressed`);
  for (const page of weight.pages) for (const picture of page.pictures) lines.push(`  ${page.url} loads ${picture.url} at once: ${kB(picture.bytes)}`);
  for (const page of weight.pages) {
    for (const block of page.films) {
      const films = block.films.map((film) => `${fileNames([film.script.url])} ${kB(film.script.gz)}, its words ${kB(film.words?.gz ?? 0)} and its sheet ${kB(film.sheet?.gz ?? 0)}${film.pictures.length ? `, ${film.pictures.length} pictures of at most ${kB(Math.max(...film.pictures.map((picture) => picture.raw)))}` : ''}`);
      lines.push(`  ${page.url} has a film block of ${kB(block.html.raw)}, ${kB(block.html.gz)} compressed, counted apart; on Play: the player ${kB(block.player?.gz ?? 0)}, ${films.join('; ')} (compressed); stills of at most ${kB(Math.max(0, ...block.stills.map((still) => still.raw)))}`);
    }
  }
  return lines.join('\n');
};

// 10. The weight of what a visitor's browser fetches, for every page of the
// site's own; and the first page with every language of locales.json live.
export const weight = step(`weight: every page of the site's own at most ${kB(LIMITS.html)} of HTML (${kB(LIMITS.htmlTranslated)} in another language than English), ${kB(LIMITS.sheets)} of style sheets and ${kB(LIMITS.scripts)} of scripts compressed, at most one drawing script of ${kB(LIMITS.art)}, each script fetched on demand at most ${kB(LIMITS.onDemand)} (a drawing ${kB(LIMITS.onDemandArt)}), each picture it loads at once at most ${kB(LIMITS.eagerPicture)}; a film block at most ${kB(FILM.block)} of HTML apart from the page, each film with the player at most ${Object.entries(FILM.scripts).map(([name, limit]) => `${kB(limit)} (${name})`).join(' and ')}, its words in the page's language ${Object.entries(FILM.words).map(([name, limit]) => `${kB(limit)} (${name})`).join(' and ')}, its sheet ${kB(FILM.sheet)}, each picture ${kB(FILM.picture)}, each still ${kB(LIMITS.eagerPicture)}; the first page with every language live`, ({ site, scratch, builtWith }) => {
  const weight = weightOf(site);
  for (const problem of weightProblems(weight)) fail(problem);
  console.log(weightTable(weight));
  console.log(`  (not counted: the ${weight.left} documents under /docs/ and pages of release notes under /releases/)`);

  // Every language of locales.json live, built aside with English texts in
  // each: the first page stays under the weight, and its list of languages
  // is written once.
  const i18n = join(scratch, 'i18n-all');
  const locales = readJsonFile(join(root, 'site', 'i18n', 'locales.json')).map((entry) => ({ ...entry, status: 'live' }));
  mkdirSync(i18n, { recursive: true });
  writeFileSync(join(i18n, 'locales.json'), JSON.stringify(locales, null, 2));
  for (const entry of locales) cpSync(join(root, 'site', 'i18n', 'en'), join(i18n, entry.tag), { recursive: true });
  const all = builtWith('all-languages', { i18n });
  const allLive = readLocales(i18n).live;
  const allHome = weightOf({ ...all, pages: new Map([['/', all.pages.get('/') ?? '']]) });
  for (const problem of weightProblems(allHome)) fail(`with all ${allLive.length} languages live: ${problem}`);
  for (const problem of languageListProblems(all.pages.get('/') ?? '', '/', allLive)) fail(`with all ${allLive.length} languages live: ${problem}`);
  const home = allHome.pages[0]?.html ?? { raw: 0, gz: 0 };
  console.log(`  with all ${allLive.length} languages of locales.json live, the first page's HTML is ${kB(home.raw)}, ${kB(home.gz)} compressed`);

  // The rule must be able to fail, on what is compressed: a page's HTML, its
  // sheets together and its scripts together, over their limits once
  // compressed; a page large before compression and small after it passes;
  // the documents and the release notes are not counted.
  const sheet = (name) => `/assets/${name}.0123456789.css`;
  const script = (name) => `/assets/${name}.0123456789.js`;
  const heavy = {
    [sheet('home')]: noise(26000),
    [sheet('wide')]: noise(16000),
    [script('site')]: noise(10000),
    [script('filter')]: noise(8000),
    [script('house')]: noise(36000),
    '/assets/house.1123456789.js': noise(24000),
    [script('later')]: noise(28000),
    '/assets/later.1123456789.js': noise(16000),
    [script('many-homes')]: noise(36000),
    '/assets/many-homes.1123456789.js': noise(26000),
    '/assets/big.0123456789.webp': 'x'.repeat(LIMITS.eagerPicture + 1),
  };
  const page = (url, options = {}) => testPage({ url, ...options });
  // A film block: the player, a film's script and sheet, its pictures, a
  // still (noise compresses to about half its length).
  const filmFiles = {
    '/assets/film-player.0123456789.js': noise(2000),
    '/assets/film/family.0123456789.js': noise(46000),
    '/assets/film/family.1123456789.js': noise(104000),
    '/assets/film/tech.0123456789.js': noise(20000),
    '/assets/film/tech.1123456789.js': noise(48000),
    '/assets/film/other.0123456789.js': noise(1000),
    '/assets/film/words/family.de.0123456789.js': noise(8000),
    '/assets/film/words/family.de.1123456789.js': noise(10000),
    '/assets/film/words/tech.de.0123456789.js': noise(14000),
    '/assets/film/family.0123456789.css': noise(9000),
    '/assets/film/family.1123456789.css': noise(22000),
    '/assets/film/shots/a.0123456789.webp': 'x'.repeat(FILM.picture),
    '/assets/film/shots/b.0123456789.webp': 'x'.repeat(FILM.picture + 1),
    '/assets/film/still.0123456789.webp': 'x'.repeat(LIMITS.eagerPicture),
    '/assets/film/still.1123456789.webp': 'x'.repeat(LIMITS.eagerPicture + 1),
  };
  const filmBlock = ({ player = '/assets/film-player.0123456789.js', js = '/assets/film/family.0123456789.js', said = js.includes('tech') ? '/assets/film/words/tech.de.0123456789.js' : '/assets/film/words/family.de.0123456789.js', css = '/assets/film/family.0123456789.css', pics = '', still = '/assets/film/still.0123456789.webp', words = '' } = {}) =>
    `<section data-film${player ? ` data-player="${player}"` : ''}><div><div class="film" data-js="${js}"${said ? ` data-words="${said}"` : ''}${css ? ` data-css="${css}"` : ''}${pics ? ` data-pics="${pics}"` : ''}><picture><source srcset="${still} 1080w" sizes="22rem"><img alt="" src="${still}" loading="lazy"></picture></div></div><p>${words}</p></section>`;
  const loads = (names) => names.map((name) => `<script src="${script(name)}" defer></script>`).join('');
  const cases = proves(
    (input) => weightProblems(weightOf(input)),
    'the weight',
    [
      [testSite({ '/': page('/', { body: `<p>${noise(80000)}</p>` }) }), '/: its HTML is'],
      [testSite({ '/de/': page('/de/', { body: `<p>${noise(80000)}</p>` }) }), '/de/: its HTML is'],
      [testSite({ '/': page('/', { sheets: [testSheet('/'), sheet('home'), sheet('wide')] }) }, heavy), '/: its style sheets are'],
      [testSite({ '/': page('/', { head: loads(['site', 'filter']) }) }, heavy), '/: its scripts are'],
      [testSite({ '/signed-in/': page('/signed-in/', { head: loads(['site', 'filter']) }) }, heavy), '/signed-in/: its scripts are'],
      [testSite({ '/': page('/', { head: loads(['house']) }) }, heavy), '/: its drawing script house.js is'],
      [testSite({ '/': page('/', { body: '<div data-load-script="/assets/later.0123456789.js"></div>' }) }, heavy), '/: the script it fetches on demand, later.js, is'],
      [testSite({ '/': page('/', { body: '<div data-load-script="/assets/many-homes.0123456789.js"></div>' }) }, heavy), '/: the script it fetches on demand, many-homes.js, is'],
      [testSite({ '/': page('/', { body: '<div data-load-script="/assets/later.1123456789.js"></div><div data-load-script="/assets/later.0123456789.js"></div>' }) }, heavy), '/: the script it fetches on demand, later.js, is'],
      [testSite({ '/': page('/', { body: '<div data-load-script="/assets/gone.0123456789.js"></div>' }) }, heavy), 'which the site does not have'],
      [testSite({ '/': page('/', { head: `${loads(['site'])}<script src="/assets/house.1123456789.js" defer></script><script src="${script('house')}" defer></script>` }) }, heavy), '/ loads 2 drawing scripts'],
      [testSite({ '/about/': page('/about/', { body: '<img alt="" src="/assets/big.0123456789.webp">' }) }, heavy), '/about/ loads /assets/big.0123456789.webp at once'],
      [testSite({ '/': page('/', { body: '<picture><source srcset="/assets/big.0123456789.webp 2x"><img alt="" src="/assets/a.webp"></picture>' }) }, heavy), '/ loads /assets/big.0123456789.webp at once'],
      [testSite({ '/': page('/', { body: '<svg viewBox="0 0 10 10"><image href="/assets/big.0123456789.webp" width="10" height="10"/></svg>' }) }, heavy), '/ loads /assets/big.0123456789.webp at once'],
      [testSite({ '/': page('/', { body: '<svg viewBox="0 0 10 10"><image xlink:href="/assets/big.0123456789.webp#x" width="10" height="10"/></svg>' }) }, heavy), '/ loads /assets/big.0123456789.webp at once'],
      [testSite({ '/': page('/', { body: '<input type="image" alt="Go" src="/assets/big.0123456789.webp">' }) }, heavy), '/ loads /assets/big.0123456789.webp at once'],
      [testSite({ '/': page('/', { body: '<picture><source srcset="/assets/big.0123456789.webp 2880w" sizes="40rem"><img alt="" src="/assets/a.webp" fetchpriority="high"></picture>' }) }, heavy), '/ loads /assets/big.0123456789.webp at once'],
      [testSite({ '/': page('/', { body: filmBlock({ words: noise(7000) }) }) }, filmFiles), '/: its film block is'],
      [testSite({ '/de/': page('/de/', { body: filmBlock({ words: noise(7000) }) }) }, filmFiles), '/de/: its film block is'],
      [testSite({ '/': page('/', { body: `${filmBlock()}<p>${noise(80000)}</p>` }) }, filmFiles), '/: its HTML is'],
      [testSite({ '/': page('/', { body: filmBlock({ js: '/assets/film/family.1123456789.js' }) }) }, filmFiles), '/: the film family.js with its player is'],
      [testSite({ '/': page('/', { body: filmBlock({ js: '/assets/film/tech.1123456789.js' }) }) }, filmFiles), '/: the film tech.js with its player is'],
      [testSite({ '/': page('/', { body: filmBlock({ js: '/assets/film/other.0123456789.js' }) }) }, filmFiles), 'the film other.js is not one the check has a limit for'],
      [testSite({ '/': page('/', { body: filmBlock({ css: '/assets/film/family.1123456789.css' }) }) }, filmFiles), 'the style sheet of the film family.js'],
      [testSite({ '/': page('/', { body: filmBlock({ css: '' }) }) }, filmFiles), 'names no style sheet'],
      [testSite({ '/': page('/', { body: filmBlock({ said: '' }) }) }, filmFiles), 'names no script of its words'],
      [testSite({ '/': page('/', { body: filmBlock({ said: '/assets/film/words/family.de.1123456789.js' }) }) }, filmFiles), 'the words of the film family.js'],
      [testSite({ '/': page('/', { body: filmBlock({ said: '/assets/film/words/family.ar.0123456789.js' }) }) }, filmFiles), 'which the site does not have'],
      [testSite({ '/': page('/', { body: filmBlock({ pics: '/assets/film/shots/a.0123456789.webp /assets/film/shots/b.0123456789.webp' }) }) }, filmFiles), 'shows /assets/film/shots/b.0123456789.webp'],
      [testSite({ '/': page('/', { body: filmBlock({ still: '/assets/film/still.1123456789.webp' }) }) }, filmFiles), 'the film block\'s still /assets/film/still.1123456789.webp'],
      [testSite({ '/': page('/', { body: filmBlock({ player: '' }) }) }, filmFiles), 'names no player'],
      [testSite({ '/': page('/', { body: filmBlock({ js: '/assets/film/gone.0123456789.js' }) }) }, filmFiles), 'which the site does not have'],
    ],
    [
      [testSite({ '/': page('/', { body: `<p>${'A whole smart home in 50 MB. '.repeat(7000)}</p>` }) }), 'a page of 200 kB that compresses to a little'],
      [testSite({ '/': page('/', { head: `${loads(['site'])}<script src="/assets/house.1123456789.js" defer></script>` }) }, heavy), 'a drawing script under its own limit, kept out of the scripts\' limit'],
      [testSite({ '/': page('/', { head: loads(['site']), body: '<div data-load-script="/assets/later.1123456789.js"></div>' }) }, heavy), 'a script fetched on demand under its own limit'],
      [testSite({ '/': page('/', { head: loads(['site']), body: '<div data-load-script="/assets/many-homes.1123456789.js"></div>' }) }, heavy), 'a drawing fetched as it comes near, over the limit of the other scripts fetched on demand and under its own'],
      [testSite({ '/': page('/', { sheets: [testSheet('/'), sheet('home')], head: loads(['site']) }), '/b/': page('/b/', { sheets: [testSheet('/b/'), sheet('wide')], head: loads(['filter']) }) }, heavy), 'pages that are each under the limits, and over them together'],
      [testSite({ '/': page('/', { body: '<img alt="" src="/assets/big.0123456789.webp" loading="lazy"><picture><source srcset="/assets/big.0123456789.webp 2x"><img alt="" src="/assets/a.webp" loading="lazy"></picture><a href="/assets/big.0123456789.webp">the file</a>' }) }, heavy), 'a heavy picture that loads lazily, and a link to it'],
      [testSite({ '/': page('/', { body: `${filmBlock({ pics: '/assets/film/shots/a.0123456789.webp' })}<p>${noise(26000)}</p>` }) }, filmFiles), 'a page under its limit without its film block, and a film under each of its limits'],
      [testSite({ '/': page('/', { body: filmBlock({ js: '/assets/film/tech.0123456789.js' }) }) }, filmFiles), 'the technical film under its own limit'],
      [testSite({ '/docs/x/': page('/docs/x/', { body: `<p>${noise(80000)}</p>`, head: loads(['site', 'filter']) }), '/releases/0.1.0/': page('/releases/0.1.0/', { body: `<p>${noise(80000)}</p>` }) }, heavy), 'a heavy document and heavy release notes'],
    ],
  );
  // Which pictures load at once: an <img> without loading="lazy", and a <picture> by its <img>.
  const eager = weightOf(
    testSite({
      '/': testPage({ body: '<img alt="" src="/assets/a.webp"><img alt="" src="/assets/b.webp" loading="lazy"><picture><source srcset="/assets/c.webp 1x, /assets/d.webp 2x"><img alt="" src="/assets/e.webp"></picture><picture><source srcset="/assets/f.webp"><img alt="" src="/assets/g.webp" loading="lazy"></picture>' }),
    }),
  ).pages[0].pictures.map(({ url }) => url);
  if (eager.join(' ') !== '/assets/a.webp /assets/c.webp /assets/d.webp /assets/e.webp') fail(`the check takes ${eager.join(' ')} for the pictures a page loads at once`);
  return `${weight.pages.length} pages; ${cases + 1} test cases`;
});
