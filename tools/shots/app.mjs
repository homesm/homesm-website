#!/usr/bin/env node
// Takes the app's pictures for the website from a running HomeSM:
//
//   node tools/shots/app.mjs --base http://127.0.0.1:18470
//        [--list tools/shots/shots.json] [--only id,id] [--scheme light|dark]
//        [--keep-png <folder>] [--auth <file>]
//        [--now 2027-06-12T15:30] [--maps openfreemap]
//
// HomeSM runs in demo mode (homesm --demo), which needs no sign-in, or is a
// home staged by tools/shots/stage-plan.mjs: --auth names the file of the
// sign-in that script made up ({"user", "password"}), and each window signs
// in with it before it opens the route. For each
// shot of the list it opens the route in a desktop (1440 x 900), a phone
// (390 x 844) or a landscape tablet (1280 x 800, touch) window at double
// density, once with the system set to light and once to dark (the app
// follows the system), takes the steps, waits for the selector, and writes
// WebP files into site/assets/img/shots/:
//
//   desktop  <id>-<scheme>-2880.webp and <id>-<scheme>-1440.webp
//   phone    <id>-<scheme>-780.webp  and <id>-<scheme>-390.webp
//   tablet   <id>-<scheme>-2560.webp and <id>-<scheme>-1280.webp
//
// Then it writes site/data/shots.json, which the site's pages read. With
// --only it takes those shots and keeps the other entries of shots.json; an
// entry whose id is not in the list always stays, in its place.
// --keep-png also keeps the full-size PNG of each picture in that folder.
//
// The list (tools/shots/shots.json):
//   "style"  CSS added to every page, such as the rule that hides the demo
//            banner; "styleNote" says in a few words what it does
//   "shots"  [{ "id", "kind": "desktop" | "phone" | "tablet", "route", "wait",
//              "steps": [...], "note", "from" }]; the note, what the picture
//            shows, goes into shots.json as "about"; "from", where a shot not
//            taken in the demo comes from, goes in as it is
// A route may name things by their names, because the demo gives its devices
// new ids at every start: {device:Living room climate}, {place:Kitchen},
// {person:Mark}. "as": "Mia" looks as that person of the demo's family;
// "quality": 68 begins there, for a picture that a page loads at once.
// The steps, in order:
//   { "click": "<selector>" }       click it (and move the pointer away)
//   { "wait": "<selector>" }        wait until it is visible
//   { "waitMs": 800 }               wait so long
//   { "scrollTo": "<selector>" }    scroll it to the top of its scroller
//   { "scrollBy": 300 }             scroll the page down so many pixels
//   { "drag": "<selector>", "at": [0.5, 0.1], "by": [-90, 0] }
//                                   drag with the mouse from a point of it
//                                   (fractions of its box) by so many pixels
// Selectors are Playwright's (CSS, text=..., role=tab[name="Flow"]).
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const imgDir = join(root, 'site', 'assets', 'img', 'shots');
const dataFile = join(root, 'site', 'data', 'shots.json');

const KINDS = {
  desktop: { width: 1440, height: 900, mobile: false },
  phone: { width: 390, height: 844, mobile: true },
  // A tablet on the wall, held landscape: a touch screen, not a phone's window.
  tablet: { width: 1280, height: 800, mobile: false, touch: true },
};
const SCALE = 2;
const QUALITY = 82;
const LIMITS = { 1440: 110_000, 2880: 260_000, 390: 60_000, 780: 160_000, 1280: 110_000, 2560: 260_000 };

function fail(message) {
  console.error(`app.mjs: ${message}`);
  process.exit(1);
}

