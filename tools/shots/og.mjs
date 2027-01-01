#!/usr/bin/env node
// Draws the site's social picture, site/assets/img/og.png: the picture a
// chat app or a social network shows beside a link to the site. The layout
// adds og:image to every page when the file is there.
//
//   node tools/shots/og.mjs [--out site/assets/img/og.png] [--keep <file.png>]
//
// Run it from the repository's folder after `npm ci` in tools/shots (see the
// README there); it needs no server. It writes a small card in HTML in
// memory, opens it in Playwright's Chromium at 1200 x 630 and takes its
// picture: the app's mark and the name "Home" + "SM" (SM in the accent), the
// headline, a second line, and the dark screenshot of the home screen
// (site/assets/img/shots/home-dark-2880.webp, taken by app.mjs) on the
// right, on the site's dark background with a faint green glow. Colours and
// type are the site's tokens (site/assets/css/tokens.css), in their dark
// values, with the site's system font stack: the result depends on the fonts
// of the machine that draws it, so look at the picture before committing it.
//
// The picture is then reduced to a palette of 256 colours with sharp, so it
// stays well under 150 kB; it exits with 1 when it does not. --keep also
// writes the full-colour picture to that file, to compare.
//
// The texts are the site's own words: the home page's headline
// (home.hero.title in site/i18n/en/home.json) and the line of reason 5 of the
// story. They are English: the picture is the same for every language.

import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WIDTH = 1200;
const HEIGHT = 630;
const LIMIT = 150 * 1000;

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  if (at === -1) return fallback;
  const value = args[at + 1];
  if (!value || value.startsWith('--')) fail(`--${name} needs a file`);
  return value;
};
function fail(message) {
  console.error(`og.mjs: ${message}`);
  process.exit(1);
}
for (const arg of args) if (arg.startsWith('--') && !['--out', '--keep'].includes(arg)) fail(`unknown option ${arg}`);
const out = resolve(option('out', join(root, 'site', 'assets', 'img', 'og.png')));
const keep = option('keep', '');

// The site's tokens, dark values (tokens.css).
const T = {
  bg: '#080d0b',
  surface: '#0f1613',
  ink: '#e8f0ec',
  ink2: '#a9b8b0',
  line: '#1f2a25',
  brand: '#19764a',
  accent: '#4cc38a',
  glow: '94, 230, 168', // --glow #5ee6a8, as rgb for its washes
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Ubuntu, Cantarell, "Helvetica Neue", Arial, sans-serif',
};

const shot = await readFile(join(root, 'site', 'assets', 'img', 'shots', 'home-dark-2880.webp')).catch(() => fail('no site/assets/img/shots/home-dark-2880.webp: take the app\'s pictures first (app.mjs)'));
const shotUrl = `data:image/webp;base64,${shot.toString('base64')}`;

// The app's mark (site/components/logo.mjs).
const mark = `<svg viewBox="0 0 32 32" width="56" height="56" aria-hidden="true"><rect width="32" height="32" rx="9" fill="${T.brand}"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z" fill="#ffffff"/></svg>`;

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0; }
html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
body {
  position: relative;
  background:
    radial-gradient(640px 420px at 78% 42%, rgba(${T.glow}, 0.20), transparent 70%),
    radial-gradient(520px 360px at 12% 100%, rgba(${T.glow}, 0.07), transparent 70%),
    ${T.bg};
  color: ${T.ink};
  font-family: ${T.sans};
  -webkit-font-smoothing: antialiased;
}
body::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(circle, #26332d 1px, transparent 1.5px);
  background-size: 24px 24px;
  -webkit-mask-image: radial-gradient(ellipse 70% 80% at 30% 45%, #000 10%, transparent 75%);
}
.text {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 72px;
  width: 520px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0;
}
.brand { display: flex; align-items: center; gap: 16px; margin-bottom: 44px; font-size: 40px; font-weight: 700; letter-spacing: -0.02em; }
.brand b { font-weight: 700; color: ${T.accent}; }
h1 { font-size: 66px; font-weight: 650; letter-spacing: -0.035em; line-height: 1.04; text-wrap: balance; }
p { margin-top: 26px; font-size: 27px; line-height: 1.35; color: ${T.ink2}; text-wrap: balance; }
.frame {
  position: absolute;
  top: 92px;
  left: 640px;
  width: 920px;
  border: 1px solid #2a3832;
  border-radius: 18px;
  overflow: hidden;
  background: ${T.surface};
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.03), 0 30px 80px -20px rgba(0, 0, 0, 0.8), 0 0 120px -20px rgba(${T.glow}, 0.28);
}
.bar { height: 36px; display: flex; align-items: center; gap: 8px; padding: 0 16px; border-bottom: 1px solid ${T.line}; }
.bar i { width: 10px; height: 10px; border-radius: 50%; background: #2a3832; }
.frame img { display: block; width: 920px; height: auto; }
</style></head><body>
<div class="text">
<div class="brand">${mark}<span>Home<b>SM</b></span></div>
<h1>A smart home everyone at home can use</h1>
<p>Lean home automation, built for AI from the start</p>
</div>
<div class="frame"><div class="bar"><i></i><i></i><i></i></div><img src="${shotUrl}" alt=""></div>
</body></html>`;

let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1, colorScheme: 'dark' });
  const tab = await context.newPage();
  await tab.setContent(page, { waitUntil: 'load' });
  await tab.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
  });
  const png = await tab.screenshot({ type: 'png', clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
  if (keep) await writeFile(resolve(keep), png);
  const small = await sharp(png).png({ palette: true, colours: 256, dither: 0.6, compressionLevel: 9, effort: 10 }).toBuffer();
  const { width, height } = await sharp(small).metadata();
  if (width !== WIDTH || height !== HEIGHT) throw new Error(`the picture is ${width} x ${height}, not ${WIDTH} x ${HEIGHT}`);
  if (small.length > LIMIT) throw new Error(`the picture is ${small.length} bytes, over ${LIMIT}`);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, small);
  console.log(`og.mjs: ${out} (${WIDTH} x ${HEIGHT}, ${small.length} bytes)`);
} catch (e) {
  console.error(`og.mjs: ${e?.message?.split('\n')[0] ?? String(e)}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
}
