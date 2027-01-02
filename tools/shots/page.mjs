#!/usr/bin/env node
// Takes a screenshot of one page:
//
//   node tools/shots/page.mjs --url <address> --out <file.png>
//        [--width 1440] [--height 900] [--scheme light|dark] [--full]
//        [--scale 1|2] [--mobile] [--wait <selector>] [--theme light|dark]
//        [--style <css>] [--settle <ms>] [--timeout <ms>]
//
// --scheme sets the browser's light or dark setting (prefers-color-scheme).
// --theme writes "theme" into the page's localStorage before the page loads,
// the way the website remembers the visitor's own choice.
// --mobile makes the browser a phone (touch, mobile viewport); with no width
// given it is 390 x 844.
// --style adds a style rule to the page before the picture is taken.
//
// It waits for the network to be quiet, for the fonts and for the pictures
// of the page, then a short settle time. It exits with 1 and a message on
// any failure: the page does not answer, answers with an error, or the
// selector of --wait does not appear.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const usage = `usage: node tools/shots/page.mjs --url <address> --out <file.png>
  [--width 1440] [--height 900] [--scheme light|dark] [--full] [--scale 1|2]
  [--mobile] [--motion] [--wait <selector>] [--theme light|dark] [--style <css>]
  [--settle <ms>] [--timeout <ms>]`;

function fail(message) {
  console.error(`page.mjs: ${message}`);
  process.exit(1);
}

function parse(argv) {
  const flags = new Set(['full', 'mobile', 'motion', 'help']);
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) fail(`unexpected argument "${arg}"\n${usage}`);
    const name = arg.slice(2);
    if (flags.has(name)) { out[name] = true; continue; }
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) fail(`--${name} needs a value\n${usage}`);
    out[name] = value;
  }
  return out;
}

const a = parse(process.argv.slice(2));
if (a.help) { console.log(usage); process.exit(0); }
const known = ['url', 'out', 'width', 'height', 'scheme', 'full', 'scale', 'mobile', 'motion', 'wait', 'theme', 'style', 'settle', 'timeout', 'help'];
for (const k of Object.keys(a)) if (!known.includes(k)) fail(`unknown option --${k}\n${usage}`);
if (!a.url) fail(`--url is missing\n${usage}`);
if (!a.out) fail(`--out is missing\n${usage}`);
if (!/\.png$/i.test(a.out)) fail('--out must name a .png file');

const int = (name, fallback, min, max) => {
  if (a[name] === undefined) return fallback;
  const n = Number(a[name]);
  if (!Number.isInteger(n) || n < min || n > max) fail(`--${name} must be a whole number from ${min} to ${max}`);
  return n;
};
const width = int('width', a.mobile ? 390 : 1440, 200, 4000);
const height = int('height', a.mobile ? 844 : 900, 200, 4000);
const scale = int('scale', a.mobile ? 2 : 1, 1, 2);
const settle = int('settle', 400, 0, 30000);
const timeout = int('timeout', 30000, 1000, 300000);
for (const k of ['scheme', 'theme']) {
  if (a[k] !== undefined && a[k] !== 'light' && a[k] !== 'dark') fail(`--${k} must be light or dark`);
}

let url;
try { url = new URL(a.url); } catch { fail(`--url "${a.url}" is not an address`); }

const out = resolve(a.out);
let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    colorScheme: a.scheme ?? 'light',
    // Still pictures by default; --motion shows what moves (a tilt, the
    // first frame of an animation). Parts that rise into view as one
    // scrolls stay hidden below the window in a --full picture with it.
    reducedMotion: a.motion ? 'no-preference' : 'reduce',
    isMobile: !!a.mobile,
    hasTouch: !!a.mobile,
    // A page's policy may refuse inline styles; --style needs one.
    bypassCSP: !!a.style,
  });
  if (a.theme) {
    await context.addInitScript((theme) => {
      try { localStorage.setItem('theme', theme); } catch { /* storage may be off */ }
    }, a.theme);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  const response = await page.goto(url.href, { waitUntil: 'load', timeout });
  if (!response) throw new Error(`${url.href} gave no answer`);
  if (response.status() >= 400) throw new Error(`${url.href} answered ${response.status()}`);
  await page.waitForLoadState('networkidle', { timeout: Math.min(timeout, 10000) }).catch(() => {
    console.error('page.mjs: the network did not become quiet; taking the picture anyway');
  });
  if (a.wait) {
    await page.waitForSelector(a.wait, { state: 'visible', timeout }).catch(() => {
      throw new Error(`"${a.wait}" did not appear on ${url.href} within ${timeout} ms`);
    });
  }
  if (a.style) await page.addStyleTag({ content: a.style });
  await settleDown(page, settle);

  await mkdir(dirname(out), { recursive: true });
  await page.screenshot({ path: out, fullPage: !!a.full, animations: 'disabled', caret: 'hide' });
  console.log(`page.mjs: ${out} (${width}x${height}${a.full ? ' full page' : ''}, scale ${scale}, ${a.scheme ?? 'light'})`);
  if (errors.length) console.error(`page.mjs: the page reported ${errors.length} script error(s): ${errors[0]}`);
} catch (e) {
  // Not fail(): the browser must close first.
  console.error(`page.mjs: ${e?.message?.split('\n')[0] ?? String(e)}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
}

// Fonts loaded, every picture that is shown decoded, the focus off any
// control, then a short pause for the last layout. A lazy picture is loaded
// at once, so a full-page picture has no holes; a picture that is not shown
// (the dark copy of a screenshot on a light page) is not waited for, and no
// picture is waited for longer than 8 seconds.
async function settleDown(page, ms) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
    const shown = (img) => img.getClientRects().length > 0 && getComputedStyle(img).visibility !== 'hidden';
    const imgs = [...document.images].filter((img) => shown(img));
    for (const img of imgs) if (img.loading === 'lazy') img.loading = 'eager';
    const pending = imgs.filter((img) => !img.complete);
    const loaded = Promise.all(pending.map((img) => new Promise((done) => {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    })));
    await Promise.race([loaded, new Promise((done) => setTimeout(done, 8000))]);
    // A picture with decoding="async" may be painted before it is decoded,
    // which leaves it blank below the window of a full-page picture.
    await Promise.race([
      Promise.all(imgs.map((img) => img.decode().catch(() => {}))),
      new Promise((done) => setTimeout(done, 8000)),
    ]);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  });
  await page.mouse.move(0, 0).catch(() => {});
  await page.waitForTimeout(ms);
}
