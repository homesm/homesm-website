#!/usr/bin/env node
// The checks that need a browser: what the site looks like as it is laid
// out, which tools/check.mjs cannot see in the HTML. It builds the site with
// the pseudo-languages into a temporary folder and opens its pages in
// Chromium, through the Playwright of tools/shots (installed there with
// PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci, tools/shots/README.md); it
// listens on no port: the browser's requests are answered from the folder,
// with the headers of headers.json. tools/check.sh runs it after the check
// when Playwright is installed, and says when it is not.
//
//   - No page is wider than the window at 360 px, in every built language.
//   - The header's links do not overlap the name or the tools at 900, 1000,
//     1100 and 1440 px, in English and the pseudo-languages.
//   - On a phone, in every built language: the live demo's link stands in
//     the header's line, whole and clear of the name; the list of languages
//     the menu opens lies inside the window, and its last language can be
//     scrolled to.
//   - In Technical, on /ar-xb/, the first mark of the memory bar's scale and of the
//     comparison's stands at the inline start (the right) of the last; on /
//     at the left.
//   - Under touch, a link that stands alone (not inside a sentence) is at
//     least 44 px high.
//   - The animation of many homes on the first page: its script is not
//     fetched while the page is at its top; scrolled to, it draws, its words
//     are on the page and its button (at least 44 px) pauses and plays, in
//     every built language, under touch and in Technical.
//   - The films on the first page, at 1440 by 900 and 390 by 844: nothing of
//     a film (the player, its script, its sheet, its pictures) is fetched
//     before Play; the keyboard reaches Play, and Enter plays the family
//     film in Simple, wide or upright as the window is, its time going on;
//     the keyboard reaches its pause button and its time bar, whose arrow
//     moves the film on; scrolled away it pauses, and stays paused; the
//     switch to Technical removes it, and Play there plays the technical
//     film with its pictures; on /de/ and /ar/ the film's words are that
//     language's and only its script of words is fetched, on /ar/ they run
//     right to left; no error in the console and no refusal of the
//     response policy at any point.
//
//   - The language a page opens in (site/scripts/language.js): browsers that
//     ask for one of many languages, one the site does not have, or English
//     come to /, /features/ with a query and a hash, /de/, a document, the
//     release notes and the 404 page, and each ends where it should; no
//     page in English is drawn on the way and nothing is kept; Back leaves
//     the site; a language chosen in the menu or by the offer wins from then
//     on, English too; a browser that keeps nothing, or runs no script, is
//     never moved.
//   - The way to the live demo, with the demo open and a stand-in for its
//     door (tests/demo-door.mjs): nothing is asked before the press; the
//     keyboard alone reaches the button, Copy and the link to the demo; the
//     password is copied as it is and stands in no address and no storage;
//     #open opens the step at once; a demo that does not answer, one that
//     says to wait, a challenge that is too old and a demo without a
//     password each end as they should; without JavaScript the page says
//     that the demo needs it; the longest password and Copy fit their field
//     in every built language on a phone of 360 px and at 1440 px, the
//     password left to right in each.
//
// Each check is first run on a page changed to break it, and fails when it
// does not catch that.
//
//   HOMESM_DOCS  the main project's docs folder (as tools/build.mjs)

import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, relative, sep } from 'node:path';
import { build, docsFolder, root } from './build.mjs';
import { DOOR, PASSWORD, door } from '../tests/demo-door.mjs';
import { walk } from './lib/files.mjs';
import { findPages } from './lib/pages.mjs';
import { readLocales } from './lib/texts.mjs';

const shots = join(root, 'tools', 'shots');
if (!existsSync(join(shots, 'node_modules', 'playwright'))) {
  console.log('the browser: left out, Playwright is not installed in tools/shots (tools/shots/README.md)');
  process.exit(0);
}
const { chromium } = createRequire(join(shots, 'package.json'))('playwright');

const ORIGIN = 'http://check.localhost';
const NAV_WIDTHS = [900, 1000, 1100, 1440];
const NARROW = 360;
const FIGURE_WIDTHS = [NARROW, 800, 1440];
const TOUCH = 44;
const problems = [];
const fail = (message) => problems.push(message);

