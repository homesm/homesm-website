// HomeSM, the family film: made by export-web.mjs in homesm-social (source/film) from core.js, home.js, kit.js, scenes/01-opening.js, scenes/02-start.js, scenes/03-everyday.js, scenes/04-family.js, scenes/05-kids.js, scenes/06-energy.js, scenes/07-homes.js, scenes/08-ai.js, scenes/09-close.js. Not edited in the website: change the film there and run "node export-web.mjs <this checkout>" again.
(function () {
'use strict';
var films = window.HomesmFilm || (window.HomesmFilm = {});
films.family = function (root, given) {
let Film, Kit;
'use strict';
function makeFilm(root = document, given = {}) {
const page = root === document;      // a page of its own: the options may come from the address
const query = new URLSearchParams(page ? location.search : '');
const option = (name) => (given[name] != null ? given[name] : query.get(name));
const has = (name) => (given[name] != null ? given[name] !== false : query.has(name));
const [SW, SH] = (option('size') || '1280x720').split('x').map(Number);
const RENDER = has('render'), TALL = SH > SW, FPS = 30, TAU = Math.PI * 2;
const $ = (id) => root.getElementById(id);
const WORDS = given.words || (page && window.HomesmFilmWords && Object.values(window.HomesmFilmWords)[0]) || { lang: 'en', dir: 'ltr', intl: 'en-GB', text: {}, lines: {} };
const LANG = WORDS.lang, INTL = WORDS.intl, RTL = WORDS.dir === 'rtl';
const UNSPACED = /^(ja|zh|th)/.test(LANG);
const lookup = (key) => {
const t = WORDS.text;
const value = TALL && t[`${key}@tall`] != null ? t[`${key}@tall`] : t[key];
if (value == null) { console.error(`the film has no text "${key}" in ${LANG}`); return key; }
return value;
};
const fill = (text, vars = {}) => text.replace(/\{([A-Za-z0-9_]+)\}/g, (all, name) => (vars[name] != null ? String(vars[name]) : all));
const bind = (s) => s
.replace(/(?<![\p{L}\p{N}])(\d(?:[\d.,\u00a0\u202f]*\d)?) (?=[^\s<])/gu, '$1\u00a0')
.replace(/(\d\u00a0[^\s<-]+)-(?=\p{L})/gu, '$1-\u2060');
const BOUND = /(?<![\p{L}\p{N}])\d(?:[\d.,\u00a0\u202f]*\d)?\u00a0[^\s<]+/gu;
function isolate(el) {
if (!RTL) return el;
const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), found = [];
for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement.closest('bdi') && n.textContent.match(BOUND)) found.push(n);
for (const n of found) {
const parts = [];
let last = 0;
for (const m of n.textContent.matchAll(BOUND)) { if (m.index > last) parts.push(n.textContent.slice(last, m.index)); const b = document.createElement('bdi'); b.textContent = m[0]; parts.push(b); last = m.index + m[0].length; }
if (last < n.textContent.length) parts.push(n.textContent.slice(last));
n.replaceWith(...parts);
}
return el;
}
const PHRASES = LANG === 'ja' && !(window.CSS && CSS.supports('word-break', 'auto-phrase')) && window.Intl && Intl.Segmenter;
function phrases(el) {
if (!PHRASES) return el;
const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), found = [];
for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement.closest('.nobr, svg') && n.textContent.trim().length > 1) found.push(n);
for (const n of found) {
n.replaceWith(...[...new Intl.Segmenter(INTL, { granularity: 'word' }).segment(n.textContent)].map((s) => {
if (!s.isWordLike || s.segment.length < 2) return s.segment;
const w = document.createElement('span');
w.className = 'nobr';
w.textContent = s.segment;
return w;
}));
}
return el;
}
function broken(el) {
const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
for (let n = walker.nextNode(); n; n = walker.nextNode()) {
for (const s of new Intl.Segmenter(INTL, { granularity: 'word' }).segment(n.textContent)) {
if (!s.isWordLike || s.segment.length < 2) continue;
range.setStart(n, s.index);
range.setEnd(n, s.index + s.segment.length);
const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top / 4)));
if (tops.size > 1) return true;
}
}
return false;
}
function wholeWords(root) {
if (!['ja', 'ko'].includes(LANG) || !(window.Intl && Intl.Segmenter)) return;
const owners = new Set();
const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent.trim().length > 1 && !n.parentElement.closest('svg')) owners.add(n.parentElement.closest('h2, p, li, div, dd, span:not(.nobr)') || n.parentElement);
for (const el of owners) if (el.getClientRects().length && broken(el)) shrink(el, () => !broken(el), { least: 0.7 });
}
const t = (key, vars) => bind(fill(lookup(key), vars).replace(/<\/?(b|span)>/g, ''));
const numberFormats = new Map();
const num = (v, digits = 0) => {
if (!numberFormats.has(digits)) numberFormats.set(digits, new Intl.NumberFormat(INTL, { minimumFractionDigits: digits, maximumFractionDigits: digits }));
return numberFormats.get(digits).format(v);
};
const percent = (v) => new Intl.NumberFormat(INTL, { style: 'percent' }).format(v);
const plurals = new Intl.PluralRules(INTL);
const n = (key, count, vars = {}) => {
const form = WORDS.text[`${key}_${plurals.select(count)}`] != null ? `${key}_${plurals.select(count)}` : `${key}_other`;
return t(form, { count: num(count), ...vars });
};
const day = (i) => new Intl.DateTimeFormat(INTL, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 23 + i)));
const clock = (h, m = 0) => new Intl.DateTimeFormat(INTL, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 23, h, m)));
const date = (y, m, d) => new Intl.DateTimeFormat(INTL, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
const month = (y, m) => new Intl.DateTimeFormat(INTL, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
function say(el, key, { vars = {}, parts = {}, wrap = null, raw = false } = {}) {
const plain = {};
for (const [k, v] of Object.entries(vars)) if (!parts[k] && v != null) plain[k] = String(v).replace(/</g, '‹');
const text = bind(fill(raw ? key : lookup(key), plain));
el.textContent = '';
const stack = [el];
const add = (node) => stack[stack.length - 1].append(node);
let last = null;
const words = (s) => {
if (!s) return;
const parent = stack[stack.length - 1];
if (last && last.parentNode === parent && parent.lastChild === last) { last.textContent += s; return; }
if (wrap) { last = document.createElement(wrap); last.textContent = s; } else last = document.createTextNode(s);
add(last);
};
for (const piece of text.split(/(<\/?(?:b|span)>|\n|\{[A-Za-z0-9_]+\})/)) {
if (!piece) continue;
if (piece === '\n') { if (!UNSPACED) words(' '); add(document.createElement('br')); continue; }
const tag = /^<(\/?)(b|span)>$/.exec(piece);
if (tag) { if (tag[1]) stack.pop(); else { const n = document.createElement(tag[2]); add(n); stack.push(n); } continue; }
const name = /^\{([A-Za-z0-9_]+)\}$/.exec(piece);
if (name && parts[name[1]]) { add(parts[name[1]]); continue; }
if (name && vars[name[1]] != null) { words(String(vars[name[1]])); continue; }
words(piece);
}
return phrases(isolate(el));
}
function wordsOf(text) {
let list;
if (UNSPACED && window.Intl && Intl.Segmenter) {
list = [];
for (const s of new Intl.Segmenter(INTL, { granularity: 'word' }).segment(text)) {
if (!list.length || (s.isWordLike && !list[list.length - 1].endsWith('\u2060'))) list.push(s.segment); else list[list.length - 1] += s.segment;
}
return { list: list.filter((w) => w.trim()).map((w) => (LANG === 'th' ? w.replace(/ $/, '\u00a0') : w)), space: '' };
}
list = text.split(' ');
if (RTL) {
const strong = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;      // a letter of a script written right to left
list = list.reduce((out, w) => { if (out.length && !strong.test(w) && !strong.test(out[out.length - 1]) && /[A-Za-z0-9]/.test(w)) out[out.length - 1] += ` ${w}`; else out.push(w); return out; }, []);
}
return { list, space: ' ' };
}
const mx = (x, w = 0) => (RTL ? SW - x - w : x);
const mirror = (r) => (RTL ? [SW - r[0] - r[2], r[1], r[2], r[3]] : r);
const FLOOR = TALL ? 22 : 15;
const px = (el) => parseFloat(getComputedStyle(el).fontSize);
const floorOf = (size, least = 0.72) => (size >= FLOOR - 0.05 ? Math.max(FLOOR, size * least) : size * least);
function shrink(el, fits, { least = 0.72, step = 0.97, targets = [el] } = {}) {
if (fits()) return true;
const sizes = targets.map(px), floors = sizes.map((s) => floorOf(s, least)), k0 = Math.min(...sizes.map((s, i) => floors[i] / s));
const set = (k) => targets.forEach((n, i) => { n.style.fontSize = `${Math.max(floors[i], sizes[i] * k).toFixed(2)}px`; });
for (let k = step; k >= k0 - 0.0001; k *= step) { set(k); if (fits()) return true; }
set(k0);
return fits();
}
const wider = (el, box = el) => el.scrollWidth - box.clientWidth;
function fitLine(el, { box = null, width = null, least } = {}) {
if (!el.isConnected || !el.getClientRects().length) return true;
if (width != null) return shrink(el, () => el.scrollWidth <= width + 0.5 && el.offsetWidth <= width + 0.5, { least });
if (!box && getComputedStyle(el).display.startsWith('inline')) box = el.parentElement;
if (box) return shrink(el, () => box.scrollWidth <= box.clientWidth + 0.5, { least });
return shrink(el, () => el.scrollWidth <= el.clientWidth + 0.5, { least });
}
function fitScreen(screen) {
if (!screen || 'fitted' in screen.dataset) return;
screen.dataset.fitted = '';
const fits = () => screen.scrollWidth <= screen.clientWidth + 1;
if (fits()) return;
const large = [...screen.querySelectorAll('*')].map(px).filter((s) => s >= FLOOR - 0.05);
const least = Math.max(0.85, ...large.map((s) => FLOOR / s));
if (least < 1 && shrink(screen, fits, { least, step: 0.99 })) return;
const small = [...screen.querySelectorAll('*')].filter((n) => px(n) < FLOOR - 0.05 && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()));
if (small.length) shrink(screen, fits, { targets: small, least: 0.75 });
}
const english = (key, vars) => {
const t = WORDS.en || WORDS.text, value = TALL && t[`${key}@tall`] != null ? t[`${key}@tall`] : t[key];
return fill(value ?? '', vars).replace(/<\/?(b|span)>/g, '');
};
function overflowWith(box, text, target = box) {
const keep = [...target.childNodes];
target.textContent = text;
const out = [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight];
target.replaceChildren(...keep);
return out;
}
function fitAsEnglish(box, { targets = [box], texts, least } = {}) {
const keep = targets.map((n) => [...n.childNodes]);
targets.forEach((n, i) => { n.textContent = texts[i]; });
const [ow, oh] = [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight];
targets.forEach((n, i) => n.replaceChildren(...keep[i]));
const most = (o) => (WORDS.en ? Math.min(Math.max(0, o), 3) : Math.max(0, o)) + 0.5;
return shrink(box, () => box.scrollWidth - box.clientWidth <= most(ow) && box.scrollHeight - box.clientHeight <= most(oh), { targets, least });
}
function fitLines(block, { width, lines, least = 0.7 }) {
const rows = [...block.children];
if (!rows.length) return true;
const room = (block.offsetHeight / rows.length) * (lines || rows.length) + 0.5;
const narrow = () => rows.every((r) => r.scrollWidth <= width + 0.5) && block.offsetHeight <= room;
const wrapped = (on) => rows.forEach((r) => { r.style.whiteSpace = on ? 'normal' : ''; r.style.textWrap = on ? 'balance' : ''; });
const either = () => { wrapped(false); if (narrow()) return true; wrapped(true); return block.offsetWidth <= width + 0.5 && block.scrollWidth <= width + 0.5 && rows.every((r) => r.scrollWidth <= width + 0.5) && block.offsetHeight <= room; };
if (narrow()) return true;
return shrink(block, either, { least });
}
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const outCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
const outBack = (u, k = 1.7) => { u = clamp(u) - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const bounce = (u) => {
u = clamp(u);
const n = 7.5625, d = 2.75;
if (u < 1 / d) return n * u * u;
if (u < 2 / d) { u -= 1.5 / d; return n * u * u + 0.75; }
if (u < 2.5 / d) { u -= 2.25 / d; return n * u * u + 0.9375; }
u -= 2.625 / d;
return n * u * u + 0.984375;
};
const part = (t, t0, dur) => clamp((t - t0) / dur);
const M = { clamp, lerp, smooth, outCubic, outBack, bounce, part, TAU };
const K = {
INK: '#12261E', INK2: '#5B6B64', WOOD: '#C98F4E', CORAL: '#F2694B', AMBER: '#F5A800', TEAL: '#14A58F', VIOLET: '#7B6BE6', BLUE: '#2F8FF0',
GREEN: '#19764A', DEEP: '#0F5C39', SUN: '#FFCB47', LAMP: '#FFD15C', GRASS: '#BFE4C6', LEAF: '#6FC28E', SKY: '#CFEBFF', WHITE: '#FFFFFF',
};
const PEOPLE = { Eva: K.CORAL, Mark: K.BLUE, Mia: K.AMBER, Leo: K.TEAL };
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.append(n); return n; };
const G = (p, attrs = {}) => S('g', attrs, p);
const R = (p, x, y, w, h, rx, fill, more = {}) => S('rect', { x, y, width: w, height: h, rx, fill, ...more }, p);
const C = (p, cx, cy, r, fill, more = {}) => S('circle', { cx, cy, r, fill, ...more }, p);
const E = (p, cx, cy, rx, ry, fill, more = {}) => S('ellipse', { cx, cy, rx, ry, fill, ...more }, p);
const P = (p, d, fill, more = {}) => S('path', { d, fill, ...more }, p);
const L = (p, x1, y1, x2, y2, stroke, w, more = {}) => S('line', { x1, y1, x2, y2, stroke, 'stroke-width': w, 'stroke-linecap': 'round', ...more }, p);
const line = (stroke, w) => ({ stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const show = (n, a) => n.setAttribute('opacity', clamp(a).toFixed(3));
const about = (x, y, inner) => `translate(${x} ${y}) ${inner} translate(${-x} ${-y})`;
const H = (tag, cls, parent, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) { n.textContent = text; phrases(isolate(n)); } if (parent) parent.append(n); return n; };
const D = { S, G, R, C, E, P, L, line, show, about, H };
const ICON = {
lights: '<path d="M12 3.8a6.2 6.2 0 0 1 3.6 11.2v2.5H8.4V15A6.2 6.2 0 0 1 12 3.8z" fill="currentColor"/><path d="M9.6 20.4h4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
lists: '<path d="M5 7.2l1.7 1.7 3-3.1M13 7.6h6M5 13.2l1.7 1.7 3-3.1M13 13.6h6M5.6 19.4h3.4M13 19.4h6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
calendar: '<rect x="4.5" y="6" width="15" height="13.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M4.5 10.6h15M8.6 4v3.6M15.4 4v3.6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
chat: '<path d="M5.5 5.5h13A1.5 1.5 0 0 1 20 7v7a1.5 1.5 0 0 1-1.5 1.5h-6.2L8.5 19v-3.5h-3A1.5 1.5 0 0 1 4 14V7a1.5 1.5 0 0 1 1.5-1.5z" fill="currentColor"/>',
kids: '<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="currentColor"/>',
energy: '<path d="M13.6 3.2L6.4 13.4h4.7l-1 7.4 7.5-10.6h-4.9z" fill="currentColor"/>',
shield: '<path d="M12 3.2l7.2 2.7v5.6c0 4.3-2.9 7.9-7.2 9.4-4.3-1.5-7.2-5.1-7.2-9.4V5.9z" fill="currentColor"/>',
lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.4" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
check: '<path d="M5.5 12.5l4.2 4.2 8.8-9.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
home: '<path d="M4.5 11.5L12 5l7.5 6.5V19a1 1 0 0 1-1 1h-4v-5h-5v5h-4a1 1 0 0 1-1-1z" fill="currentColor"/>',
blind: '<path d="M5 5h14M6.5 5v11h11V5M6.5 9h11M6.5 12.5h11M12 16v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
temp: '<path d="M12 4a2 2 0 0 1 2 2v7.6a3.6 3.6 0 1 1-4 0V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="16.6" r="1.6" fill="currentColor"/>',
vacuum: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>',
door: '<path d="M7 20V5.5A1.5 1.5 0 0 1 8.5 4h7A1.5 1.5 0 0 1 17 5.5V20M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="12.5" r="1.2" fill="currentColor"/>',
bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5h-14zM10.2 20.2h3.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
dots: '<circle cx="5.5" cy="12" r="1.9" fill="currentColor"/><circle cx="12" cy="12" r="1.9" fill="currentColor"/><circle cx="18.5" cy="12" r="1.9" fill="currentColor"/>',
spark: '<path d="M11 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z" fill="currentColor"/><path d="M18.6 14.6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill="currentColor"/>',
people: '<circle cx="9" cy="8.5" r="3.2" fill="currentColor"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0z" fill="currentColor"/><circle cx="17" cy="9.5" r="2.5" fill="currentColor"/><path d="M15.2 13.6a4.6 4.6 0 0 1 5.8 4.4V19h-4.6" fill="currentColor"/>',
heart: '<path d="M12 20c-6.5-4.6-8.6-8.2-6.3-11.3 1.8-2.3 4.8-1.6 6.3.6 1.5-2.2 4.5-2.9 6.3-.6 2.3 3.1.2 6.7-6.3 11.3z" fill="currentColor"/>',
plus: '<path d="M12 5.5v13M5.5 12h13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
};
const icon = (key, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[key]}</svg>`;
function badge(parent, x, y, colour, key, { r = 14.5, ink = '#FFFFFF' } = {}) {
const g = G(parent);
C(g, x, y, r, colour, { stroke: '#FFFFFF', 'stroke-width': r * 0.18 });
const i = G(g, { transform: `translate(${x - r * 0.66} ${y - r * 0.66}) scale(${(r * 1.32) / 24})` });
i.style.color = ink;
i.innerHTML = ICON[key];
return g;
}
const movers = (at) => ({
at,
pop(n, t0, x, y, dur = 0.42, hop = 0, k = 1.7) {
at((t) => {
const u = part(t, t0, dur);
if (u <= 0) return show(n, 0);
show(n, u * 5);
n.setAttribute('transform', `translate(0 ${(-hop * Math.sin(Math.PI * u)).toFixed(2)}) ${about(x, y, `scale(${outBack(u, k).toFixed(4)})`)}`);
});
},
rise(n, t0, dy, dur = 0.8) { at((t) => n.setAttribute('transform', `translate(0 ${((1 - outCubic(part(t, t0, dur))) * dy).toFixed(2)})`)); },
fade(n, t0, dur = 0.3) { at((t) => show(n, smooth(part(t, t0, dur)))); },
popEl(el, t0, dur = 0.4, k = 2, origin = '50% 50%') {
el.style.transformOrigin = origin;
at((t) => {
const u = part(t, t0, dur);
el.style.opacity = clamp(u * 4).toFixed(3);
el.style.transform = `scale(${(u <= 0 ? 0.6 : outBack(u, k)).toFixed(4)})`;
});
},
});
const made = !$('stage');
if (made) {
const fitBox = H('div', 'fit', root), box = H('div', 'stage', fitBox);
fitBox.id = 'fit';
fitBox.dir = 'ltr';     // the stage is placed from its left; its words get their direction below
box.id = 'stage';
(root.host || fitBox).style.setProperty('--film-ratio', String(SW / SH));     // the shape, for the style sheet of the room it is shown in
S('svg', { id: 'art', 'aria-hidden': 'true' }, box);
for (const id of ['wash', 'props', 'copy']) H('div', id === 'wash' ? 'wash' : '', box).id = id;
const mark = H('div', 'brand', $('copy'));
mark.id = 'brand';
mark.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#19764a"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z" fill="#ffffff"/></svg><span class="name">Home<b>SM</b></span>';
}
const stage = $('stage');
stage.lang = LANG;        // the film's words; the time bar is in the page's language
if (RTL) { stage.classList.add('rtl'); for (const id of ['props', 'copy']) $(id).dir = 'rtl'; }
if (option('stageClass')) stage.classList.add(option('stageClass'));
stage.style.width = `${SW}px`;
stage.style.height = `${SH}px`;
stage.classList.toggle('tall', TALL);
if (page) document.documentElement.classList.toggle('render', RENDER);
const art = $('art');
art.setAttribute('viewBox', `0 0 ${SW} ${SH}`);
const defs = S('defs', {}, art);
const grad = (id, type, attrs, stops) => { const g = S(type, { id, ...attrs }, defs); for (const [o, c, a = 1] of stops) S('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, g); };
grad('sky', 'linearGradient', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#CFEBFF'], [0.6, '#EEF8F5'], [1, '#FFF6E2']]);
grad('dusk', 'linearGradient', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#5F58B8'], [0.5, '#EE9E9C'], [0.82, '#FFD9A8'], [1, '#FFEBC8']]);
grad('glow', 'radialGradient', {}, [[0, '#FFD45E', 0.9], [0.45, '#FFD45E', 0.32], [1, '#FFD45E', 0]]);
grad('halo', 'radialGradient', {}, [[0, '#FFE08A', 0.8], [1, '#FFE08A', 0]]);
R(art, 0, 0, SW, SH, 0, 'url(#sky)');
const dusk = R(art, 0, 0, SW, SH, 0, 'url(#dusk)', { opacity: 0 });
const world = G(art), over = G(art);
const props = $('props'), copy = $('copy'), brand = $('brand');
const washNow = $('wash'), washBefore = washNow.cloneNode(false);
washBefore.removeAttribute('id');
washNow.before(washBefore);
const AREA = TALL ? [30, 590, 660, 520] : [560, 70, 680, 590];
const fit = (view, area) => {
const s = Math.min(area[2] / view[2], area[3] / view[3]);
return { s, tx: area[0] + area[2] / 2 - (view[0] + view[2] / 2) * s, ty: area[1] + area[3] / 2 - (view[1] + view[3] / 2) * s };
};
const mixRect = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const grow = (r, k) => [r[0] - (r[2] * (k - 1)) / 2, r[1] - (r[3] * (k - 1)) / 2, r[2] * k, r[3] * k];     // the same middle, k times the size
const pad = (r, px, py = px) => [r[0] - px, r[1] - py, r[2] + 2 * px, r[3] + 2 * py];
const shape = (v) => (v && typeof v === 'object' && !Array.isArray(v) && ('wide' in v || 'tall' in v) ? (TALL ? v.tall : v.wide) : v);
function track(spec, fallback) {
spec = shape(spec) ?? fallback;
if (typeof spec === 'function') return spec;
if (!Array.isArray(spec[0])) return () => spec;
return (t) => {
for (let i = 1; i < spec.length; i++) if (t < spec[i][0]) return mixRect(spec[i - 1][1], spec[i][1], smooth((t - spec[i - 1][0]) / (spec[i][0] - spec[i - 1][0])));
return spec[spec.length - 1][1];
};
}
let cam = { s: 1, tx: 0, ty: 0 }, baseS = 1;
const toStage = (x, y) => [x * cam.s + cam.tx, y * cam.s + cam.ty];      // where a point of the world is on the stage, this frame
const BLEND = 1.2;                                                         // the camera takes this long to come over from the scene before
function setWash(el, sc, share) {
const kind = sc.wash === 'auto' ? (TALL ? 'top' : 'side') : sc.wash, to = sc.washTo ?? (kind === 'top' ? 0.42 : 0.4), soft = sc.washFade ?? (kind === 'top' ? 0.07 : 0.1);
const strength = sc.wash === 'none' ? 0 : sc.wash === 'auto' ? smooth((cam.s / baseS - 1.12) / 0.5) : 1;
if (strength > 0) el.style.webkitMaskImage = el.style.maskImage = `linear-gradient(${kind === 'top' ? 180 : RTL ? 270 : 90}deg, #000 0, #000 ${(to * 100).toFixed(1)}%, transparent ${((to + soft) * 100).toFixed(1)}%)`;
el.style.opacity = (strength * share).toFixed(3);
}
const ALWAYS = [], SCENES = [];
const always = movers((fn) => { ALWAYS.push(fn); });
let home = null, total = 0;
const scene = (def) => { SCENES.push(def); };
function headline(p, key, raw = false) {
const words = [];
for (const line of bind(raw ? key : lookup(key)).split('\n')) {
const whole = /^<b>[^<]*<\/b>$/.test(line.trim());
const l = H('span', whole ? 'l tone' : 'l', p);
let first = true;
for (const piece of line.split(/(<b>[^<]*<\/b>)/)) {
const tone = !whole && /^<b>/.test(piece), text = piece.replace(/<\/?b>/g, '');
if (!text.trim()) { if (!first && text) l.append(' '); continue; }
const { list, space } = wordsOf(text.trim());
if (!first && space && /^\s/.test(text)) l.append(' ');
list.forEach((word, i) => { if (i && space) l.append(space); const w = H('span', tone ? 'w tone' : 'w', l, word); words.push(w); });
first = false;
if (space && /\s$/.test(text)) l.append(' ');
}
}
return words;
}
function caption(ctx, { at = 0.3, until = null, lines, chips = [], cls = '', width = null }) {
until ??= ctx.dur;
const box = H('div', `caption ${cls}`, ctx.copy), p = H('p', 'says', box);
const words = headline(p, lines);
const row = H('div', 'chips', box);
const made = shape(chips).map((c) => {
const el = H('span', 'chip', row);
if (c.icon) { const i = H('i', '', el); i.style.background = c.c ?? K.GREEN; i.innerHTML = icon(c.icon); el.classList.add('with-icon'); }
else if (c.dot) { H('i', 'dot', el).style.background = c.dot; el.classList.add('with-dot'); }
el.append(c.key ? t(c.key) : c.text);
return [c, el];
});
fitLines(p, { width: width ?? box.clientWidth, lines: WORDS.lines[TALL && WORDS.text[`${lines}@tall`] != null ? `${lines}@tall` : lines] });
for (const [, el] of made) fitLine(el, { box: row });
ctx.at((t) => {
const on = t >= at - 0.05 && t <= until;
box.style.display = on ? '' : 'none';
if (!on) return;
box.style.opacity = (1 - smooth(part(t, until - 0.35, 0.35))).toFixed(3);
words.forEach((w, i) => {
const a = outCubic(part(t, at + i * 0.06, 0.5));
w.style.opacity = a.toFixed(3);
w.style.transform = `translateY(${((1 - a) * 0.45).toFixed(3)}em)`;
});
for (const [c, el] of made) {
const u = part(t, c.at ?? at + 0.6, 0.4);
el.style.opacity = clamp(u * 4).toFixed(3);
el.style.transform = `scale(${(u <= 0 ? 0.6 : outBack(u, 2)).toFixed(4)})`;
}
});
return box;
}
function frame(T) {
T = clamp(T, 0, total);
let i = SCENES.findIndex((s) => T < s.t0 + s.duration);
if (i < 0) i = SCENES.length - 1;
const sc = SCENES[i], t = Math.min(T - sc.t0, sc.duration);
brand.style.opacity = '1';
home.reset();
for (const fn of ALWAYS) fn(T);
let view = sc.view(t), area = sc.area(t);
if (i > 0 && t < BLEND) {
const prev = SCENES[i - 1], u = smooth(t / BLEND);
view = mixRect(prev.view(prev.duration), view, u);
area = mixRect(prev.area(prev.duration), area, u);
}
cam = fit(view, area);
world.setAttribute('transform', `translate(${cam.tx.toFixed(3)} ${cam.ty.toFixed(3)}) scale(${cam.s.toFixed(5)})`);
const coming = i > 0 ? smooth(t / 0.5) : 1, going = i > 0 ? 1 - smooth((t - 0.45) / 0.5) : 0;
setWash(washNow, sc, coming);
if (going > 0) setWash(washBefore, SCENES[i - 1], going); else washBefore.style.opacity = '0';
SCENES.forEach((s, j) => {
const on = j === i;
for (const n of s.layers) n.style.display = on ? '' : 'none';
if (!on) return;
const env = Math.min(s.fadeIn ? smooth(t / s.fadeIn) : 1, s.fadeOut ? smooth((s.duration - t) / s.fadeOut) : 1);
s.ctx.env = env;
for (const n of s.layers) n.style.opacity = env.toFixed(3);
try { for (const fn of s.fns) fn(t); } catch (error) { if (!s.failed) console.error(`scene "${s.id}" at ${t.toFixed(2)} s:`, error); s.failed = true; }
});
home.apply();
return i;
}
function start() {
home = api.home;
baseS = fit(home.whole, AREA).s;
let t0 = 0;
SCENES.forEach((s, i) => {
s.t0 = t0;
t0 += s.duration;
s.fadeIn ??= i ? 0.4 : 0;
s.fadeOut ??= i < SCENES.length - 1 ? 0.35 : 0;
s.view = track(s.view, home.whole);
s.wash = shape(s.wash) ?? 'auto';
s.washTo = shape(s.washTo);
s.washFade = shape(s.washFade);
const area = track(s.area, AREA);
s.area = RTL ? (t) => mirror(area(t)) : area;      // right to left, the picture stands where the words stood
s.fns = [];
s.layers = [G(world), G(over), H('div', 'layer', props), H('div', 'layer', copy)];
s.ctx = { ...movers((fn) => { s.fns.push(fn); }), id: s.id, t0: s.t0, dur: s.duration, world: s.layers[0], over: s.layers[1], props: s.layers[2], copy: s.layers[3], env: 1 };
});
total = t0;
for (const s of SCENES) { try { if (s.build) s.build(s.ctx); } catch (error) { console.error(`scene "${s.id}" could not be built:`, error); s.fns = []; } }
for (const screen of props.querySelectorAll('.ui')) fitScreen(screen);
phrases(isolate(copy)); phrases(isolate(props));
wholeWords(copy); wholeWords(props);      // (right to left: every figure and its word that a scene put in as plain text)
const jump = option('scene'), first = jump ? (SCENES.find((s) => s.id === String(jump) || String(SCENES.indexOf(s) + 1) === String(jump))?.t0 ?? 0) : 0;
let T = clamp(has('t') ? Number(option('t')) || 0 : first, 0, total), playing = !(RENDER || has('pause')), last = 0, scrubbing = false, raf = 0, dead = false;
api.duration = total;
const loop = option('loop') !== false, labels = given.labels || {};
if (!$('bar')) {
const bar = H('div', 'bar', root), button = H('button', 'play', bar), range = H('input', '', bar);
bar.id = 'bar';
button.id = 'play';
button.type = 'button';
button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5.5v13l10.5-6.5z"/><path class="i-pause" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/><path class="i-replay" d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path class="i-replay" d="M4 4.2v5.6h5.6z"/></svg>`;
range.id = 'scrub';
Object.assign(range, { type: 'range', min: '0', step: '0.1', value: '0' });
if (labels.time) range.setAttribute('aria-label', labels.time);
H('output', '', bar).id = 'time';
}
const playEl = $('play'), scrubEl = $('scrub'), timeEl = $('time'), whereEl = $('where');
scrubEl.max = String(total);
const say = (word) => (made || labels.play ? playEl.setAttribute('aria-label', labels[word] || word) : (playEl.textContent = playEl.dataset[word] || word));
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const told = new Map(), on = (kind, fn) => { if (!told.has(kind)) told.set(kind, []); told.get(kind).push(fn); }, tell = (kind) => { for (const fn of told.get(kind) || []) fn(T); };
let ended = false;
const setPlaying = (v) => {
if (v && ended) { T = 0; ended = false; }
playing = v;
playEl.dataset.state = v ? 'pause' : ended ? 'replay' : 'play';
say(v ? 'pause' : ended ? 'replay' : 'play');
tell(v ? 'play' : 'pause');
wake();
};
function fitStage() {
if (RENDER) return;
const box = $('fit').getBoundingClientRect();
stage.style.transform = `translate(-50%, -50%) scale(${Math.min(box.width / SW, box.height / SH)})`;
}
const sized = window.ResizeObserver ? new ResizeObserver(fitStage) : null;
if (sized) sized.observe($('fit')); else window.addEventListener('resize', fitStage);
fitStage();
function tick(now) {
raf = 0;
if (dead) return;
const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
last = now;
if (playing) {
const heard = film.clock ? film.clock() : null;
T = heard != null ? heard : T + dt;
if (loop && T >= total + 1.5) { T = 0; tell('seek'); }       // holds the last picture a moment, then starts again
if (!loop && T >= total) { T = total; ended = true; setPlaying(false); }
}
const i = frame(T);
if (!scrubbing) scrubEl.value = String(Math.min(T, total));
timeEl.textContent = made ? `${clockOf(Math.min(T, total))} / ${clockOf(total)}` : `${Math.min(T, total).toFixed(2)} s`;
if (made) scrubEl.setAttribute('aria-valuetext', timeEl.textContent);
if (whereEl) whereEl.textContent = `${i + 1} · ${SCENES[i].name ?? SCENES[i].id}`;
if (playing || page) raf = requestAnimationFrame(tick); else last = 0;
}
function wake() { if (!raf && !dead && !RENDER) raf = requestAnimationFrame(tick); }
const toggle = () => setPlaying(!playing);
const scrub = () => { scrubbing = true; ended = false; T = Number(scrubEl.value); tell('scrub'); wake(); };
const scrubbed = () => { scrubbing = false; tell('seek'); };
const step = (dt) => { T = clamp(T + dt, 0, total); ended = false; tell('seek'); wake(); };
const keys = (e) => {
if (page) {
if (e.target instanceof HTMLInputElement) return;
if (e.code === 'Space') { e.preventDefault(); toggle(); }
if (e.code === 'ArrowRight') step(1 / FPS);
if (e.code === 'ArrowLeft') step(-1 / FPS);
} else if (e.target === scrubEl && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
e.preventDefault();
step(e.key === 'ArrowRight' ? 5 : -5);
}
};
const keyTarget = page ? window : root;
setPlaying(playing);
if (RENDER) frame(T); else wake();
playEl.addEventListener('click', toggle);
scrubEl.addEventListener('input', scrub);
scrubEl.addEventListener('change', scrubbed);
keyTarget.addEventListener('keydown', keys);
const film = {
fps: FPS, duration: total, width: SW, height: SH, sound: stage.dataset.sound || 'sound/sound.wav',
seek: (t) => { T = t; ended = false; frame(t); if (!RENDER) wake(); },
scenes: SCENES.map((s) => ({ id: s.id, start: s.t0, duration: s.duration })),
play: () => setPlaying(true),
pause: () => { if (playing) setPlaying(false); },
time: () => T,
playing: () => playing,
focus: () => playEl.focus(),
on,
clock: null,       // a function that gives the time while the film plays (the page's sound), or null
destroy() {
dead = true;
if (raf) cancelAnimationFrame(raf);
raf = 0;
if (sized) sized.disconnect(); else window.removeEventListener('resize', fitStage);
playEl.removeEventListener('click', toggle);
scrubEl.removeEventListener('input', scrub);
scrubEl.removeEventListener('change', scrubbed);
keyTarget.removeEventListener('keydown', keys);
told.clear();
if (page && window.film === film) delete window.film;
},
};
if (page) window.film = film;
for (const fn of api.onStart) fn(film);
return film;
}
const api = { SW, SH, TALL, RENDER, FPS, M, K, PEOPLE, D, ICON, icon, badge, movers, always, scene, caption, start, AREA, fit, grow, pad, shape, toStage,
LANG, INTL, RTL, UNSPACED, t, n, num, percent, day, clock, date, month, say, headline, wordsOf, mx, mirror, fitLine, fitLines, shrink, FLOOR, english, overflowWith, fitAsEnglish, fitScreen, lines: (key) => WORDS.lines[key], layers: { stage, art, defs, world, over, props, copy, dusk, brand }, home: null, picture: given.picture || null, duration: 0, onStart: [] };
return api;
}
Film = makeFilm(root, Object.assign({}, given));
'use strict';
(() => {
const { M, K, D, TALL, AREA, fit, always, layers } = Film;
const { clamp, lerp, smooth, outCubic, outBack, bounce, part, TAU } = M;
const { S, G, R, C, E, P, L, line, show, about } = D;
const { INK, WOOD, CORAL, AMBER, TEAL, VIOLET, BLUE, GREEN, SUN, GRASS, LAMP } = K;
const world = layers.world;
S('feGaussianBlur', { stdDeviation: 9 }, S('filter', { id: 'soft', x: '-80%', y: '-80%', width: '260%', height: '260%' }, layers.defs));
const { pop, rise } = always, at = always.at;
const WHOLE = TALL ? [566, 126, 688, 542] : [560, 70, 680, 590];
const base = fit(WHOLE, AREA);
const fromStage = (x, y) => [(x - base.tx) / base.s, (y - base.ty) / base.s];
const hillA = E(world, 250, 705, 620, 210, '#DDF2E3'), hillB = E(world, 1040, 735, 680, 245, '#CFECD8');
rise(hillA, 0, 70, 0.9);
rise(hillB, 0.06, 100, 1.0);
const night = G(world, { opacity: 0 });      // the moon and the stars, behind everything else
{
const [mx, my] = fromStage(...(TALL ? [120, 660] : [640, 120]));
C(night, mx, my, 27, '#FFF6D8'); C(night, mx - 8, my - 6, 5, '#F3E7BD'); C(night, mx + 9, my + 8, 3.4, '#F3E7BD');
const stars = TALL ? [[60, 90], [200, 40], [330, 120], [470, 60], [640, 110], [560, 560], [300, 600], [660, 420], [40, 520]] : [[90, 150], [330, 40], [420, 150], [520, 50], [760, 90], [880, 40], [1010, 120], [1230, 60], [600, 250], [1240, 250]];
stars.forEach(([x, y], i) => { const [wx, wy] = fromStage(x, y); C(night, wx, wy, 1.6 + (i % 3) * 0.6, '#FFFFFF'); });
}
const [sunX, sunY] = TALL ? [1178, 196] : [1150, 112];
const sun = G(world), halo = C(sun, sunX, sunY, 104, 'url(#halo)'), rays = G(sun);
for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; L(rays, sunX + Math.cos(a) * 57, sunY + Math.sin(a) * 57, sunX + Math.cos(a) * 69, sunY + Math.sin(a) * 69, SUN, 5.5); }
C(sun, sunX, sunY, 45, SUN);
C(sun, sunX - 9, sunY - 10, 31, '#FFD970');
function cloud(x, y, s, speed) {
const g = G(world, { opacity: 0.94 }), c = G(g, { transform: `translate(${x} ${y}) scale(${s})` });
C(c, 0, 8, 17, '#fff'); C(c, 23, -5, 25, '#fff'); C(c, 52, -1, 22, '#fff'); C(c, 74, 9, 15, '#fff'); R(c, -3, 6, 82, 19, 9.5, '#fff');
at((t) => g.setAttribute('transform', `translate(${(((t * speed) % 900)).toFixed(2)} 0)`));
}
for (const [x, y, s, v] of TALL ? [[420, 84, 0.9, 6], [110, 70, 0.6, 4], [560, 520, 0.6, 5]] : [[330, 100, 1, 7], [660, 62, 0.7, 5], [20, 172, 0.6, 4]]) cloud(...fromStage(x, y), s, v);
for (const [i, [x, y]] of (TALL ? [[300, 96], [334, 114]] : [[520, 168], [552, 186]]).entries()) {
const [wx, wy] = fromStage(x, y), b = P(world, 'M-7,0 Q-3.5,-5.5 0,0 Q3.5,-5.5 7,0', 'none', line('#6A8797', 2.2));
at((t) => {
show(b, Math.min(part(t, 1.3 + i * 0.2, 0.5), 1 - part(t, 9, 1)));
b.setAttribute('transform', `translate(${(wx + (t - 1.3) * 24).toFixed(2)} ${(wy + 4 * Math.sin(t * 2.6 + i * 1.7)).toFixed(2)}) scale(1 ${(0.55 + 0.45 * Math.sin(t * 11 + i * 2)).toFixed(3)})`);
});
}
const tree = G(world);
R(tree, 1250, 520, 14, 86, 4, '#B9814F');
C(tree, 1257, 466, 60, '#6FC28E'); C(tree, 1218, 502, 36, '#7FCF9C'); C(tree, 1292, 504, 40, '#5FB485');
at((t) => {
const u = part(t, 0.8, 0.6);
show(tree, u * 5);
tree.setAttribute('transform', about(1257, 604, `rotate(${(1.5 * Math.sin(t * 1.3)).toFixed(3)}) scale(${outBack(u, 1.3).toFixed(4)})`));
});
rise(P(world, 'M-900,596 Q640,584 2200,596 V2000 H-900 Z', GRASS), 0, 46, 0.7);
const DUSK = '#2F3277';
const duskBack = R(world, -900, -1500, 3100, 3500, 0, DUSK, { opacity: 0 });
world.append(night);        // the moon and the stars shine over the dusk, not under it
const house = G(world);
const F0 = 578, F1 = 430, RH = 128;      // where people stand, downstairs and upstairs; a room's height
const rooms = { hall: [620, 462, 150, RH], living: [780, 462, 230, RH], kitchen: [1020, 462, 180, RH], kids: [620, 314, 220, RH], bath: [850, 314, 130, RH], bedroom: [990, 314, 210, RH] };
const chimney = G(house);
R(chimney, 730, 160, 36, 86, 4, '#0F5C39'); R(chimney, 724, 152, 48, 12, 4, '#0B4A2D');
at((t) => { const u = part(t, 1.5, 0.4); show(chimney, u > 0 ? 1 : 0); chimney.setAttribute('transform', `translate(0 ${((1 - outBack(u, 1.4)) * 64).toFixed(2)})`); });
const walls = R(house, 610, 304, 600, 300, 16, '#FFFFFF', { stroke: '#E1EBE5', 'stroke-width': 1.5 });
at((t) => { const u = part(t, 0.5, 0.6); show(walls, u > 0 ? 1 : 0); walls.setAttribute('transform', about(910, 604, `scale(1 ${Math.max(0.001, outBack(u, 1.1)).toFixed(4)})`)); });
const duskWalls = R(house, 610, 304, 600, 300, 16, DUSK, { opacity: 0 });
const TILE = '#CFDDE6', BOARD = '#E8D2AC';
const WALL = { hall: ['#E1F4E6', BOARD], living: ['#FFE6D5', BOARD], kitchen: ['#FFF2C4', TILE], kids: ['#DAEDFF', BOARD], bath: ['#D5F2EE', TILE], bedroom: ['#EBE3FB', BOARD] };
Object.entries(rooms).forEach(([name, [x, y, w]], i) => {
const g = G(house), b = y + RH, [wall, floor] = WALL[name];
R(g, x, y, w, RH, 9, wall);
P(g, `M${x},${b - 12} H${x + w} V${b - 9} Q${x + w},${b} ${x + w - 9},${b} H${x + 9} Q${x},${b} ${x},${b - 9} Z`, floor);
pop(g, 1.15 + i * 0.1, x + w / 2, y + RH / 2, 0.45, 0, 1.2);
});
let next = 1.7;
function thing(x, y, build, { t = null, hop = 0, dur = 0.42 } = {}) {
const g = G(house);
const made = build(g);
pop(g, t ?? next, x, y, dur, hop);
if (t === null) next += 0.045;
return made;
}
function windowAt(g, x, y, w, h) {
R(g, x, y, w, h, 6, '#CFEBFF', { stroke: '#FFFFFF', 'stroke-width': 5 });
L(g, x + w / 2, y, x + w / 2, y + h, '#FFFFFF', 3.5); L(g, x, y + h / 2, x + w, y + h / 2, '#FFFFFF', 3.5);
}
function plant(g, x, floor) {
for (const a of [-30, 0, 30]) E(g, x, floor - 26, 4.8, 12.5, a ? '#4FB382' : '#3FA774', { transform: `rotate(${a} ${x} ${floor - 14})` });
R(g, x - 8, floor - 15, 16, 15, 3.5, CORAL);
}
function person(outer, { x, floor, legH, bodyH, bodyW, r, skin, hair, top, legs = '#2A3F54', style = '', arm = 'rest', pack = '', hideLegs = false }) {
const g = G(outer);
const bodyTop = floor - legH - bodyH + 4, cy = bodyTop - r + 4, sy = bodyTop + 9, aw = Math.max(5, bodyW * 0.27), hand = aw * 0.54;
if (pack) R(g, x - bodyW / 2 - 7, bodyTop + 5, 13, bodyH * 0.62, 5.5, pack);
if (style === 'bun') C(g, x, cy - r - 2.5, 5.4, hair);
if (style === 'pigtails') { C(g, x - r - 2.6, cy + 1.5, 4.8, hair); C(g, x + r + 2.6, cy + 1.5, 4.8, hair); }
if (!hideLegs) { R(g, x - bodyW * 0.36, floor - legH, bodyW * 0.3, legH, 3, legs); R(g, x + bodyW * 0.06, floor - legH, bodyW * 0.3, legH, 3, legs); }
L(g, x - bodyW / 2 + 3, sy, x - bodyW / 2 - 2, bodyTop + bodyH - 9, top, aw);
C(g, x - bodyW / 2 - 2, bodyTop + bodyH - 8, hand, skin);
R(g, x - bodyW / 2, bodyTop, bodyW, bodyH, bodyW / 2, top);
C(g, x, cy, r, skin);
P(g, `M${x - r},${cy - 2} A${r} ${r} 0 0 1 ${x + r},${cy - 2} Q${x},${cy - r * 0.85} ${x - r},${cy - 2} Z`, hair);
C(g, x - r * 0.36, cy + 1.4, 1.3, INK); C(g, x + r * 0.36, cy + 1.4, 1.3, INK);
P(g, `M${x - r * 0.3},${cy + r * 0.44} q${r * 0.3},${r * 0.3} ${r * 0.6},0`, 'none', line(INK, 1.3));
const sx = x + bodyW / 2 - 3, front = G(g);
if (arm === 'rest') { L(front, sx, sy, x + bodyW / 2 + 2, bodyTop + bodyH - 9, top, aw); C(front, x + bodyW / 2 + 2, bodyTop + bodyH - 8, hand, skin); }
if (arm === 'wave') { L(front, sx, sy, sx + 7, sy - 18, top, aw); C(front, sx + 7.6, sy - 19.6, hand, skin); }
if (arm === 'phone') { L(front, sx, sy, sx + 9, sy + 7, top, aw); R(front, sx + 6.5, sy - 7, 8.5, 14, 2.2, '#22384A'); C(front, sx + 9.5, sy + 7.5, hand, skin); }
if (arm === 'reach') { L(front, sx, sy, sx + 21, sy - 4, top, aw); C(front, sx + 22, sy - 4.4, hand, skin); }
return { g, front, sx, sy, x, floor, top: cy - r };
}
const ADULT = { legH: 24, bodyH: 38, bodyW: 26, r: 11 }, TEEN = { legH: 20, bodyH: 33, bodyW: 23, r: 10.5 }, CHILD = { legH: 14, bodyH: 26, bodyW: 22, r: 10 };
const people = {};
thing(653, F0, (g) => {
R(g, 630, F0 - 92, 46, 92, 6, '#F2B872');
R(g, 637, F0 - 84, 32, 34, 3, '#E9A558'); R(g, 637, F0 - 44, 32, 34, 3, '#E9A558');
C(g, 669, F0 - 46, 3, '#8A5A2B');
});
thing(745, F0 - 50, (g) => {
R(g, 724, F0 - 52, 42, 5, 2.5, WOOD);
R(g, 730, F0 - 61, 17, 9, 3, '#FFFFFF', { stroke: '#CBD8D2', 'stroke-width': 1.2 });
C(g, 742.5, F0 - 56.5, 1.7, '#19C37D');
});
const screen = thing(746, F0 - 84, (g) => {
R(g, 729, F0 - 97, 34, 26, 5, '#22384A');
R(g, 732, F0 - 94, 28, 20, 3, '#3A5C72');
const lit = G(g);
R(lit, 732, F0 - 94, 28, 20, 3, '#FFFFFF');
R(lit, 732, F0 - 94, 28, 5.5, 2.5, CORAL);
[TEAL, '#D8E3DD', AMBER, '#D8E3DD', '#D8E3DD', BLUE, '#D8E3DD', CORAL].forEach((c, i) => R(lit, 734.3 + (i % 4) * 6.3, F0 - 86.4 + Math.floor(i / 4) * 6, 4.4, 4.4, 1.3, c));
return lit;
});
thing(757, F0, (g) => plant(g, 757, F0));
people.teen = thing(700, F0, (g) => person(g, { x: 700, floor: F0, ...TEEN, skin: '#D9A27A', hair: '#3B2F2A', top: TEAL, pack: CORAL }), { t: 2.95, hop: 9 });
thing(930, F0 - 86, (g) => windowAt(g, 895, F0 - 106, 70, 40));
thing(928, F0, (g) => E(g, 928, F0 + 5, 80, 5, '#F7C89B'));
const glowLiving = thing(800, F0, (g) => {
L(g, 800, F0, 800, F0 - 58, '#8A6B4A', 3.2); E(g, 800, F0, 10, 2.6, '#8A6B4A');
const glow = C(g, 800, F0 - 64, 50, 'url(#glow)');
P(g, `M786,${F0 - 56} L814,${F0 - 56} L808,${F0 - 78} L792,${F0 - 78} Z`, LAMP, { stroke: LAMP, 'stroke-width': 3, 'stroke-linejoin': 'round' });
return glow;
});
thing(928, F0, (g) => {
R(g, 868, F0 - 62, 124, 44, 14, '#52CBB8');
R(g, 856, F0 - 46, 18, 40, 9, '#25A391'); R(g, 984, F0 - 46, 18, 40, 9, '#25A391');
R(g, 862, F0 - 32, 136, 26, 11, '#2DB4A0');
R(g, 872, F0 - 7, 6, 7, 2, '#8A6B4A'); R(g, 982, F0 - 7, 6, 7, 2, '#8A6B4A');
C(g, 889, F0 - 41, 9.5, LAMP);
});
const tail = thing(962, F0 - 32, (g) => {
const tailPath = P(g, '', 'none', line('#F4A259', 3.8));
E(g, 966, F0 - 41, 12.5, 9.5, '#F4A259');
P(g, `M948.6,${F0 - 54} l1.4,-7.4 l5.4,4.4 Z`, '#F4A259'); P(g, `M956.4,${F0 - 57.4} l5.2,-4.6 l1.4,7.4 Z`, '#F4A259');
C(g, 955.5, F0 - 51, 7.8, '#F4A259');
C(g, 952.9, F0 - 51.6, 1.05, INK); C(g, 958.1, F0 - 51.6, 1.05, INK);
return tailPath;
}, { t: 3.1, hop: 6 });
at((t) => tail.setAttribute('d', `M977,${F0 - 38} q9,-1 ${(8 + 4 * Math.sin(t * 3.1)).toFixed(2)},-14`));
const VACUUM_AT = 3.5;
const vacuum = thing(990, F0, (g) => {
const v = G(g);
R(v, 984, F0 - 12.5, 12, 4.5, 2.2, '#DDE5EA'); R(v, 976, F0 - 9.5, 28, 9.5, 4.7, '#FFFFFF', { stroke: '#9FB0BA', 'stroke-width': 1.2 }); C(v, 998.5, F0 - 4.8, 1.6, '#19C37D');
return v;
});
at((t) => vacuum.setAttribute('transform', `translate(${(-47 * (1 - Math.cos(Math.max(0, t - VACUUM_AT) * 0.85))).toFixed(2)} 0)`));
people.woman = thing(836, F0, (g) => person(g, { x: 836, floor: F0, ...ADULT, skin: '#F2C6A0', hair: '#5A3825', top: CORAL, style: 'bun', arm: 'phone' }), { t: 2.5, hop: 9 });
const glowKitchen = thing(1112, 462, (g) => {
L(g, 1112, 462, 1112, F0 - 98, '#8A6B4A', 2.4);
const glow = C(g, 1112, F0 - 74, 48, 'url(#glow)');
P(g, `M1095,${F0 - 84} Q1112,${F0 - 112} 1129,${F0 - 84} Z`, GREEN);
C(g, 1112, F0 - 83, 4.2, '#FFE9A8');
return glow;
});
const note = thing(1172, F0, (g) => {
R(g, 1152, F0 - 100, 40, 100, 7, '#F6F9FB', { stroke: '#D3DEE6', 'stroke-width': 1.5 });
L(g, 1152.5, F0 - 64, 1191.5, F0 - 64, '#D3DEE6', 1.5);
L(g, 1158.5, F0 - 91, 1158.5, F0 - 73, '#B8C6D0', 2.6); L(g, 1158.5, F0 - 56, 1158.5, F0 - 38, '#B8C6D0', 2.6);
const paper = G(g), ticks = [];
R(paper, 1166, F0 - 55, 21, 26, 2.5, '#FFE07A');
for (let i = 0; i < 3; i++) {
const y = F0 - 48.5 + i * 7;
L(paper, 1174.5, y, 1183.5, y, '#B08A12', 1.7);
ticks.push(P(paper, `M1168.6,${y} l1.5,1.6 l2.8,-3.4`, 'none', line(TEAL, 1.8)));
}
return { paper, ticks };
});
people.man = thing(1058, F0, (g) => person(g, { x: 1058, floor: F0, ...ADULT, skin: '#C98F68', hair: '#2E2A27', top: BLUE, arm: 'reach', hideLegs: true }), { t: 2.65, hop: 9 });
const steam = thing(1086, F0, (g) => {
R(g, 1030, F0 - 40, 112, 40, 6, CORAL);
R(g, 1026, F0 - 46, 120, 8, 4, '#FFFFFF', { stroke: '#E9E1C8', 'stroke-width': 1 });
L(g, 1050, F0 - 24, 1064, F0 - 24, '#FFFFFF', 2.6, { opacity: 0.75 }); L(g, 1106, F0 - 24, 1120, F0 - 24, '#FFFFFF', 2.6, { opacity: 0.75 });
R(g, 1090, F0 - 57, 8, 4, 2, '#3A4750'); R(g, 1124, F0 - 57, 8, 4, 2, '#3A4750'); R(g, 1096, F0 - 60, 30, 14, 4, '#3A4750');
return [0, 1].map(() => P(g, '', 'none', line('#FFFFFF', 2.4)));
});
at((t) => steam.forEach((p, i) => {
const k = (t * 0.9 + i * 0.5) % 1, x = 1105 + i * 12, y = F0 - 63 - k * 15;
p.setAttribute('d', `M${x},${y.toFixed(2)} q4,-4 0,-8 q-4,-4 0,-8`);
p.setAttribute('opacity', (0.85 * Math.sin(Math.PI * k)).toFixed(3));
}));
thing(730, 322, (g) => {
P(g, 'M632,322 Q730,338 828,322', 'none', line('#B4C6D8', 1.5));
[CORAL, AMBER, TEAL, VIOLET, BLUE, CORAL, AMBER, TEAL, VIOLET].forEach((c, i) => {
const u = (i + 0.5) / 9, x = 632 + 196 * u, y = 322 + 2 * u * (1 - u) * 16;
P(g, `M${x - 6.5},${y} L${x + 6.5},${y} L${x},${y + 11.5} Z`, c);
});
});
thing(667, F1 - 66, (g) => windowAt(g, 640, F1 - 86, 54, 42));
thing(663, F1, (g) => { R(g, 646, F1 - 16, 16, 16, 3.5, CORAL); R(g, 664, F1 - 16, 16, 16, 3.5, AMBER); R(g, 655, F1 - 32, 16, 16, 3.5, TEAL); });
thing(792, F1, (g) => {
R(g, 828, F1 - 54, 8, 54, 3, WOOD);
R(g, 800, F1 - 35, 28, 15, 7.5, '#FFFFFF');
R(g, 752, F1 - 24, 80, 24, 8, '#5C8DF6');
C(g, 763.4, F1 - 39.6, 3.6, '#B9814F'); C(g, 776.6, F1 - 39.6, 3.6, '#B9814F');
C(g, 770, F1 - 32, 8.4, '#B9814F'); C(g, 770, F1 - 29.6, 3.4, '#E7C39A');
C(g, 767.2, F1 - 33.6, 1, INK); C(g, 772.8, F1 - 33.6, 1, INK);
});
const star = thing(798, F1 - 82, (g) => {
const tint = C(g, 798, F1 - 82, 26, 'none', { opacity: 0, filter: 'url(#soft)' }), glow = C(g, 798, F1 - 82, 42, 'url(#glow)');
let d = '';
for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 6 : 13.5; d += `${i ? 'L' : 'M'}${(798 + Math.cos(a) * q).toFixed(2)},${(F1 - 82 + Math.sin(a) * q).toFixed(2)} `; }
const shape = P(g, `${d}Z`, LAMP, { stroke: LAMP, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
return { glow, tint, shape };
});
people.girl = thing(712, F1, (g) => person(g, { x: 712, floor: F1, ...CHILD, skin: '#E8B48A', hair: '#B8642C', top: AMBER, style: 'pigtails', arm: 'wave' }), { t: 2.8, hop: 9 });
at((t) => people.girl.front.setAttribute('transform', `rotate(${(8 + 20 * Math.sin(t * 8.5)).toFixed(2)} ${people.girl.sx} ${people.girl.sy})`));
thing(915, F1 - 80, (g) => { C(g, 915, F1 - 80, 16, '#F4FBFF', { stroke: '#FFFFFF', 'stroke-width': 4.5 }); L(g, 909, F1 - 86, 914, F1 - 91, '#FFFFFF', 2.2); });
thing(964, F1 - 90, (g) => { L(g, 958, F1 - 91, 970, F1 - 91, '#B8C6D0', 2.4); R(g, 958, F1 - 90, 12, 31, 3, CORAL); L(g, 959.5, F1 - 66, 968.5, F1 - 66, '#FFFFFF', 2, { opacity: 0.8 }); });
thing(915, F1, (g) => {
R(g, 866, F1 - 34, 98, 34, 15, '#FFFFFF', { stroke: '#C4DFE3', 'stroke-width': 1.5 });
R(g, 874, F1 - 34, 82, 7.5, 3.75, '#9AD8F0');
for (const [x, y, r] of [[888, 40, 5], [898, 47, 3.4], [944, 41, 4.2]]) C(g, x, F1 - y, r, '#FFFFFF', { stroke: '#BFE3F2', 'stroke-width': 1 });
P(g, `M931,${F1 - 46.5} l5,1.4 l-5,1.8 Z`, '#F2843A');
E(g, 920, F1 - 39, 7.5, 5.6, LAMP); C(g, 926, F1 - 46, 4.6, LAMP); C(g, 927.2, F1 - 47, 0.9, INK);
});
const BLIND_AT = 3.3;
const blind = thing(1041, F1 - 74, (g) => {
windowAt(g, 1008, F1 - 100, 66, 52);
return [R(g, 1005.5, F1 - 102.5, 71, 55, 3, '#FFFFFF', { opacity: 0.97 }), R(g, 1003.5, F1 - 50, 75, 5, 2.5, '#CFC6EC')];
});
at((t) => { const h = lerp(55, 11, smooth(part(t, BLIND_AT, 0.9))); blind[0].setAttribute('height', h.toFixed(2)); blind[1].setAttribute('y', (F1 - 102.5 + h - 2.5).toFixed(2)); });
thing(1050, F1, (g) => plant(g, 1050, F1));
const glowBed = thing(1082, F1, (g) => {
R(g, 1072, F1 - 20, 20, 20, 3, WOOD);
const glow = C(g, 1082, F1 - 34, 38, 'url(#glow)');
P(g, `M1073,${F1 - 22} L1091,${F1 - 22} L1087,${F1 - 38} L1077,${F1 - 38} Z`, LAMP, { stroke: LAMP, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
return glow;
});
thing(1145, F1, (g) => {
R(g, 1190, F1 - 60, 8, 60, 3, WOOD);
R(g, 1160, F1 - 38, 30, 15, 7.5, '#FFFFFF');
R(g, 1096, F1 - 26, 98, 26, 9, '#8B7BE8');
R(g, 1096, F1 - 26, 30, 26, 9, '#A99CF0');
});
const roof = G(house);
R(roof, 611, 300, 598, 17, 0, INK, { opacity: 0.07 });       // its shadow on the wall
P(roof, 'M574,300 L910,140 L1246,300 Z', GREEN, { stroke: GREEN, 'stroke-width': 14, 'stroke-linejoin': 'round' });
C(roof, 910, 236, 22, '#CFEBFF', { stroke: '#FFFFFF', 'stroke-width': 6 });
L(roof, 910, 215, 910, 257, '#FFFFFF', 4); L(roof, 889, 236, 931, 236, '#FFFFFF', 4);
const slope = (s, d) => [910 + s * 336 - d * 0.4299, 140 + s * 160 + d * 0.9028];
const quad = (s0, s1, d0, d1) => `M${slope(s0, d0)} L${slope(s1, d0)} L${slope(s1, d1)} L${slope(s0, d1)} Z`;
P(roof, quad(0.3, 0.64, 18, 54), '#2D6FB4', { stroke: '#E4F0FA', 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
for (const s of [0.385, 0.47, 0.555]) P(roof, `M${slope(s, 18)} L${slope(s, 54)}`, 'none', line('#8DBDE8', 1.6));
P(roof, `M${slope(0.3, 36)} L${slope(0.64, 36)}`, 'none', line('#8DBDE8', 1.6));
const glint = P(roof, '', '#FFFFFF', { opacity: 0 });
const duskRoof = P(roof, 'M574,300 L910,140 L1246,300 Z', '#15174A', { stroke: '#15174A', 'stroke-width': 14, 'stroke-linejoin': 'round', opacity: 0 });
at((t) => { const u = part(t, 0.95, 0.75); show(roof, u > 0 ? 1 : 0); roof.setAttribute('transform', `translate(0 ${((bounce(u) - 1) * 340).toFixed(2)})`); });
const front = G(world);
rise(P(front, 'M-900,600 Q640,588 2200,600 V2000 H-900 Z', GRASS), 0, 46, 0.7);
const bushes = G(front);
C(bushes, 596, 594, 25, '#6FC28E'); C(bushes, 569, 602, 18, '#7FCF9C'); C(bushes, 1232, 598, 21, '#6FC28E');
const duskBushes = G(bushes, { opacity: 0 });
C(duskBushes, 596, 594, 25, DUSK); C(duskBushes, 569, 602, 18, DUSK); C(duskBushes, 1232, 598, 21, DUSK);
pop(bushes, 0.9, 596, 612, 0.5, 0, 1.3);
const FLOWERS = TALL
? [[70, 1128, CORAL], [176, 1182, VIOLET], [300, 1118, '#FFFFFF'], [452, 1192, BLUE], [566, 1132, CORAL], [662, 1176, '#FFFFFF']]
: [[92, 668, CORAL], [182, 694, VIOLET], [304, 664, '#FFFFFF'], [424, 692, BLUE], [536, 664, CORAL], [604, 696, '#FFFFFF'], [1246, 680, VIOLET]];
FLOWERS.forEach(([sx, sy, colour], i) => {
const [x, y] = fromStage(sx, sy), g = G(front);
L(g, x, y, x, y - 17, '#4FA873', 2.6); E(g, x + 5, y - 7, 5, 2.4, '#4FA873', { transform: `rotate(-28 ${x + 5} ${y - 7})` });
for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; C(g, x + Math.cos(a) * 5.4, y - 20 + Math.sin(a) * 5.4, 4.3, colour); }
C(g, x, y - 20, 3.4, LAMP);
pop(g, 1.1 + i * 0.13, x, y, 0.45, 0, 2.2);
});
const duskFront = P(front, 'M-900,600 Q640,588 2200,600 V2000 H-900 Z', DUSK, { opacity: 0 });
const evening = G(world, { opacity: 0 });
for (const [x, y, w] of Object.values(rooms)) R(evening, x, y, w, RH, 9, '#FFD45E', { opacity: 0.14 });
for (const [x, y, r] of [[800, F0 - 64, 62], [1112, F0 - 74, 60], [1082, F1 - 34, 50], [798, F1 - 82, 52], [695, F0 - 70, 46], [915, F1 - 60, 44]]) C(evening, x, y, r, 'url(#glow)');
C(evening, 910, 236, 21, '#FFD45E', { opacity: 0.75 });
const USUAL = { 'light.living': 0, 'light.kitchen': 0, 'light.bed': 0, 'light.star': 0, star: '', screen: 0, ticks: 0, note: 1, glint: 0, halo: 0, night: 0 };
const now = {};
const set = (key, value) => { if (!(key in USUAL)) throw new Error(`the home has no "${key}"`); now[key] = value; };
function reset() {
Object.assign(now, USUAL);
for (const p of Object.values(people)) p.g.removeAttribute('transform');
}
let filmTime = 0;
at((t) => { filmTime = t; });
function apply() {
show(glowLiving, now['light.living']); show(glowKitchen, now['light.kitchen']); show(glowBed, now['light.bed']);
show(star.glow, now['light.star']);
const colour = now.star || LAMP;
star.shape.setAttribute('fill', colour); star.shape.setAttribute('stroke', colour);
star.tint.setAttribute('fill', now.star || 'none'); show(star.tint, now.star ? 0.55 * now['light.star'] : 0);
show(screen, now.screen);
note.ticks.forEach((tick, i) => show(tick, now.ticks - i));
note.paper.setAttribute('transform', about(1176.5, F0 - 42, `scale(${now.note.toFixed(4)})`));
const g = now.glint, s = lerp(0.3, 0.56, g);
glint.setAttribute('d', quad(s, s + 0.08, 18, 54));
show(glint, g > 0 && g < 1 ? 0.6 * Math.sin(Math.PI * g) : 0);
const n = now.night;
sun.setAttribute('transform', `translate(0 ${((1 - outCubic(part(filmTime, 0.1, 1.6))) * 215 + n * 330).toFixed(2)})`);
rays.setAttribute('transform', `rotate(${(filmTime * 7).toFixed(2)} ${sunX} ${sunY})`);
halo.setAttribute('transform', about(sunX, sunY, `scale(${(1 + 0.2 * now.halo).toFixed(4)})`));
show(layers.dusk, n); show(night, smooth((n - 0.35) / 0.65)); show(evening, n);
show(duskBack, 0.36 * n); show(duskFront, 0.36 * n); show(duskBushes, 0.36 * n); show(duskWalls, 0.16 * n); show(duskRoof, 0.3 * n);
layers.stage.style.setProperty('--night', n.toFixed(3));      // the words turn light as the sky turns dark (film.css)
}
Film.home = {
whole: WHOLE, rooms, F0, F1, people, set, reset, apply, fromStage,
spots: {
lamp: [800, F0 - 64], pendant: [1112, F0 - 84], bedside: [1082, F1 - 30], star: [798, F1 - 82], tablet: [746, F0 - 84], hub: [738.5, F0 - 56.5], door: [653, F0 - 46],
fridge: [1172, F0 - 50], note: [1176.5, F0 - 42], pot: [1111, F0 - 53], sofa: [928, F0 - 30], cat: [962, F0 - 44], tub: [915, F1 - 20], panel: slope(0.47, 36),
sun: [sunX, sunY], chimney: [748, 160], roofTop: [910, 140], vacuum: [990, F0 - 5], blind: [1041, F1 - 74], attic: [910, 236],
},
times: { vacuum: VACUUM_AT, blind: BLIND_AT, built: 3.2 },     // on the film's clock: when the vacuum starts, the blind goes up, and everything stands
};
})();
'use strict';
Kit = (() => {
const { D: { H }, M: { clamp, lerp, smooth, part }, K, icon, SW } = Film;
Object.assign(Film.ICON, {
sun: '<circle cx="12" cy="12" r="4.4" fill="currentColor"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
cloud: '<path d="M7.5 18.5a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17.6 9.3 4.6 4.6 0 0 1 17 18.5z" fill="currentColor"/>',
rain: '<path d="M7.5 15a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17.6 5.8 4.6 4.6 0 0 1 17 15z" fill="currentColor"/><path d="M8.5 18l-1 2.6M12.5 18l-1 2.6M16.5 18l-1 2.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
music: '<path d="M9 17.5V6l9-2v11.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.8" cy="17.5" r="2.4" fill="currentColor"/><circle cx="15.8" cy="15.5" r="2.4" fill="currentColor"/>',
moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="currentColor"/>',
film: '<rect x="4" y="5.5" width="16" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9.2v5.6l4.6-2.8z" fill="currentColor"/>',
});
function device(layer, kind, x, y, w, h, unit) {
const el = H('div', `dev ${kind}`, layer);
const frame = kind === 'phone' ? h / 46 : w / 64;
el.style.cssText = `left:${Film.mx(x, w)}px;top:${y}px;width:${w}px;height:${h}px;font-size:${frame}px`;      // right to left, where it stands in the mirror
const screen = H('div', 'ui', el);
screen.style.fontSize = `${unit}px`;
screen.style.setProperty('--frame', `${frame}px`);
return { el, screen, x, y, w, h, unit };
}
const phone = (layer, { x, y, h, zoom = 1 }) => device(layer, 'phone', x, y, h * 0.485, h, (h / 46) * zoom);
const tablet = (layer, { x, y, w, zoom = 1 }) => device(layer, 'tablet', x, y, w, w * 0.64, (w / 64) * zoom);
function laptop(layer, { x, y, w, zoom = 1 }) {
const d = device(layer, 'laptop', x, y, w, w * 0.62, (w / 64) * zoom);
H('div', 'laptop-base', d.el);
return d;
}
function where(el) {
Film.fitScreen(el.closest('.ui'));      // its screen is fitted to its words first
const s = Film.layers.stage.getBoundingClientRect(), r = el.getBoundingClientRect(), k = SW / s.width;
return [(r.left + r.width / 2 - s.left) * k, (r.top + r.height / 2 - s.top) * k];
}
const ui = {
head(screen, title, sub = '') {
const h = H('div', 'ui-head', screen);
H('div', 'ui-title', h, title);
const s = H('div', 'ui-sub', h, sub);
return { el: h, sub: s };
},
chips(screen, items) {
const row = H('div', 'ui-chips', screen);
return items.map((c) => {
const el = H('span', c.on ? 'ui-chip on' : 'ui-chip', row);
if (c.people) { const faces = H('span', 'ui-faces', el); c.people.forEach((p, i) => { H('b', '', faces, [...p][0]).style.background = Film.PEOPLE[p] ?? [K.TEAL, '#8A5A14', K.VIOLET, K.CORAL][i % 4]; }); }
else if (c.icon) el.innerHTML = icon(c.icon);
el.append(c.text);
return el;
});
},
room(screen, name, sub = '') { const el = H('div', 'ui-room', screen, name); if (sub) H('span', '', el, sub); return el; },
grid(screen, cols) { const g = H('div', 'ui-grid', screen); g.style.gridTemplateColumns = `repeat(${cols}, 1fr)`; return g; },
card(grid, { icon: key, name, state = '', on = false, span = 1 }) {
const el = H('div', 'ui-card', grid);
if (span > 1) el.style.gridColumn = `span ${span}`;
el.innerHTML = `<i class="ui-ico">${icon(key)}</i>`;
H('div', 'ui-name', el, name);
const st = H('div', 'ui-state', el, state);
const set = ({ on: v, state: s }) => { if (v !== undefined) el.classList.toggle('on', v); if (s !== undefined && st.textContent !== s) st.textContent = s; };
set({ on });
return { el, set };
},
weather(grid, { now = 21, text = Film.t('app.sunny'), days = [[5, 'sun', 22], [6, 'cloud', 19], [0, 'rain', 16]], span = 2 } = {}) {
const deg = (v) => Film.t('app.degrees', { value: Film.num(v) });
now = deg(now);
days = days.map(([d, i, v]) => [Film.day(d), i, deg(v)]);
const el = H('div', 'ui-card ui-weather', grid);
el.style.gridColumn = `span ${span}`;
el.innerHTML = `<div class="ui-now"><span class="ui-sun">${icon('sun')}</span><b>${now}</b><span>${text}</span></div><div class="ui-days">${days.map(([d, i, v]) => `<span><em>${d}</em>${icon(i)}<b>${v}</b></span>`).join('')}</div>`;
return { el };
},
thermostat(grid, { name = Film.t('app.heating'), value = 21, span = 1 } = {}) {
const el = H('div', 'ui-card ui-thermo', grid);
if (span > 1) el.style.gridColumn = `span ${span}`;
el.innerHTML = `<svg viewBox="0 0 60 60" class="ui-dial"><circle cx="30" cy="30" r="24" fill="none" stroke="#E6ECE9" stroke-width="6" stroke-linecap="round" stroke-dasharray="113 151" transform="rotate(135 30 30)"/><circle class="arc" cx="30" cy="30" r="24" fill="none" stroke="${K.CORAL}" stroke-width="6" stroke-linecap="round" transform="rotate(135 30 30)"/></svg><b class="ui-deg"></b>`;
H('div', 'ui-name', el, name);
const arc = el.querySelector('.arc'), deg = el.querySelector('.ui-deg');
const set = (v) => { arc.setAttribute('stroke-dasharray', `${(113 * clamp((v - 15) / 12)).toFixed(1)} 151`); deg.textContent = Film.t('app.degrees', { value: Film.num(v, v % 1 ? 1 : 0) }); };
set(value);
return { el, set };
},
moods(grid, names, { span = 2, icons = ['sun', 'film', 'moon'] } = {}) {
const el = H('div', 'ui-card ui-moods', grid);
el.style.gridColumn = `span ${span}`;
const btns = names.map((n, i) => { const b = H('span', 'ui-mood', el); b.innerHTML = icon(icons[i % icons.length]); b.append(n); return b; });
return { el, btns, set: (i) => btns.forEach((b, j) => b.classList.toggle('on', j === i)) };
},
media(grid, { name = Film.t('app.speaker'), title = Film.t('app.music'), span = 1 } = {}) {
const el = H('div', 'ui-card ui-media', grid);
if (span > 1) el.style.gridColumn = `span ${span}`;
el.innerHTML = `<i class="ui-ico">${icon('music')}</i><span class="ui-bars"><b></b><b></b><b></b><b></b></span>`;
H('div', 'ui-name', el, name); H('div', 'ui-state', el, title);
const bars = [...el.querySelectorAll('.ui-bars b')];
return { el, beat: (t) => bars.forEach((b, i) => { b.style.height = `${(0.5 + 0.45 * Math.abs(Math.sin(t * (3.1 + i * 0.7) + i))).toFixed(3)}em`; }) };
},
graph(grid, { name = Film.t('app.energyToday'), value = Film.t('app.kwh', { value: Film.num(5.1, 1) }), points = [0.2, 0.25, 0.2, 0.5, 0.7, 0.45, 0.6, 0.9, 0.7, 0.4], colour = K.GREEN, span = 1 } = {}) {
const el = H('div', 'ui-card ui-graph', grid);
if (span > 1) el.style.gridColumn = `span ${span}`;
const d = points.map((v, i) => `${i ? 'L' : 'M'}${((i / (points.length - 1)) * 100).toFixed(1)},${(30 - v * 26).toFixed(1)}`).join(' ');
H('div', 'ui-name', el, name);
H('div', 'ui-big', el, value);
el.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 100 32" preserveAspectRatio="none" class="ui-curve"><path d="${d} L100,32 L0,32 Z" fill="${colour}" opacity="0.14"/><path d="${d}" fill="none" stroke="${colour}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`);
return { el };
},
list(parent, title, items, { span = 1, cls = '' } = {}) {
const el = H('div', `ui-card ui-list ${cls}`, parent);
if (span > 1) el.style.gridColumn = `span ${span}`;
if (title) H('div', 'ui-name', el, title);
const rows = items.map((text) => {
const row = H('div', 'ui-row', el);
row.innerHTML = `<i>${icon('check')}</i>`;
H('span', '', row, text);
return { el: row, set: (done) => row.classList.toggle('done', done) };
});
return { el, rows };
},
tabs(screen, items = [['home', 'app.tabHome'], ['lists', 'app.tabLists'], ['calendar', 'app.tabCalendar'], ['chat', 'app.tabChat'], ['dots', 'app.tabMore']].map(([i, key]) => [i, Film.t(key)]), active = 0) {
const bar = H('div', 'ui-tabs', screen);
const tabs = items.map(([key, text], i) => { const t = H('span', i === active ? 'on' : '', bar); t.innerHTML = icon(key); t.append(text); return t; });
return { el: bar, tabs, set: (i) => tabs.forEach((t, j) => t.classList.toggle('on', j === i)) };
},
};
function finger(layer) {
const ring = H('div', 'finger-ring', layer), dot = H('div', 'finger', layer);
return (t, keys) => {
const first = keys[0][0], last = keys[keys.length - 1][0];
const a = Math.min(smooth(part(t, first - 0.25, 0.25)), 1 - smooth(part(t, last, 0.25)));
dot.style.opacity = a.toFixed(3);
let x = keys[0][1], y = keys[0][2];
for (let i = 1; i < keys.length; i++) {
const [t0, x0, y0] = keys[i - 1], [t1, x1, y1] = keys[i];
if (t >= t0) { const u = smooth(part(t, t0, t1 - t0)); x = lerp(x0, x1, u); y = lerp(y0, y1, u); }
}
let press = 0, tapAt = null;
for (const k of keys) if (k[3] === 'tap' && t >= k[0] - 0.1) { tapAt = k; press = Math.sin(Math.PI * part(t, k[0] - 0.1, 0.32)); }
dot.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(1 - 0.28 * press).toFixed(3)})`;
const u = tapAt ? part(t, tapAt[0], 0.5) : 1;
ring.style.opacity = (tapAt && u < 1 ? (1 - u) * 0.9 * a : 0).toFixed(3);
if (tapAt) ring.style.transform = `translate(${tapAt[1].toFixed(2)}px, ${tapAt[2].toFixed(2)}px) scale(${(0.6 + 1.9 * u).toFixed(3)})`;
};
}
return { phone, tablet, laptop, where, ui, finger };
})();
'use strict';
(() => {
const { M, K, D, home, badge, icon } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part } = M;
const { G, R, C, P, line, show, about, H } = D;
const { F0, F1 } = home;
const BEATS = [
{ key: 'home', label: 'opening.home', c: K.AMBER, t: 3.2, at: [800, F0 - 98] },
{ key: 'lists', label: 'opening.lists', c: K.TEAL, t: 3.62, at: [1172, F0 - 116] },
{ key: 'calendar', label: 'opening.calendar', c: K.CORAL, t: 4.04, at: [746, F0 - 112] },
{ key: 'chat', label: 'opening.chat', c: K.VIOLET, t: 4.46 },
{ key: 'kids', label: 'opening.kids', c: K.BLUE, t: 4.88, at: [744, F1 - 76] },
{ key: 'energy', label: 'opening.energy', c: K.GREEN, t: 5.3, at: [1056, 188] },
];
const beat = Object.fromEntries(BEATS.map((b) => [b.key, b]));
const PRIVATE = 6.0;
Film.scene({
id: 'opening', name: 'Opening', duration: 8,
view: (t) => Film.grow(home.whole, lerp(1.033, 1, outCubic(t / 8))),
build(ctx) {
const end = (t) => 1 - smooth(part(t, ctx.dur - 0.5, 0.5));      // what the scene switched on goes off again as it ends
for (const b of BEATS) {
if (!b.at) continue;
const [x, y] = b.at, g = badge(ctx.world, x, y, b.c, b.key);
ctx.at((t) => {
const u = part(t, b.t, 0.45);
if (u <= 0) return show(g, 0);
show(g, u * 5);
const up = 24 * (1 - outCubic(part(t, b.t, 0.7))) + 2.2 * Math.sin((t - b.t) * 2.4);
g.setAttribute('transform', `translate(0 ${up.toFixed(2)}) ${about(x, y, `scale(${outBack(u, 2.4).toFixed(4)})`)}`);
});
}
ctx.at((t) => {
const off = end(t);
['living', 'kitchen', 'bed'].forEach((name, i) => home.set(`light.${name}`, smooth(part(t, beat.home.t + i * 0.13, 0.4)) * off));
home.set('note', 1 + 0.5 * Math.sin(Math.PI * part(t, beat.lists.t, 0.5)));
home.set('ticks', clamp((t - beat.lists.t - 0.2) / 0.16, 0, 3) * off);
home.set('screen', smooth(part(t, beat.calendar.t, 0.3)) * off);
home.set('light.star', smooth(part(t, beat.kids.t, 0.4)) * off);
home.set('glint', part(t, beat.energy.t, 0.7));
home.set('halo', Math.sin(Math.PI * part(t, beat.energy.t, 0.9)));
});
const say = G(ctx.world), dots = [];
R(say, 848, F0 - 110, 46, 25, 12.5, K.VIOLET); P(say, `M857,${F0 - 87} L852,${F0 - 77} L867,${F0 - 86.5} Z`, K.VIOLET);
for (let i = 0; i < 3; i++) dots.push(C(say, 861.5 + i * 9.5, F0 - 97.5, 2.8, '#FFFFFF'));
ctx.pop(say, beat.chat.t, 852, F0 - 78, 0.4, 0, 2.2);
ctx.at((t) => dots.forEach((d, i) => d.setAttribute('transform', `translate(0 ${(-3 * Math.max(0, Math.sin((t - beat.chat.t) * 9 - i * 1.1))).toFixed(2)})`)));
const answer = G(ctx.world);
R(answer, 1027, F0 - 109, 40, 25, 12.5, '#FFFFFF', { stroke: '#EADFBF', 'stroke-width': 1.2 }); P(answer, `M1050,${F0 - 85.5} L1055,${F0 - 76} L1061,${F0 - 86} Z`, '#FFFFFF');
P(answer, `M1047,${F0 - 90} c-7,-5 -9,-9 -6.5,-12 c2,-2.4 5,-1.6 6.5,0.6 c1.5,-2.2 4.5,-3 6.5,-0.6 c2.5,3 0.5,7 -6.5,12z`, K.CORAL);
ctx.pop(answer, beat.chat.t + 0.42, 1055, F0 - 77, 0.4, 0, 2.2);
const round = 'M594,606 V316 H552 L910,122 L1268,316 H1226 V606';
const soft = P(ctx.world, round, 'none', { ...line(K.GREEN, 11), pathLength: 1, opacity: 0.14 });
const firm = P(ctx.world, round, 'none', { ...line(K.GREEN, 3.4), pathLength: 1, opacity: 0.9 });
const shield = badge(ctx.world, 690, 270, '#FFFFFF', 'shield', { r: 15.5, ink: K.GREEN });
ctx.pop(shield, PRIVATE + 0.75, 690, 270, 0.45, 0, 2.4);
const [hx, hy] = home.spots.hub, rings = [0, 1].map(() => C(ctx.world, hx, hy, 6, 'none', { stroke: K.GREEN, 'stroke-width': 2.2 }));
ctx.at((t) => {
const u = smooth(part(t, PRIVATE, 1.0));
for (const p of [soft, firm]) { p.setAttribute('stroke-dasharray', `${u.toFixed(4)} 1`); p.style.display = u > 0 ? '' : 'none'; }
rings.forEach((r, i) => {
const k = part(t, PRIVATE + 0.2 + i * 0.35, 0.9);
r.setAttribute('r', (4 + 26 * k).toFixed(2));
show(r, k > 0 && k < 1 ? (1 - k) * 0.9 : 0);
});
});
const COLUMN = Film.TALL ? 610 : 470;
const hero = H('p', 'says hero', ctx.copy), words = Film.headline(hero, 'opening.title');
Film.fitLines(hero, { width: COLUMN, lines: Film.lines('opening.title') });
const pills = H('div', 'pills', ctx.copy);
const made = BEATS.map((b) => {
const p = H('span', 'pill', pills);
p.style.setProperty('--c', b.c);
p.innerHTML = `<i>${icon(b.key)}</i>`;
p.append(Film.t(b.label));
ctx.popEl(p, b.t, 0.4, 2.2, Film.RTL ? 'calc(100% - 20px) 50%' : '20px 50%');
return p;
});
const rows = made[0].offsetHeight * 2 + 10;      // two rows, as English has them
Film.shrink(pills, () => pills.offsetHeight <= rows + 0.5, { targets: made });
const promise = H('p', 'promise', ctx.copy);
promise.innerHTML = `<i>${icon('shield')}</i>`;
promise.append(Film.t('opening.private'));
Film.fitLine(promise, { width: COLUMN });
ctx.popEl(promise, PRIVATE, 0.45, 1.8, Film.RTL ? 'calc(100% - 18px) 50%' : '18px 50%');
ctx.at((t) => words.forEach((w, i) => {
const a = outCubic(part(t, 0.55 + i * 0.065, 0.55));
w.style.opacity = a.toFixed(3);
w.style.transform = `translateY(${((1 - a) * 0.45).toFixed(3)}em)`;
}));
void made;
},
});
})();
'use strict';
(() => {
const { M, K, D, home, icon } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part } = M;
const { S, G, R, C, E, L, show, H } = D;
const LAP_IN = 0.8;
const TAP_GET = 1.6, BAR = [1.72, 0.48];
const HELLO = 2.3, TYPE = 2.75, TYPE_STEP = 0.085, TAP_START = 3.8;
const HOME = 4.05, CARD0 = 4.3, CARD_STEP = 0.32;
const MACHINES = 6.4, SWAP = [6.4, 7.55, 8.7, 9.85, 11.0];
const MEM = 9.2;
const THINGS = [
{ icon: 'lights', name: 'app.floorLamp', state: 'app.off', spot: 'lamp' },
{ icon: 'blind', name: 'app.blind', state: 'app.up', spot: 'blind' },
{ icon: 'temp', name: 'app.heating', state: 'app.celsius', value: 21, spot: 'tablet' },
{ icon: 'vacuum', name: 'app.vacuum', state: 'app.ready', spot: 'vacuum' },
{ icon: 'door', name: 'app.frontDoor', state: 'app.locked', spot: 'door' },
{ icon: 'kids', name: 'app.starLamp', state: 'app.off', spot: 'star' },
];
const P = Film.shape({
wide: { lap: { x: 55, y: 345, w: 450, zoom: 2.13 }, cx: 297, ground: 535, ms: 1.1, label: 24, bar: 460, barDy: 82 },
tall: { lap: { x: 100, y: 712, w: 520, zoom: 2.34 }, cx: 360, ground: 922, ms: 1.25, label: 26, bar: 520, barDy: 80 },
});
const MARK = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#19764a"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z" fill="#ffffff"/></svg>';
const INK = K.INK;
function mini(g, x, y, w, h) {       // the home screen, very small: a title and six cards
R(g, x, y, w, h, 5, '#F0F3F1');
const px = w * 0.06, cw = (w - px * 2 - 2 * w * 0.035) / 3, gap = w * 0.035, top = y + h * 0.3, ch = (h - (top - y) - h * 0.08 - gap) / 2;
R(g, x + px, y + h * 0.09, w * 0.3, h * 0.08, h * 0.04, INK);
R(g, x + px, y + h * 0.2, w * 0.18, h * 0.045, h * 0.02, '#A9B6B0');
for (let i = 0; i < 6; i++) {
const cx = x + px + (i % 3) * (cw + gap), cy = top + Math.floor(i / 3) * (ch + gap);
R(g, cx, cy, cw, ch, 4, i === 0 ? '#FFF1D6' : '#FFFFFF');
C(g, cx + ch * 0.3, cy + ch * 0.32, ch * 0.17, i === 0 ? '#FF9F43' : '#E3EAE6');
R(g, cx + ch * 0.13, cy + ch * 0.66, cw * 0.5, ch * 0.1, ch * 0.05, '#C9D3CE');
}
}
const DRAW = {
pc(g) {
R(g, 92, 132, 18, 30, 3, '#B9C7C1');
R(g, 66, 160, 70, 10, 5, '#9FB0A8');
R(g, 22, 22, 158, 112, 11, '#1C2B26');
mini(g, 29, 29, 144, 96);
R(g, 206, 52, 64, 118, 11, '#E3EBE7', { stroke: '#D2DDD8', 'stroke-width': 1.2 });
R(g, 218, 68, 40, 6, 3, '#C6D2CC'); R(g, 218, 80, 40, 6, 3, '#C6D2CC');
C(g, 238, 150, 7, '#C6D2CC'); C(g, 238, 150, 3, '#19C37D');
},
minipc(g) {
R(g, 96, 164, 26, 6, 3, '#8E9DA8'); R(g, 198, 164, 26, 6, 3, '#8E9DA8');
R(g, 84, 92, 152, 78, 18, '#CDD5DB', { stroke: '#AEBBC4', 'stroke-width': 1.5 });
R(g, 85, 93, 150, 19, 10, '#E8EDF0');
R(g, 85, 102, 150, 10, 0, '#E8EDF0');
C(g, 110, 140, 8, '#AEBBC4'); C(g, 110, 140, 3.4, '#19C37D');
R(g, 136, 133, 26, 13, 3, '#8496A2'); R(g, 170, 133, 26, 13, 3, '#8496A2');
for (let x = 206; x <= 222; x += 8) L(g, x, 132, x, 148, '#9AA8B2', 3);
},
board(g) {
R(g, 50, 48, 212, 122, 11, '#2E9E66');
R(g, 50, 48, 212, 122, 11, 'none', { stroke: '#3DB077', 'stroke-width': 2 });
for (const [x, y] of [[64, 62], [64, 156], [222, 62], [222, 156]]) { C(g, x, y, 6, '#BFE4C6'); C(g, x, y, 3, '#2E9E66'); }
R(g, 80, 54, 132, 14, 3, '#1C2B26');
for (let i = 0; i < 16; i++) R(g, 84 + i * 8, 58, 5, 5, 1.2, '#F5C542');
R(g, 96, 86, 54, 54, 6, '#22384A'); R(g, 105, 95, 36, 36, 4, '#2F4A5E');
R(g, 164, 92, 32, 24, 4, '#22384A'); R(g, 164, 124, 32, 18, 4, '#22384A');
R(g, 232, 82, 42, 26, 4, '#DDE5EA'); R(g, 232, 116, 42, 30, 4, '#C9D4DA'); R(g, 240, 124, 26, 14, 2, '#8EA0AA');
C(g, 78, 140, 3.4, '#19C37D'); C(g, 78, 128, 3.4, '#F2694B');
},
tablet(g) {
R(g, 60, 26, 200, 138, 16, '#FFFFFF', { stroke: '#D7E2DC', 'stroke-width': 1.5 });
mini(g, 72, 38, 176, 114);
},
};
Film.scene({
id: 'start', name: 'Easy to start', duration: 13,
view: { wide: home.whole, tall: [568, 134, 684, 476] },
area: { wide: Film.AREA, tall: [30, 425, 660, 290] },
build(ctx) {
Film.caption(ctx, { at: 0.4, until: 6.3, cls: 'high', lines: 'start.title' });
Film.caption(ctx, { at: 6.3, cls: 'high', lines: 'start.title2', chips: [{ at: 9.5, text: Film.t('start.memory', { memory: Film.num(50) }), icon: 'energy', c: K.GREEN }] });
const lap = Kit.laptop(ctx.props, P.lap);
lap.el.classList.add('s2-lap');
const scr = lap.screen;
const get = H('div', 's2-pane s2-get', scr);
const mark = H('div', 's2-mark', get); mark.innerHTML = MARK;
const nameEl = H('div', 's2-name', get); nameEl.innerHTML = 'Home<b>SM</b>';
const dl = H('div', 's2-btn', get, Film.t('start.download'));
const bar = H('div', 's2-bar', get), barFill = H('i', '', bar);
const hello = H('div', 's2-pane s2-hello', scr);
const win = H('div', 's2-win', hello);
H('div', 's2-win-title', win, Film.t('start.welcome'));
H('div', 's2-win-line', win, Film.t('start.nameHome'));
const field = H('div', 's2-field', win), typed = H('span', '', field), caret = H('b', 's2-caret', field);
const go = H('div', 's2-btn s2-go', win, Film.t('start.start'));
const homeP = H('div', 's2-pane s2-home', scr);
const head = Kit.ui.head(homeP, Film.t('app.ourHome'), '');
const grid = Kit.ui.grid(homeP, 3);
const cards = THINGS.map((th) => Kit.ui.card(grid, { ...th, name: Film.t(th.name), state: Film.t(th.state, { value: Film.num(th.value ?? 0) }) }));
const letters = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter(Film.INTL).segment(Film.t('app.ourHome'))].map((g) => g.segment) : [...Film.t('app.ourHome')];
const step = (TYPE_STEP * 8) / letters.length;
Film.fitScreen(lap.screen);      // (the screen as a whole first)
for (const c of cards) for (const el of c.el.querySelectorAll('.ui-name, .ui-state')) Film.fitLine(el);
head.sub.textContent = Film.n('start.devices', THINGS.length);
Film.shrink(head.sub, () => head.el.scrollWidth <= head.el.clientWidth + 0.5);
head.sub.textContent = '';
for (const el of [dl, go, ...win.querySelectorAll('.s2-win-title, .s2-win-line')]) Film.fitLine(el, { box: el.parentElement });
const [gx, gy] = Kit.where(dl), [sx, sy] = Kit.where(go);
const tap = Kit.finger(ctx.props);
const keys = [[1.2, gx + 80, gy + 110], [TAP_GET, gx, gy, 'tap'], [2.0, gx + 70, gy + 80], [3.35, sx + 70, sy + 70], [TAP_START, sx, sy, 'tap'], [4.2, sx + 80, sy + 90]];
ctx.at((t) => {
tap(t, keys);
const a1 = 1 - smooth(part(t, HELLO - 0.12, 0.18));
const u2 = part(t, HELLO, 0.4), a2 = Math.min(clamp(u2 * 4), 1 - smooth(part(t, HOME - 0.1, 0.16)));
const a3 = smooth(part(t, HOME, 0.2));
get.style.opacity = a1.toFixed(3); get.style.display = a1 > 0 ? '' : 'none';
hello.style.opacity = a2.toFixed(3); hello.style.display = a2 > 0 ? '' : 'none';
homeP.style.opacity = a3.toFixed(3); homeP.style.display = a3 > 0 ? '' : 'none';
win.style.transform = `scale(${(u2 <= 0 ? 0.85 : lerp(0.85, 1, outBack(u2, 1.8))).toFixed(4)})`;
const um = part(t, 0.95, 0.4), ub = part(t, 1.1, 0.35);
mark.style.transform = `scale(${(um <= 0 ? 0.5 : outBack(um, 2.2)).toFixed(4)})`; mark.style.opacity = clamp(um * 4).toFixed(3);
nameEl.style.opacity = smooth(part(t, 1.05, 0.3)).toFixed(3);
dl.style.opacity = clamp(ub * 4).toFixed(3);
const press1 = Math.sin(Math.PI * part(t, TAP_GET - 0.1, 0.32));
dl.style.transform = `scale(${((ub <= 0 ? 0.7 : outBack(ub, 2)) * (1 - 0.06 * press1)).toFixed(4)})`;
dl.classList.toggle('down', t >= TAP_GET - 0.05);
const fill = outCubic(part(t, BAR[0], BAR[1]));
bar.style.opacity = smooth(part(t, BAR[0] - 0.12, 0.12)).toFixed(3);
barFill.style.width = `${(fill * 100).toFixed(2)}%`;
const n = clamp(Math.floor((t - TYPE) / step) + 1, 0, letters.length);
const text = letters.slice(0, n).join('');
if (typed.textContent !== text) typed.textContent = text;
const typing = t >= TYPE && t < TYPE + 8 * TYPE_STEP;
caret.style.opacity = t < TAP_START && (typing || Math.floor(t * 2.6) % 2 === 0) ? '1' : '0';
const press2 = Math.sin(Math.PI * part(t, TAP_START - 0.1, 0.32));
go.style.transform = `scale(${(1 - 0.06 * press2).toFixed(4)})`;
go.classList.toggle('down', t >= TAP_START - 0.05);
const count = THINGS.filter((_, i) => t >= CARD0 + i * CARD_STEP).length;
const sub = count ? Film.n('start.devices', count) : '';
if (head.sub.textContent !== sub) head.sub.textContent = sub;
});
cards.forEach((c, i) => ctx.popEl(c.el, CARD0 + i * CARD_STEP, 0.4, 2.2));
const filmVacuum = (t) => -47 * (1 - Math.cos(Math.max(0, ctx.t0 + t - home.times.vacuum) * 0.85));    // the vacuum moves (home.js); the ring goes with it
THINGS.forEach((th, i) => {
const [x, y] = home.spots[th.spot], t0 = CARD0 + i * CARD_STEP + 0.05;
const g = G(ctx.world);
const dot = C(g, x, y, 4.2, K.GREEN, { stroke: '#FFFFFF', 'stroke-width': 1.6 });
const rings = [0, 1].map((k) => C(g, x, y, 5, 'none', { stroke: K.GREEN, 'stroke-width': k ? 1.8 : 3 }));
ctx.at((t) => {
g.setAttribute('transform', th.spot === 'vacuum' ? `translate(${filmVacuum(t).toFixed(2)} 0)` : '');
const ud = part(t, t0, 0.35);
show(dot, ud > 0 ? Math.min(clamp(ud * 4), 1 - smooth(part(t, MACHINES - 0.3, 0.3))) : 0);
dot.setAttribute('r', (4.2 * (ud <= 0 ? 0 : outBack(ud, 2.4))).toFixed(2));
rings.forEach((r, k) => {
const u = part(t, t0 + k * 0.16, 0.85);
r.setAttribute('r', (5 + 19 * outCubic(u)).toFixed(2));
show(r, u > 0 && u < 1 ? (1 - u) * 0.95 : 0);
});
});
});
const ground = P.ground, cx = P.cx;
const names = ['start.laptop', 'start.pc', 'start.minipc', 'start.board', 'start.tablet'].map((key) => Film.t(key));
const labels = names.map((n) => {
const el = H('div', 's2-label', ctx.props, n);
el.style.left = `${Film.mx(cx)}px`; el.style.top = `${ground + P.label}px`;
Film.fitLine(el, { width: Film.TALL ? 600 : 470 });
return el;
});
const drawn = ['pc', 'minipc', 'board', 'tablet'].map((key) => {
const box = H('div', 's2-mach', ctx.props);
box.style.cssText = `left:${Film.mx(cx - 160 * P.ms, 320 * P.ms)}px;top:${ground - 170 * P.ms}px;width:${320 * P.ms}px;height:${180 * P.ms}px`;
const svg = S('svg', { viewBox: '0 0 320 180', width: 320 * P.ms, height: 180 * P.ms }, box);
E(svg, 160, 171, 128, 6, INK, { opacity: 0.09 });
DRAW[key](G(svg));
return box;
});
const LK = (300 * P.ms) / (P.lap.w * 1.18), lapDy = (ground - 10) - (P.lap.y + lap.h);
lap.el.style.transformOrigin = '50% 100%';
const squeeze = (u) => `scale(${(1 + 0.2 * u).toFixed(4)}, ${(1 - 0.85 * u).toFixed(4)})`;
ctx.at((t) => {
const ui = part(t, LAP_IN, 0.45), us = smooth(part(t, MACHINES, 0.45)), uo = part(t, SWAP[1] - 0.02, 0.2);
const k = lerp(1, LK, us) * (ui <= 0 ? 0.6 : outBack(ui, 1.6));
lap.el.style.opacity = Math.min(clamp(ui * 4), 1 - uo * uo).toFixed(3);
lap.el.style.display = uo >= 1 ? 'none' : '';
lap.el.style.transform = `translateY(${(lapDy * us).toFixed(2)}px) scale(${k.toFixed(4)}) ${squeeze(uo)}`;
});
drawn.forEach((box, i) => {
const t0 = SWAP[i + 1] + 0.06, tOut = SWAP[i + 2];
box.style.transformOrigin = '50% 94%';
ctx.at((t) => {
const u = part(t, t0, 0.42), uo = tOut ? part(t, tOut - 0.02, 0.2) : 0;
const on = u > 0 && uo < 1;
box.style.display = on ? '' : 'none';
if (!on) return;
box.style.opacity = Math.min(clamp(u * 4), 1 - uo * uo).toFixed(3);
const s = outBack(u, 2.2), sy = lerp(0.4, 1, s), sxk = lerp(0.7, 1, s);
box.style.transform = `scale(${sxk.toFixed(4)}, ${sy.toFixed(4)}) ${squeeze(uo)}`;
});
});
labels.forEach((el, i) => {
const t0 = i ? SWAP[i] + 0.16 : MACHINES + 0.25, tOut = SWAP[i + 1];
ctx.at((t) => {
const u = part(t, t0, 0.38), uo = tOut ? part(t, tOut - 0.02, 0.16) : 0;
const on = u > 0 && uo < 1;
el.style.display = on ? '' : 'none';
if (!on) return;
el.style.opacity = Math.min(clamp(u * 4), 1 - uo).toFixed(3);
el.style.transform = `translate(-50%, -50%) scale(${((u <= 0 ? 0.6 : outBack(u, 2.2)) * (1 - 0.3 * uo)).toFixed(4)})`;
});
});
},
});
})();
'use strict';
(() => {
const { M, K, D, home, icon } = Film;
const { clamp, smooth, outCubic, outBack, part } = M;
const { C, show, H } = D;
const { ui } = Kit;
const T_LAMP = 2.7;                 // the fingertip taps the lamp's card
const T_RULE = 4.8;                 // the phone turns to the rule's page
const TAPS = [6.15, 7.3, 8.45];     // When, Only if, Then
const T_SAVED = 9.05;
const AT = Film.shape({
wide: { tablet: { x: 610, y: 30, w: 640, zoom: 1.1 }, phone: { x: 1000, y: 196, h: 520, zoom: 1.3 }, key: { tablet: 1.6, phone: 1.1, rule: 1.12 } },
tall: { tablet: { x: 150, y: 732, w: 560, zoom: 1.5 }, phone: { x: 12, y: 680, h: 560, zoom: 1.4 }, key: { tablet: 1.7, phone: 1.35, rule: 1.25 } },
});
const STEPS = [
{ label: 'everyday.when', value: 'everyday.doorOpens', icon: 'door', c: K.VIOLET },
{ label: 'everyday.onlyIf', value: 'everyday.afterSunset', icon: 'moon', c: K.AMBER },
{ label: 'everyday.then', value: 'everyday.hallLamp', icon: 'lights', c: K.GREEN },
];
Film.scene({
id: 'everyday', name: 'Every day', duration: 11,
view: { wide: [610, 446, 570, 150], tall: [735, 448, 320, 158] },      // tall: the lamp's foot stays clear of the phone
area: { wide: [30, 452, 950, 250], tall: [30, 430, 660, 290] },
wash: 'top', washTo: { wide: 0.621, tall: 0.329 }, washFade: { wide: 0.04, tall: 0.02 },
fadeOut: 0,                       // scene 4 takes over the same devices in the same places
build(ctx) {
Film.caption(ctx, { at: 0.4, cls: 'high', lines: 'everyday.title', chips: [{ at: T_RULE + 0.4, key: 'everyday.ruleChip', icon: 'check', c: K.TEAL }] });
const { t: say } = Film;
const tab = Kit.tablet(ctx.props, AT.tablet), ph = Kit.phone(ctx.props, AT.phone);
tab.el.classList.add('s3-tab');
ph.el.classList.add('s3-phone');
const gut = AT.phone.x + ph.w - AT.tablet.x - 1.5 * (AT.tablet.w / 64);      // px of the tablet's screen behind the phone
const MOODS = [[say('app.goodMorning'), say('app.movieNight'), say('app.away')], { span: 2, icons: ['sun', 'film', 'lock'] }];
const EVERYONE = { people: [say('name.eva'), say('name.mark')], text: say('app.everyoneHome') };
let tHead, tLamp, media;
if (Film.TALL) {
const tRow = H('div', 's3-trow', tab.screen);
const side = H('div', 's3-side', tRow);
side.style.width = `${(gut / tab.unit - 1.4).toFixed(2)}em`;
const sg = ui.grid(side, 1);
media = ui.media(sg, {});
ui.graph(sg, {});
const tMain = H('div', 's3-tmain', tRow);
tHead = ui.head(tMain, say('app.ourHome'), '');
ui.chips(tMain, [EVERYONE]);
const g1 = ui.grid(tMain, 2);
tLamp = ui.card(g1, { icon: 'lights', name: say('app.floorLamp'), state: say('app.off') });
ui.thermostat(g1, { value: 21 });
ui.moods(g1, ...MOODS);
} else {
const top = H('div', 's3-whead', tab.screen);
tHead = ui.head(top, say('app.ourHome'), '');
ui.chips(top, [{ icon: 'home', text: say('app.homeChip'), on: true }, EVERYONE]);
const g1 = ui.grid(tab.screen, 4);
ui.weather(g1, { span: 2 });
media = ui.media(g1, {});
ui.graph(g1, {});
const g2 = ui.grid(tab.screen, 3);
g2.classList.add('s3-row2');
const cover = AT.tablet.x + AT.tablet.w - 1.5 * (AT.tablet.w / 64) - AT.phone.x;      // px of the tablet's screen behind the phone, on the right
g2.style.gridTemplateColumns = `1fr 1fr ${(cover / tab.unit - 1.8 - 0.2).toFixed(2)}em`;
tLamp = ui.card(g2, { icon: 'lights', name: say('app.floorLamp'), state: say('app.off') });
ui.thermostat(g2, { value: 21 });
ui.moods(g2, MOODS[0], { ...MOODS[1], span: 1 });
}
tLamp.el.style.fontSize = `${AT.key.tablet}em`;
const home1 = H('div', 's3-page', ph.screen), rule = H('div', 's3-page s3-rule', ph.screen);
const pHead = ui.head(home1, say('app.ourHome'), '');
const pg = ui.grid(home1, 2);
const pLamp = ui.card(pg, { icon: 'lights', name: say('app.floorLamp'), state: say('app.off'), span: Film.TALL ? 2 : 1 });
pLamp.el.style.fontSize = `${AT.key.phone}em`;
ui.thermostat(pg, { value: 21 });
if (Film.TALL) ui.moods(pg, [say('app.goodMorning'), say('app.away')], { span: 1, icons: ['sun', 'lock'] });
ui.weather(pg, { span: 2, days: [[5, 'sun', 22], [6, 'cloud', 19]] });
if (!Film.TALL) ui.moods(pg, [say('app.goodMorning'), say('app.away')], { span: 2, icons: ['sun', 'lock'] });
ui.tabs(home1);
const top = H('div', 's3-top', rule);
top.innerHTML = '<svg viewBox="0 0 24 24" class="ico"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
if (Film.RTL) top.firstChild.style.transform = 'scaleX(-1)';      // (set as a property: the website allows no style attribute)
H('span', '', top, say('everyday.newRule'));
const flow = H('div', 's3-flow', rule);
flow.style.fontSize = `${AT.key.rule}em`;
const steps = STEPS.map((s, i) => {
if (i) H('div', 's3-join', flow);
const el = H('div', 's3-step', flow);
el.style.setProperty('--c', s.c);
const badge = H('i', 's3-badge', el);
badge.innerHTML = icon(s.icon);
const txt = H('div', 's3-txt', el);
H('div', 's3-label', txt, say(s.label));
const empty = H('div', 's3-empty', txt);
empty.innerHTML = icon('plus');
empty.append(say('everyday.choose'));
const value = H('div', 's3-value', txt, say(s.value));
return { el, empty, value };
});
const save = H('div', 's3-save', Film.TALL ? top : flow);
save.innerHTML = `<span class="s3-save-off"></span><span class="s3-save-on">${icon('check')}</span>`;
const saveOn = save.querySelector('.s3-save-on'), saveOff = save.querySelector('.s3-save-off');
saveOff.append(say('everyday.save'));
saveOn.append(say('everyday.saved'));
const lit = say('app.onPercent', { percent: Film.percent(0.7) });
const lines = [Film.n('everyday.lights', 1, { temp: say('app.celsius', { value: Film.num(21) }) }), say('everyday.noLights', { temp: say('app.celsius', { value: Film.num(21) }) })];
Film.fitScreen(tab.screen); Film.fitScreen(ph.screen);      // (each screen as a whole first)
const oneLine = (el, text) => { el.textContent = 'x'; const h = el.offsetHeight; el.textContent = text; return () => el.offsetHeight <= h + 0.5 && el.scrollWidth <= el.clientWidth + 0.5; };
for (const c of [pLamp, tLamp]) {
const st = c.el.querySelector('.ui-state');
Film.fitLine(c.el.querySelector('.ui-name'));
Film.shrink(st, oneLine(st, lit));
c.set({ state: say('app.off') });
}
for (const h of [tHead, pHead]) {
const box = h.el.parentElement.classList.contains('s3-whead') ? h.el.parentElement : h.el;
for (const text of lines) { const fits = oneLine(h.sub, text); Film.shrink(h.sub, () => fits() && box.scrollWidth <= box.clientWidth + 0.5); }
h.sub.textContent = '';
}
for (const el of rule.querySelectorAll('.s3-label, .s3-value, .s3-top > span, .s3-save span')) Film.fitLine(el, { box: el.closest('.s3-txt, .s3-top, .s3-save') });
for (const s of steps) s.empty.style.display = 'none';
for (const s of steps) s.at = Kit.where(s.el);
const lampAt = Kit.where(pLamp.el);
const tapLamp = Kit.finger(ctx.props), tapRule = Kit.finger(ctx.props);
const [lx, ly] = home.spots.lamp;
const rings = [0, 1].map(() => C(ctx.world, lx, ly, 6, 'none', { stroke: K.AMBER, 'stroke-width': 2.4 }));
ctx.at((t) => {
[[tab.el, 0.15], [ph.el, 0.32]].forEach(([el, t0]) => {
const u = part(t, t0, 0.75);
el.style.opacity = clamp(u * 3).toFixed(3);
el.style.transform = `translateY(${((1 - outCubic(u)) * 70).toFixed(2)}px)`;
});
media.beat(t);
const on = t >= T_LAMP;
for (const c of [pLamp, tLamp]) c.set(on ? { on: true, state: lit } : { on: false, state: say('app.off') });
const sub = on ? lines[0] : lines[1];
for (const h of [tHead, pHead]) if (h.sub.textContent !== sub) h.sub.textContent = sub;
const pressed = on ? 0.06 * Math.sin(Math.PI * part(t, T_LAMP, 0.3)) : 0;
pLamp.el.style.transform = `scale(${(1 - pressed).toFixed(4)})`;
tLamp.el.style.transform = `scale(${(1 + pressed).toFixed(4)})`;
home.set('light.living', smooth(part(t, T_LAMP, 0.3)));
rings.forEach((r, i) => {
const k = part(t, T_LAMP + i * 0.28, 0.9);
r.setAttribute('r', (6 + 30 * outCubic(k)).toFixed(2));
show(r, k > 0 && k < 1 ? (1 - k) * 0.95 : 0);
});
tapLamp(t, [[T_LAMP - 0.85, lampAt[0] + 70, lampAt[1] + 150], [T_LAMP, lampAt[0], lampAt[1], 'tap'], [T_LAMP + 0.55, lampAt[0] + 50, lampAt[1] + 120]]);
const u = smooth(part(t, T_RULE, 0.5));
home1.style.transform = `translateX(${(-35 * u).toFixed(2)}%)`;
home1.style.opacity = (1 - u).toFixed(3);
rule.style.transform = `translateX(${(100 * (1 - u)).toFixed(2)}%)`;
rule.style.visibility = u > 0 ? 'visible' : 'hidden';
steps.forEach((s, i) => {
const k = part(t, TAPS[i], 0.4), done = k > 0;
s.empty.style.display = done ? 'none' : '';
s.value.style.display = done ? '' : 'none';
s.value.style.transform = `scale(${(done ? outBack(k, 2.2) : 0.6).toFixed(4)})`;
s.el.classList.toggle('done', done);
s.el.style.transform = `scale(${(1 - 0.04 * Math.sin(Math.PI * part(t, TAPS[i] - 0.1, 0.3))).toFixed(4)})`;
});
const keys = [[TAPS[0] - 0.75, steps[0].at[0] + 60, steps[0].at[1] + 160]];
steps.forEach((s, i) => { keys.push([TAPS[i], s.at[0] + 20, s.at[1], 'tap']); keys.push([TAPS[i] + 0.35, s.at[0] + 20, s.at[1] + 8]); });
keys.push([TAPS[2] + 0.75, steps[2].at[0] + 70, steps[2].at[1] + 130]);
tapRule(t, keys);
const sv = part(t, T_SAVED, 0.45);
save.classList.toggle('on', sv > 0);
saveOn.style.display = sv > 0 ? '' : 'none';
saveOff.style.display = sv > 0 ? 'none' : '';
save.style.transform = `scale(${(sv > 0 ? outBack(sv, 2.4) : 1).toFixed(4)})`;
});
},
});
})();
'use strict';
(() => {
const { M, K, D, home, icon } = Film;
const { clamp, smooth, outBack, part } = M;
const { G, R, C, P, H } = D;
const { ui } = Kit;
const { F0 } = home;
const TICKS = [2.45, 3.6];          // Milk, Bread
const T_CHAT = 5.3;                 // the fingertip taps "Chat" in the bar
const T_AMY = 6.25, T_MARK = 7.65, T_HEART = 8.95;
const T_NOTICE = T_MARK + 0.15;
const AT = Film.shape({
wide: { tablet: { x: 610, y: 30, w: 640, zoom: 1 }, phone: { x: 1000, y: 196, h: 520, zoom: 1.3 }, key: { tablet: 1.6, list: 1.15, chat: 1.1 } },
tall: { tablet: { x: 150, y: 732, w: 560, zoom: 1.2 }, phone: { x: 12, y: 680, h: 560, zoom: 1.4 }, key: { tablet: 2.2, list: 1.4, chat: 1.35 } },
});
const WHO = Film.PEOPLE;           // each person's colour, the colour they wear in the house
const WEEK = Film.shape({
wide: [
[0, 'family.school', 'Mia', 0.03, 0.27],
[1, 'family.school', 'Mia', 0.03, 0.27], [1, 'family.football', 'Leo', 0.42, 0.6],
[2, 'family.school', 'Mia', 0.03, 0.27], [2, 'family.dentist', 'Eva', 0.34, 0.5],
[3, 'family.school', 'Mia', 0.03, 0.27], [3, 'family.football', 'Leo', 0.42, 0.6],
[4, 'family.school', 'Mia', 0.03, 0.27], [4, 'family.grandma', 'Mark', 0.6, 0.86],
],
tall: [
[0, 'family.school', 'Mia', 0.04, 0.3],
[1, 'family.school', 'Mia', 0.04, 0.3], [1, 'family.football', 'Leo', 0.5, 0.68],
[2, 'family.dentist', 'Eva', 0.36, 0.52],
[3, 'family.school', 'Mia', 0.04, 0.3], [3, 'family.football', 'Leo', 0.5, 0.68],
[4, 'family.grandma', 'Mark', 0.6, 0.97],      // its upright text is the longer one (family.grandma@tall)
],
});
const ITEMS = ['family.milk', 'family.bread', 'family.apples', 'family.catFood'];
Film.scene({
id: 'family', name: 'Family', duration: 12,
view: { wide: [775, 455, 430, 150], tall: [775, 455, 430, 150] },
area: { wide: [30, 452, 950, 250], tall: [30, 430, 660, 290] },
wash: 'top', washTo: { wide: 0.6, tall: 0.3453 }, washFade: { wide: 0.04, tall: 0.02 },
fadeIn: 0,                        // the devices stand where scene 3 left them; only their screens change, at once
build(ctx) {
Film.caption(ctx, { at: 0.4, cls: 'high', lines: 'family.title' });
const { t: say } = Film, NAME = { Eva: say('name.eva'), Mark: say('name.mark'), Mia: say('name.mia'), Leo: say('name.leo') };
const tab = Kit.tablet(ctx.props, AT.tablet), ph = Kit.phone(ctx.props, AT.phone);
tab.el.classList.add('s4-tab');
if (!Film.TALL) tab.el.classList.add('s4-wide');
ph.el.classList.add('s4-phone');
const gut = (AT.phone.x + ph.w - AT.tablet.x - 1.5 * (AT.tablet.w / 64)) / tab.unit - 1.2;
const tBody = H('div', 's4-fill', tab.screen);
if (Film.TALL) tBody.style.paddingInlineStart = `${gut.toFixed(2)}em`;
const top = H('div', 's4-top', tBody);
H('div', 'ui-title', top, say('family.thisWeek'));
const legend = H('div', 's4-legend', top);
for (const [name, c] of Object.entries(WHO)) {
const p = H('span', '', legend);
H('b', '', p, [...NAME[name]][0]).style.background = c;
p.append(NAME[name]);
}
const main = H('div', 's4-main', tBody);
const cal = H('div', 's4-cal', main);
const cols = [0, 1, 2, 3, 4].map((d, i) => {
const col = H('div', i === 2 ? 's4-day today' : 's4-day', cal);
H('div', 's4-dname', col, Film.day(d));
return H('div', 's4-dbody', col);
});
const events = WEEK.map(([day, what, who, a, b], i) => {
const el = H('div', 's4-ev', cols[day], say(what));
el.style.cssText = `--c:${WHO[who]};top:${(a * 100).toFixed(1)}%;height:${((b - a) * 100).toFixed(1)}%`;
el.dataset.key = what;
return el;
});
const notice = H('div', 's4-notice', Film.TALL ? cal : main);      // wide: at the tablet's bottom left
notice.innerHTML = `<i>${icon('chat')}</i>`;
notice.append(Film.say(H('span', ''), 'family.notice', { vars: { chat: say('family.chat'), name: NAME.Mark, message: say('family.answer') } }));
const tList = ui.list(main, say('family.shopping'), ITEMS.map(say), { cls: 's4-list' });
tList.el.style.fontSize = `${AT.key.tablet}em`;
if (!Film.TALL) tList.el.style.width = `${((AT.tablet.x + AT.tablet.w - 1.5 * (AT.tablet.w / 64) - AT.phone.x) / tab.unit / AT.key.tablet - 1.1).toFixed(2)}em`;
const pages = H('div', 's4-pages', ph.screen);
const pList = H('div', 's4-page', pages), pChat = H('div', 's4-page', pages);
ui.head(pList, say('family.shopping'), say('family.shared'));
const list = ui.list(pList, null, ITEMS.map(say), { cls: 's4-list' });
list.el.style.fontSize = `${AT.key.list}em`;
const bar = ui.tabs(ph.screen, undefined, 1);
ui.head(pChat, say('family.chat'), say('family.members'));
const thread = H('div', 's4-thread', pChat);
thread.style.fontSize = `${AT.key.chat}em`;
const msg = (who, mine, build) => {
const row = H('div', mine ? 's4-msg mine' : 's4-msg', thread);
if (!mine) { const f = H('b', 's4-face', row, [...NAME[who]][0]); f.style.background = WHO[who]; }
const b = H('div', 's4-bubble', row);
build(b);
return row;
};
const mEva = msg('Eva', false, (b) => { H('div', 's4-from', b, NAME.Eva); b.append(say('family.question')); });
const mMark = msg('Mark', true, (b) => b.append(say('family.answer')));
Film.fitScreen(tab.screen); Film.fitScreen(ph.screen);      // (each screen as a whole first)
Film.shrink(top, () => top.scrollWidth <= top.clientWidth + 0.5, { targets: [top.firstChild, legend] });
for (const d of cal.querySelectorAll('.s4-dname')) Film.fitLine(d);
for (const el of events) Film.fitAsEnglish(el, { texts: [Film.english(el.dataset.key)], least: 0.6 });      // (a block may cut a long word as far as English's does)
Film.fitLine(notice, { width: notice.parentElement.clientWidth - 6 });
for (const r of [...tList.rows, ...list.rows]) Film.fitLine(r.el.querySelector('span'), { box: r.el });
for (const el of pages.querySelectorAll('.ui-title, .ui-sub')) Film.fitLine(el);
const mHeart = msg('Eva', false, (b) => { b.classList.add('s4-heart'); b.innerHTML = icon('heart'); });
const arrivals = [[mEva, T_AMY, '0 100%'], [mMark, T_MARK, '100% 100%'], [mHeart, T_HEART, '0 100%']];
const rowsAt = list.rows.map((r) => Kit.where(r.el.querySelector('i')));
const chatAt = Kit.where(bar.tabs[3]);
const tapList = Kit.finger(ctx.props), tapTab = Kit.finger(ctx.props);
const bubble = (x, y, fill, dot, tailX) => {
const g = G(ctx.world), dots = [];
R(g, x, y, 46, 25, 12.5, fill, fill === '#FFFFFF' ? { stroke: '#EADFBF', 'stroke-width': 1.2 } : {});
P(g, `M${tailX},${y + 23} L${tailX - 5},${y + 33} L${tailX + 10},${y + 23.5} Z`, fill);
for (let i = 0; i < 3; i++) dots.push(C(g, x + 13.5 + i * 9.5, y + 12.5, 2.8, dot));
return { g, dots };
};
const sayAmy = bubble(848, F0 - 110, K.VIOLET, '#FFFFFF', 857);
const sayMark = bubble(1068, F0 - 110, '#FFFFFF', K.VIOLET, 1077);
ctx.pop(sayAmy.g, T_AMY, 852, F0 - 78, 0.4, 0, 2.2);
ctx.pop(sayMark.g, T_MARK, 1072, F0 - 78, 0.4, 0, 2.2);
ctx.at((t) => {
home.set('light.living', 1 - smooth(part(t, ctx.dur - 0.6, 0.5)));
let n = 0, jump = 0;
TICKS.forEach((t0, i) => {
const done = t >= t0;
if (done) n++;
list.rows[i].set(done);
tList.rows[i].set(done);
const k = part(t, t0, 0.45);
jump = Math.max(jump, k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0);
const s = done ? 0.6 + 0.4 * outBack(part(t, t0, 0.3), 3) : 1;
for (const r of [list.rows[i], tList.rows[i]]) r.el.querySelector('i').style.transform = `scale(${s.toFixed(4)})`;
});
home.set('ticks', n);
home.set('note', 1 + 0.45 * jump);
const r0 = rowsAt[0], r1 = rowsAt[1];
tapList(t, [[TICKS[0] - 0.8, r0[0] + 80, r0[1] + 130], [TICKS[0], r0[0], r0[1], 'tap'], [TICKS[0] + 0.35, r0[0] + 4, r0[1] + 4], [TICKS[1], r1[0], r1[1], 'tap'], [TICKS[1] + 0.55, r1[0] + 60, r1[1] + 110]]);
tapTab(t, [[T_CHAT - 0.75, chatAt[0] - 40, chatAt[1] - 90], [T_CHAT, chatAt[0], chatAt[1], 'tap'], [T_CHAT + 0.5, chatAt[0] + 30, chatAt[1] - 60]]);
bar.set(t >= T_CHAT ? 3 : 1);
const u = smooth(part(t, T_CHAT + 0.05, 0.45));
pList.style.transform = `translateX(${(-35 * u).toFixed(2)}%)`;
pList.style.opacity = (1 - u).toFixed(3);
pChat.style.transform = `translateX(${(100 * (1 - u)).toFixed(2)}%)`;
pChat.style.visibility = u > 0 ? 'visible' : 'hidden';
for (const [el, t0, origin] of arrivals) {
const k = part(t, t0, 0.4);
el.style.display = k > 0 ? '' : 'none';
el.style.transformOrigin = origin;
el.style.opacity = clamp(k * 4).toFixed(3);
el.style.transform = `scale(${(k > 0 ? outBack(k, 2) : 0.6).toFixed(4)})`;
}
for (const [say, t0] of [[sayAmy, T_AMY], [sayMark, T_MARK]]) {
say.dots.forEach((d, i) => {
const s = t - t0, on = s > 0 && s < 2.2;
d.setAttribute('transform', `translate(0 ${(on ? -3 * Math.max(0, Math.sin(s * 9 - i * 1.1)) : 0).toFixed(2)})`);
});
}
const v = part(t, T_NOTICE, 0.5);
notice.style.opacity = clamp(v * 3).toFixed(3);
notice.style.transform = `translateY(${((1 - outBack(v, 1.6)) * (Film.TALL ? -150 : 150)).toFixed(2)}%)`;
});
},
});
})();
'use strict';
(() => {
const { M, K, D, home, icon, ICON } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part } = M;
const { H } = D;
const TAB_IN = 0.5, ROAD = 0.9, STONE0 = 1.0, STONE_STEP = 0.14, JOBS_IN = 1.5;
const TICK = 2.55, FLY = [2.7, 0.7], COUNT = 3.4, LAMP_ON = 3.0, HOP = 2.75;
const ROOM_IN = 4.75, PINK_AT = 5.75, BLUE_AT = 7.05;
const CHIP = 4.2;
const PINK = '#FF6FAE';
const STONE_LIST = [
{ time: [7, 30], name: 'kids.breakfast', c: K.AMBER, key: 'cup', done: true },
{ time: [8, 15], name: 'kids.school', c: K.BLUE, key: 'book', done: true },
{ time: [15, 30], name: 'kids.football', c: K.TEAL, key: 'ball', now: true },
{ time: [18, 30], name: 'kids.dinner', c: K.CORAL, key: 'plate' },
{ time: [20, 0], name: 'kids.bed', c: K.VIOLET, key: 'moon' },
];
const ROADS = Film.shape({
wide: { box: [340, 270], r: 29, rNow: 40, at: [[36, 200], [100, 92], [176, 180], [252, 88], [306, 200]] },
tall: { box: [560, 140], r: 25, rNow: 32, at: [[48, 48], [162, 34], [280, 48], [398, 32], [512, 46]] },
});
const STONES = STONE_LIST.map((s, i) => ({ ...s, x: ROADS.at[i][0], y: ROADS.at[i][1] }));
const DRAWN = {
cup: '<path d="M4.5 9h12v4.5a5.5 5.5 0 0 1-5.5 5.5h-1a5.5 5.5 0 0 1-5.5-5.5z" fill="#fff"/><path d="M16.3 10.4h1.4a2.6 2.6 0 0 1 0 5.2h-1.6" fill="none" stroke="#fff" stroke-width="2"/><path d="M8.6 3.6q-1.2 1.4 0 2.8M12.4 3.6q-1.2 1.4 0 2.8" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>',
book: '<path d="M3 6.2c3.4-1.3 6.3-.9 9 1.2 2.7-2.1 5.6-2.5 9-1.2v12.2c-3.4-1.3-6.3-.9-9 1.2-2.7-2.1-5.6-2.5-9-1.2z" fill="#fff"/><path d="M12 7.6v11.6" fill="none" stroke="currentColor" stroke-width="1.6"/>',
ball: '<circle cx="12" cy="12" r="9" fill="#fff"/><path d="M12 8.4l3.4 2.5-1.3 4h-4.2l-1.3-4z" fill="currentColor"/><path d="M12 8.4V3.2M15.4 10.9l4.9-1.6M14.1 14.9l3 4.2M9.9 14.9l-3 4.2M8.6 10.9L3.7 9.3" fill="none" stroke="currentColor" stroke-width="1.5"/>',
plate: '<circle cx="12" cy="13" r="6.6" fill="#fff"/><circle cx="12" cy="13" r="3.8" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.5"/><path d="M3 4.5v5.5M3 10q0 1.5 0 9.5M1.6 4.5v4.2q0 1.4 1.4 1.4t1.4-1.4V4.5M21 4.5q-2 2-2 6h2v9" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
moon: `${ICON.moon.replace('currentColor', '#fff')}<path d="M17.5 3.8l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z" fill="#fff"/>`,
};
const STAR = ICON.kids;
const P = Film.shape({
wide: { tab: { x: 612, y: 156, w: 640, zoom: 1.1 }, view: [604, 306, 252, 140], area: [40, 372, 540, 320], washTo: 0.535, washFade: 0.017 },
tall: { tab: { x: 40, y: 728, w: 640, zoom: 1.2 }, view: [604, 306, 252, 140], area: [30, 446, 660, 280], washTo: 0.351, washFade: 0.009 },
});
function through(pts) {
let d = `M${pts[0][0]},${pts[0][1]}`;
for (let i = 0; i < pts.length - 1; i++) {
const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
}
return d;
}
Film.scene({
id: 'kids', name: 'Kids', duration: 9,
view: P.view,
area: P.area,
wash: 'top', washTo: P.washTo, washFade: P.washFade,
build(ctx) {
Film.caption(ctx, { at: 0.4, cls: 'high', lines: 'kids.title', chips: [{ at: CHIP, key: 'kids.chip', icon: 'lock', c: K.BLUE }] });
const { t: say } = Film;
const svgText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const tab = Kit.tablet(ctx.props, P.tab);
ctx.popEl(tab.el, TAB_IN, 0.5, 1.6, '50% 100%');
const scr = tab.screen;
scr.classList.add('s5-kid');
const left = H('div', 's5-left', scr), right = H('div', 's5-right', scr);
const hello = H('div', 's5-hello', left);
hello.innerHTML = '<b class="s5-face"></b>';
hello.firstChild.textContent = [...say('name.mia')][0];
H('span', '', hello, say('kids.day'));
const road = H('div', 's5-road', left);
const pts = STONES.map((s) => [s.x, s.y]);
const d = through(pts);
let svg = `<svg viewBox="0 0 ${ROADS.box[0]} ${ROADS.box[1]}" aria-hidden="true">`;
svg += `<path class="s5-way" d="${d}" pathLength="1"/><path class="s5-dash" d="${d}" pathLength="1"/>`;
STONES.forEach((s, i) => {
const r = s.now ? ROADS.rNow : ROADS.r, k = (r * 1.25) / 24;
svg += `<g class="s5-stone" data-i="${i}">`;
if (s.now) svg += `<circle class="s5-ring" cx="${s.x}" cy="${s.y}" r="${r + 10}" fill="none" stroke="${s.c}" stroke-width="5"/>`;
svg += `<circle cx="${s.x}" cy="${s.y}" r="${r}" fill="${s.c}" stroke="#fff" stroke-width="${s.now ? 5 : 4}"/>`;
svg += `<g transform="translate(${s.x - 12 * k} ${s.y - 12 * k}) scale(${k.toFixed(4)})">${DRAWN[s.key]}</g>`;
if (s.done) svg += `<circle cx="${s.x + r * 0.74}" cy="${s.y - r * 0.74}" r="10" fill="${K.GREEN}" stroke="#fff" stroke-width="2.5"/><path d="M${s.x + r * 0.74 - 4},${s.y - r * 0.74} l2.8,2.8 l5,-5.4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
svg += `<text x="${s.x}" y="${s.y + r + (s.now ? 28 : 21)}" class="s5-time">${svgText(Film.clock(...s.time))}</text>`;
svg += `<text x="${s.x}" y="${s.y + r + (s.now ? 44 : 37)}" class="s5-what">${svgText(say(s.name))}</text>`;
svg += `</g>`;
});
road.innerHTML = `${svg}</svg>`;
const way = road.querySelectorAll('.s5-way, .s5-dash'), stones = [...road.querySelectorAll('.s5-stone')], ring = road.querySelector('.s5-ring');
stones.forEach((g, i) => { g.style.color = STONES[i].c; });
const jobs = H('div', 's5-card s5-jobs', right);
const jh = H('div', 's5-ch', jobs);
H('span', '', jh, say('kids.jobs'));
const pill = H('span', 's5-stars', jh);
pill.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
const count = H('b', '', pill, Film.num(2));
const rows = [say('kids.feedCat'), say('kids.tidy')].map((text) => {
const row = H('div', 's5-job', jobs);
const btn = H('i', 's5-tick', row);
btn.innerHTML = icon('check');
H('span', '', row, text);
return { row, btn };
});
const room = H('div', 's5-card s5-room', right);
H('div', 's5-ch', room).append(say('kids.myRoom'));
const lampRow = H('div', 's5-lamp', room);
const lampIco = H('i', '', lampRow);
lampIco.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
H('span', '', lampRow, say('app.starLamp'));
Film.fitScreen(scr);      // (the screen as a whole first)
Film.fitLine(hello.lastChild, { box: hello });
Film.fitLine(jh.firstChild, { box: jh });
Film.fitLine(room.firstChild, { box: room.firstChild });
for (const el of [...jobs.querySelectorAll('.s5-job span'), lampRow.lastChild]) Film.fitLine(el, { box: el.parentElement });
const whats = [...road.querySelectorAll('.s5-what')], gap = Film.TALL ? 108 : 132;
if (whats.some((w) => w.getComputedTextLength() > gap)) {
const size = parseFloat(getComputedStyle(whats[0]).fontSize), widest = Math.max(...whats.map((w) => w.getComputedTextLength()));
const k = Math.max(0.7, gap / widest);
whats.forEach((w) => { w.style.fontSize = `${(size * k).toFixed(2)}px`; });
}
const dots = H('div', 's5-dots', room);
const COLOURS = [K.LAMP, PINK, K.BLUE];
const dotEls = COLOURS.map((c) => { const b = H('b', '', dots); b.style.setProperty('--c', c); return b; });
const [tx, ty] = Kit.where(rows[0].btn), [sx, sy] = Kit.where(pill.querySelector('svg'));
const [px, py] = Kit.where(dotEls[1]), [bx, by] = Kit.where(dotEls[2]);
const flyer = H('div', 's5-flyer', ctx.props);
flyer.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
const burst = H('div', 's5-burst', ctx.props);
const tap = Kit.finger(ctx.props);
const FK = [[1.95, tx + 90, ty + 150], [TICK, tx, ty, 'tap'], [3.3, tx + 20, ty + 40], [4.9, tx + 30, ty + 60], [PINK_AT, px, py, 'tap'], [6.35, px + 8, py + 26], [BLUE_AT, bx, by, 'tap'], [7.9, bx + 40, by + 70]];
ctx.at((t) => {
const u = smooth(part(t, ROAD, 0.8));
way.forEach((p) => p.setAttribute('stroke-dasharray', `${u.toFixed(4)} 1`));
stones.forEach((g, i) => {
const s = STONES[i], v = part(t, STONE0 + i * STONE_STEP, 0.42);
g.setAttribute('opacity', clamp(v * 4).toFixed(3));
const k = v <= 0 ? 0.4 : outBack(v, 2.2);
g.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${k.toFixed(4)}) translate(${-s.x} ${-s.y})`);
});
const b = 1 + 0.06 * Math.sin((t - 1.6) * 3.4) * smooth(part(t, 1.6, 0.4));
const now = STONES[2];
ring.setAttribute('transform', `translate(${now.x} ${now.y}) scale(${b.toFixed(4)}) translate(${-now.x} ${-now.y})`);
for (const [el, t0] of [[jobs, JOBS_IN], [room, ROOM_IN]]) {
const v = part(t, t0, 0.45);
el.style.opacity = clamp(v * 4).toFixed(3);
el.style.transform = `translateY(${((1 - outCubic(v)) * 1.5).toFixed(3)}em) scale(${(v <= 0 ? 0.8 : outBack(v, 1.8)).toFixed(4)})`;
}
const ticked = t >= TICK;
rows[0].row.classList.toggle('on', ticked);
const pb = part(t, TICK, 0.36);
rows[0].btn.style.transform = `scale(${(ticked ? 1 + 0.22 * Math.sin(Math.PI * pb) : 1).toFixed(4)})`;
const f = part(t, FLY[0], FLY[1]), fe = smooth(f);
flyer.style.opacity = (f > 0 && f < 1 ? Math.min(1, f * 8) : 0).toFixed(3);
const fx = lerp(tx, sx, fe), fy = lerp(ty, sy, fe) - 110 * Math.sin(Math.PI * fe);
flyer.style.transform = `translate(${fx.toFixed(2)}px, ${fy.toFixed(2)}px) rotate(${(fe * 300).toFixed(1)}deg) scale(${(1 + 0.7 * Math.sin(Math.PI * fe)).toFixed(3)})`;
const bu = part(t, COUNT - 0.02, 0.5);
burst.style.opacity = (bu > 0 && bu < 1 ? 1 - bu : 0).toFixed(3);
burst.style.transform = `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px) scale(${(0.5 + 1.6 * outCubic(bu)).toFixed(3)})`;
const n = Film.num(t >= COUNT ? 3 : 2);
if (count.textContent !== n) count.textContent = n;
pill.style.transform = `scale(${(1 + 0.3 * Math.sin(Math.PI * part(t, COUNT, 0.4))).toFixed(4)})`;
const pick = t >= BLUE_AT ? 2 : t >= PINK_AT ? 1 : 0;
dotEls.forEach((el, i) => el.classList.toggle('on', i === pick));
lampIco.style.background = COLOURS[pick];
const lit = smooth(part(t, LAMP_ON, 0.45));
lampRow.classList.toggle('lit', lit > 0.5);
tap(t, FK);
const hop = t > HOP && t < HOP + 1.0 ? 16 * Math.abs(Math.sin((Math.PI * (t - HOP)) / 0.5)) : 0;
const flick = (t0) => (t > t0 && t < t0 + 0.4 ? 6 * Math.sin((Math.PI * (t - t0)) / 0.4) : 0);
home.people.girl.g.setAttribute('transform', `translate(0 ${(-(hop + flick(PINK_AT + 0.05) + flick(BLUE_AT + 0.05))).toFixed(2)})`);
const flash = (t0) => 0.25 * Math.sin(Math.PI * part(t, t0, 0.35));
home.set('light.star', clamp(lit + flash(PINK_AT) + flash(BLUE_AT)));
home.set('star', pick === 0 ? '' : COLOURS[pick]);
});
},
});
})();
'use strict';
(() => {
const { M, K, D, home, icon } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part } = M;
const { G, R, C, P, L, show, H } = D;
const TAB_IN = 0.45, SOURCES = 0.9, BUS = 1.5, BRANCH = 2.15, FRIDGE = 2.35, COOKER = 2.55, DRAW = 0.6;
const HOUSE_AT = 1.4, COUNT = [1.55, 0.9];
const IN = { sun: 3.2, grid: 1.2, battery: 0.7 }, OUT = { cooker: 1.5, fridge: 0.7, rest: 2.9 };
const TOTAL = 5.1;      // as the home screen's energy card says in scene 3 (kit.js, graph)
const SUN_C = K.AMBER, GRID_C = K.BLUE, BAT_C = K.VIOLET, BUS_C = K.GREEN, FRIDGE_C = K.TEAL, REST_C = '#9AABA3';
const S = Film.shape({
wide: { tab: { x: 50, y: 346, w: 500, zoom: 1.2 }, area: Film.AREA, gridFrom: 556 },
tall: { tab: { x: 40, y: 386, w: 640 }, area: [10, 802, 700, 430], gridFrom: 440 },
});
const BATTERY = [568, 538, 28, 56];      // the home battery on the ground beside the meter: x, y, w, h
const FLOWS = [
{ pts: [[1052, 248], [1000, 262], [985, 300], [985, 452]], c: SUN_C, w: 7, v: 46, gap: 20, t: SOURCES },             // the sun, from the panels
{ pts: [[S.gridFrom, 507], [596, 507]], c: GRID_C, w: 4.6, v: 34, gap: 20, t: SOURCES + 0.1 },                        // the grid, to the meter
{ pts: [[582, 538], [582, 517], [596, 517]], c: BAT_C, w: 3.4, v: 22, gap: 14, t: SOURCES + 0.2, dur: 0.45 },         // the battery, to the meter
{ pts: [[607, 492], [607, 452], [1205, 452]], c: BUS_C, w: 5.6, v: 40, gap: 22, t: BUS, dur: 0.75 },                  // along the white wall between the floors
{ pts: [[746, 452], [746, 479]], c: REST_C, w: 2.6, v: 16, gap: 13, t: BRANCH },                                     // the wall tablet
{ pts: [[775, 452], [775, 540], [797, 540]], c: REST_C, w: 2.6, v: 18, gap: 16, t: BRANCH + 0.05 },                  // the floor lamp
{ pts: [[845, 452], [845, 348], [813, 348]], c: REST_C, w: 2.6, v: 18, gap: 16, t: BRANCH + 0.1 },                   // the star lamp
{ pts: [[1082, 452], [1082, 431]], c: REST_C, w: 2.6, v: 16, gap: 13, t: BRANCH + 0.15 },                            // the bedside lamp
{ pts: [[1205, 452], [1205, 520], [1194, 520]], c: FRIDGE_C, w: 3.8, v: 26, gap: 17, t: FRIDGE },                     // the fridge
{ pts: [[985, 452], [1140, 452], [1140, 523], [1133, 523]], c: K.CORAL, w: 7.5, v: 64, gap: 15, t: COOKER },        // the cooker, the most
];
function measure(pts) {
const segs = [];
let len = 0;
for (let i = 1; i < pts.length; i++) {
const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0);
segs.push({ x0, y0, x1, y1, l, from: len });
len += l;
}
const at = (s) => {
for (const g of segs) if (s <= g.from + g.l) { const u = (s - g.from) / g.l; return [lerp(g.x0, g.x1, u), lerp(g.y0, g.y1, u)]; }
const g = segs[segs.length - 1];
return [g.x1, g.y1];
};
return { len, at };
}
const ICONS = {
battery: '<rect x="3.5" y="7" width="15" height="10" rx="2.4" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M20.5 10.2v3.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="6" y="9.5" width="6.5" height="5" rx="1" fill="currentColor"/>',
plug: '<path d="M9 3.5v4.5M15 3.5v4.5M6.5 8h11v3.2a5.5 5.5 0 0 1-11 0zM12 16.7v3.8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
};
const svgIcon = (key) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[key] ?? Film.ICON[key]}</svg>`;
Film.scene({
id: 'energy', name: 'Energy', duration: 8,
view: home.whole,
area: S.area,
build(ctx) {
Film.caption(ctx, { at: 0.4, cls: 'high', lines: 'energy.title' });
const { t: say, num } = Film;
const meter = G(ctx.world);
R(meter, 596, 490, 22, 33, 5, '#FFFFFF', { stroke: '#CFDCD5', 'stroke-width': 1.5 });
R(meter, 600, 495, 14, 8, 2, '#22384A');
R(meter, 602, 497, 7, 4, 1, '#5FE0A8');
C(meter, 607, 513, 4.2, 'none', { stroke: GRID_C, 'stroke-width': 1.6 });
L(meter, 607, 513, 609.4, 511, GRID_C, 1.4);
ctx.pop(meter, SOURCES - 0.15, 607, 523, 0.4, 0, 2);
const [bx, by, bw, bh] = BATTERY, battery = G(ctx.world);
R(battery, bx, by, bw, bh, 6, '#FFFFFF', { stroke: '#D9D2F3', 'stroke-width': 1.5 });
R(battery, bx + 7, by + 9, bw - 14, bh - 22, 3, '#ECE8FC');
const charge = [0, 1, 2].map((i) => R(battery, bx + 9, by + bh - 17 - i * 10, bw - 18, 7, 2, BAT_C));
C(battery, bx + bw / 2, by + bh - 6.5, 1.8, '#19C37D');
ctx.pop(battery, SOURCES - 0.05, bx + bw / 2, by + bh, 0.42, 0, 2);
const lines = G(ctx.world), dotsLayer = G(ctx.world);
const flows = FLOWS.map((f) => {
const d = f.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
const soft = P(lines, d, 'none', { stroke: f.c, 'stroke-width': f.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.38, pathLength: 1 });
const m = measure(f.pts), n = Math.max(1, Math.floor(m.len / f.gap));
const r = 1 + f.w * 0.36;
const dots = Array.from({ length: n }, () => C(dotsLayer, 0, 0, r, f.c, { stroke: '#FFFFFF', 'stroke-width': r * 0.35 }));
return { ...f, soft, m, dots, dur: f.dur ?? DRAW, step: m.len / n };
});
const [potX, potY] = home.spots.pot, pulse = C(ctx.world, potX, potY + 2, 10, 'none', { stroke: K.CORAL, 'stroke-width': 2.4 });
const PULSE = COOKER + DRAW;
ctx.at((t) => {
for (const f of flows) {
const u = smooth(part(t, f.t, f.dur));
f.soft.setAttribute('stroke-dasharray', `${u.toFixed(4)} 1`);
f.soft.style.display = u > 0 ? '' : 'none';
const run = t - f.t - f.dur, a = smooth(run / 0.35);
f.dots.forEach((dot, k) => {
if (run <= 0) return show(dot, 0);
const s = (k * f.step + run * f.v) % f.m.len, [x, y] = f.m.at(s);
dot.setAttribute('cx', x.toFixed(2));
dot.setAttribute('cy', y.toFixed(2));
show(dot, a * Math.min(1, s / 6, (f.m.len - s) / 6));
});
}
const pk = t > PULSE ? ((t - PULSE) % 0.9) / 0.9 : 0;
pulse.setAttribute('r', (8 + 14 * pk).toFixed(2));
show(pulse, t > PULSE ? 0.8 * (1 - pk) : 0);
show(charge[2], 1 - 0.75 * smooth(part(t, SOURCES + 0.7, 1.6)));
const on = smooth(part(t, 0, 0.5));
home.set('light.living', on); home.set('light.bed', on); home.set('light.star', on); home.set('star', K.BLUE);
home.set('halo', 0.7 * smooth(part(t, SOURCES - 0.2, 0.8)));
home.set('glint', part(t, SOURCES - 0.1, 0.9));
});
const tab = Kit.tablet(ctx.props, S.tab);
ctx.popEl(tab.el, TAB_IN, 0.5, 1.6, '50% 100%');
const scr = tab.screen;
scr.classList.add('s6-en');
const head = H('div', 's6-head', scr);
head.innerHTML = `<i>${icon('energy')}</i>`;
const title = H('span', 's6-title', head, say('energy.went'));
const today = H('em', '', head, say('energy.today'));
const pic = H('div', 's6-pic', scr);
const svg = D.S('svg', { class: 's6-lines', 'aria-hidden': 'true' }, pic);
const node = (row, kind, key, value, colour, iconKey) => {
const el = H('div', `s6-node ${kind}`, row);
const dot = H('i', '', el);
dot.innerHTML = svgIcon(iconKey);
dot.style.color = colour;
dot.style.borderColor = colour;
H('span', '', el, say(key));
H('b', '', el, say('app.kwh', { value: num(value, 1) }));
el.style.transformOrigin = '50% 1.8em';
return { el, dot, colour, value };
};
const top = H('div', 's6-row', pic);
const nodes = {
grid: node(top, 'src', 'energy.gridName', IN.grid, GRID_C, 'energy'),
sun: node(top, 'src', 'energy.sun', IN.sun, SUN_C, 'sun'),
battery: node(top, 'src', 'energy.battery', IN.battery, BAT_C, 'battery'),
};
const houseBox = H('div', 's6-house', pic);
const hs = D.S('svg', { viewBox: '0 0 150 92', 'aria-hidden': 'true' }, houseBox);
if (Film.RTL) hs.style.transform = 'scaleX(-1)';      // right to left, the sources stand mirrored, and so do their colours on the outline
const OUTLINE = 'M75,5 L144,38 L144,87 L6,87 L6,38 Z';
D.P(hs, OUTLINE, '#FFFFFF', { stroke: '#E3EBE7', 'stroke-width': 7, 'stroke-linejoin': 'round' });
let from = 0;
const ring = [['sun', SUN_C], ['grid', GRID_C], ['battery', BAT_C]].map(([k, c]) => {
const share = IN[k] / TOTAL, seg = D.P(hs, OUTLINE, 'none', { stroke: c, 'stroke-width': 7, 'stroke-linejoin': 'round', pathLength: 1 });
const r = { seg, from, share };
from += share;
return r;
});
const houseWords = H('div', 's6-house-words', houseBox);
H('span', '', houseWords, say('energy.house'));
const houseFigure = H('b', '', houseWords, say('app.kwh', { value: num(TOTAL, 1) }));
const under = H('div', 's6-row', pic);
Object.assign(nodes, {
cooker: node(under, 'use', 'energy.cooker', OUT.cooker, K.CORAL, 'plug'),
fridge: node(under, 'use', 'energy.fridge', OUT.fridge, FRIDGE_C, 'plug'),
rest: node(under, 'use rest', 'energy.rest', OUT.rest, REST_C, 'dots'),
});
Film.fitScreen(scr);      // (the screen as a whole first)
Film.fitLine(title, { box: head });
for (const n of Object.values(nodes)) for (const el of n.el.querySelectorAll('span, b')) Film.fitLine(el, { box: n.el });
const box = pic.getBoundingClientRect(), k = pic.offsetWidth / (box.width || 1), em = parseFloat(getComputedStyle(pic).fontSize);
const at = (el, y) => { const r = el.getBoundingClientRect(); return [(r.left + r.width / 2 - box.left) * k, (r[y] - box.top) * k]; };
svg.setAttribute('viewBox', `0 0 ${pic.offsetWidth} ${pic.offsetHeight}`);
const hb = houseBox.getBoundingClientRect(), hx = (hb.left + hb.width / 2 - box.left) * k, hTop = (hb.top - box.top) * k, hBot = (hb.bottom - box.top) * k, hw = hb.width * k;
const weight = (v) => (0.32 + 0.85 * (v / TOTAL)) * em;
const curve = ([x0, y0], [x1, y1]) => `M${x0.toFixed(1)},${y0.toFixed(1)} C${x0.toFixed(1)},${((y0 + y1) / 2).toFixed(1)} ${x1.toFixed(1)},${((y0 + y1) / 2).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
const link = (n, a, b, t0) => {
const d = curve(a, b), w = weight(n.value);
const base = D.P(svg, d, 'none', { stroke: n.colour, 'stroke-width': w.toFixed(2), 'stroke-linecap': 'round', opacity: 0.4, pathLength: 1 });
const run = D.P(svg, d, 'none', { stroke: n.colour, 'stroke-width': (w * 0.7).toFixed(2), 'stroke-linecap': 'round', 'stroke-dasharray': `0 ${(1.1 * em).toFixed(2)}` });
return { n, base, run, t0, v: (0.9 + 1.6 * (n.value / TOTAL)) * em };
};
const roofAt = (u) => [hx + u * hw * 0.46, hTop + (5 + Math.abs(u) * 0.92 * 33) / 92 * hb.height * k];
const links = [
link(nodes.grid, at(nodes.grid.el, 'bottom'), roofAt(0.55 * Math.sign(at(nodes.grid.el, 'bottom')[0] - hx)), SOURCES + 0.1),
link(nodes.sun, at(nodes.sun.el, 'bottom'), roofAt(0), SOURCES),
link(nodes.battery, at(nodes.battery.el, 'bottom'), roofAt(0.55 * Math.sign(at(nodes.battery.el, 'bottom')[0] - hx)), SOURCES + 0.2),
link(nodes.cooker, [hx + hw * 0.25 * Math.sign(at(nodes.cooker.dot, 'top')[0] - hx), hBot - 0.3 * em], at(nodes.cooker.dot, 'top'), COOKER),
link(nodes.fridge, [hx, hBot - 0.3 * em], at(nodes.fridge.dot, 'top'), FRIDGE),
link(nodes.rest, [hx + hw * 0.25 * Math.sign(at(nodes.rest.dot, 'top')[0] - hx), hBot - 0.3 * em], at(nodes.rest.dot, 'top'), BRANCH),
];
const COMES = { grid: SOURCES + 0.1, sun: SOURCES, battery: SOURCES + 0.2, cooker: COOKER, fridge: FRIDGE, rest: BRANCH };
ctx.at((t) => {
for (const [key, n] of Object.entries(nodes)) {
const u = part(t, COMES[key], 0.42);
n.el.style.opacity = clamp(u * 4).toFixed(3);
n.el.style.transform = `scale(${(u <= 0 ? 0.6 : outBack(u, 2)).toFixed(4)})`;
}
const u = part(t, HOUSE_AT, 0.45);
houseBox.style.opacity = clamp(u * 4).toFixed(3);
houseBox.style.transform = `scale(${(u <= 0 ? 0.7 : outBack(u, 1.6)).toFixed(4)})`;
const g = smooth(part(t, BUS, 0.8));
for (const r of ring) {
const len = r.share * g;
r.seg.setAttribute('stroke-dasharray', `0 ${(r.from * g).toFixed(4)} ${len.toFixed(4)} 1`);
show(r.seg, len > 0.001 ? 1 : 0);
}
const c = smooth(part(t, COUNT[0], COUNT[1]));
const v = say('app.kwh', { value: num(TOTAL * c, 1) });
if (houseFigure.textContent !== v) houseFigure.textContent = v;
for (const l of links) {
const d = smooth(part(t, l.t0, DRAW));
l.base.setAttribute('stroke-dasharray', `${d.toFixed(4)} 1`);
show(l.base, d > 0 ? 0.4 : 0);
const run = t - l.t0 - DRAW;
show(l.run, smooth(run / 0.35));
l.run.setAttribute('stroke-dashoffset', (-Math.max(0, run) * l.v).toFixed(2));
}
});
},
});
})();
'use strict';
(() => {
const { M, K, D, home, badge, icon, TALL, AREA } = Film;
const { clamp, smooth, outCubic, outBack, part, TAU } = M;
const { G, R, C, E, P, S, L, line, show, about, H } = D;
const { F0, F1, spots } = home;
const LATER = 1.2;                      // part B begins this much later than it was first timed
const A_LEN = 4.3 + LATER;              // the devices have the stage until here
const HERE_AREA = TALL ? [30, 726, 660, 520] : AREA;
const ROOFS = { ours: K.GREEN, cabin: '#B5654A', grandma: K.CORAL, flat: K.AMBER };
const HOMES = [
{ key: 'cabin', name: 'homes.cabin', state: 'homes.cabinState', t: 5.15 },
{ key: 'grandma', name: 'homes.grandma', state: 'homes.allWell', t: 5.4 },
{ key: 'flat', name: 'homes.flat', state: 'homes.doorLocked', t: 5.65 },
];
const TAP = 7.45;                       // the fingertip taps "The cabin"
const WARM = TAP + 0.1;                 // the cabin answers
const FAR = TALL ? [214, 130, 1340, 600] : [372, 124, 944, 760];
const FAR_AREA = TALL ? [20, 372, 680, 290] : [396, 24, 872, 676];
const PHONE = TALL ? { x: 360 - 300 * 0.485, y: 598, h: 600, zoom: 1.52 } : { x: 64, y: 346, h: 600, zoom: 1.16 };
const AT = TALL
? { flat: [320, 646, 646 - 372], cabin: [505, 736, 736 - 200], grandma: [1410, 724, 724 - 232] }
: { flat: [478, 716, 716 + 42], cabin: [760, 812, 812 + 42], grandma: [1150, 806, 806 + 42] };
Film.scene({
id: 'homes', name: 'Devices and homes', duration: 9 + LATER,
view: [[0, home.whole], [4.2 + LATER, home.whole], [6 + LATER, FAR]],
area: [[0, HERE_AREA], [4.2 + LATER, HERE_AREA], [6 + LATER, FAR_AREA]],
build(ctx) {
const GRID = TALL ? { x: 50, y: 364, d: 104, gx: 68, gy: 40 } : { x: 64, y: 300, d: 100, gx: 19, gy: 46 };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, u) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * u)).join(',')})`; };
const arc = (x, y, r, side) => `M${(x + side * r * 0.5).toFixed(2)},${(y - r * 0.87).toFixed(2)} A${r.toFixed(2)},${r.toFixed(2)} 0 0 ${side > 0 ? 1 : 0} ${(x + side * r * 0.5).toFixed(2)},${(y + r * 0.87).toFixed(2)}`;
const DEVICES = [
{ name: 'homes.bulbs', bg: '#FFF3D9', draw(g) {
const glow = C(g, 50, 44, 34, K.LAMP, { opacity: 0.3 }), rays = G(g);
for (let k = 0; k < 7; k++) { const a = Math.PI * (1 + k / 6); L(rays, 50 + Math.cos(a) * 30, 44 + Math.sin(a) * 30, 50 + Math.cos(a) * 37, 44 + Math.sin(a) * 37, K.LAMP, 3.4); }
const glass = P(g, 'M50,22 a20,20 0 0 1 13,35.2 q-2.5,2.6 -2.5,6.8 h-21 q0,-4.2 -2.5,-6.8 a20,20 0 0 1 13,-35.2 z', K.LAMP);
R(g, 40.5, 66, 19, 6, 2.5, '#8A9AA6'); R(g, 43, 73.5, 14, 5, 2.5, '#8A9AA6');
P(g, 'M43,40 q7,-9 14,0', 'none', { ...line('#FFFFFF', 2.6), opacity: 0.7 });
const COLOURS = [K.LAMP, '#FF6FAE', '#4AA8FF'];
return (t) => {
const k = (t * 0.75) % 3, i = Math.floor(k), c = mix(COLOURS[i], COLOURS[(i + 1) % 3], smooth((k - i - 0.55) / 0.45));
const pulse = 0.5 + 0.5 * Math.sin(t * 5);
glow.setAttribute('fill', c); glass.setAttribute('fill', c);
for (const n of rays.children) n.setAttribute('stroke', c);
show(glow, 0.22 + 0.16 * pulse); show(rays, 0.5 + 0.5 * pulse);
};
} },
{ name: 'homes.switch', bg: '#E3F4E8', draw(g) {
R(g, 29, 21, 42, 58, 10, '#FFFFFF', { stroke: '#C9D8D0', 'stroke-width': 1.6 });
const top = R(g, 36, 28, 28, 22, 6, '#EEF3F0'), bottom = R(g, 36, 50, 28, 22, 6, '#EEF3F0');
L(g, 37, 50, 63, 50, '#C9D8D0', 1.4);
const led = C(g, 50, 36, 3, '#19C37D');
return (t) => {
const on = Math.floor(t / 0.85) % 2 === 0, press = Math.sin(Math.PI * clamp((t % 0.85) / 0.25));
top.setAttribute('fill', on ? '#D2EEDD' : '#EEF3F0'); bottom.setAttribute('fill', on ? '#EEF3F0' : '#DCE5E0');
led.setAttribute('fill', on ? '#19C37D' : '#C3CEC8');
top.setAttribute('transform', about(50, 39, `scale(${(on ? 1 - 0.09 * press : 1).toFixed(3)})`));
bottom.setAttribute('transform', about(50, 61, `scale(${(on ? 1 : 1 - 0.09 * press).toFixed(3)})`));
};
} },
{ name: 'homes.blind', bg: '#ECE5FB', draw(g) {
R(g, 27, 22, 46, 56, 5, '#CFEBFF', { stroke: '#FFFFFF', 'stroke-width': 4 });
L(g, 50, 22, 50, 78, '#FFFFFF', 3); L(g, 27, 50, 73, 50, '#FFFFFF', 3);
const blind = R(g, 24, 19, 52, 10, 3, '#8B7BE8');
const slats = [0, 1, 2, 3, 4, 5].map((k) => L(g, 27, 27 + k * 8.4, 73, 27 + k * 8.4, '#A99CF0', 1.6));
const bar = R(g, 23, 0, 54, 5, 2.5, '#6A5BD0');
return (t) => {
const h = 9 + 49 * (0.5 - 0.5 * Math.cos(t * 2.3));
blind.setAttribute('height', h.toFixed(2)); bar.setAttribute('y', (16 + h).toFixed(2));
slats.forEach((l, k) => show(l, 27 + k * 8.4 < 14 + h ? 1 : 0));
};
} },
{ name: 'homes.doorSensor', bg: '#DDF0FF', draw(g) {
R(g, 29, 19, 36, 62, 3, '#9CC3E0');
const door = P(g, '', '#F2B872'), knob = C(g, 0, 50, 2.2, '#8A5A2B');
R(g, 66, 27, 8, 17, 2.5, '#FFFFFF', { stroke: '#B8C6D0', 'stroke-width': 1.2 });
const led = C(g, 70, 31.5, 1.6, '#19C37D');
const waves = [0, 1, 2].map(() => P(g, '', 'none', line(K.BLUE, 2.4)));
return (t) => {
const k = (t % 2.4) / 2.4, open = smooth(part(k, 0.15, 0.2)) - smooth(part(k, 0.7, 0.2)), w = 36 - 21 * open, d = 5.5 * open;
door.setAttribute('d', `M29,19 L${(29 + w).toFixed(2)},${(19 + d).toFixed(2)} L${(29 + w).toFixed(2)},${(81 - d).toFixed(2)} L29,81 Z`);
knob.setAttribute('cx', (24 + w).toFixed(2));
led.setAttribute('fill', open > 0.5 ? K.CORAL : '#19C37D');
waves.forEach((p, i) => { p.setAttribute('d', arc(71, 35.5, 6 + i * 6 + 4 * ((t * 1.6) % 1), 1)); show(p, open * (1 - i * 0.28)); });
};
} },
{ name: 'homes.vacuum', bg: '#BFE3DA', draw(g) {
const trail = [0, 1, 2, 3, 4, 5, 6, 7].map(() => C(g, 0, 0, 6, '#E9F8F3'));
const bot = G(g);
C(bot, 0, 0, 15.5, '#FFFFFF', { stroke: '#8FA3AE', 'stroke-width': 1.6 }); C(bot, 0, 0, 9.5, '#E3EAEE'); C(bot, 0, 0, 4, '#B8C6D0'); C(bot, 0, -11.5, 2.2, '#19C37D'); R(bot, -7, 10, 14, 2.6, 1.3, '#8FA3AE');
const where = (t) => [50 + 21 * Math.cos(t * 1.7), 52 + 15 * Math.sin(t * 3.4)];
return (t) => {
const [x, y] = where(t), [px, py] = where(t - 0.05);
bot.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((Math.atan2(y - py, x - px) * 180) / Math.PI + 90).toFixed(1)})`);
trail.forEach((c, k) => { const [tx, ty] = where(t - 0.12 * (k + 1)); c.setAttribute('cx', tx.toFixed(2)); c.setAttribute('cy', ty.toFixed(2)); show(c, 0.55 * (1 - k / 8)); });
};
} },
{ name: 'homes.speaker', bg: '#EFE9FF', draw(g) {
const waves = [0, 1, 2].map(() => [P(g, '', 'none', line(K.VIOLET, 2.6)), P(g, '', 'none', line(K.VIOLET, 2.6))]);
R(g, 36, 22, 28, 56, 9, K.VIOLET);
const high = C(g, 50, 36, 5.5, '#C9C0FA'), low = C(g, 50, 58, 10, '#C9C0FA');
C(g, 50, 58, 4, K.VIOLET);
return (t) => {
const beat = Math.abs(Math.sin(t * 6));
low.setAttribute('r', (9.2 + 1.8 * beat).toFixed(2)); high.setAttribute('r', (5 + 0.9 * beat).toFixed(2));
waves.forEach(([l, r], i) => {
const k = (t * 1.3 + i / 3) % 1, rad = 8 + 16 * k;
r.setAttribute('d', arc(66, 50, rad, 1)); l.setAttribute('d', arc(34, 50, rad, -1));
show(l, (1 - k) * 0.9); show(r, (1 - k) * 0.9);
});
};
} },
{ name: 'homes.car', bg: '#E0EEFF', draw(g) {
const road = [0, 1, 2, 3].map(() => R(g, 0, 76, 14, 3.4, 1.7, '#FFFFFF'));
const car = G(g), beam = P(car, 'M79,54 L99,47 L99,65 Z', '#FFE08A', { opacity: 0.5 });
P(car, 'M20,64 V56 Q20,51 26,50 L33,49 L41,39 Q43,36.5 47,36.5 H61 Q65,36.5 67.5,39.5 L74,49 Q81,50.5 81,57 V64 Z', K.BLUE);
P(car, 'M38,48.5 L44.5,40.5 Q45.5,39.5 47,39.5 H52 V48.5 Z', '#D6ECFF'); P(car, 'M55,39.5 H60.5 Q62.5,39.5 63.7,41 L69,48.5 H55 Z', '#D6ECFF');
const wheels = [35, 67].map((x) => { const w = G(car); C(w, x, 64, 7.5, '#22384A'); C(w, x, 64, 3.2, '#C9D4DA'); L(w, x - 5, 64, x + 5, 64, '#22384A', 1.2); return [w, x]; });
C(car, 79, 55, 2.4, '#FFE08A');
return (t) => {
car.setAttribute('transform', `translate(0 ${(0.8 * Math.sin(t * 9)).toFixed(2)})`);
wheels.forEach(([w, x]) => w.setAttribute('transform', `rotate(${((t * 420) % 360).toFixed(1)} ${x} 64)`));
road.forEach((r, i) => r.setAttribute('x', ((((i * 30 - t * 46) % 120) + 120) % 120 - 12).toFixed(2)));
show(beam, 0.35 + 0.2 * Math.sin(t * 3));
};
} },
{ name: 'homes.heating', bg: '#FFE9E2', draw(g) {
C(g, 50, 50, 27, '#FFFFFF', { stroke: '#F0D5CC', 'stroke-width': 1.5 });
C(g, 50, 50, 20.5, 'none', { stroke: '#F3E3DE', 'stroke-width': 5.5, 'stroke-linecap': 'round', 'stroke-dasharray': '96.6 128.8', transform: 'rotate(135 50 50)' });
const dial = C(g, 50, 50, 20.5, 'none', { stroke: K.CORAL, 'stroke-width': 5.5, 'stroke-linecap': 'round', transform: 'rotate(135 50 50)' });
const deg = S('text', { x: 50, y: 55.5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 750, fill: K.INK }, g);
return (t) => {
const v = 19 + 3 * (0.5 - 0.5 * Math.cos(t * 1.5));
dial.setAttribute('stroke-dasharray', `${((96.6 * (v - 16)) / 8).toFixed(1)} 128.8`);
deg.textContent = Film.t('app.degrees', { value: Film.num(Math.round(v)) });
};
} },
];
const showcase = H('div', 's7-show', ctx.props);
DEVICES.forEach((dev, i) => {
const x = GRID.x + (i % 4) * (GRID.d + GRID.gx), y = GRID.y + Math.floor(i / 4) * (GRID.d + GRID.gy), t0 = 0.6 + i * 0.28;
const el = H('div', 's7-dev', showcase);
el.style.cssText = `left:${Film.mx(x, GRID.d)}px;top:${y}px;width:${GRID.d}px`;
const svg = S('svg', { viewBox: '0 0 100 100', width: GRID.d, height: GRID.d }, el);
C(S('clipPath', { id: `s7-window-${i}` }, svg), 50, 50, 50, '#000');
C(svg, 50, 50, 50, dev.bg);
const move = dev.draw(G(svg, { 'clip-path': `url(#s7-window-${i})` }));
const tick = badge(svg, 84, 16, K.GREEN, 'check', { r: 12 });
Film.fitLine(H('div', 's7-dev-name', el, Film.t(dev.name)), { width: GRID.d + GRID.gx - 4 });
ctx.popEl(el, t0, 0.42, 2.2, '50% 40%');
ctx.at((t) => {
move(t);
const u = part(t, t0 + 0.34, 0.3);
show(tick, u * 4);
tick.setAttribute('transform', about(84, 16, `scale(${(u <= 0 ? 0.01 : outBack(u, 2.6)).toFixed(4)})`));
});
});
const more = H('div', 's7-more', showcase);
more.style.cssText = `${Film.RTL ? 'right' : 'left'}:${GRID.x}px;top:${GRID.y + 2 * (GRID.d + GRID.gy)}px`;
[['lock', K.GREEN], ['bell', K.AMBER], ['film', K.VIOLET], ['shield', K.CORAL]].forEach(([key, colour], i) => {
const el = H('i', 's7-small', more);
el.style.background = colour;
el.innerHTML = icon(key);
ctx.popEl(el, 2.9 + i * 0.12, 0.36, 2.4);
});
const andMore = H('span', 'chip with-icon', more);
andMore.innerHTML = `<i>${icon('plus')}</i>`;
andMore.append(Film.t('homes.more'));
Film.fitLine(andMore, { width: Film.SW - 2 * GRID.x - more.offsetWidth + andMore.offsetWidth - 4 });
ctx.popEl(andMore, 3.45, 0.42, 2.2, Film.RTL ? 'calc(100% - 20px) 50%' : '20px 50%');
ctx.at((t) => {
const a = 1 - smooth(part(t, A_LEN - 0.6, 0.45));
showcase.style.opacity = a.toFixed(3);
showcase.style.display = a > 0 ? '' : 'none';
const on = Math.min(smooth(part(t, 0.7, 0.5)), a);
for (const k of ['light.living', 'light.kitchen', 'light.bed', 'light.star']) home.set(k, on);
});
Film.caption(ctx, { at: 0.4, until: A_LEN, cls: 'high s7-long', lines: 'homes.title', width: TALL ? null : 500 });      // (English's second line reaches a little past the column)
partB({ ...ctx, ...Film.movers((fn) => { ctx.at((t) => fn(t - LATER)); }), dur: ctx.dur - LATER });
},
});
function partB(ctx) {
function tag(g, x, y, text, colour, below) {
const k = TALL ? 1 : 0.76, t = G(g);
const words = S('text', { x: x + 11 * k, y: y + 12.5 * k, 'font-size': 33 * k, 'text-anchor': 'middle', class: 's7-tag' }, t);
words.textContent = text;
const length = words.getComputedTextLength(), w = length > text.length * 19 * k * 1.08 ? length + 62 * k : (text.length * 19 + 62) * k;
const box = R(t, x - w / 2, y - 25 * k, w, 50 * k, 25 * k, '#FFFFFF', { stroke: '#DCE6E1', 'stroke-width': 1.5 });
t.prepend(box);
if (!below) box.after(P(t, `M${x - 9},${y + 23} L${x},${y + 34} L${x + 9},${y + 23} Z`, '#FFFFFF'));
words.before(C(t, Film.RTL ? x + w / 2 - 27 * k : x - w / 2 + 27 * k, y, 9 * k, colour));
if (Film.RTL) words.setAttribute('x', x - 11 * k);
return t;
}
function raise(build, h, x, y, tagY) {
const g = G(ctx.world), body = G(g);
const extra = build(body);
ctx.pop(body, h.t, x, y, 0.5, 0, 1.5);
const below = tagY > y, label = tag(g, x, tagY, Film.t(h.name), ROOFS[h.key], below);
ctx.pop(label, h.t + 0.25, x, below ? tagY - 25 : tagY + 34, 0.42, below ? 0 : 8, 2.2);
return extra;
}
const win = (g, x, y, w, h, glass = '#CFEBFF') => {
R(g, x, y, w, h, 5, glass, { stroke: '#FFFFFF', 'stroke-width': 4 });
L(g, x + w / 2, y, x + w / 2, y + h, '#FFFFFF', 3); L(g, x, y + h / 2, x + w, y + h / 2, '#FFFFFF', 3);
};
const pine = (g, x, by, s = 1) => {
R(g, x - 4 * s, by - 18 * s, 8 * s, 18 * s, 2, '#9C6B3F');
P(g, `M${x},${by - 98 * s} L${x + 26 * s},${by - 52 * s} L${x - 26 * s},${by - 52 * s} Z`, '#3FA774', line('#3FA774', 7));
P(g, `M${x},${by - 72 * s} L${x + 34 * s},${by - 16 * s} L${x - 34 * s},${by - 16 * s} Z`, '#3FA774', line('#3FA774', 7));
};
const FL = { x: AT.flat[0], y: AT.flat[1] };
raise((g) => {
const { x, y } = FL;
R(g, x - 76, y - 318, 152, 318, 10, '#E4ECF3', { stroke: '#D3DEE8', 'stroke-width': 1.5 });
R(g, x - 84, y - 330, 168, 22, 8, ROOFS.flat);
for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) {
const lit = (r * 4 + c) % 7 === 3;
R(g, x - 60 + c * 32, y - 292 + r * 36, 24, 24, 4, lit ? '#FFE08A' : '#BFDDF5');
}
R(g, x - 20, y - 38, 40, 38, 6, '#5B6B64');
R(g, x - 30, y - 46, 60, 9, 4, ROOFS.flat);
}, HOMES[2], FL.x, FL.y, AT.flat[2]);
const CB = { x: AT.cabin[0], y: AT.cabin[1] };
const cabin = raise((g) => {
const { x, y } = CB;
pine(g, x + 116, y, 0.9);
R(g, x + 28, y - 150, 18, 46, 3, '#7A4E35');
R(g, x - 72, y - 84, 144, 84, 9, '#D9A56B');
for (const k of [22, 44, 66]) L(g, x - 66, y - k, x + 66, y - k, '#C78F55', 3);
P(g, `M${x - 88},${y - 80} L${x},${y - 146} L${x + 88},${y - 80} Z`, ROOFS.cabin, line(ROOFS.cabin, 10));
R(g, x + 16, y - 54, 28, 54, 5, '#8A5A2B');
C(g, x + 38, y - 27, 2.2, '#F2C98F');
win(g, x - 50, y - 62, 40, 34);
const glow = C(g, x - 30, y - 45, 46, 'url(#glow)');
const warm = R(g, x - 48, y - 60, 36, 30, 4, '#FFD45E');
L(g, x - 30, y - 60, x - 30, y - 30, '#FFFFFF', 3); L(g, x - 48, y - 45, x - 12, y - 45, '#FFFFFF', 3);
const smoke = [0, 1, 2].map(() => C(g, x + 37, y - 158, 7, '#FFFFFF'));
return { glow, warm, smoke };
}, HOMES[0], CB.x, CB.y, AT.cabin[2]);
const GM = { x: AT.grandma[0], y: AT.grandma[1] };
raise((g) => {
const { x, y } = GM;
R(g, x - 86, y - 112, 172, 112, 11, '#FFF6E6', { stroke: '#F0E2C8', 'stroke-width': 1.5 });
P(g, `M${x - 102},${y - 106} L${x},${y - 184} L${x + 102},${y - 106} Z`, ROOFS.grandma, line(ROOFS.grandma, 12));
C(g, x, y - 134, 13, '#CFEBFF', { stroke: '#FFFFFF', 'stroke-width': 4 });
for (const wx of [x - 66, x + 30]) {
win(g, wx, y - 90, 36, 32);
R(g, wx - 3, y - 56, 42, 9, 4, '#7FB86E');
for (const k of [0, 1, 2]) C(g, wx + 6 + k * 12, y - 58, 4, [K.VIOLET, '#FFFFFF', K.CORAL][k]);
}
R(g, x - 15, y - 56, 30, 56, 7, '#7AB3E6');
C(g, x + 8, y - 27, 2.2, '#FFFFFF');
E(g, x + 108, y - 2, 26, 16, '#6FC28E'); E(g, x - 104, y - 2, 18, 12, '#7FCF9C');
}, HOMES[1], GM.x, GM.y, AT.grandma[2]);
const heat = badge(ctx.world, CB.x - 34, CB.y - 122, K.AMBER, 'temp', { r: 25 });
ctx.pop(heat, WARM + 0.15, CB.x - 34, CB.y - 122, 0.45, 12, 2.4);
ctx.at((t) => {
const w = smooth(part(t, WARM, 0.5));
show(cabin.warm, w); show(cabin.glow, w);
cabin.smoke.forEach((p, i) => {
const k = (t - WARM - 0.2) * 0.55 - i / 3, f = k - Math.floor(k);
if (k < 0) return show(p, 0);
p.setAttribute('transform', `translate(${(8 * Math.sin(f * 5 + i)).toFixed(2)} ${(-46 * f).toFixed(2)}) ${about(CB.x + 37, CB.y - 158, `scale(${(0.6 + 1.1 * f).toFixed(3)})`)}`);
show(p, 0.85 * Math.sin(Math.PI * f) * smooth(part(t, WARM + 0.2, 0.4)));
});
});
Film.caption(ctx, { at: 4.7, lines: 'homes.title2', cls: 'high' });
const ph = Kit.phone(ctx.props, PHONE);
ph.el.classList.add('s7-phone');
Kit.ui.head(ph.screen, Film.t('homes.homes'));
const list = H('div', 's7-homes', ph.screen);
const rows = [{ key: 'ours', name: 'app.ourHome', state: 'homes.allWell' }, ...HOMES].map((h) => {
const row = H('div', 's7-row', list);
const roof = H('i', '', row);
roof.style.background = ROOFS[h.key];
roof.innerHTML = icon('home');
const txt = H('div', 's7-txt', row);
H('b', '', txt, Film.t(h.name));
H('span', '', txt, Film.t(h.state, { temp: Film.t('app.celsius', { value: Film.num(4) }) }));
return row;
});
Kit.ui.tabs(ph.screen, undefined, 0);
Film.fitScreen(ph.screen);      // (the screen as a whole first, then each row)
const temp = { temp: Film.t('app.celsius', { value: Film.num(4) }) };
[{ name: 'app.ourHome', state: 'homes.allWell' }, ...HOMES].forEach((h, i) => { const [b, s] = rows[i].querySelectorAll('.s7-txt > *'); Film.fitAsEnglish(ph.screen, { targets: [b, s], texts: [Film.english(h.name), Film.english(h.state, temp)] }); });
const PH_IN = 5.45;
ctx.at((t) => {
const r = outCubic(part(t, PH_IN, 0.7));
ph.el.style.opacity = clamp(part(t, PH_IN, 0.25)).toFixed(3);
ph.el.style.transform = `translateY(${((1 - r) * 160).toFixed(2)}px)`;
rows.forEach((row, i) => {
const u = part(t, PH_IN + 0.35 + i * 0.12, 0.4);
const press = i === 1 ? Math.sin(Math.PI * part(t, TAP - 0.1, 0.32)) : 0;
row.style.opacity = clamp(u * 4).toFixed(3);
row.style.transform = `scale(${((u <= 0 ? 0.6 : outBack(u, 2)) * (1 - 0.05 * press)).toFixed(4)})`;
});
rows[1].classList.toggle('s7-on', t >= TAP + 0.05);
});
const [mx, cy] = Kit.where(rows[1]), cx = mx + rows[1].offsetWidth * 0.3;      // on the row's right, so the words stay seen
const tap = Kit.finger(ctx.props);
ctx.at((t) => tap(t, [[6.85, cx + 70, cy + 150], [TAP, cx, cy, 'tap'], [8.25, cx + 40, cy + 110]]));
}
})();
'use strict';
(() => {
const { M, K, D, home, badge, icon, TALL } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part } = M;
const { G, C, P, show, about, H } = D;
const { F0 } = home;
const LAMP_OFF = 4.4;        // the floor lamp goes off
const FLIP = 4.75;           // its amber badge turns into a green tick
const ROUND_ONE_OUT = 5.75;  // the badges of the first question go away
const TAP = 8.25;            // the fingertip taps Confirm
const LOCK_IN = 8.45;        // an open lock pops at the front door
const LOCK_SHUT = 8.95;      // and closes
const MSGS = [
{ me: true, text: 'ai.ask', t: 0.8 },
{ text: 'ai.lampOn', dots: 1.45, t: 2.75 },
{ me: true, text: 'ai.yes', t: 3.85 },
{ me: true, text: 'ai.lock', t: 6.0 },
{ card: true, dots: 6.5, t: 7.15 },
{ text: 'ai.done', dots: 8.85, t: 9.45 },
];
const ANSWERS = [
{ at: [706, 482], c: K.GREEN, key: 'check', t: 1.75 },
{ at: [home.spots.lamp[0], 484], c: K.AMBER, key: 'lights', t: 2.1, flip: true },
{ at: [1068, 482], c: K.GREEN, key: 'check', t: 2.45 },
];
const PHONE = TALL ? { h: 760, cx: 360, y: 640, zoom: 1.1 } : { h: 640, cx: 1080, y: 40, zoom: 1.15 };
Film.scene({
id: 'ai', name: 'AI', duration: 11,
view: [600, 446, 620, 166],
area: { wide: [24, 372, 880, 330], tall: [30, 420, 660, 250] },
wash: 'top', washTo: { wide: 0.578, tall: 0.352 }, washFade: { wide: 0.022, tall: 0.013 },
build(ctx) {
Film.caption(ctx, { at: 0.4, cls: 'high', lines: 'ai.title' });
const { t: say } = Film;
function floating(g, x, y, t0, t1, t, extra = '') {
const u = part(t, t0, 0.45), out = smooth(part(t, t1, 0.3));
if (u <= 0 || out >= 1) { show(g, 0); return; }
show(g, u * 5);
const up = 18 * (1 - outCubic(part(t, t0, 0.7))) + 1.8 * Math.sin((t - t0) * 2.4);
g.setAttribute('transform', `translate(0 ${up.toFixed(2)}) ${about(x, y, `scale(${(outBack(u, 2.4) * (1 - out)).toFixed(4)}) ${extra}`)}`);
}
for (const a of ANSWERS) {
const [x, y] = a.at, g = G(ctx.world), first = badge(g, x, y, a.c, a.key);
const then = a.flip ? badge(g, x, y, K.GREEN, 'check') : null;
ctx.at((t) => {
const f = a.flip ? part(t, FLIP, 0.36) : 0, sx = Math.max(0.02, Math.abs(Math.cos(Math.PI * f)));
if (then) { show(first, f < 0.5 ? 1 : 0); show(then, f < 0.5 ? 0 : 1); }
floating(g, x, y, a.t, ROUND_ONE_OUT, t, `scale(${sx.toFixed(4)} 1)`);
});
}
ctx.at((t) => home.set('light.living', 1 - smooth(part(t, LAMP_OFF, 0.4))));
const [hx, hy] = home.spots.hub;
const rings = [1.5, 1.8, LAMP_OFF - 0.15, TAP + 0.05, TAP + 0.35].map((t0) => [t0, C(ctx.world, hx, hy, 4, 'none', { stroke: K.GREEN, 'stroke-width': 1.8 })]);
ctx.at((t) => rings.forEach(([t0, r]) => {
const k = part(t, t0, 0.8);
r.setAttribute('r', (3 + 20 * k).toFixed(2));
show(r, k > 0 && k < 1 ? (1 - k) * 0.85 : 0);
}));
const [dx, dy] = home.spots.door, LR = 15.5;
const lockG = G(ctx.world), ring = C(ctx.world, dx, dy, LR, 'none', { stroke: K.GREEN, 'stroke-width': 2.6 });
const disc = C(lockG, dx, dy, LR, K.AMBER, { stroke: '#FFFFFF', 'stroke-width': LR * 0.18 });
const ico = G(lockG, { transform: `translate(${dx - LR * 0.66} ${dy - LR * 0.66}) scale(${(LR * 1.32) / 24})` });
ico.style.color = '#FFFFFF';
P(ico, 'M5.5 12.9a2.4 2.4 0 0 1 2.4-2.4h8.2a2.4 2.4 0 0 1 2.4 2.4v4.7a2.4 2.4 0 0 1-2.4 2.4H7.9a2.4 2.4 0 0 1-2.4-2.4z', 'currentColor');
const shackle = P(ico, 'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5', 'none', { stroke: 'currentColor', 'stroke-width': 2.1, 'stroke-linecap': 'round' });
ctx.at((t) => {
const u = part(t, LOCK_IN, 0.45);
show(lockG, u <= 0 ? 0 : u * 5);
const up = u <= 0 ? 0 : 14 * (1 - outCubic(part(t, LOCK_IN, 0.7))) + 1.6 * Math.sin((t - LOCK_IN) * 2.4);
const shut = part(t, LOCK_SHUT, 0.28), bump = Math.sin(Math.PI * part(t, LOCK_SHUT + 0.2, 0.3));
lockG.setAttribute('transform', `translate(0 ${up.toFixed(2)}) ${about(dx, dy, `scale(${(outBack(u, 2.4) * (1 + 0.14 * bump)).toFixed(4)})`)}`);
const lift = 3.6 * (1 - outBack(shut, 2.2));
shackle.setAttribute('transform', `translate(0 ${(-lift).toFixed(3)}) ${about(15.5, 10.5, `rotate(${(-28 * (1 - smooth(shut))).toFixed(2)})`)}`);
disc.setAttribute('fill', t >= LOCK_SHUT + 0.2 ? K.GREEN : K.AMBER);
const k = part(t, LOCK_SHUT + 0.2, 0.7);
ring.setAttribute('r', (LR + 22 * outCubic(k)).toFixed(2));
show(ring, k > 0 && k < 1 ? (1 - k) * 0.9 : 0);
ring.setAttribute('transform', `translate(0 ${up.toFixed(2)})`);
});
const ph = Kit.phone(ctx.props, { x: PHONE.cx - (PHONE.h * 0.485) / 2, y: PHONE.y, h: PHONE.h, zoom: PHONE.zoom });
const scr = ph.screen, unit = ph.unit;
scr.classList.add('s8-screen');
const top = H('div', 's8-top', scr);
top.innerHTML = `<i class="s8-ava">${icon('spark')}</i>`;
Film.fitLine(H('span', '', top, say('ai.assistant')), { box: top });
const thread = H('div', 's8-thread', scr), stack = H('div', 's8-stack', thread);
const bar = H('div', 's8-input', scr);
H('span', '', bar, say('ai.message'));
if (TALL) {
scr.classList.add('s8-kb');
const keys = H('div', 's8-keys', scr);
for (const n of [10, 9, 7]) { const row = H('div', '', keys); for (let i = 0; i < n; i++) H('b', '', row); }
H('div', 's8-space', keys);
}
bar.insertAdjacentHTML('beforeend', '<i><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.5V6M6.5 11.2L12 5.6l5.5 5.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></i>');
const GAP = 0.75 * unit;
let yes = null, no = null;
for (const m of MSGS) {
m.wrap = H('div', 's8-m', stack);
m.row = H('div', m.me ? 's8-row me' : 's8-row ai', m.wrap);
if (!m.me) m.row.innerHTML = `<i class="s8-ava">${icon('spark')}</i>`;
if (m.card) {
m.bub = H('div', 's8-card', m.row);
m.bub.innerHTML = `<div class="s8-card-top"><i>${icon('lock')}</i><div><b></b><span></span></div></div>`;
m.bub.querySelector('b').textContent = say('ai.lockAsk');
m.bub.querySelector('.s8-card-top span').textContent = say('ai.lockWhere');
const btns = H('div', 's8-btns', m.bub);
no = H('span', 's8-no', btns, say('ai.cancel'));
yes = H('span', 's8-yes', btns, say('ai.confirm'));
Film.fitScreen(scr);
const both = (cancel, confirmed) => { no.textContent = cancel; yes.innerHTML = icon('check'); yes.append(confirmed); return thread.scrollWidth - thread.clientWidth; };
const reach = Math.max(0, both(Film.english('ai.cancel'), Film.english('ai.confirmed')));
both(say('ai.cancel'), say('ai.confirmed'));
Film.shrink(thread, () => thread.scrollWidth - thread.clientWidth <= reach + 0.5, { targets: [no, yes] });
no.textContent = say('ai.cancel');
yes.textContent = say('ai.confirm');
} else m.bub = H('div', 's8-b', m.row, say(m.text));
m.bub.style.transformOrigin = m.me ? '100% 100%' : '0 100%';
m.hm = m.row.offsetHeight;
if (m.dots != null) {
m.drow = H('div', 's8-row ai s8-typing', m.wrap);
m.drow.innerHTML = `<i class="s8-ava">${icon('spark')}</i><div class="s8-b s8-dots"><b></b><b></b><b></b></div>`;
m.dbub = m.drow.lastChild;
m.dbub.style.transformOrigin = '0 100%';
m.dd = [...m.dbub.children];
m.hd = m.drow.offsetHeight;
}
}
const ava = (row) => row.firstChild;
function pop(el, u, k = 2) {
el.style.opacity = clamp(u * 4).toFixed(3);
el.style.transform = `scale(${(u <= 0 ? 0.6 : outBack(u, k)).toFixed(4)})`;
}
function layout(t) {
const r = outCubic(part(t, 0.3, 0.6));
ph.el.style.opacity = clamp(part(t, 0.3, 0.2)).toFixed(3);
ph.el.style.transform = `translateY(${((1 - r) * 120).toFixed(2)}px)`;
for (const m of MSGS) {
let h = outCubic(part(t, m.t, 0.35)) * (m.hm + GAP);
if (m.dots != null) {
const ud = part(t, m.dots, 0.35);
h = t < m.t ? outCubic(ud) * (m.hd + GAP) : lerp(m.hd, m.hm, outCubic(part(t, m.t, 0.35))) + GAP;
const gone = part(t, m.t, 0.12);
m.drow.style.display = ud > 0 && gone < 1 ? '' : 'none';
m.drow.style.opacity = (1 - gone).toFixed(3);
pop(m.dbub, ud);
pop(ava(m.drow), ud);
m.dd.forEach((d, i) => { d.style.transform = `translateY(${(-0.32 * Math.max(0, Math.sin((t - m.dots) * 9 - i * 1.1))).toFixed(3)}em)`; });
}
m.wrap.style.height = `${h.toFixed(2)}px`;
const u = part(t, m.t, 0.4);
m.row.style.visibility = u > 0 ? '' : 'hidden';
pop(m.bub, u);
if (!m.me) ava(m.row).style.opacity = m.dots != null ? (u > 0 ? '1' : '0') : clamp(u * 4).toFixed(3);
}
const press = Math.sin(Math.PI * part(t, TAP - 0.1, 0.32));
yes.style.transform = `scale(${(1 - 0.1 * press).toFixed(4)})`;
const done = t >= TAP + 0.05;
yes.classList.toggle('done', done);
const label = say(done ? 'ai.confirmed' : 'ai.confirm');
if (yes.dataset.label !== label) { yes.dataset.label = label; yes.innerHTML = done ? icon('check') : ''; yes.append(label); }
no.style.opacity = done ? (1 - 0.6 * smooth(part(t, TAP + 0.05, 0.3))).toFixed(3) : '1';
}
ctx.at(layout);
layout(TAP);
const [bx, by] = Kit.where(yes);
const tap = Kit.finger(ctx.props);
ctx.at((t) => tap(t, [[7.7, bx + 70, by + 110], [TAP, bx, by, 'tap'], [8.85, bx + 50, by + 80]]));
},
});
})();
'use strict';
(() => {
const { M, K, D, home, badge, TALL } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part, TAU } = M;
const { G, R, C, P, L, line, show, about, H } = D;
const SNIP = 1.6;                 // the line parts
const OK = 2.35;                  // the hub's badge pops
const RUNS = 3.4;                 // the systems it runs on come, one after the other
const DUSK = 6.4, DUSK_LEN = 2.5; // day turns to evening
const CLOUD = [690, 72];          // the cloud's middle, over the left side of the roof
const LINE = [CLOUD[1] + 48, 140 + ((910 - CLOUD[0]) / 336) * 160 - 8]; // the dotted line, from under the cloud down to the roof
Film.scene({
id: 'close', name: 'Close', duration: 11,
view: home.whole,
build(ctx) {
ctx.at((t) => {
const on = smooth(part(t, 0, 0.45));
for (const k of ['light.living', 'light.kitchen', 'light.bed', 'light.star']) home.set(k, on);
home.set('night', smooth(part(t, DUSK, DUSK_LEN)));
});
const [lx, ly0] = [CLOUD[0], LINE[0]], ly1 = LINE[1], N = 13;
const dots = Array.from({ length: N }, () => C(ctx.world, lx, ly0, 2.8, '#7FA3BC'));
const port = C(ctx.world, lx, ly1 + 1, 4, '#7FA3BC');
ctx.at((t) => {
const drawn = smooth(part(t, 0.4, 0.5));
const cut = t >= SNIP, k = smooth(part(t, SNIP, 0.85));
const top = 0.5 - 0.09 - 0.41 * k, bottom = 0.5 + 0.09 + 0.41 * k;
const flow = (t * 1.3) % 1;
dots.forEach((d, i) => {
const s = (i + flow) / N;
d.setAttribute('cy', lerp(ly0, ly1, s).toFixed(2));
let a = clamp((drawn - s) / 0.1);
if (cut) a *= s < 0.5 ? clamp((top - s) / 0.06) : clamp((s - bottom) / 0.06);
a *= Math.min(clamp(s / 0.08), clamp((1 - s) / 0.08));
show(d, a);
});
show(port, drawn * (1 - k));
});
const snip = G(ctx.world), mid = (ly0 + ly1) / 2;
for (let i = 0; i < 6; i++) {
const a = (i / 6) * TAU + 0.3;
L(snip, lx + Math.cos(a) * 7, mid + Math.sin(a) * 7, lx + Math.cos(a) * 13, mid + Math.sin(a) * 13, '#7FA3BC', 2.4);
}
ctx.at((t) => {
const u = part(t, SNIP, 0.45);
show(snip, u > 0 && u < 1 ? 1 - u : 0);
snip.setAttribute('transform', about(lx, mid, `scale(${(0.6 + 0.8 * outCubic(u)).toFixed(3)})`));
});
const cloudG = G(ctx.world), pop = G(cloudG);
const [cx, cy] = CLOUD, cl = G(pop, { transform: about(cx, cy, 'scale(1.35)') });
C(cl, cx - 34, cy + 6, 22, '#FFFFFF'); C(cl, cx - 6, cy - 12, 30, '#FFFFFF'); C(cl, cx + 28, cy - 4, 25, '#FFFFFF'); C(cl, cx + 50, cy + 10, 16, '#FFFFFF');
R(cl, cx - 56, cy + 6, 122, 26, 13, '#FFFFFF');
const globe = G(cl), gx = cx + 2, gy = cy + 4, gr = 13;
C(globe, gx, gy, gr, '#E3F1FC');
const ink = line(K.BLUE, 2.3);
C(globe, gx, gy, gr, 'none', ink);
P(globe, `M${gx},${gy - gr} C${gx - 9},${gy - 6} ${gx - 9},${gy + 6} ${gx},${gy + gr} C${gx + 9},${gy + 6} ${gx + 9},${gy - 6} ${gx},${gy - gr}`, 'none', ink);
P(globe, `M${gx - gr},${gy} H${gx + gr} M${gx - gr + 2.5},${gy - 6} H${gx + gr - 2.5} M${gx - gr + 2.5},${gy + 6} H${gx + gr - 2.5}`, 'none', ink);
ctx.pop(pop, 0.15, cx, cy + 30, 0.5, 0, 1.6);
ctx.at((t) => {
const go = smooth(part(t, SNIP + 0.3, 2.2));
const dx = (TALL ? 130 : -260) * go, dy = (TALL ? 0 : -40) * go + 2.5 * Math.sin(t * 1.8);
cloudG.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);
show(cloudG, 1 - smooth(part(t, SNIP + 0.9, 1.4)));
});
const [hx, hy] = home.spots.hub, bx = hx, by = hy - 20;
const okG = G(ctx.world), ok = badge(okG, bx, by, K.GREEN, 'check', { r: 17 });
ctx.pop(ok, OK, bx, by, 0.45, 8, 2.6);
ctx.at((t) => {
const out = smooth(part(t, DUSK - 0.1, 0.5));
show(okG, 1 - out);
okG.style.display = out < 1 ? '' : 'none';
});
const rings = [OK - 0.1, OK + 0.25].map((t0) => [t0, C(ctx.world, hx, hy, 4, 'none', { stroke: K.GREEN, 'stroke-width': 2.2 })]);
ctx.at((t) => rings.forEach(([t0, r]) => {
const k = part(t, t0, 0.9);
r.setAttribute('r', (4 + 26 * k).toFixed(2));
show(r, k > 0 && k < 1 ? (1 - k) * 0.9 : 0);
}));
const night = (t) => smooth(part(t, DUSK, DUSK_LEN));
const sparkle = (g, x, y, r) => P(g, `M${x},${y - r} Q${x + r * 0.18},${y - r * 0.18} ${x + r},${y} Q${x + r * 0.18},${y + r * 0.18} ${x},${y + r} Q${x - r * 0.18},${y + r * 0.18} ${x - r},${y} Q${x - r * 0.18},${y - r * 0.18} ${x},${y - r} Z`, '#FFF6D8');
const STARS = TALL
? [[600, -6, 7], [760, 30, 5], [1010, 6, 6], [1150, 60, 5], [1240, -12, 7], [700, 110, 4.5], [1235, 120, 5]]
: [[560, 20, 7], [700, -12, 5.5], [800, 60, 4.5], [1020, 0, 7], [1110, 72, 5], [1230, 18, 6.5], [1270, 140, 5], [610, 170, 4.5]];
const stars = STARS.map(([x, y, r]) => { const g = G(ctx.world); sparkle(g, x, y, r); return [g, x, y]; });
ctx.at((t) => {
const n = smooth((night(t) - 0.45) / 0.55);
stars.forEach(([g, x, y], i) => {
const tw = 0.55 + 0.45 * Math.sin(t * (2.2 + (i % 3) * 0.7) + i * 1.9);
show(g, n * (0.45 + 0.55 * tw));
g.setAttribute('transform', about(x, y, `scale(${(0.7 + 0.4 * tw).toFixed(3)})`));
});
});
const FLIES = [[600, 640], [690, 628], [820, 650], [930, 620], [1040, 645], [1150, 630], [1250, 600], [560, 560], [1275, 520]];
const flies = FLIES.map(([x, y]) => {
const g = G(ctx.world);
C(g, x, y, 13, 'url(#glow)');
C(g, x, y, 2.6, '#FFF3A0');
return [g, x, y];
});
ctx.at((t) => {
const n = smooth((night(t) - 0.35) / 0.65);
flies.forEach(([g, x, y], i) => {
const dx = 16 * Math.sin(t * 0.7 + i * 1.3) + 6 * Math.sin(t * 1.9 + i), dy = 9 * Math.sin(t * 1.1 + i * 2.1);
const blink = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 + i * 2.4));
g.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);
show(g, n * blink);
});
});
const first = Film.caption(ctx, { at: 0.4, until: DUSK, lines: 'close.title', chips: [{ at: 2.0, key: 'close.openSource' }, { at: 2.4, key: 'close.community' }, { at: 2.8, key: 'close.pq' }] });
const runs = H('div', 's9-runs', first), runsOn = H('span', 's9-runs-on', runs, Film.t('close.runsOn'));
ctx.at((t) => { runsOn.style.opacity = smooth(part(t, RUNS - 0.2, 0.3)).toFixed(3); });
['Windows', 'macOS', 'Android', 'Linux'].forEach((name, i) => ctx.popEl(H('span', 'chip', runs, name), RUNS + i * 0.17, 0.4, 2));
Film.shrink(runs, () => runs.scrollWidth <= (Film.TALL ? first.clientWidth : 530) + 0.5, { targets: [...runs.children] });
Film.caption(ctx, { at: DUSK + 0.4, until: 999, lines: 'close.slogan', chips: [{ at: DUSK + 1.8, text: 'home-sm.com', icon: 'home', c: K.GREEN }], cls: 's9-end' });
},
});
})();
return Film;
};
})();
