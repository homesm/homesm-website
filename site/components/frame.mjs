// Screenshots and their frames.
//
// shot(ctx, id, alt, { size, priority }) shows the screenshot `id` of
// site/data/shots.json:
//
//   { "shots": [{ "id": "home", "kind": "desktop" | "phone" | "tablet",
//                 "width": 1440, "height": 900,
//                 "files": { "light": { "1x": "img/shots/home-light-1440.webp", "2x": "…" },
//                            "dark":  { "1x": "…", "2x": "…" } } }] }
//
// as two pictures, the light and the dark one, of which the style sheet shows
// the one of the page's theme (data-theme when the visitor chose one, else
// the system's setting). The paths are files under site/assets; width and
// height give the picture its shape before it loads, so it fills its frame
// exactly. Each names both files by their widths (srcset with w) and how
// wide the frame is drawn (sizes, from the shot's kind and `size`), so a
// phone takes the small file. Both load lazily: the browser fetches only the
// one it shows. A shot that is not in the list, or one without its width and
// height, fails the build with the page and the id.
//
// size: how wide a desktop shot is drawn: 'half' (beside text, the default),
// 'wide' (the page's whole width) or 'thumb' (a card in a row of three).
// priority: the picture of the first screen. It loads at once, early
// (fetchpriority="high"): a <picture> whose sources follow the system's
// light or dark setting, and beside it the two lazy pictures that stand in
// when the visitor chose the other theme (components.css).
//
// frame(ctx, id, kind, alt, { tilt, phone, size, priority, className }) puts
// a shot in a browser frame ('browser'), a phone frame ('phone') or a
// landscape tablet frame ('tablet', a tablet on the wall), all drawn in CSS.
// tilt leans it back a little in space, for a hero; it lies flat on a phone
// and when motion is reduced. phone: the id of the same screen on a phone;
// both frames are written and a phone (below 48rem) shows the phone's
// (frame-duo), so its text can be read; with priority each loads at once
// only where it is shown, and the browser frame's asks for it early.
//
// frameStack(ctx, desktopId, phoneId, alt, { tilt, priority }) is a browser
// frame with a phone frame over its lower corner at the end of the line. alt
// is the text of the desktop picture, or { desktop, phone } for both; with
// one text the phone's picture is taken as part of the same picture.

import { html } from '../../tools/lib/html.mjs';

// How wide each kind of frame is drawn, for sizes. The phone of a frame-duo
// is drawn at most 17rem wide, one in a stack a quarter of the stack.
const SIZES = {
  desktop: {
    half: '(min-width: 64rem) 37rem, 92vw',
    wide: '(min-width: 76rem) 71rem, 94vw',
    thumb: '(min-width: 64rem) 22rem, (min-width: 40rem) 45vw, 88vw',
  },
  phone: '20rem',
  tablet: '(min-width: 64rem) 46rem, 92vw',
};
const WIDE = '(min-width: 48rem)';
const DARK = '(prefers-color-scheme: dark)';

// The shot of an id, with its width and height in pixels; the build fails
// without them, so no page ships a placeholder or shifts as a picture loads.
const entryOf = (ctx, id) => {
  const entry = ctx.data.shots?.shots?.find((item) => item.id === id);
  if (!entry) throw new Error(`The screenshot "${id}" on ${ctx.page.url} is not in site/data/shots.json`);
  if (!Number.isInteger(entry.width) || entry.width <= 0 || !Number.isInteger(entry.height) || entry.height <= 0) throw new Error(`site/data/shots.json: the screenshot "${id}" (on ${ctx.page.url}) has no width and height in pixels`);
  return entry;
};
const sizesOf = (entry, size = 'half') => {
  const sizes = SIZES[entry.kind];
  if (typeof sizes === 'string') return sizes;
  if (!sizes?.[size]) throw new Error(`A screenshot is drawn 'half', 'wide' or 'thumb', not "${size}"`);
  return sizes[size];
};

// The files of one theme: the 1x picture as src, and both by their widths.
function filesOf(ctx, entry, theme) {
  const files = entry.files?.[theme];
  if (!files?.['1x']) throw new Error(`site/data/shots.json: the screenshot "${entry.id}" has no ${theme} picture ("1x")`);
  const one = ctx.asset(files['1x']);
  const srcset = [`${one} ${entry.width}w`, files['2x'] ? `${ctx.asset(files['2x'])} ${entry.width * 2}w` : ''].filter(Boolean).join(', ');
  return { src: one, srcset };
}

const lazy = (ctx, entry, theme, cls, alt, sizes) => {
  const { src, srcset } = filesOf(ctx, entry, theme);
  return html`<img class="${cls}" src="${src}" srcset="${srcset}" sizes="${sizes}" width="${entry.width}" height="${entry.height}" alt="${alt}" loading="lazy" decoding="async">`;
};