// The site with the pseudo-languages, built aside.
const out = mkdtempSync(join(tmpdir(), 'homesm-website-browser-'));
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
build({ docs: docsFolder(process.env).dir, out, pseudo: true, log: () => {} });
// And once more with the demo open, whose address stays the public one.
const openOut = mkdtempSync(join(tmpdir(), 'homesm-website-browser-demo-'));
process.on('exit', () => rmSync(openOut, { recursive: true, force: true }));
const DEMO = JSON.parse(readFileSync(join(root, 'site', 'data', 'site.json'), 'utf8')).demo.url;
build({ docs: docsFolder(process.env).dir, out: openOut, pseudo: true, settings: { demo: { status: 'available', url: DEMO } }, log: () => {} });
const { headers } = JSON.parse(readFileSync(join(root, 'headers.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const isFile = (file) => existsSync(file) && statSync(file).isFile();

// Every page of the built site, by its address.
const pages = walk(out)
  .filter((file) => file.endsWith('.html'))
  .map((file) => `/${relative(out, file).split(sep).join('/')}`.replace(/index\.html$/, ''))
  .sort();
const locales = readLocales(join(root, 'site', 'i18n'), { pseudo: true }).built;
const localized = findPages(join(root, 'site', 'pages')).modules.filter((module) => module.localized).map((module) => module.path);
const inLanguage = (locale, path) => (locale.segment ? `/${locale.segment}${path}` : path);

const browser = await chromium.launch();
// A context of the browser that the site answers: the window's size, touch,
// and, for the cases that break a page, a style sheet put into it.
// depth: the view the visitor chose before (the switch's choice, kept as
// 'depth'), such as 'technical'. languages: what the browser asks for
// (navigator.languages), English unless a case says otherwise. answer: what
// the site answers a path with instead, or how late (body => { body, wait }).
const open = async ({ width = 1440, height = 900, touch = false, breakWith = '', depth = '', from = out, javaScriptEnabled = true, languages = ['en-GB'], answer = {} } = {}) => {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', bypassCSP: Boolean(breakWith), javaScriptEnabled, locale: languages[0] });
  if (languages.length > 1) await context.addInitScript((value) => Object.defineProperty(Navigator.prototype, 'languages', { get: () => value }), languages);
  if (depth) await context.addInitScript((value) => localStorage.setItem('depth', value), depth);
  await context.route(`${ORIGIN}/**`, async (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    let file = join(from, path.endsWith('/') ? `${path}index.html` : path);
    let status = 200;
    if (!file.startsWith(from) || !isFile(file)) {
      file = join(from, '404.html');
      status = 404;
    }
    const changed = answer[path] ?? answer[path.replace(/\.[0-9a-f]{10}\./, '.')];
    const { body, wait = 0 } = changed ? changed(readFileSync(file, 'utf8')) : { body: readFileSync(file) };
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    await route.fulfill({ status, headers: { ...headers, 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }, body }).catch(() => null);
  });
  const page = await context.newPage();
  const go = async (path) => {
    await page.goto(`${ORIGIN}${path}`, { waitUntil: 'load' });
    if (breakWith) await page.addStyleTag({ content: breakWith });
    // site.js folds the header's links after it has measured them.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };
  return { context, page, go };
};

// How wide a page is laid out, against the window, once what moves as the
// page starts has come to rest.
const tooWide = async (session, path) => {
  await session.go(path);
  await session.page.evaluate(() => {
    for (const move of document.getAnimations()) if (move instanceof CSSTransition) move.finish();
  });
  const { scroll, window } = await session.page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, window: document.documentElement.clientWidth }));
  return scroll > window ? [`${path} is ${scroll} px wide in a window of ${window} px`] : [];
};

// Each figure's value (its word, its number and unit, and its note's mark)
// within its figure's column, where the figure shows.
const figureProblems = async (session, path, width) => {
  await session.go(path);
  const found = await session.page.evaluate(() =>
    [...document.querySelectorAll('.figure-value')]
      .filter((value) => value.getClientRects().length)
      .flatMap((value) => {
        const room = value.closest('.figure').getBoundingClientRect();
        const parts = [...value.querySelectorAll(':scope > bdi, :scope > sup')].map((part) => part.getBoundingClientRect());
        return parts.some((rect) => rect.left < room.left - 1 || rect.right > room.right + 1) ? [value.textContent.replace(/\s+/g, ' ').trim()] : [];
      }),
  );
  return found.map((text) => `${path} at ${width} px: the figure "${text}" does not fit its column`);
};

// The header's links against the name and the tools: none of them overlaps
// either, where they stand in the header's line.
const navOverlaps = async (session, path, width) => {
  await session.go(path);
  const found = await session.page.evaluate(() => {
    const bar = document.querySelector('.site-header .header-bar');
    const box = (element) => element && element.getBoundingClientRect();
    const brand = box(bar?.querySelector(':scope > .brand'));
    const tools = box(bar?.querySelector('.header-tools'));
    const links = [...document.querySelectorAll('.site-header .site-nav a')].map(box).filter((rect) => rect.width && rect.height);
    const meets = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return links.flatMap((rect, i) => [...(meets(rect, brand) ? [`link ${i + 1} overlaps the name`] : []), ...(meets(rect, tools) ? [`link ${i + 1} overlaps the tools`] : [])]);
  });
  return found.map((what) => `${path} at ${width} px: the header's ${what}`);
};

// The header on a phone: the live demo's link in its line, and the list of
// languages that the menu's button opens.
const phoneHeaderProblems = async (session, path) => {
  await session.go(path);
  const { page } = session;
  const found = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
    const demo = box('.header-demo');
    const text = box('.header-demo span');
    const brand = box('.site-header .header-bar > .brand');
    if (!demo?.width) return ['the live demo is not in its line'];
    return [
      ...(demo.left < brand.right && brand.left < demo.right ? ['the live demo overlaps the name'] : []),
      ...(text.left < demo.left + 4 || text.right > demo.right - 4 || text.top < demo.top || text.bottom > demo.bottom ? ['the live demo\'s words do not fit their button'] : []),
      ...(demo.height < 44 ? [`the live demo is ${demo.height} px high`] : []),
    ];
  });
  await page.click('.menu-button', { timeout: 5000 });
  await page.click('.site-menu .menu-lang', { timeout: 5000 });
  const list = await page.evaluate(async () => {
    const menu = document.querySelector('#lang-menu');
    for (const move of document.getAnimations()) if (move instanceof CSSTransition) move.finish();
    const inside = (rect) => rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= document.documentElement.clientWidth;
    const whole = inside(menu.getBoundingClientRect());
    menu.scrollTop = menu.scrollHeight;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return { whole, last: inside([...menu.querySelectorAll('a')].pop().getBoundingClientRect()) };
  });
  if (!list.whole) found.push('the list of languages reaches out of the window');
  if (!list.last) found.push('its last language cannot be scrolled to');
  return found.map((what) => `${path} on a phone, the header: ${what}`);
};

// The first and the last mark of every scale on a page: the first stands at
// the line's start, the right on a page written right to left.
const scaleProblems = async (session, path, rtl) => {
  await session.go(path);
  const scales = await session.page.evaluate(() =>
    [...document.querySelectorAll('.mb-scale')].map((scale) => {
      const centre = (element) => {
        const rect = element.getBoundingClientRect();
        return rect.left + rect.width / 2;
      };
      return { owner: scale.closest('figure')?.className ?? '', first: centre(scale.querySelector('.mb-q0')), last: centre(scale.querySelector('.mb-q4')) };
    }),
  );
  if (!scales.length) return [`${path}: no scale (.mb-scale) to look at`];
  return scales.filter(({ first, last }) => (rtl ? !(first > last) : !(first < last))).map(({ owner }) => `${path}: the first mark of the scale of ${owner} stands at the ${rtl ? 'left' : 'right'} of the last`);
};