const args = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i];
    if (!k?.startsWith('--') || argv[i + 1] === undefined) {
      fail('usage: node tools/shots/app.mjs --base <address> [--list <file>] [--only id,id] [--scheme light|dark] [--keep-png <folder>] [--auth <file>] [--now <local time>] [--maps openfreemap]');
    }
    args[k.slice(2)] = argv[i + 1];
  }
}
for (const k of Object.keys(args)) {
  if (!['base', 'list', 'only', 'scheme', 'keep-png', 'auth', 'now', 'maps'].includes(k)) fail(`unknown option --${k}`);
}
if (!args.base) fail('--base is missing: the address of a running HomeSM in demo mode, or one staged by stage-plan.mjs');
const base = args.base.replace(/\/+$/, '');
const schemes = args.scheme ? [args.scheme] : ['light', 'dark'];
if (schemes.some((s) => s !== 'light' && s !== 'dark')) fail('--scheme must be light or dark');
const listFile = resolve(args.list ?? join(here, 'shots.json'));
const list = JSON.parse(await readFile(listFile, 'utf8'));
const only = args.only ? new Set(args.only.split(',')) : null;
const shots = list.shots.filter((s) => !only || only.has(s.id));
if (only) for (const id of only) if (!list.shots.some((s) => s.id === id)) fail(`no shot "${id}" in ${listFile}`);
for (const s of list.shots) {
  if (!/^[a-z0-9-]+$/.test(s.id)) fail(`shot id "${s.id}" must be lower case letters, digits and hyphens`);
  if (!KINDS[s.kind]) fail(`shot "${s.id}": kind must be desktop, phone or tablet`);
}

// The sign-in of a staged home: the file stage-plan.mjs wrote.
let auth = null;
if (args.auth) {
  try {
    auth = JSON.parse(await readFile(resolve(args.auth), 'utf8'));
  } catch (e) {
    fail(`--auth ${args.auth} cannot be read: ${e.message}`);
  }
  if (typeof auth?.user !== 'string' || typeof auth?.password !== 'string') fail(`--auth ${args.auth} holds no "user" and "password"`);
}

// --now: the browser's clock, for a home whose own clock is set
// (HOMESM_DEMO_NOW), in the time of London, where the demo's home is.
let now = null;
if (args.now) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(args.now)) fail('--now must be a local time such as 2027-06-12T15:30');
  const utc = new Date(`${args.now}:00Z`);
  const shown = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(utc);
  now = new Date(utc.getTime() - ((Number(shown) - utc.getUTCHours() + 24) % 24) * 3_600_000);
}

// --maps: the demo reaches no map service, so its maps have no streets. The app
// gets here the tiles that the core of a real home would fetch for it.
let tiles = null;
const fetched = new Map();
if (args.maps) {
  if (args.maps !== 'openfreemap') fail('--maps knows openfreemap only');
  const about = await fetch('https://tiles.openfreemap.org/planet').catch((e) => fail(`--maps: ${e.message}`));
  if (!about.ok) fail(`--maps: tiles.openfreemap.org answered ${about.status}`);
  tiles = (await about.json()).tiles[0];
}
async function tile(z, x, y) {
  const at = tiles.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  if (!fetched.has(at)) fetched.set(at, fetch(at).then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null)).catch(() => null));
  return fetched.get(at);
}