// The picture that loads at once: layers, the widest first, each { entry,
// sizes, media }; the last has no media and its light picture is the <img>.
// Every frame that shows one of these layers holds the same <picture>, so
// the browser fetches one file, the one the window and the setting ask for;
// the first of them asks for it early (fetchpriority="high", one on a page).
function eager(ctx, layers, alt, high = true) {
  const at = (...queries) => queries.filter(Boolean).join(' and ');
  const sources = layers.map(({ entry, sizes, media }, i) => {
    const dark = filesOf(ctx, entry, 'dark');
    const light = filesOf(ctx, entry, 'light');
    const own = html` sizes="${sizes}" width="${entry.width}" height="${entry.height}"`;
    return html`<source media="${at(media, DARK)}" srcset="${dark.srcset}"${own}>${i < layers.length - 1 ? html`<source media="${media}" srcset="${light.srcset}"${own}>` : ''}`;
  });
  const { entry, sizes } = layers[layers.length - 1];
  const { src, srcset } = filesOf(ctx, entry, 'light');
  return html`<picture class="shot-auto">${sources}<img class="shot" src="${src}" srcset="${srcset}" sizes="${sizes}" width="${entry.width}" height="${entry.height}" alt="${alt}"${high ? html` fetchpriority="high"` : ''} decoding="async"></picture>`;
}

const needsAlt = (ctx, id, alt) => {
  if (typeof alt !== 'string') throw new Error(`The screenshot "${id}" on ${ctx.page.path} needs a text alternative`);
};

// The pictures inside one frame. layers: for a picture with priority, what
// the eager <picture> holds (see eager()); without priority, none.
function pictures(ctx, entry, alt, sizes, layers, high = true) {
  if (!layers) return html`${lazy(ctx, entry, 'light', 'shot shot-light', alt, sizes)}${lazy(ctx, entry, 'dark', 'shot shot-dark', alt, sizes)}`;
  return html`${eager(ctx, layers, alt, high)}${lazy(ctx, entry, 'light', 'shot shot-alt-light', alt, sizes)}${lazy(ctx, entry, 'dark', 'shot shot-alt-dark', alt, sizes)}`;
}

export function shot(ctx, id, alt, { size = 'half', priority = false } = {}) {
  needsAlt(ctx, id, alt);
  const entry = entryOf(ctx, id);
  const sizes = sizesOf(entry, size);
  return pictures(ctx, entry, alt, sizes, priority ? [{ entry, sizes }] : null);
}

const classes = (...names) => names.filter(Boolean).join(' ');
const BAR = html`<div class="frame-bar" aria-hidden="true"><span class="frame-dots"><span></span><span></span><span></span></span><span class="frame-address"></span></div>`;

const KINDS = ['browser', 'phone', 'tablet'];
const box = (kind, screen, extra) =>
  kind === 'browser' ? html`<div class="${classes('frame-browser', extra)}">${BAR}<div class="frame-screen">${screen}</div></div>` : html`<div class="${classes(`frame-${kind}`, extra)}"><div class="frame-screen">${screen}</div></div>`;

export function frame(ctx, id, kind = 'browser', alt = '', { tilt = false, className = '', phone = '', size = 'half', priority = false } = {}) {
  if (!KINDS.includes(kind)) throw new Error(`A frame is 'browser', 'phone' or 'tablet', not "${kind}"`);
  needsAlt(ctx, id, alt);
  if (phone && kind !== 'browser') throw new Error(`The frame of "${id}": a phone picture goes with a browser frame`);
  const entry = entryOf(ctx, id);
  const small = phone ? entryOf(ctx, phone) : null;
  const sizes = sizesOf(entry, size);
  if (!small) {
    return box(kind, pictures(ctx, entry, alt, sizes, priority ? [{ entry, sizes }] : null), classes(tilt && 'frame-tilt', className));
  }
  // A browser frame and a phone frame; a phone shows the phone's.
  const phoneSizes = '17rem';
  const layers = priority ? [{ entry, sizes, media: WIDE }, { entry: small, sizes: phoneSizes }] : null;
  return html`<div class="${classes('frame-duo', className)}">${box('browser', pictures(ctx, entry, alt, sizes, layers), tilt && 'frame-tilt')}${box('phone', pictures(ctx, small, alt, phoneSizes, layers, false), '')}</div>`;
}

export function frameStack(ctx, desktopId, phoneId, alt, { tilt = false, className = '', priority = false } = {}) {
  const texts = typeof alt === 'string' ? { desktop: alt, phone: '' } : alt ?? {};
  return html`<div class="${classes('frame-stack', tilt && 'frame-tilt', className)}">${frame(ctx, desktopId, 'browser', texts.desktop ?? '', { priority })}${frame(ctx, phoneId, 'phone', texts.phone ?? '')}</div>`;
}