// The animation of many homes (#unique), on the page as it is: site.js has
// not fetched many-homes.js while the page is at its top; scrolled to the
// stage, the script draws on its canvas (has-homes), every word it draws
// is on the page, and its button shows, at least 44 px each way, and pauses
// and plays (aria-pressed changes).
const homesProblems = async (session, path) => {
  await session.go(path);
  const page = session.page;
  const early = await page.evaluate(() => [...document.scripts].some((script) => /many-homes/.test(script.src)));
  await page.locator('.homes-stage').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.homes-stage.has-homes'), null, { timeout: 10000 }).catch(() => null);
  const found = await page.evaluate(() => {
    const stage = document.querySelector('.homes-stage');
    const button = stage?.querySelector('[data-homes-motion]');
    const box = button?.getBoundingClientRect();
    const words = [...(stage?.querySelectorAll('[data-homes-tag]') ?? [])].filter((element) => element.textContent.trim()).length;
    return [
      ...(stage?.classList.contains('has-homes') && stage.querySelector('canvas') ? [] : ['it is not drawn']),
      ...(words >= 20 ? [] : [`only ${words} of its 20 words are on the page`]),
      ...(button && !button.hidden && box.width >= 44 && box.height >= 44 ? [] : ['the button that pauses it is missing or under 44 px']),
    ];
  });
  const pressed = () => page.getAttribute('.homes-stage [data-homes-motion]', 'aria-pressed').catch(() => null);
  const before = await pressed();
  if (before !== null) await page.click('.homes-stage [data-homes-motion]', { timeout: 5000 }).catch(() => null);
  if (before === null || before === (await pressed())) found.push('its button does not pause and play');
  return [...(early ? ['its script is fetched while the page is at its top'] : []), ...found].map((what) => `${path}, the animation of many homes: ${what}`);
};

// Under touch, every link that stands alone in its block (a menu, a list of
// links, a "more" link; not a link inside a sentence) is at least 44 px high,
// as a finger meets it: a card's title link covers its card (::after).
const touchProblems = async (session, path) => {
  await session.go(path);
  const { coarse, small } = await session.page.evaluate((least) => {
    const blockOf = (element) => {
      let at = element.parentElement;
      while (at && /^inline/.test(getComputedStyle(at).display) && getComputedStyle(at).display !== 'inline-block') at = at.parentElement;
      return at;
    };
    const target = (link) => {
      const after = getComputedStyle(link, '::after');
      if (after.content !== 'none' && after.position === 'absolute') for (let at = link.parentElement; at; at = at.parentElement) if (getComputedStyle(at).position !== 'static') return at;
      return link;
    };
    const height = (link) => target(link).getBoundingClientRect().height;
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden' && rect.bottom > -1 && element.checkVisibility?.() !== false;
    };
    const words = (element) => element.textContent.replace(/\s+/g, ' ').trim();
    const small = [...document.querySelectorAll('a[href]')]
      .filter((link) => visible(link) && !link.closest('.skip') && words(link))
      .filter((link) => words(blockOf(link) ?? link) === words(link))
      .filter((link) => height(link) < least - 0.5)
      .map((link) => `"${words(link).slice(0, 40)}" (${Math.round(height(link))} px)`);
    return { coarse: matchMedia('(pointer: coarse)').matches, small };
  }, TOUCH);
  return [...(coarse ? [] : [`${path}: the browser does not say its pointer is coarse under touch`]), ...small.map((what) => `${path}: the link ${what} is under ${TOUCH} px high under touch`)];
};