// What the app is: its version from the API, the names behind the routes.
let cookie = '';
async function api(path) {
  const r = await fetch(`${base}/api/v1${path}`, { headers: cookie ? { Cookie: cookie } : {} });
  if (!r.ok) throw new Error(`${base}/api/v1${path} answered ${r.status}`);
  return r.json();
}
let info, devices, places, people;
try {
  if (auth) {
    const r = await fetch(`${base}/api/v1/session/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'homesm' },
      body: JSON.stringify({ user: auth.user, password: auth.password, device_name: 'app.mjs' }),
    });
    if (!r.ok) throw new Error(`signing in answered ${r.status}`);
    cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  }
  info = await api('/system');
  [devices, places, people] = await Promise.all([api('/devices'), api('/places'), api('/people').catch(() => [])]);
} catch (e) {
  fail(`HomeSM does not answer at ${base}: ${e.message}`);
}
const version = info?.version ?? 'unknown';

function route(r) {
  return r.replace(/\{(device|place|person):([^}]+)\}/g, (_, kind, name) => {
    const rows = kind === 'device' ? devices : kind === 'place' ? places : people;
    const row = (Array.isArray(rows) ? rows : rows?.people ?? []).find((x) => x.name === name);
    if (!row) throw new Error(`route ${r}: no ${kind} named "${name}" in the running HomeSM`);
    return encodeURIComponent(row.id);
  });
}

const browser = await chromium.launch();
const written = [];
const failures = [];
try {
  for (const shot of shots) {
    const kind = KINDS[shot.kind];
    let path;
    try {
      path = route(shot.route);
    } catch (e) {
      failures.push(`${shot.id}: ${e.message}`);
      console.error(`app.mjs: ${shot.id} failed: ${e.message}`);
      continue;
    }
    const entry = { id: shot.id, kind: shot.kind, route: shot.route, about: shot.note ?? '', ...(shot.from ? { from: shot.from } : {}), width: kind.width, height: kind.height, files: {} };
    for (const scheme of schemes) {
      try {
        const png = await capture(shot, kind, path, scheme);
        entry.files[scheme] = await encode(shot, kind, scheme, png);
      } catch (e) {
        failures.push(`${shot.id} (${scheme}): ${e.message.split('\n')[0]}`);
        console.error(`app.mjs: ${shot.id} (${scheme}) failed: ${e.message.split('\n')[0]}`);
      }
    }
    written.push(entry);
  }
} finally {
  await browser.close();
}

if (failures.length) fail(`${failures.length} picture(s) failed; shots.json is left as it was:\n  ${failures.join('\n  ')}`);
await writeData();

async function capture(shot, kind, path, scheme) {
  const context = await browser.newContext({
    viewport: { width: kind.width, height: kind.height },
    deviceScaleFactor: SCALE,
    colorScheme: scheme,
    reducedMotion: 'reduce',
    isMobile: kind.mobile,
    hasTouch: kind.mobile || Boolean(kind.touch),
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    // The app's policy refuses inline styles; the rule that hides the banner
    // is one.
    bypassCSP: true,
  });
  try {
    if (shot.as) await context.addCookies([{ name: 'homesm_demo_as', value: route(`{person:${shot.as}}`), url: base }]);
    if (now) await context.clock.install({ time: now });
    if (tiles) {
      // A demo's app draws plain ground and asks for no tile: here it is told
      // of an ordinary home, whose map has its streets.
      await context.route(/\/api\/v1\/system$/, async (to) => {
        const answer = await to.fetch();
        const { demo: _, ...system } = await answer.json();
        await to.fulfill({ response: answer, json: system });
      });
      await context.routeWebSocket(/\/ws\/v1\//, (page) => {
        const core = page.connectToServer();
        core.onMessage((text) => {
          const told = typeof text === 'string' && text.includes('"topic":"system"') ? JSON.parse(text) : null;
          if (told?.data) delete told.data.demo;
          page.send(told ? JSON.stringify(told) : text);
        });
      });
      await context.route(/\/api\/v1\/maps\/tiles\/[a-z]+\/(\d+)\/(\d+)\/(\d+)/, async (to, request) => {
        const [z, x, y] = request.url().split('?')[0].split('/').slice(-3);
        const body = await tile(z, x, y);
        await (body ? to.fulfill({ status: 200, contentType: 'application/vnd.mapbox-vector-tile', body }) : to.abort());
      });
    }
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (auth) await signIn(page);
    const res = await page.goto(base + path, { waitUntil: 'load' });
    if (!res || res.status() >= 400) throw new Error(`${path} answered ${res?.status() ?? 'nothing'}`);
    if (list.style) await page.addStyleTag({ content: list.style });
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    for (const step of shot.steps ?? []) if (!step.scheme || step.scheme === scheme) await doStep(page, step);
    if (shot.wait) await page.locator(shot.wait).first().waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    await settle(page);
    const bad = await page.evaluate(() => {
      const shown = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      const banners = [...document.querySelectorAll('.banner')].filter(shown).map((b) => b.textContent.trim());
      const spinners = [...document.querySelectorAll('[aria-busy="true"], .spinner, .skeleton')].filter(shown).length;
      return { banners, spinners };
    });
    if (bad.banners.length) throw new Error(`a banner is on the page: "${bad.banners[0]}"`);
    if (bad.spinners) throw new Error(`${bad.spinners} part(s) of the page are still loading`);
    if (errors.length) throw new Error(`the page reported a script error: ${errors[0]}`);
    const png = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    if (args['keep-png']) {
      await mkdir(resolve(args['keep-png']), { recursive: true });
      await writeFile(join(resolve(args['keep-png']), `${shot.id}-${scheme}.png`), png);
    }
    return png;
  } finally {
    await context.close();
  }
}

// Signs the window in, as the app's own page does: the session's cookie
// stays with the window.
async function signIn(page) {
  await page.goto(base + '/', { waitUntil: 'load' });
  const status = await page.evaluate(async ({ user, password }) => {
    const r = await fetch('/api/v1/session/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'homesm' },
      body: JSON.stringify({ user, password, device_name: 'app.mjs' }),
    });
    return r.status;
  }, auth);
  if (status !== 200) throw new Error(`signing in answered ${status}`);
}

async function doStep(page, step) {
  if (step.click) {
    const on = page.locator(step.click).first();
    if (step.ifThere && !(await on.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false))) return;
    await on.click();
    await page.mouse.move(0, 0);
  } else if (step.wait) {
    await page.locator(step.wait).first().waitFor({ state: 'visible' });
  } else if (step.waitMs) {
    await page.waitForTimeout(step.waitMs);
  } else if (step.passMs) {
    await page.clock.runFor(step.passMs);
  } else if (step.scrollTo) {
    await page.locator(step.scrollTo).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  } else if (step.scrollBy) {
    await page.mouse.wheel(0, step.scrollBy);
    await page.waitForTimeout(300);
  } else if (step.drag) {
    const b = await page.locator(step.drag).first().boundingBox();
    if (!b) throw new Error(`nothing to drag: ${step.drag}`);
    const [fx, fy] = step.at ?? [0.5, 0.1];
    const [dx, dy] = step.by ?? [0, 0];
    const x = b.x + b.width * fx;
    const y = b.y + b.height * fy;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 5 });
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
  } else {
    throw new Error(`unknown step ${JSON.stringify(step)}`);
  }
}

// Fonts and pictures done, charts drawn, no focus ring, no hover, then a
// pause for the last frame.
async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
    // A picture that loads only near the screen may never come.
    const imgs = [...document.images].filter((i) => !i.complete && i.loading !== 'lazy');
    await Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; })));
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    // The demo's devices answer as "The simulated device ..."; the picture
    // shows the words a real one's module gives, "The device ...".
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) texts.currentNode.data = texts.currentNode.data.replace('The simulated device', 'The device');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1200);
}

async function encode(shot, kind, scheme, png) {
  const big = kind.width * SCALE;
  const small = kind.width;
  const name = (w) => `${shot.id}-${scheme}-${w}.webp`;
  await mkdir(imgDir, { recursive: true });
  const out = {};
  for (const [w, key] of [[small, '1x'], [big, '2x']]) {
    const file = join(imgDir, name(w));
    let quality = (shot.quality ?? QUALITY) + 2;
    let size;
    // Step the quality down until the file is under its limit, not below 74.
    do {
      quality -= 2;
      await sharp(png).resize({ width: w }).webp({ quality, effort: 6, smartSubsample: true }).toFile(file);
      size = (await stat(file)).size;
    } while (size > LIMITS[w] && quality > 74);
    console.log(`${name(w).padEnd(40)} ${String(Math.round(size / 1000)).padStart(4)} kB  q${quality}${size > LIMITS[w] ? '  (over the aim)' : ''}`);
    out[key] = `img/shots/${name(w)}`;
  }
  return out;
}

async function writeData() {
  const old = JSON.parse(await readFile(dataFile, 'utf8').catch(() => '{"shots":[]}'));
  const order = list.shots.map((s) => s.id);
  const byId = new Map(old.shots.filter((s) => only && order.includes(s.id)).map((s) => [s.id, s]));
  for (const e of written) {
    const prev = byId.get(e.id);
    byId.set(e.id, prev && args.scheme ? { ...e, files: { ...prev.files, ...e.files } } : e);
  }
  const all = [...byId.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  // A picture this list does not take (its "from" says where it comes from) stays in its place.
  old.shots.forEach((s, i) => { if (!order.includes(s.id)) all.splice(i, 0, s); });
  // Pictures that all say where they come from change nothing about the others.
  const data = written.every((e) => e.from) ? { ...old, shots: all } : {
    capturedFrom: `HomeSM ${version}, demo mode, a simulated home; a shot with "from" comes from where it says`,
    asOf: new Date().toISOString().slice(0, 10),
    banner: list.style?.includes('.banner-demo') ? 'banner hidden' : 'banner shown',
    note: list.styleNote ?? '',
    shots: all,
  };
  await mkdir(dirname(dataFile), { recursive: true });
  await writeFile(dataFile, JSON.stringify(data, null, 2) + '\n');
  console.log(`app.mjs: ${written.length} shot(s), ${schemes.join(' and ')}; ${dataFile}`);
}
