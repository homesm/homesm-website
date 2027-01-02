// HomeSM, the film for technical people: made by export-web.mjs in homesm-social (source/film) from core.js, tech/film.js. Not edited in the website: change the film there and run "node export-web.mjs <this checkout>" again.
(function () {
'use strict';
var films = window.HomesmFilm || (window.HomesmFilm = {});
films.tech = function (root, given) {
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
Film = makeFilm(root, Object.assign({"stageClass":"tech"}, given));
'use strict';
(() => {
const { M, D } = Film;
const { clamp, lerp, smooth, outCubic, outBack, part } = M;
const { H, S, G, C, L } = D;
const TALL = Film.TALL;
Film.home = { whole: [0, 0, Film.SW, Film.SH], reset() {}, apply() {} };
const progress = Film.layers.copy.querySelector('.tk-progress i') ?? H('i', '', H('div', 'tk-progress', Film.layers.copy));
Film.always.at((T) => { progress.style.width = `${(clamp(T / (Film.duration || 133.6)) * 100).toFixed(2)}%`; });
function slide(id, name, duration, build, last = false) {
Film.scene({
id, name, duration, fadeIn: 0.18, fadeOut: last ? 0 : 0.22,
build(ctx) {
const root = H('div', 'tk-slide', ctx.copy), coming = [];
let when = 0.1;
const show = (el, wait = 0.1) => { when += wait; coming.push([el, when]); return el; };
const add = (parent, tag, cls, html, wait) => { const el = H(tag, cls, parent); el.innerHTML = html; return show(el, wait); };
const say = (parent, tag, cls, key, wait, vars = {}) => show(Film.say(H(tag, cls, parent), key, { vars: { ...FIGURES, ...vars } }), wait);
ctx.at((t) => { for (const [el, t0] of coming) { const a = outCubic(part(t, t0, 0.3)); el.style.opacity = a.toFixed(3); el.style.transform = `translateY(${((1 - a) * 14).toFixed(2)}px)`; } });
build({ root, ctx, show, add, say, now: () => when, later: (s) => { when += s; } });
const note = root.querySelector(':scope > .tk-note');
const texts = [...root.querySelectorAll('*')].filter((n) => !note?.contains(n) && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()));
const reach = () => Math.max(0, ...[...root.children].filter((c) => c !== note && getComputedStyle(c).position !== 'absolute').map((c) => c.offsetTop + c.offsetHeight));
const clear = () => {
if (!note) return true;
const n = note.getBoundingClientRect();
return texts.every((el) => { const r = el.getBoundingClientRect(); return r.bottom <= n.top + 1 || r.top >= n.bottom - 1 || r.right <= n.left + 1 || r.left >= n.right - 1 || !r.width; });
};
const fits = () => reach() <= root.clientHeight + 0.5 && clear();
if (!fits()) Film.shrink(root, fits, { targets: texts, least: 0.75 });
for (const el of root.querySelectorAll('.tk-chip, .tk-mod, .tk-market span, .tk-market em, .tk-legend span, .tk-stat b')) Film.fitLine(el, { box: el.parentElement });
for (const el of root.querySelectorAll('.tk-pq-end')) Film.fitLine(el);
},
});
}
const counting = (ctx, el, to, t0, digits = 0, dur = 0.7, given = '', sign = given && `\u200e${given}`) => (el.textContent = sign + Film.num(to, digits), ctx.at((t) => { el.textContent = sign + Film.num(to * outCubic(part(t, t0, dur)), digits); }));
function stats(s, list) {
const row = H('div', 'tk-stats tk-body', s.root);
for (const [value, unit, text, digits = 0, sign = ''] of list) {
const box = s.show(H('div', 'tk-stat', row), 0.16), b = H('b', '', box), n = H('span', '', b);
n.style.cssText = 'display:inline;margin:0;font:inherit;color:inherit';
if (unit) H('small', '', b, Film.t(unit));
H('span', '', box, Film.t(text));
counting(s.ctx, n, value, s.now(), digits, 0.7, sign);
}
return row;
}
const head = (s, eyebrow, title, big = false, parent = s.root) => { s.add(parent, 'p', 'tk-eyebrow', '', 0.05).textContent = eyebrow.includes('.') ? Film.t(eyebrow) : eyebrow; s.say(parent, 'h2', big ? 'tk-title big' : 'tk-title', title, 0.1); };
const word = (key) => (/^[a-z]+\.[A-Za-z0-9@]+$/.test(key) ? Film.t(key) : key);
const chips = (s, list, label = '', quiet = false, parent = s.root) => { const row = H('div', 'tk-chips', parent); if (label) s.show(H('span', 'tk-label', row, word(label)), 0.12); for (const text of list) s.show(H('span', quiet ? 'tk-chip quiet' : 'tk-chip', row, word(text)), 0.07); return row; };
const FIGURES = {
memory: Film.num(50), board: Film.num(512), devices: Film.num(54), cards: Film.num(20), groups: Film.num(32), homes: Film.num(50), links: Film.num(20), networks: Film.num(16), kinds: Film.num(54), runs: Film.num(20),
version: '0.90', month: Film.month(2026, 12), date: Film.date(2026, 12, 28),
simple: 'Simple', advanced: 'Advanced', text: 'Text', flow: 'Flow', tryNow: 'Try it now', tryWith: 'Try it with…', tryPast: 'Try on past days', versions: 'Versions',
hosts: 'Hosts', young: 'Young ones', inner: 'Inner circle', guests: 'Guests', readToMe: 'Read to me',
};
const NOTE = 'note.measured';
const HUE = { zigbee: '#2FB98A', zwave: '#7BA6F2', thread: '#B08CF0', matter: '#F2B45A' };
const SHOT = {
home: ['home2-dark-2880', 2880, 1800], plan: ['plan-night-dark-2880', 2880, 1800], panel: ['panel2-dark-2560', 2560, 1600],
calendar: ['calendar-dark-2880', 2880, 1800], lists: ['lists-dark-2880', 2880, 1800],
kids: ['kids-dark-2880', 2880, 1800], kids2: ['kids-2-dark-2880', 2880, 1800], kids3: ['kids-3-dark-2880', 2880, 1800],
groups: ['groups-dark-2880', 2880, 1800], rights: ['groups-rights-dark-2880', 2880, 1800],
homes: ['homes-dark-2880', 2880, 1800], switcher: ['homes-switcher-dark-2880', 2880, 1800],
energyFlow: ['energy-flow-dark-2880', 2880, 1800], energyNow: ['energy-now-dark-2880', 2880, 1800], energyYear: ['energy-year-dark-2880', 2880, 1800], energyRoles: ['energy-roles-dark-2880', 2880, 1800],
rule: ['rule-dark-2880', 2880, 1800], flow: ['rule-flow-dark-2880', 2880, 1800],
evening: ['editor-rule-dark-2880', 2880, 1800], runs: ['runs-dark-2880', 2880, 1800],
phoneHome: ['phone-home2-dark-780', 780, 1688], phonePlan: ['phone-plan-dark-780', 780, 1688], phoneRoom: ['phone-room-dark-780', 780, 1688],
phoneCalendar: ['phone-calendar-dark-780', 780, 1688], phoneLists: ['phone-lists-dark-780', 780, 1688],
chatFamily: ['phone-chat-dark-780', 780, 1688], chatHome: ['phone-chat-ai-dark-780', 780, 1688],
};
const pan = (...keys) => (t) => {
let i = 0;
while (i < keys.length - 2 && t > keys[i + 1][0]) i += 1;
const [t0, a] = keys[i], [t1, b] = keys[i + 1] || keys[i], k = smooth(part(t, t0, Math.max(t1 - t0, 0.001)));
return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
};
function frame(s, parent, kind, [x, y, w], ratio) {
const el = H('div', `tk-frame tk-${kind}`, parent);
el.dir = 'ltr';      // a picture of the app and its marks are never mirrored
const edge = kind === 'win' ? 1 : kind === 'phone' ? 5 : 9, bar = kind === 'win' ? 24 : 0;
if (bar) H('div', 'tk-winbar', el).innerHTML = '<i></i><i></i><i></i>';
const view = H('div', 'tk-view', el), vw = w - 2 * edge, vh = Math.round(vw / ratio);
el.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
view.style.cssText = `width:${vw}px;height:${vh}px`;
return {
el, height: vh + bar + 2 * edge,
put(name, at, look) {
const [file, pw, ph] = SHOT[name], img = H('img', '', view), lookAt = typeof look === 'function' ? look : () => look;
img.alt = ''; img.decoding = 'sync'; img.width = pw; img.height = ph; img.src = Film.picture ? Film.picture(file) : `tech/shots/${file}.webp`;
s.ctx.at((t) => {
const [vx, vy, w0] = lookAt(t), k = vw / w0;
img.style.opacity = at <= 0 ? '1' : part(t, at, 0.35).toFixed(3);
img.style.transform = `translate(${(-vx * k).toFixed(2)}px,${(-vy * k).toFixed(2)}px) scale(${k.toFixed(5)})`;
});
return {
mark([mx, my, mw, mh], from, to) {
const m = H('i', 'tk-mark', view);
s.ctx.at((t) => {
const [vx, vy, w0] = lookAt(t), k = vw / w0, a = smooth(part(t, from, 0.25)) * (1 - smooth(part(t, to, 0.25)));
m.style.cssText = `left:${((mx - vx) * k - 7).toFixed(1)}px;top:${((my - vy) * k - 7).toFixed(1)}px;width:${(mw * k + 14).toFixed(1)}px;height:${(mh * k + 14).toFixed(1)}px;opacity:${a.toFixed(3)}`;
});
},
};
},
};
}
function showcase(s, eyebrow, title) {      // eyebrow and title: keys
s.root.classList.add('tk-show');
const words = H('div', 'tk-words', s.root), stage = H('div', 'tk-shots', s.root);
head(s, eyebrow, title, false, words);
return { words, stage, list: H('ul', 'tk-points', TALL ? s.root : words) };
}
function points(s, list, items) {
items.forEach(([at, key], i) => {
const li = H('li', '', list), until = items[i + 1] ? items[i + 1][0] : 1e9;
Film.say(li, key, { vars: FIGURES });
s.ctx.at((t) => {
const a = outCubic(part(t, at, 0.3)), over = smooth(part(t, until, 0.3));
li.style.opacity = (a * (1 - 0.5 * over)).toFixed(3);
li.style.transform = `translateX(${((1 - a) * (Film.RTL ? 10 : -10)).toFixed(2)}px)`;
li.style.setProperty('--on', (a * (1 - over)).toFixed(3));
});
});
}
slide('lean', 'Lean', 4.8, (s) => {
s.root.classList.add('tk-open');
const words = H('div', 'tk-words', s.root), stage = H('div', 'tk-shots', s.root);
head(s, 'lean.eyebrow', 'lean.title', true, words);
s.later(0.25);
chips(s, ['chip.openSource', 'chip.runsAtHome', 'chip.noCloud'], '', false, words).classList.add('tk-body', 'small');
const win = frame(s, stage, 'win', TALL ? [0, 0, 608] : [0, 34, 640], TALL ? 1.9 : 1.6);
stage.style.height = `${win.height}px`;
s.show(win.el, -0.5);
win.put('home', 0, pan([0, [0, 0, 2500]], [4.8, [0, 0, 1900]]));
});
const LINE = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
const MACHINES = [
['platforms.laptop', `<rect x="24" y="12" width="72" height="46" rx="5" ${LINE}/><path d="M12 66h96l-6 7H18z" ${LINE}/>`],
['platforms.pc', `<rect x="12" y="16" width="58" height="40" rx="4" ${LINE}/><path d="M41 56v11M28 70h26" ${LINE}/><rect x="80" y="10" width="28" height="62" rx="4" ${LINE}/><path d="M88 22h12M88 30h12" ${LINE}/><circle cx="94" cy="58" r="3" ${LINE}/>`],
['platforms.minipc', `<rect x="20" y="30" width="80" height="32" rx="8" ${LINE}/><circle cx="36" cy="46" r="3.6" ${LINE}/><path d="M56 46h8M72 46h14M34 70h52" ${LINE}/>`],
['platforms.board', `<rect x="16" y="14" width="88" height="56" rx="5" ${LINE}/><rect x="46" y="32" width="24" height="22" rx="2" ${LINE}/><path d="M26 24h36" ${LINE} stroke-dasharray="0.1 6"/><path d="M104 28H88v12h16M104 46H88v12h16" ${LINE}/><circle cx="27" cy="59" r="2.4" ${LINE}/>`],
['platforms.tablet', `<rect x="18" y="12" width="84" height="60" rx="8" ${LINE}/><path d="M30 28h26M30 40h42M30 52h18" ${LINE}/><circle cx="92" cy="42" r="1.6" ${LINE}/>`],
];
slide('platforms', 'Platforms', 5.2, (s) => {
head(s, 'platforms.eyebrow', 'platforms.title');
const row = H('div', 'tk-machines tk-body', s.root);
for (const [name, art] of MACHINES) { const m = s.show(H('div', 'tk-machine', row), 0.14); m.innerHTML = `<svg viewBox="0 0 120 84" aria-hidden="true">${art}</svg>`; H('span', '', m, Film.t(name)); }
if (TALL) s.say(s.root, 'p', 'tk-sub', 'platforms.machines', 0.15);
s.later(0.1);
chips(s, ['Windows', 'macOS', 'Linux', 'Android', 'Docker'], 'platforms.systems').classList.add('tk-body', 'near');
chips(s, ['x86-64', 'platforms.arm64', 'platforms.arm32', 'platforms.riscv'], 'platforms.processors');
});
const PROGRAMS = [['memory.core', 16, '#5FE0A8'], ['Zigbee', 14.9, HUE.zigbee], ['memory.presence', 3.6, '#F27A7A']], HOME_MB = 34.5;
const ADDED = [['Matter', 5.9, HUE.matter], ['Z-Wave', 4.6, HUE.zwave], ['Thread', 3.2, HUE.thread], ['memory.vpn', 3.1, '#8AA39A']];
slide('memory', 'Memory', 5.8, (s) => {
head(s, 'memory.eyebrow', 'memory.title');
const total = s.show(H('div', 'tk-mem-total tk-body', s.root), 0.2), figure = H('b', '', total);
H('span', '', total, Film.t('memory.total', FIGURES));
const t0 = s.now();
counting(s.ctx, figure, HOME_MB, t0, 1, 1.2);
const bar = s.show(H('div', 'tk-bar', s.root), 0.75), width = Film.SW - (TALL ? 112 : 144) - 3 * (PROGRAMS.length - 1);
const t1 = s.now();
PROGRAMS.forEach(([, mb, colour], i) => {
const seg = H('i', '', bar);
seg.style.background = colour;
s.ctx.at((t) => { seg.style.width = `${(((mb / HOME_MB) * width) * outCubic(part(t, t1 + i * 0.2, 0.45))).toFixed(2)}px`; });
});
const items = (cls, list, sign, wait) => { const legend = H('div', cls, s.root); for (const [name, mb, colour] of list) { const item = s.show(H('span', '', legend), wait); H('i', '', item).style.background = colour; item.append(`${word(name)} `); H('b', '', item, sign + Film.num(mb, 1)); } };
s.later(0.1);
items('tk-legend', PROGRAMS, '', 0.2);
s.later(0.25);
s.say(s.root, 'p', 'tk-mem-extra', 'memory.extra', 0.1);
items('tk-legend tk-legend-extra', ADDED, '+', 0.13);
s.say(s.root, 'p', 'tk-note', NOTE, 0.2);
});
slide('speed', 'Speed', 4.4, (s) => {
head(s, 'speed.eyebrow', 'speed.title');
stats(s, [[0.9, 'speed.s', 'speed.start', 1], [1, 'speed.ms', 'speed.rule', 0, '<'], [50, 'speed.mb', 'speed.download', 0, '~']]);
s.say(s.root, 'p', 'tk-note', NOTE, 0.2);
});
const DUO = TALL ? { win: [0, 0, 608], phone: [Film.RTL ? 0 : 452, 150, 156] } : { win: [0, 0, 660], phone: [586, 118, 174] };
const EDITOR = TALL ? [0, 0, 608] : [0, 0, 760], WIDE = 1.685;
function editor(s, eyebrow, title) {
const show = showcase(s, eyebrow, title), win = frame(s, show.stage, 'win', EDITOR, WIDE);
show.stage.style.height = `${win.height}px`;
s.show(win.el, 0.15);
return { win, list: show.list };
}
slide('app', 'The app', 7.6, (s) => {
const { stage, list } = showcase(s, 'app.eyebrow', 'app.title');
const hold = H('div', 'tk-hold', stage), win = frame(s, hold, 'win', DUO.win, 1.6), panel = frame(s, stage, 'panel', DUO.win, 1.6), phone = frame(s, stage, 'phone', DUO.phone, 780 / 1688);
const PLAN = 2.9, PANEL = 5.3;
stage.style.height = `${win.height}px`;
if (TALL) list.classList.add('narrow');
s.show(hold, 0.15); s.show(phone.el, 0.2);
win.put('home', 0, pan([0, [0, 0, 2300]], [PLAN + 0.4, [0, 0, 1850]]));
win.put('plan', PLAN, pan([PLAN, [500, 0, 2380]], [PANEL + 0.4, [520, 0, 2300]]));
panel.put('panel', 0, pan([PANEL, [0, 0, 2200]], [7.6, [0, 0, 1800]]));
phone.put('phoneHome', 0, [0, 0, 780]); phone.put('phonePlan', PLAN, [0, 0, 780]); phone.put('phoneRoom', PANEL, [0, 0, 780]);
s.ctx.at((t) => { const a = smooth(part(t, PANEL, 0.4)); panel.el.style.opacity = a.toFixed(3); win.el.style.opacity = (1 - a).toFixed(3); });
points(s, list, [
[0.7, 'app.home'],
[PLAN, 'app.plan'],
[PANEL, 'app.panel'],
]);
});
slide('energy', 'Energy', 9.6, (s) => {
const { win, list } = editor(s, 'energy.eyebrow', 'energy.title');
s.say(s.root, 'p', 'tk-note', 'energy.switch', 0.2);
const NOW = 2.6, YEAR = 5.0, ROLES = 7.4;
const flow = win.put('energyFlow', 0, pan([0, [560, 30, 1760]], [NOW, [580, 40, 1720]]));
flow.mark([800, 180, 1420, 200], 0.9, 1.75);           // grid, sun and battery
flow.mark([740, 812, 1560, 180], 1.75, NOW);          // the devices and everything else
const now = win.put('energyNow', NOW, pan([NOW, [560, 380, 1900]], [NOW + 1.2, [560, 471, 2240]], [YEAR, [560, 471, 2240]]));
now.mark([564, 1450, 2232, 360], NOW + 1.2, YEAR);    // what draws power now
const year = win.put('energyYear', YEAR, pan([YEAR, [540, 180, 2290]], [ROLES, [540, 230, 2200]]));
year.mark([600, 1075, 460, 104], YEAR + 1.1, ROLES);  // Show as a table, Save as CSV
const roles = win.put('energyRoles', ROLES, pan([ROLES, [1000, 150, 1850]], [9.6, [1040, 220, 1700]]));
roles.mark([1100, 420, 1672, 576], ROLES + 0.5, 99);   // grid meter, solar inverter, home battery: chosen
points(s, list, [
[0.7, 'energy.went'],
[NOW, 'energy.now'],
[YEAR, 'energy.year'],
[ROLES, 'energy.roles'],
]);
});
slide('family', 'Calendar and lists', 7.4, (s) => {
const { stage, list } = showcase(s, 'family.eyebrow', 'family.title');
const win = frame(s, stage, 'win', DUO.win, 1.6), phone = frame(s, stage, 'phone', DUO.phone, 780 / 1688);
const RULES = 2.4, LISTS = 4.4;
stage.style.height = `${win.height}px`;
if (TALL) list.classList.add('narrow');
s.show(win.el, 0.15); s.show(phone.el, 0.2);
win.put('calendar', 0, pan([0, [500, 250, 2380]], [LISTS, [560, 330, 2240]])).mark([1900, 1559, 297, 116], RULES, LISTS);
win.put('lists', LISTS, pan([LISTS, [520, 180, 1680]], [7.4, [540, 240, 1500]]));
phone.put('phoneCalendar', 0, [0, 0, 780]); phone.put('phoneLists', LISTS, [0, 0, 780]);
points(s, list, [
[0.7, 'family.calendar'],
[RULES, 'family.rules'],
[LISTS, 'family.lists'],
]);
});
slide('chat', 'Chat', 7.2, (s) => {
const { stage, list } = showcase(s, 'chat.eyebrow', 'chat.title');
const w = TALL ? 262 : 300, left = TALL ? 20 : 30, gap = TALL ? 40 : 44, LONG = 0.577, HOME = 3.0, ASKS = 4.7, DONE = 5.9;
const family = frame(s, stage, 'phone', [left, 0, w], LONG), home = frame(s, stage, 'phone', [left + w + gap, 0, w], LONG);
stage.style.height = `${family.height}px`;
s.show(family.el, 0.15);
family.put('chatFamily', 0, [0, 40, 780]);
const talk = home.put('chatHome', 0, [0, 40, 780]);
s.ctx.at((t) => { const a = outCubic(part(t, HOME, 0.35)); home.el.style.opacity = a.toFixed(3); home.el.style.transform = `translateY(${((1 - a) * 14).toFixed(2)}px)`; });
talk.mark([32, 867, 713, 278], ASKS, DONE);
talk.mark([32, 1153, 713, 184], DONE, 99);
points(s, list, [
[0.7, 'chat.people'],
[HOME, 'chat.home'],
[ASKS, 'chat.asks'],
]);
});
slide('kids', 'Kids view', 6.8, (s) => {
const { win, list } = editor(s, 'kids.eyebrow', 'kids.title');
const ROAD = 2.4, WEEK = 4.6;
win.put('kids', 0, pan([0, [520, 100, 2320]], [ROAD, [560, 130, 2240]]));
win.put('kids2', ROAD, pan([ROAD + 0.3, [520, 50, 2320]], [WEEK, [520, 340, 2320]]));
win.put('kids3', WEEK, pan([WEEK, [520, 150, 2320]], [6.8, [560, 180, 2240]]));
points(s, list, [
[0.7, 'kids.now'],
[ROAD, 'kids.road'],
[WEEK, 'kids.week'],
]);
});
slide('groups', 'Groups', 7.0, (s) => {
const { win, list } = editor(s, 'groups.eyebrow', 'groups.title');
const RIGHTS = 2.8, WHEN = 4.9;
win.put('groups', 0, pan([0.5, [520, 0, 2320]], [1.5, [540, 690, 1870]])).mark([598, 1270, 1780, 116], 1.7, RIGHTS);
const page = win.put('rights', RIGHTS, pan([RIGHTS + 0.5, [520, 60, 2320]], [RIGHTS + 1.3, [1700, 270, 1140]], [WHEN - 0.2, [1700, 270, 1140]], [WHEN + 0.5, [1670, 990, 1200]]));
page.mark([1782, 732, 980, 116], RIGHTS + 1.3, WHEN);
page.mark([1782, 1233, 980, 233], WHEN + 0.5, 99);
points(s, list, [
[0.7, 'groups.tree'],
[RIGHTS + 0.6, 'groups.rights'],
[WHEN, 'groups.chat'],
]);
});
slide('homes', 'Homes', 6.2, (s) => {
const { stage, list } = showcase(s, 'homes.eyebrow', 'homes.title');
const w = TALL ? 608 : 760, gap = TALL ? 12 : 14, cards = frame(s, stage, 'win', [0, 0, w], 3.5), dialog = frame(s, stage, 'win', [0, cards.height + gap, w], 3.0);
const SWITCH = 2.1;
stage.style.height = `${cards.height + gap + dialog.height}px`;
s.show(cards.el, 0.15);
cards.put('homes', 0, [540, 30, 2290]);
dialog.put('switcher', 0, pan([SWITCH, [470, 580, 1940]], [SWITCH + 1.4, [630, 630, 1620]]));
s.ctx.at((t) => { const a = outCubic(part(t, SWITCH, 0.35)); dialog.el.style.opacity = a.toFixed(3); dialog.el.style.transform = `translateY(${((1 - a) * 14).toFixed(2)}px)`; });
points(s, list, [
[0.7, 'homes.many'],
[SWITCH, 'homes.shared'],
[3.8, 'homes.links'],
]);
});
function networkMap(s, parent, times) {
const W = TALL ? 608 : 430, HT = TALL ? 190 : 360, cx = W / 2, cy = HT / 2, rx = TALL ? 255 : 165, ry = TALL ? 62 : 135, r = TALL ? 24 : 30;
const svg = S('svg', { viewBox: `0 0 ${W} ${HT}`, width: W, height: HT, class: 'tk-netmap', 'aria-hidden': 'true' }, parent), lines = G(svg), rings = G(svg);
let n = 0;
[[HUE.zigbee, 3], [HUE.zwave, 2], [HUE.thread, 2], [HUE.matter, 2]].forEach(([colour, count], kind) => {
for (let i = 0; i < count; i += 1, n += 1) {
const a = ((-170 + n * 40) * Math.PI) / 180, x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a), t0 = times[kind] + 0.1 + i * 0.14, turn = n;
const line = L(lines, cx, cy, x, y, colour, 2, { opacity: 0 }), dot = C(lines, 0, 0, 3.6, colour, { opacity: 0 }), g = G(rings);
C(g, 0, 0, r, colour, { 'fill-opacity': 0.13, stroke: colour, 'stroke-width': 2 });
for (let d = 0; d < 5; d += 1) C(g, Math.cos(d * 1.26 + turn) * r * 0.52, Math.sin(d * 1.26 + turn) * r * 0.52, r * 0.11, colour);
s.ctx.at((t) => {
const on = part(t, t0, 0.2), u = (((t - t0) * 0.55 + turn * 0.37) % 1 + 1) % 1;
g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${outBack(part(t, t0, 0.4)).toFixed(3)})`);
g.setAttribute('opacity', on.toFixed(3));
line.setAttribute('opacity', (0.5 * on).toFixed(3));
dot.setAttribute('cx', lerp(x, cx, u).toFixed(1)); dot.setAttribute('cy', lerp(y, cy, u).toFixed(1));
dot.setAttribute('opacity', (on * Math.sin(Math.PI * u)).toFixed(3));
});
}
});
const k = (TALL ? 48 : 60) / 32, app = G(svg, { transform: `translate(${cx - 16 * k} ${cy - 16 * k}) scale(${k})` });
app.innerHTML = '<rect width="32" height="32" rx="9" fill="#19764a"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z" fill="#ffffff"/>';
return svg;
}
slide('networks', 'Networks', 6.6, (s) => {
head(s, 'networks.eyebrow', 'networks.title');
const both = H('div', 'tk-net tk-body', s.root), left = H('div', '', both), rows = H('dl', 'tk-rows', left), times = [];
for (const [name, colour, text] of [
['Zigbee', HUE.zigbee, 'networks.zigbee'],
['Z-Wave', HUE.zwave, 'networks.multi'], ['Thread', HUE.thread, 'networks.multi'], ['Matter', HUE.matter, 'networks.multi'],
]) { s.add(rows, 'dt', '', name, 0.32).style.color = colour; times.push(s.now()); s.say(rows, 'dd', '', text, 0.04); }
s.show(networkMap(s, both, times), -1.2);
s.later(1.4);
const also = chips(s, ['Bluetooth', 'Wi-Fi', 'Ethernet', 'MQTT', 'networks.infrared'], 'networks.also', true, TALL ? s.root : left); also.classList.add('tk-body', 'near'); also.firstChild.classList.add('short');
});
slide('flow', 'Flow designer', 8.4, (s) => {
const { win, list } = editor(s, 'flow.eyebrow', 'flow.title');
const FLOW = 2.5, LARGE = 5.4;
win.put('rule', 0, [520, 40, 1900]).mark([564, 212, 692, 88], 1.0, FLOW + 0.9);
win.put('flow', FLOW, pan([FLOW + 0.9, [500, 40, 1900]], [FLOW + 2.0, [1230, 700, 1520]]));
win.put('evening', LARGE, pan([LARGE + 0.5, [1000, 714, 880]], [8.3, [1990, 714, 880]]));
points(s, list, [
[1.0, 'flow.views'],
[FLOW + 0.9, 'flow.graph'],
[LARGE, 'flow.kinds'],
]);
});
slide('try', 'Try it first', 7.0, (s) => {
const { win, list } = editor(s, 'try.eyebrow', 'try.title');
const T = [1.7, 3.0, 4.2, 5.4], shot = win.put('rule', 0, pan([0.6, [520, 40, 1900]], [1.6, [520, 600, 1500]]));
[[564, 1364, 492, 84], [1080, 1364, 268, 84], [1376, 1364, 340, 84], [1742, 1364, 234, 84]].forEach((box, i) => shot.mark(box, T[i], T[i + 1] || 9));
points(s, list, [
[T[0], 'try.now'],
[T[1], 'try.with'],
[T[2], 'try.past'],
[T[3], 'try.versions'],
]);
});
slide('runs', 'Runs', 5.0, (s) => {
const { win, list } = editor(s, 'runs.eyebrow', 'runs.title');
const shot = win.put('runs', 0, pan([0.7, [500, 0, 2340]], [1.7, [540, 150, 1400]]));
shot.mark([590, 332, 1056, 96], 1.9, 3.1);
shot.mark([590, 442, 810, 98], 3.1, 9);
points(s, list, [
[1.9, 'runs.trigger'],
[3.1, 'runs.steps'],
[4.0, 'runs.kept'],
]);
});
slide('architecture', 'Architecture', 9.0, (s) => {
s.root.classList.add('tk-built');
head(s, 'arch.eyebrow', 'arch.title');
const arch = H('div', 'tk-arch tk-body', s.root), box = (parent, cls, html, wait) => s.add(parent, 'div', cls, html, wait);
const who = H('div', 'tk-who', arch), wires = H('div', 'tk-wires', arch);
const WHO = [['arch.people', 'arch.webUi'], ['arch.app', 'arch.appLink'], ['arch.scripts', 'arch.api']];
const pair = (el, name, text) => { H('b', '', el, word(name)); H('span', '', el, word(text)); return el; };
const people = WHO.map(([name, face]) => pair(box(who, 'tk-box', '', 0.1), name, face));
for (let i = 0; i < WHO.length; i += 1) s.show(H('i', '', wires), i ? 0 : 0.1);
s.later(0.1);
const core = s.show(H('div', 'tk-core', arch), 0.1);
H('p', '', core, Film.t('arch.core'));
const parts = H('div', 'tk-parts', core), part6 = {};
for (const [key, name, text] of [
['faces', 'arch.faces', 'arch.facesText'], ['access', 'arch.access', 'arch.accessText'], ['rules', 'arch.automation', 'arch.automationText'],
['model', 'arch.model', 'arch.modelText'], ['memory', 'arch.memory', 'arch.memoryText'], ['host', 'arch.host', 'arch.hostText'],
]) part6[key] = pair(box(parts, 'tk-box', '', 0.1), name, text);
const link = s.show(H('div', 'tk-link', arch), 0.15);
H('span', '', link, Film.t(TALL ? 'arch.contract' : 'arch.down')); H('i', '', link); H('span', '', link, Film.t(TALL ? 'arch.socket' : 'arch.contract'));
const mods = H('div', 'tk-mods', arch), mod = {};
for (const [key, name, colour] of [['zigbee', 'Zigbee', HUE.zigbee], ['zwave', 'Z-Wave', HUE.zwave], ['matter', 'Matter', HUE.matter], ['thread', 'Thread', HUE.thread], ['bt', 'Bluetooth', ''], ['mqtt', 'MQTT', ''], ['net', 'arch.network', ''], ['own', 'arch.own', '']]) {
mod[key] = box(mods, key === 'own' ? 'tk-mod own' : 'tk-mod', '', 0.08);
mod[key].textContent = word(name);
if (colour) mod[key].style.color = colour;
}
const market = s.show(H('div', 'tk-market', arch), 0.12);
H('b', '', market, Film.t('arch.market')); H('span', '', market, Film.t('arch.devices')); H('span', '', market, Film.t('arch.recipes')); H('em', '', market, Film.t('arch.share'));
const DOWN = 4.6, UP = 6.7, notes = H('div', 'tk-arch-note', arch);
[[s.now() + 0.2, DOWN, 'arch.module'],
[DOWN, UP, 'arch.tap'],
[UP, 99, 'arch.answer'],
].forEach(([from, to, key]) => { const p = Film.say(H('p', '', notes), key); s.ctx.at((t) => { p.style.opacity = (smooth(part(t, from, 0.3)) * (1 - smooth(part(t, to - 0.25, 0.25)))).toFixed(3); }); });
const bump = (t, t0) => smooth(part(t, t0, 0.18)) * (1 - smooth(part(t, t0 + 0.5, 0.5)));
const lit = (el, ...at) => s.ctx.at((t) => { let g = 0; for (const t0 of at) g = Math.max(g, bump(t, t0)); el.style.setProperty('--g', g.toFixed(3)); });
const STEP = 0.3;
lit(people[0], DOWN, UP + 4 * STEP); lit(people[1], UP + 4 * STEP); lit(part6.faces, DOWN + STEP, UP + 3 * STEP); lit(part6.access, DOWN + 2 * STEP);
lit(part6.model, DOWN + 3 * STEP, UP + 2 * STEP); lit(part6.host, DOWN + 4 * STEP, UP + STEP); lit(mod.zigbee, DOWN + 5 * STEP, UP);
lit(part6.memory, UP + 3 * STEP); lit(part6.rules, UP + 3 * STEP);
});
slide('quantum', 'Post-quantum', 9.6, (s) => {
s.root.classList.add('tk-pq-slide');
head(s, 'quantum.eyebrow', 'quantum.title');
const both = H('div', 'tk-pq tk-body', s.root), links = H('div', 'tk-pq-links', both), seen = H('div', 'tk-pq-seen', both);
s.later(0.6);
s.say(links, 'p', 'tk-pq-h', 'quantum.links', 0.2);
const wire = (a, b, wait) => {
const row = s.show(H('div', 'tk-pq-row', links), wait), t0 = s.now() + 0.1;
H('span', 'tk-pq-end', row, Film.t(a));
const w = H('i', 'tk-pq-wire', row), line = H('u', '', w), kx = H('em', '', w);
H('span', 'c', kx, 'X25519'); kx.append(' + '); H('span', 'q', kx, 'ML-KEM-768');
H('span', 'tk-pq-end', row, Film.t(b));
s.ctx.at((t) => { line.style.transform = `scaleX(${outCubic(part(t, t0, 0.5)).toFixed(3)})`; kx.style.opacity = smooth(part(t, t0 + 0.3, 0.3)).toFixed(3); });
return row;
};
wire('quantum.home', 'quantum.relay', 0.15);
wire('quantum.home', 'quantum.account', 0.55);
const phone = wire('quantum.phone', 'quantum.home', 0.55);
s.later(1.0);
const inner = s.say(links, 'p', 'tk-pq-inner', 'quantum.inner', 0.2), ti = s.now();
s.ctx.at((t) => phone.style.setProperty('--g', (smooth(part(t, ti, 0.3)) * (1 - 0.6 * smooth(part(t, ti + 1.4, 0.5)))).toFixed(3)));
s.later(0.6);
s.say(seen, 'p', 'tk-pq-h', 'quantum.seen', 0.15);
const panel = s.show(H('div', 'tk-pq-panel', seen), 0.2);
s.later(-0.2);
const DASH = '<path d="M6.5 12h11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>';
for (const [name, safe] of [['quantum.mobile', true], ['quantum.tablet', true], ['platforms.laptop', false]]) {
const row = s.show(H('div', safe ? 'tk-pq-device' : 'tk-pq-device classical', panel), 0.45);
H('i', '', row).innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${safe ? Film.ICON.check : DASH}</svg>`;
H('b', '', row, Film.t(name)); H('span', '', row, Film.t(safe ? 'quantum.protected' : 'quantum.unprotected'));
}
const only = s.show(H('div', 'tk-pq-only', panel), 0.25), on = s.now() + 0.38;
H('b', '', only, Film.t('quantum.only'));
H('i', 'tk-pq-switch', only);
s.ctx.at((t) => only.style.setProperty('--on', smooth(part(t, on, 0.22)).toFixed(3)));
s.later(0.85);
const std = chips(s, ['FIPS 203'], 'quantum.standards', true);
std.classList.add('tk-pq-std');
s.say(s.root, 'p', 'tk-note', 'quantum.honest', 0.6);
});
slide('built', 'Engineering', 4.4, (s) => {
head(s, 'built.eyebrow', 'built.title');
stats(s, [[63, '', 'built.crates'], [4600, '', 'built.tests', 0, '\u200e~'], [15, '', 'built.contracts'], [295, '', 'built.paths']]).classList.add('four');
s.say(s.root, 'p', 'tk-note', 'built.counted', 0.2);
});
slide('close', 'Close', 5.4, (s) => {
head(s, 'HomeSM', 'close.title', true);
s.later(0.2);
chips(s, ['chip.openSource', 'chip.noCloud', 'chip.aiFriendly', 'chip.community', 'chip.pq']).classList.add('tk-body');
const end = H('div', 'tk-end', s.root);
s.later(0.25);
for (const text of ['home-sm.com', 'github.com/homesm']) s.show(H('span', '', end, text), 0.18);
}, true);
})();
return Film;
};
})();