// The films (#film), on the page as it is, at a window's size.
const filmProblems = async (session, width) => {
  const { page, go } = session;
  const said = [];
  const fetched = [];
  page.on('console', (message) => { if (message.type() === 'error') said.push(`the console says: ${message.text()}`); });
  page.on('pageerror', (error) => said.push(`a script fails: ${error.message}`));
  page.on('request', (request) => fetched.push(new URL(request.url()).pathname));
  await page.addInitScript(() => {
    window.refused = [];
    document.addEventListener('securitypolicyviolation', (event) => window.refused.push(`${event.violatedDirective} ${event.blockedURI}`), true);
  });
  const found = [];
  const filmFiles = () => page.evaluate(() => {
    const block = document.querySelector('[data-film]');
    if (!block) return [];
    return [block.getAttribute('data-player'), ...[...block.querySelectorAll('.film')].flatMap((film) => [film.getAttribute('data-js'), film.getAttribute('data-words'), film.getAttribute('data-css'), ...(film.getAttribute('data-pics') || '').split(' ').filter(Boolean)])];
  });
  const state = () => page.evaluate(() => (window.HomesmFilm && window.HomesmFilm.player ? window.HomesmFilm.player.state() : null));
  const playing = (name) => page.waitForFunction((which) => { const now = window.HomesmFilm?.player?.state(); return now && now.name === which && now.playing && now.time > 0.4; }, name, { timeout: 15000 }).then(() => true, () => false);
  const tall = width < 768;
  await go('/');
  const files = await filmFiles();
  if (files.length < 6) found.push('the film block names too few files');
  await page.waitForTimeout(300);
  const early = fetched.filter((path) => files.includes(path));
  if (early.length) found.push(`fetched before Play: ${early.join(', ')}`);
  // The keyboard reaches Play: Tab from the top of the page.
  let reached = false;
  for (let i = 0; i < 60 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(() => document.activeElement?.matches('[data-name="family"] .film-play') ?? false);
  }
  if (!reached) found.push('the keyboard does not reach the family film\'s Play');
  else await page.keyboard.press('Enter');
  if (!(await playing('family'))) found.push('the family film does not play after Play');
  else {
    const now = await state();
    if (now.tall !== tall) found.push(`the family film is ${now.tall ? 'upright' : 'wide'} in a window of ${width} px`);
    // The focus is on the film's pause button; Tab reaches its time bar, whose arrow moves the film on.
    const focus = () => page.evaluate(() => { const host = document.querySelector('.film-host'); return host && document.activeElement === host ? host.shadowRoot.activeElement?.id ?? '' : ''; });
    if ((await focus()) !== 'play') found.push('the focus is not on the film\'s pause button after Play');
    await page.keyboard.press('Tab');
    if ((await focus()) !== 'scrub') found.push('the keyboard does not reach the film\'s time bar');
    else {
      const before = (await state()).time;
      await page.keyboard.press('ArrowRight');
      if ((await state()).time < before + 4) found.push('the arrow on the time bar does not move the film on');
    }
    // Scrolled away, it pauses, and stays so when it comes back.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(600);
    if ((await state())?.playing) found.push('the film plays on when scrolled away');
    await page.locator('[data-name="family"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    if ((await state())?.playing) found.push('the film starts again by itself when it comes back');
  }
  // Technical: the family film goes; Play there plays the technical film with its pictures.
  await page.click('[data-depth-value="technical"]');
  await page.waitForTimeout(200);
  if ((await state()) || (await page.locator('.film-host').count())) found.push('the family film is still there in Technical');
  await page.locator('[data-name="tech"] .film-play').click({ timeout: 5000 }).catch(() => found.push('the Play of the technical film cannot be pressed'));
  if (!(await playing('tech'))) found.push('the technical film does not play after Play');
  else {
    await page.waitForFunction(() => [...(document.querySelector('.film-host')?.shadowRoot.querySelectorAll('img') ?? [])].some((img) => img.complete && img.naturalWidth > 0), null, { timeout: 10000 }).catch(() => found.push('the technical film shows no picture'));
    const pics = files.filter((path) => /\.webp$/.test(path));
    if (!fetched.some((path) => pics.includes(path))) found.push('the technical film fetched none of its pictures');
  }
  await page.click('[data-depth-value="simple"]');
  // A German and an Arabic page: the film's words are the page's language's,
  // only that language's script of words is fetched, and on /ar/ the words
  // run right to left in a mirrored layout (the stage itself stays placed
  // from its left).
  for (const [path, tag, dir] of [['/de/', 'de', 'ltr'], ['/ar/', 'ar', 'rtl']]) {
    const before = fetched.length;
    await go(path);
    await page.locator('[data-name="family"] .film-play').click({ timeout: 5000 }).catch(() => found.push(`on ${path} the Play of the family film cannot be pressed`));
    if (!(await playing('family'))) { found.push(`on ${path} the family film does not play`); continue; }
    const words = fetched.slice(before).filter((file) => file.includes('/film/words/'));
    if (words.length !== 1 || !new RegExp(`/family\\.${tag}\\.[0-9a-f]{10}\\.js$`).test(words[0])) found.push(`on ${path} the film fetched the words ${words.join(', ') || 'none'}, not only family.${tag}`);
    const look = await page.evaluate((lang) => {
      const host = document.querySelector('.film-host'), shadow = host.shadowRoot;
      const own = window.HomesmFilmWords?.[`family/${lang}`]?.text ?? {};
      const said = shadow.getElementById('copy')?.textContent ?? '';
      // the words of the opening's headline, as the page shows them
      const title = (own['opening.title'] ?? '').replace(/<[^>]*>/g, '').split('\n')[0].trim();
      return { page: document.documentElement.dir, host: getComputedStyle(host).direction, stage: shadow.getElementById('stage')?.lang, copy: getComputedStyle(shadow.getElementById('copy')).direction, fit: getComputedStyle(shadow.getElementById('fit')).direction, title, shown: Boolean(title) && said.replace(/\s+/g, ' ').includes(title.replace(/\s+/g, ' ')) };
    }, tag);
    if (look.page !== dir || look.host !== dir || look.copy !== dir || look.fit !== 'ltr') found.push(`on ${path} the page is ${look.page}, the film ${look.host}, its words ${look.copy}, its stage ${look.fit}`);
    if (look.stage !== tag) found.push(`on ${path} the film's words are marked "${look.stage}", not ${tag}`);
    if (!look.shown) found.push(`on ${path} the film does not show its words in ${tag} ("${look.title}")`);
    await page.evaluate(() => window.HomesmFilm?.player?.stop());
  }
  const refused = await page.evaluate(() => window.refused);
  return [...found, ...said, ...refused.map((what) => `the response policy refused ${what}`)].map((what) => `/ at ${width} px, the films: ${what}`);
};

// The language a page opens in. Where a browser that asks for `languages`
// ends when it comes to `path`: the address, the page's language, the
// language of the offer (or ''), what the browser keeps, and the addresses
// of the pages that were drawn on the way. The page it is moved to answers
// late, so that a page in English would have the time to show.
const PLACES = ['/', '/features/?x=1#y', '/de/', '/docs/', '/releases/', '/404.html'];
const settle = async (page) => {
  await page.waitForLoadState('load');
  await page.waitForFunction(() => !document.documentElement.hidden, null, { timeout: 5000 }).catch(() => null);
  // An offer comes with its words (offers.js).
  await page.waitForFunction(() => !document.querySelector('script[src*="/offers."]') || document.querySelector('.lang-offer-line'), null, { timeout: 5000 }).catch(() => null);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
};
const whereNow = (page) =>
  page.evaluate(() => ({
    at: location.pathname + location.search + location.hash,
    lang: document.documentElement.lang,
    offer: document.querySelector('.lang-offer-line')?.checkVisibility() ? document.querySelector('.lang-offer-line').lang : '',
    kept: (() => { try { return Object.keys(localStorage).join(' '); } catch { return ''; } })(),
  }));
const arrival = async (languages, path, { patience = 100, ...options } = {}) => {
  const late = (body) => ({ body, wait: 400 });
  const session = await open({ languages, answer: Object.fromEntries(locales.flatMap((locale) => ['/', '/features/'].map((page) => [inLanguage(locale, page), locale.segment ? late : (body) => ({ body })]))), ...options });
  const drawn = [];
  await session.context.exposeBinding('drew', (source, address) => drawn.push(address));
  await session.context.addInitScript(() => new PerformanceObserver((list) => list.getEntries().forEach(() => window.drew(location.pathname))).observe({ type: 'paint', buffered: true }));
  await session.page.goto(`${ORIGIN}${path}`, { waitUntil: 'commit' });
  await session.page.waitForTimeout(patience);
  await settle(session.page).catch(() => settle(session.page));
  const now = await whereNow(session.page);
  for (let i = 0; i < 60 && !drawn.includes(now.at.split(/[?#]/)[0]); i++) await session.page.waitForTimeout(50);
  await session.context.close();
  return { ...now, drawn: [...new Set(drawn)] };
};
const arrivalProblems = async (languages, tag, options = {}) => {
  const locale = locales.find((entry) => entry.tag === tag);
  const found = [];
  for (const path of PLACES) {
    const now = await arrival(languages, path, options);
    const moves = locale?.segment && ['/', '/features/?x=1#y'].includes(path);
    const at = moves ? `/${locale.segment}${path}` : path;
    const lang = path === '/de/' ? 'de' : moves ? tag : 'en';
    const offer = path === '/de/' && tag && tag !== 'de' ? tag : '';
    const what = `a browser in ${languages.join(', ')} at ${path}`;
    if (now.at !== at || now.lang !== lang) found.push(`${what} ends at ${now.at} in ${now.lang}, not ${at} in ${lang}`);
    if (now.offer !== offer) found.push(`${what} is offered "${now.offer}", not "${offer}"`);
    if (now.kept) found.push(`${what} keeps ${now.kept}`);
    if (now.drawn.some((address) => address !== at.split(/[?#]/)[0]) || !now.drawn.length) found.push(`${what} draws ${now.drawn.join(', ') || 'nothing'}`);
  }
  return found;
};

// A German browser that chooses: its choice wins over the browser's language.
const choiceProblems = async () => {
  const found = [];
  const expect = async (page, what, wanted) => {
    await settle(page).catch(() => settle(page));
    const now = await whereNow(page);
    for (const [key, value] of Object.entries(wanted)) if (now[key] !== value) found.push(`${what}: ${key} is "${now[key]}", not "${value}"`);
  };
  const choose = async (page, tag, options) => {
    await page.click('.site-header .lang-button');
    await page.click(`.lang-menu [hreflang="${tag}"]`, options);
  };
  const session = await open({ languages: ['de-AT'] });
  const { page, context } = session;
  await context.route('http://elsewhere.localhost/', (route) => route.fulfill({ contentType: 'text/html', body: `<a href="${ORIGIN}/">HomeSM</a>` }));
  await page.goto('http://elsewhere.localhost/');
  await page.click('a');
  await page.waitForURL(`${ORIGIN}/de/`, { timeout: 5000 }).catch(() => null);
  await expect(page, 'a link from elsewhere', { at: '/de/', offer: '' });
  await page.goBack();
  if (page.url() !== 'http://elsewhere.localhost/') found.push(`Back leads to ${page.url()}, not out of the site`);
  await page.goForward();
  await expect(page, 'Forward', { at: '/de/' });
  // The middle button opens English in a tab of its own.
  const [tab] = await Promise.all([context.waitForEvent('page', { timeout: 5000 }).catch(() => null), choose(page, 'en', { button: 'middle' })]);
  if (tab) await expect(tab, 'English in a new tab', { at: '/', lang: 'en', kept: 'lang' });
  else found.push('the middle button opens no tab');
  await tab?.close();
  await page.evaluate(() => localStorage.clear());
  await session.go('/de/');
  await choose(page, 'en');
  await page.waitForURL(`${ORIGIN}/`, { timeout: 5000 }).catch(() => null);
  await expect(page, 'English chosen on /de/', { at: '/', lang: 'en', offer: '' });
  for (const [path, at] of [['/features/', '/features/'], ['/', '/'], ['/de/features/', '/de/features/']]) {
    await page.goto(`${ORIGIN}${path}`);
    await expect(page, `${path} after English was chosen`, { at, offer: '' });
  }
  await page.goto(`${ORIGIN}/docs/`);
  await choose(page, 'fr');
  await page.waitForURL(`${ORIGIN}/fr/`, { timeout: 5000 }).catch(() => null);
  await page.goto(`${ORIGIN}/features/#y`);
  await expect(page, '/features/ after French was chosen on a document', { at: '/fr/features/#y', lang: 'fr' });
  await context.close();
  // The offer's link is a choice too.
  const offered = await open({ languages: ['it-CH', 'en'] });
  await offered.go('/de/');
  await offered.page.click('.lang-offer-line a', { timeout: 5000 }).catch(() => found.push('the offer cannot be pressed'));
  await offered.page.waitForURL(`${ORIGIN}/it/`, { timeout: 5000 }).catch(() => null);
  await expect(offered.page, 'the offer taken on /de/', { at: '/it/', kept: 'lang', offer: '' });
  await offered.context.close();
  // A browser that keeps nothing: refused, or full. The page stays and
  // offers the language, and English can be chosen from /de/.
  for (const [what, prepare] of [
    ['storage refused', () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refused', 'SecurityError'); } })],
    ['storage full', () => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; }],
  ]) {
    const off = await open({ languages: ['de-AT'] });
    await off.context.addInitScript(prepare);
    await off.go('/');
    await expect(off.page, `${what}, at /`, { at: '/', lang: 'en', offer: 'de' });
    await off.go('/de/');
    await choose(off.page, 'en');
    await off.page.waitForURL(`${ORIGIN}/`, { timeout: 5000 }).catch(() => null);
    await expect(off.page, `${what}, English chosen on /de/`, { at: '/', lang: 'en' });
    await off.context.close();
  }
  const still = await open({ languages: ['de-AT'], javaScriptEnabled: false });
  await still.page.goto(`${ORIGIN}/`);
  if (new URL(still.page.url()).pathname !== '/') found.push(`without JavaScript / leads to ${still.page.url()}`);
  await still.context.close();
  // An address that opens the demo's step: the page being left asks nothing.
  const demo = await demoSession({ languages: ['de-AT'], answer: { '/de/demo/': (body) => ({ body, wait: 400 }) } });
  await demo.go('/demo/#open');
  if ((await demo.word()) !== PASSWORD || !demo.page.url().endsWith('/de/demo/#open')) found.push(`/demo/#open ends at ${demo.page.url()} without its password`);
  if (JSON.stringify(demo.asked) !== QUESTIONS) found.push(`/demo/#open asks the demo ${demo.asked.join(', ')}`);
  await demo.context.close();
  return found;
};

// The way to the live demo, on the site built with the demo open. A session
// in which the demo's host answers as a stand-in of `kind` does; `asked` is
// what the page asked of it.
const demoSession = async (options, kind = {}) => {
  const session = await open({ ...options, from: openOut });
  await session.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
  const state = { answer: door({ site: ORIGIN, zeroBits: 10, ...kind }) };
  const asked = [];
  await session.context.route(`${DEMO}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    asked.push(`${request.method()} ${path}`);
    if (path === '/') return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>The demo</title>' });
    const { status, headers: said, body } = state.answer({ method: request.method(), path, origin: request.headers().origin ?? ORIGIN, body: request.postData() });
    await route.fulfill({ status, headers: said, body });
  });
  const said = [];
  session.page.on('console', (message) => message.type() === 'error' && said.push(`the console says: ${message.text()}`));
  session.page.on('pageerror', (error) => said.push(`a script fails: ${error.message}`));
  await session.page.addInitScript(() => {
    window.refused = [];
    document.addEventListener('securitypolicyviolation', (event) => window.refused.push(`${event.violatedDirective} ${event.blockedURI}`), true);
  });
  const word = () => session.page.waitForFunction(() => { const out = document.querySelector('[data-demo-password]'); return out?.checkVisibility() && out.textContent; }, null, { timeout: 15000 }).then((handle) => handle.jsonValue(), () => '');
  return { ...session, state, asked, said, word };
};
const QUESTIONS = JSON.stringify([`GET ${DOOR}`, `POST ${DOOR}/password`]);

const demoProblems = async (options = {}) => {
  const session = await demoSession(options);
  const { page, go, asked, said, word } = session;
  const found = [];
  await go('/demo/');
  await page.waitForTimeout(300);
  if (asked.length) found.push(`the page asks the demo before the press: ${asked.join(', ')}`);
  const onto = async (selector, most) => {
    for (let i = 0; i < most; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((what) => document.activeElement?.matches(what) ?? false, selector)) return true;
    }
    return false;
  };
  if (!(await onto('[data-demo-open]', 40))) found.push('the keyboard does not reach the button');
  else {
    await page.keyboard.press('Enter');
    if ((await word()) !== PASSWORD) found.push('the press does not show the password');
    if (JSON.stringify(asked) !== QUESTIONS) found.push(`the page asked the demo ${asked.join(', ')}`);
    if (!(await onto('[data-copy="demo-password"]', 1))) found.push('Tab does not go on to Copy');
    else {
      const label = () => page.textContent('.demo-word .copy-label');
      const before = await label();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
      if ((await label()) === before) found.push('Copy does not say that it copied');
      if ((await page.evaluate(() => navigator.clipboard.readText())) !== PASSWORD) found.push('Copy does not copy the password');
    }
    if (!(await onto('[data-demo-go]', 1))) found.push('Tab does not go on to the demo');
    else {
      const [tab] = await Promise.all([session.context.waitForEvent('page', { timeout: 5000 }).catch(() => null), page.keyboard.press('Enter')]);
      await tab?.waitForLoadState().catch(() => null);
      if (tab?.url() !== `${DEMO}/`) found.push(`the link to the demo opens ${tab ? tab.url() : 'no new tab'}`);
    }
    const kept = await page.evaluate(() => [location.href, document.title, document.cookie, history.state, ...Object.entries(localStorage), ...Object.entries(sessionStorage)].join(' '));
    if (kept.includes(PASSWORD)) found.push('the password is in the address or the storage');
  }
  // Every button of the site: the address opens the step at once.
  await go('/');
  await page.click('.hero .button.primary');
  if ((await word()) !== PASSWORD || new URL(page.url()).hash !== '#open') found.push('the first page\'s button does not open the step');
  const refused = await page.evaluate(() => window.refused);
  await session.context.close();
  return [...found, ...said, ...refused.map((what) => `the response policy refused ${what}`)].map((what) => `the demo: ${what}`);
};

// A demo that has no password just now, or none at all.
const demoAnswers = async () => {
  const found = [];
  const again = '[data-demo-again]';
  const silent = await demoSession({}, { mode: 'silent' });
  await silent.go('/demo/#open');
  await silent.page.waitForSelector(again, { state: 'visible', timeout: 10000 }).catch(() => found.push('a demo that does not answer: nothing says so'));
  silent.state.answer = door({ site: ORIGIN, zeroBits: 10, stale: 2 });
  await silent.page.click(again, { timeout: 5000 }).catch(() => null);
  if ((await silent.word()) !== PASSWORD) found.push('Try again does not ask again, or gives up on a challenge that is too old');
  silent.state.answer = door({ site: ORIGIN, zeroBits: 10, stale: 9 });
  silent.asked.length = 0;
  await silent.page.reload();
  await silent.page.waitForSelector(again, { state: 'visible', timeout: 10000 }).catch(() => found.push('a demo that refuses every challenge is asked without end'));
  if (silent.asked.length !== 6) found.push(`a demo that refuses every challenge is asked ${silent.asked.length} times, not 6`);
  await silent.context.close();

  const busy = await demoSession({}, { mode: 'busy' });
  await busy.go('/demo/#open');
  await busy.page.waitForSelector(again, { state: 'visible', timeout: 10000 }).catch(() => null);
  if (!/\((30|29|28)\)/.test((await busy.page.textContent(again)) ?? '') || (await busy.page.getAttribute(again, 'aria-disabled')) !== 'true') found.push('a demo that says to wait: Try again does not count the seconds');
  await busy.context.close();

  const free = await demoSession({}, { mode: 'open' });
  await free.go('/features/');
  await free.page.evaluate(() => (location.href = '/demo/#open'));
  await free.page.waitForURL(`${DEMO}/`, { timeout: 10000 }).catch(() => found.push('a demo without a password is not opened at once'));
  if (free.asked.includes(`POST ${DOOR}/password`)) found.push('a demo without a password is given work');
  await free.page.goBack();
  if (!free.page.url().endsWith('/features/')) found.push(`Back from a demo without a password leads to ${free.page.url()}`);
  await free.context.close();

  const still = await demoSession({ javaScriptEnabled: false });
  await still.page.goto(`${ORIGIN}/demo/#open`);
  if (!(await still.page.locator('.demo-needs').isVisible()) || (await still.page.locator('[data-demo-open]').isVisible())) found.push('without JavaScript the page does not say that the demo needs it, or shows a dead button');
  await still.context.close();
  return found.map((what) => `the demo: ${what}`);
};

// The longest password (two words of eight letters) in its field, with Copy
// and what Copy says after it, in a language and a window.
const demoFits = async (session, path, width) => {
  await session.go(`${path}#open`);
  await session.word();
  const look = () => session.page.evaluate(() => {
    const field = document.querySelector('.demo-word');
    const box = field.getBoundingClientRect();
    const card = document.querySelector('.demo-launch').getBoundingClientRect();
    const screen = document.querySelector('.demo-screen').getBoundingClientRect();
    const password = field.querySelector('output');
    const parts = [password, field.querySelector('button')].map((part) => part.getBoundingClientRect());
    const [a, b] = parts;
    return {
      out: parts.some((part) => part.left < box.left + 8 || part.right > box.right - 8 || part.top < box.top || part.bottom > box.bottom) || !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top),
      card: box.left < card.left || box.right > card.right || card.left < screen.left || card.right > screen.right || card.bottom > screen.bottom + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth,
      direction: getComputedStyle(password).direction,
      height: box.height,
    };
  });
  const before = await look();
  await session.page.click('[data-copy="demo-password"]');
  await session.page.waitForTimeout(50);
  const after = await look();
  return [
    ...(before.out || after.out ? ['the password and Copy do not fit their field'] : []),
    ...(before.card || after.card ? ['the step is larger than its place'] : []),
    ...(before.direction === 'ltr' ? [] : ['the password is not written left to right']),
    ...(before.height === after.height ? [] : ['the field changes its height after Copy']),
  ].map((what) => `${path} at ${width} px: ${what}`);
};

const results = [];
const run = async (name, work) => {
  const before = problems.length;
  const note = await work();
  const line = `${problems.length === before ? '  ok    ' : '  FAILED'} ${name}${note ? `: ${note}` : ''}`;
  results.push(line);
  console.log(line);
};
// A case that breaks a page must be caught.
const proves = async (what, found, part) => {
  if (!found.some((message) => message.includes(part))) fail(`the browser did not catch: ${what}${found.length ? ` (it said: ${found.join('; ')})` : ''}`);
};

try {
  await run(`no page wider than the window at ${NARROW} px, in ${locales.map((locale) => locale.tag).join(', ')}`, async () => {
    const session = await open({ width: NARROW, height: 800 });
    for (const path of pages) for (const problem of await tooWide(session, path)) fail(problem);
    await session.context.close();
    const broken = await open({ width: NARROW, height: 800, breakWith: '.site-footer::after { content: ""; display: block; inline-size: 1200px; block-size: 1px; }' });
    await proves('a page wider than the window', await tooWide(broken, '/en-xa/'), '/en-xa/ is 12');
    await broken.context.close();
    return `${pages.length} pages`;
  });

  await run(`the header's links clear of the name and the tools at ${NAV_WIDTHS.join(', ')} px, in ${locales.map((locale) => locale.tag).join(', ')}`, async () => {
    let looked = 0;
    for (const width of NAV_WIDTHS) {
      const session = await open({ width });
      for (const locale of locales) {
        for (const path of localized) {
          for (const problem of await navOverlaps(session, inLanguage(locale, path), width)) fail(problem);
          looked++;
        }
      }
      await session.context.close();
    }
    const broken = await open({ width: 1440, breakWith: '.site-header .header-bar > .brand { min-inline-size: 40rem; }' });
    await proves('a header whose links overlap the name', await navOverlaps(broken, '/', 1440), 'overlaps the name');
    await broken.context.close();
    return `${looked} pages`;
  });

  await run(`the header on a phone of ${NARROW} px, in ${locales.map((locale) => locale.tag).join(', ')}: the live demo in its line, the whole list of languages within reach`, async () => {
    const session = await open({ width: NARROW, height: 740, touch: true });
    for (const locale of locales) for (const problem of await phoneHeaderProblems(session, inLanguage(locale, '/'))) fail(problem);
    await session.context.close();
    const broken = await open({ width: NARROW, height: 740, touch: true, breakWith: '.lang-menu[popover] { max-block-size: 40rem !important; position-try: none !important; }' });
    await proves('a list of languages longer than the screen', await phoneHeaderProblems(broken, '/'), 'its last language cannot be scrolled to');
    await broken.context.close();
    return `${locales.length} languages`;
  });

  // The memory bar and its comparison are the first page's Technical view.
  await run('the scales start at the line\'s start, in Technical: on / at the left, on /ar-xb/ at the right', async () => {
    const session = await open({ width: 1440, depth: 'technical' });
    for (const problem of [...(await scaleProblems(session, '/', false)), ...(await scaleProblems(session, '/ar-xb/', true))]) fail(problem);
    await session.context.close();
    const broken = await open({ width: 1440, depth: 'technical', breakWith: ':dir(rtl) .mb-q0 { inset-inline-start: auto; inset-inline-end: 0; }' });
    await proves('a scale that starts at the left on /ar-xb/', await scaleProblems(broken, '/ar-xb/', true), 'stands at the left of the last');
    await broken.context.close();
    return '';
  });

  await run(`the animation of many homes on the first page: fetched only near the screen, drawn, its words and its pause button (${TOUCH} px) in place, in ${locales.map((locale) => locale.tag).join(', ')}, under touch and in Technical`, async () => {
    const session = await open({ width: 1440 });
    for (const locale of locales) for (const problem of await homesProblems(session, inLanguage(locale, '/'))) fail(problem);
    await session.context.close();
    const touch = await open({ width: 390, height: 844, touch: true });
    for (const problem of await homesProblems(touch, '/')) fail(`under touch: ${problem}`);
    await touch.context.close();
    const technical = await open({ width: 1100, depth: 'technical' });
    for (const problem of await homesProblems(technical, '/')) fail(`in Technical: ${problem}`);
    await technical.context.close();
    const broken = await open({ width: 1440, breakWith: '.homes-motion { inline-size: 2rem !important; block-size: 2rem !important; }' });
    await proves('a pause button under 44 px', await homesProblems(broken, '/'), 'under 44 px');
    await broken.context.close();
    return `${locales.length} languages`;
  });

  await run('the films on the first page at 1440 and 390 px: nothing fetched before Play, the keyboard reaches Play and the time bar, Simple plays the family film, it pauses when scrolled away, Technical removes it and plays the technical film with its pictures, /de/ and /ar/ play it in their own words and fetch only those, /ar/ right to left; no error and no refusal of the response policy', async () => {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const session = await open({ width, height });
      for (const problem of await filmProblems(session, width)) fail(problem);
      await session.context.close();
    }
    const broken = await open({ width: 1440, breakWith: '.film-play { display: none !important; }' });
    await proves('a film without its Play button', await filmProblems(broken, 1440), 'does not reach the family film');
    await broken.context.close();
    return '';
  });

  const BROWSERS = [[['en-US'], 'en'], [['de-AT'], 'de'], [['no'], 'nb'], [['nn-NO'], 'nb'], [['zh-TW'], 'zh-Hans'], [['pt-BR'], 'pt'], [['sr'], 'sr-Latn'], [['iw'], 'he'], [['ar'], 'ar'], [['th-TH'], 'th'], [['fr', 'en'], 'fr'], [['en-GB', 'de'], 'en'], [['is', 'it-CH'], 'it'], [['is'], '']];
  await run(`the language a page opens in, for browsers in ${BROWSERS.map(([languages]) => languages.join('+')).join(', ')} at ${PLACES.join(', ')}: the right address, nothing drawn in English on the way, nothing kept; Back leaves the site, a choice wins, a browser that keeps nothing or runs no script stays`, async () => {
    for (const [languages, tag] of BROWSERS) for (const problem of await arrivalProblems(languages, tag)) fail(problem);
    for (const problem of await choiceProblems()) fail(problem);
    await proves('a page that stays in English', await arrivalProblems(['de-AT'], 'de', { answer: { '/assets/language.js': () => ({ body: '' }) } }), 'ends at / in en, not /de/ in de');
    // Chromium stops reading a page that is being left; for a browser that
    // reads on, the move is made late: the hidden page is still not drawn.
    const late = (body) => body.replace(/(location\.replace\(.*\));/, 'setTimeout(function () { $1; }, 600);');
    for (const problem of await arrivalProblems(['de-AT'], 'de', { answer: { '/assets/language.js': (body) => ({ body: late(body) }) }, patience: 1200 })) fail(`moved late: ${problem}`);
    await proves('a page drawn in English on the way', await arrivalProblems(['de-AT'], 'de', { answer: { '/assets/language.js': (body) => ({ body: late(body).replace('root.hidden = true;', '') }) }, patience: 1200 }), 'draws /, /de/');
    return `${BROWSERS.length * PLACES.length} arrivals`;
  });

  await run('the way to the live demo, with the demo open: nothing asked before the press, the keyboard alone, the password copied and kept nowhere, #open, a demo that does not answer, says to wait or has no password, no JavaScript', async () => {
    for (const options of [{}, { width: 390, height: 844, touch: true }]) for (const problem of await demoProblems(options)) fail(problem);
    for (const problem of await demoAnswers()) fail(problem);
    await proves('a launch area without its button', await demoProblems({ breakWith: '[data-demo-open] { display: none !important; }' }), 'does not reach the button');
    return '';
  });

  await run(`the longest password and Copy within their field at ${NARROW} and 1440 px, left to right, in ${locales.map((locale) => locale.tag).join(', ')}`, async () => {
    const word = 'chestnut-sunshine-27';
    for (const width of [NARROW, 1440]) {
      const session = await demoSession({ width }, { word });
      for (const locale of locales) for (const problem of await demoFits(session, inLanguage(locale, '/demo/'), width)) fail(problem);
      await session.context.close();
    }
    const broken = await demoSession({ width: NARROW, breakWith: '.demo-word output { font-size: 3rem !important; }' }, { word });
    await proves('a password wider than its field', await demoFits(broken, '/demo/', NARROW), 'the step is larger than its place');
    await broken.context.close();
    return `${locales.length} languages`;
  });

  // The pages with figures, in every language, in Technical, where the
  // numbers are.
  const figurePages = locales.flatMap((locale) => localized.map((path) => inLanguage(locale, path)).filter((path) => {
    const file = join(out, path, 'index.html');
    return isFile(file) && readFileSync(file, 'utf8').includes('class="figure"');
  }));
  await run(`every figure within its column at ${FIGURE_WIDTHS.join(', ')} px, in Technical, in ${locales.map((locale) => locale.tag).join(', ')}`, async () => {
    for (const width of FIGURE_WIDTHS) {
      const session = await open({ width, height: 900, depth: 'technical' });
      for (const path of figurePages) for (const problem of await figureProblems(session, path, width)) fail(problem);
      await session.context.close();
    }
    const broken = await open({ width: 1440, depth: 'technical', breakWith: '.figure-value > bdi { display: inline !important; } .figure-unit { padding-inline-start: 40rem; }' });
    await proves('a figure wider than its column', await figureProblems(broken, '/', 1440), 'does not fit its column');
    await broken.context.close();
    return `${figurePages.length} pages`;
  });

  // The site's own pages in English; the documents and the release notes are
  // text as it is written.
  const touchPages = pages.filter((path) => !/^\/(en-xa|ar-xb|docs|releases)\//.test(path));
  await run(`under touch, every link that stands alone is at least ${TOUCH} px high`, async () => {
    const session = await open({ width: 390, height: 844, touch: true });
    for (const path of touchPages) for (const problem of await touchProblems(session, path)) fail(problem);
    await session.context.close();
    const broken = await open({ width: 390, height: 844, touch: true, breakWith: '.footer-column a { min-block-size: 0 !important; display: inline !important; }' });
    await proves('a footer link of 20 px under touch', await touchProblems(broken, '/'), 'px high under touch');
    await broken.context.close();
    return `${touchPages.length} pages`;
  });
} finally {
  await browser.close();
}

if (problems.length) {
  console.error(`\nThe browser's checks failed: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  for (const problem of problems.slice(0, 60)) console.error(`  ${problem}`);
  if (problems.length > 60) console.error(`  … and ${problems.length - 60} more`);
  process.exit(1);
}
console.log('\nThe browser\'s checks passed');
