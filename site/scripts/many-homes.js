// The first page's "many homes, one app" (#unique): the hero's house at
// evening; then the camera rises over a neighbourhood where each home has a
// hub of its own (a holiday cabin by a lake, the parents' flat, an office, a
// building of 24 flats), and every hub links to one phone. From it you
// switch the office's lights off and the cabin's heating on, and each home
// answers. 30 seconds, again and again. One canvas, no library.
//
// The page fetches this script only when the section comes near the screen
// (site.js, data-load-script). The stage gives it its button
// [data-homes-motion], hidden until this script shows it, which pauses and
// plays, and every word it draws as an element [data-homes-tag], so each is
// the page's own and is translated with it. It draws only while the stage
// is on screen and the tab is shown, for every visitor. Without it, or in
// a browser it cannot run in, the stage keeps its still drawing.
'use strict';
(() => {
  const button = document.querySelector('[data-homes-motion]');
  const stage = button && button.closest('.homes-stage');
  if (!stage || stage.querySelector('canvas') || !window.ResizeObserver || !window.IntersectionObserver || !window.CanvasRenderingContext2D || !CanvasRenderingContext2D.prototype.roundRect) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'homes-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const TEXT = {};
  stage.querySelectorAll('[data-homes-tag]').forEach((el) => { TEXT[el.getAttribute('data-homes-tag')] = el.textContent.trim(); });
  const END = 30, NEAR = 0.12, REVEAL = 0.9, TAU = Math.PI * 2;
  const T_REF = 19;

  // ------------------------------------------------------------- helpers
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, u) => a + (b - a) * u;
  const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
  const ease = (t, t0, t1) => smooth((t - t0) / (t1 - t0));
  const span = (t, t0, t1, f = 0.4) => ease(t, t0, t0 + f) * (1 - ease(t, t1 - f, t1));
  const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const track = (keys, t) => {
    for (let i = 1; i < keys.length; i++) {
      if (t < keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
    }
    return keys[keys.length - 1][1];
  };
  const mod = (a, b) => ((a % b) + b) % b;

  // ------------------------------------------------------------- colours
  // Two looks, as in the hero: added light on the dark theme, ink on the
  // light one (paint). The house's layers first; the neighbourhood's own
  // after them, so it can be drawn on and taken away without the house.
  const C = {}, TONE = {}, LAYER_RGB = [];
  const LAYERS = ['grid', 'street', 'garden', 'outdoor', 'shell', 'roof', 'garage', 'tgrid', 'tstreet', 'tgarden', 'town', 'tdetail', 'water'];
  const TOWN0 = LAYERS.indexOf('tgrid');
  // The neighbourhood fades as the camera comes home, ready for the loop.
  const TOWN_FADE = [[0, 1], [26.4, 1], [29.2, 0]];
  const townFade = (t) => track(TOWN_FADE, t);
  const faded = (k) => TOWN_FADE.map(([a, b]) => [a, b * k]);
  const TRACKS = {
    grid: [[0, 1], [6, 1], [11, 0.55], [25, 0.55], [29, 1]],
    street: [[0, 1]],
    garden: [[0, 0.9], [6, 0.9], [11, 0.75], [25, 0.75], [29, 0.9]],
    outdoor: [[0, 1]],
    shell: [[0, 0.95]],
    roof: [[0, 0.95]],
    garage: [[0, 0.95]],
    tgrid: faded(0.75), tstreet: TOWN_FADE, tgarden: faded(0.85), town: faded(0.92), tdetail: faded(0.7), water: TOWN_FADE,
  };
  // text: the phone's words (warm, heat, dim); ink, line and fill: the
  // writing, the frame and the glass of the phone and the tags
  // a colour per layer, the neighbourhood's like the house's
  const layers = (grid, street, garden, outdoor, shell, detail, water) => [grid, street, garden, outdoor, shell, shell, shell, grid, street, garden, shell, detail, water];
  const DARK = {
    C: { warm: '255,190,110', signal: '96,255,176', heat: '255,118,82', water: '120,206,224' },
    tone: { signal: '96,255,176', warm: '255,196,120', heat: '255,140,100' },
    layer: layers('44,124,108', '72,160,140', '84,190,132', '160,236,220', '128,240,206', '104,220,192', '120,206,224'),
    text: { warm: '255,206,150', heat: '255,150,112', dim: '141,184,172' }, ink: '228,255,243', line: '128,240,206', fill: '3,14,13',
  };
  const LIGHT = {
    C: { warm: '236,140,32', signal: '16,150,88', heat: '214,84,44', water: '40,130,170' },
    tone: { signal: '16,150,88', warm: '196,104,16', heat: '196,76,40' },
    layer: layers('150,180,165', '110,150,132', '100,160,125', '40,120,85', '25,118,74', '45,128,95', '40,130,170'),
    text: { warm: '176,92,12', heat: '186,64,30', dim: '74,107,95' }, ink: '15,42,31', line: '25,118,74', fill: '255,255,255',
  };
  let MODE = 'lighter', HALO = 0.14, GAIN = 1, INK = DARK;
  const SPR = {};
  function paint(theme) {
    const p = theme === 'light' ? LIGHT : DARK, dark = p === DARK;
    Object.assign(C, p.C);
    Object.assign(TONE, p.tone);
    LAYER_RGB.splice(0, LAYER_RGB.length, ...p.layer);
    MODE = dark ? 'lighter' : 'source-over'; HALO = dark ? 0.14 : 0.03; GAIN = dark ? 1 : 0.85; INK = p;
    Object.assign(SPR, { warm: sprite(C.warm, dark), pool: sprite(C.warm, false), signal: sprite(C.signal, dark), heat: sprite(C.heat, false) });
  }

  // ----------------------------------------------- the scene, line by line
  const segs = [];
  let lay = 0, wgt = 1;
  const use = (name, w = 1) => { lay = LAYERS.indexOf(name); wgt = w; };
  const wt = (w) => { wgt = w; };
  const seg = (a, b) => { segs.push([a, b, lay, wgt]); };
  const poly = (pts, closed = false) => { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) seg(pts[i], pts[(i + 1) % pts.length]); };
  const rectY = (y, x0, x1, z0, z1) => poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true);
  const rectZ = (z, x0, x1, y0, y1) => poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], true);
  const rectX = (x, z0, z1, y0, y1) => poly([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], true);
  const box = (x0, y0, z0, x1, y1, z1) => {
    rectY(y0, x0, x1, z0, z1);
    rectY(y1, x0, x1, z0, z1);
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) seg([x, y0, z], [x, y1, z]);
  };
  const ring = (c, r, axis = 'y', n = 24, a0 = 0, a1 = TAU) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, u = Math.cos(a) * r, v = Math.sin(a) * r;
      pts.push(axis === 'y' ? [c[0] + u, c[1], c[2] + v] : axis === 'x' ? [c[0], c[1] + v, c[2] + u] : [c[0] + u, c[1] + v, c[2]]);
    }
    return pts;
  };
  const circle = (c, r, axis, n) => poly(ring(c, r, axis, n));

  // Openings, as in the draft. A window glows when the home behind it is lit;
  // `key` names what lights it.
  const WINDOWS = [];
  function openZ(z, dz, x0, x1, y0, y1, { room = '', bars = 0, layer = 'shell' } = {}) {
    use(layer); rectZ(z, x0, x1, y0, y1);
    use(layer, 0.5); rectZ(z + dz, x0, x1, y0, y1);
    for (const x of [x0, x1]) for (const y of [y0, y1]) seg([x, y, z], [x, y, z + dz]);
    use(layer, 0.4);
    for (let i = 1; i <= bars; i++) { const x = lerp(x0, x1, i / (bars + 1)); seg([x, y0, z + dz / 2], [x, y1, z + dz / 2]); }
    if (y0 > 0.1) { use(layer, 0.7); const s = z - Math.sign(dz) * 0.07; seg([x0 - 0.1, y0 - 0.04, s], [x1 + 0.1, y0 - 0.04, s]); }
    if (room) WINDOWS.push({ key: room, house: true, out: [0, -Math.sign(dz)], quad: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] });
  }
  function openX(x, dx, z0, z1, y0, y1, { room = '', bars = 0, layer = 'shell' } = {}) {
    use(layer); rectX(x, z0, z1, y0, y1);
    use(layer, 0.5); rectX(x + dx, z0, z1, y0, y1);
    for (const z of [z0, z1]) for (const y of [y0, y1]) seg([x, y, z], [x + dx, y, z]);
    use(layer, 0.4);
    for (let i = 1; i <= bars; i++) { const z = lerp(z0, z1, i / (bars + 1)); seg([x + dx / 2, y0, z], [x + dx / 2, y1, z]); }
    if (y0 > 0.1) { use(layer, 0.7); const s = x - Math.sign(dx) * 0.07; seg([s, y0 - 0.04, z0 - 0.1], [s, y0 - 0.04, z1 + 0.1]); }
    if (room) WINDOWS.push({ key: room, house: true, out: [-Math.sign(dx), 0], quad: [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]] });
  }
  // The lighter window of the other buildings: a frame, its bars and a sill,
  // in the current layer. `out` is the side the face looks to, +1 or -1.
  function winZ(z, out, x0, x1, y0, y1, key = '', bars = 1) {
    const w0 = wgt;
    rectZ(z, x0, x1, y0, y1);
    wt(w0 * 0.45);
    for (let i = 1; i <= bars; i++) { const x = lerp(x0, x1, i / (bars + 1)); seg([x, y0, z], [x, y1, z]); }
    if (y0 > 0.1) { wt(w0 * 0.7); seg([x0 - 0.1, y0 - 0.04, z + out * 0.08], [x1 + 0.1, y0 - 0.04, z + out * 0.08]); }
    wt(w0);
    if (key) WINDOWS.push({ key, out: [0, out], quad: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] });
  }
  function winX(x, out, z0, z1, y0, y1, key = '', bars = 1) {
    const w0 = wgt;
    rectX(x, z0, z1, y0, y1);
    wt(w0 * 0.45);
    for (let i = 1; i <= bars; i++) { const z = lerp(z0, z1, i / (bars + 1)); seg([x, y0, z], [x, y1, z]); }
    if (y0 > 0.1) { wt(w0 * 0.7); seg([x + out * 0.08, y0 - 0.04, z0 - 0.1], [x + out * 0.08, y0 - 0.04, z1 + 0.1]); }
    wt(w0);
    if (key) WINDOWS.push({ key, out: [out, 0], quad: [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]] });
  }

  // A tree: a trunk and a crown of rings, lighter in the neighbourhood.
  function tree(x, z, s, layer = 'tgarden') {
    use(layer); seg([x, 0, z], [x, 1.6 * s, z]);
    const cy = 2.7 * s, r = 1.25 * s;
    wt(0.7);
    circle([x, cy - 0.7 * r, z], 0.66 * r, 'y', 10); circle([x, cy, z], r, 'y', 12); circle([x, cy + 0.7 * r, z], 0.6 * r, 'y', 10);
    for (let k = 0; k < 2; k++) {
      const a = (k * Math.PI) / 2, pts = [];
      for (let i = 0; i <= 12; i++) { const b = (i / 12) * TAU; pts.push([x + Math.cos(b) * r * Math.cos(a), cy + Math.sin(b) * r, z + Math.cos(b) * r * Math.sin(a)]); }
      poly(pts);
    }
  }
  function pine(x, z, s) {
    use('tgarden'); seg([x, 0, z], [x, 1.0 * s, z]);
    wt(0.75);
    for (const [y0, r, y1] of [[0.9, 1.7, 3.6], [2.1, 1.3, 4.7], [3.2, 0.85, 5.7]]) {
      const pts = ring([x, y0 * s, z], r * s, 'y', 8);
      poly(pts);
      for (let i = 0; i < 8; i += 2) seg(pts[i], [x, y1 * s, z]);
    }
  }

  // ======================================================= the home's house
  // The hero's house, lighter: 12 by 9 metres, one floor, a gable roof, its
  // windows, its doors shut, its garden, a detached garage; no rooms inside,
  // only the hall's console with the hub.
  const WH = 3;
  use('shell'); rectY(0, -6, 6, -4.5, 4.5); rectY(WH, -6, 6, -4.5, 4.5);
  for (const [x, z] of [[-6, -4.5], [6, -4.5], [6, 4.5], [-6, 4.5]]) seg([x, 0, z], [x, WH, z]);
  use('shell', 0.5); rectY(0, -5.7, 5.7, -4.2, 4.2); rectY(WH, -5.7, 5.7, -4.2, 4.2);
  for (const [x, z] of [[-5.7, -4.2], [5.7, -4.2], [5.7, 4.2], [-5.7, 4.2]]) seg([x, 0, z], [x, WH, z]);
  openZ(4.5, -0.3, -5.0, -1.6, 0.8, 2.4, { room: 'living', bars: 2 });
  openZ(4.5, -0.3, 0.2, 1.3, 0, 2.1);
  openZ(4.5, -0.3, 1.5, 1.8, 0.25, 2.1, { room: 'hall' });
  openZ(4.5, -0.3, 2.9, 5.0, 0.9, 2.3, { room: 'bedroom', bars: 1 });
  openZ(-4.5, 0.3, -5.0, -2.8, 1.1, 2.2, { room: 'kitchen', bars: 1 });
  openZ(-4.5, 0.3, -2.3, -1.4, 0, 2.1);
  openZ(-4.5, 0.3, 0.1, 1.3, 1.0, 2.2, { room: 'hall', bars: 1 });
  openZ(-4.5, 0.3, 3.6, 4.6, 1.5, 2.2, { room: 'bath' });
  openX(-6, 0.3, 1.4, 3.2, 0.8, 2.4, { room: 'living', bars: 1 });
  openX(6, -0.3, 1.2, 3.1, 0.9, 2.3, { room: 'bedroom', bars: 1 });

  const EAVE = 3 - 0.5 * (3 / 4.5), RIDGE = 6, ROOFX = 6.45;
  use('roof');
  for (const d of [0, 0.2]) {
    seg([-ROOFX, EAVE + d, 5], [ROOFX, EAVE + d, 5]); seg([-ROOFX, EAVE + d, -5], [ROOFX, EAVE + d, -5]); seg([-ROOFX, RIDGE + d, 0], [ROOFX, RIDGE + d, 0]);
    for (const x of [-ROOFX, ROOFX]) poly([[x, EAVE + d, 5], [x, RIDGE + d, 0], [x, EAVE + d, -5]]);
  }
  for (const x of [-ROOFX, ROOFX]) { for (const z of [5, -5]) seg([x, EAVE, z], [x, EAVE + 0.2, z]); seg([x, RIDGE, 0], [x, RIDGE + 0.2, 0]); }
  use('roof', 0.28);
  for (let x = -6; x <= 6.01; x += 1) { seg([x, EAVE + 0.2, 5], [x, RIDGE + 0.2, 0]); seg([x, EAVE + 0.2, -5], [x, RIDGE + 0.2, 0]); }
  use('roof', 0.9); box(2.5, 4.45, -2.3, 3.2, 6.9, -1.6);
  use('shell', 0.85);
  for (const x of [-6, 6]) { poly([[x, WH, 4.5], [x, RIDGE - 0.02, 0], [x, WH, -4.5]]); circle([x, 4.35, 0], 0.42, 'x', 20); }
  use('shell', 0.9); box(-0.25, 2.45, 4.5, 1.75, 2.58, 5.6);
  use('shell', 0.6); for (const x of [-0.15, 1.65]) seg([x, 1.9, 4.5], [x, 2.45, 5.35]);
  use('shell', 0.8); box(-0.1, 0, 4.5, 1.6, 0.14, 5.25);
  // the front door, shut
  use('shell', 0.85); rectZ(4.24, 0.22, 1.28, 0.02, 2.07); seg([1.14, 1.0, 4.24], [1.14, 1.12, 4.24]);
  use('shell', 0.5); box(1.5, 0, -1.6, 1.88, 0.8, -0.4); box(1.55, 0.8, -1.12, 1.8, 0.86, -0.88);

  // The garage, detached, to the right, its door down.
  use('garage'); rectY(0, 8.5, 13, -1.5, 5); rectY(2.8, 8.5, 13, -1.5, 5);
  for (const [x, z] of [[8.5, -1.5], [13, -1.5], [13, 5], [8.5, 5]]) seg([x, 0, z], [x, 2.8, z]);
  use('garage', 0.5); rectY(0, 8.7, 12.8, -1.3, 4.8); rectY(2.8, 8.7, 12.8, -1.3, 4.8);
  for (const [x, z] of [[8.7, -1.3], [12.8, -1.3], [12.8, 4.8], [8.7, 4.8]]) seg([x, 0, z], [x, 2.8, z]);
  use('garage', 0.85); box(8.3, 2.8, -1.7, 13.2, 3.05, 5.25);
  openZ(5, -0.2, 9.1, 12.4, 0, 2.3, { layer: 'garage' });
  openX(8.5, 0.2, 3.0, 3.9, 0, 2.05, { layer: 'garage' });
  openX(13, -0.2, 0.5, 2.0, 1.2, 2.0, { room: 'garage', bars: 1, layer: 'garage' });
  use('garage', 0.45); for (const x of [9.15, 12.35]) seg([x, 2.36, 4.9], [x, 2.36, 2.4]);
  box(10.55, 2.5, 2.3, 10.95, 2.7, 2.7);
  use('garage', 0.8); for (const y of [0, 0.575, 1.15, 1.725, 2.3]) seg([9.15, y, 4.92], [12.35, y, 4.92]);
  for (const x of [9.15, 12.35]) seg([x, 0, 4.92], [x, 2.3, 4.92]);

  // Street, driveway, path, fence, garden.
  use('street'); seg([-40, 0, 14], [40, 0, 14]); seg([-40, 0, 20.5], [40, 0, 20.5]);
  use('street', 0.55); for (let x = -39; x < 40; x += 6) seg([x, 0, 17.25], [x + 3, 0, 17.25]);
  use('street', 0.8); seg([9.1, 0, 5], [9.1, 0, 14]); seg([12.4, 0, 5], [12.4, 0, 14]);
  use('street', 0.28); for (let z = 6; z < 14; z += 1) seg([9.1, 0, z], [12.4, 0, z]);
  use('street', 0.7); for (let z = 5.45; z < 13; z += 0.85) rectY(0.005, 0.25, 1.25, z, z + 0.5);
  use('garden', 0.8);
  for (const [a, b] of [[-14, -0.1], [1.6, 9.0], [12.5, 16]]) {
    for (const y of [0.45, 0.95]) seg([a, y, 13], [b, y, 13]);
    const n = Math.max(1, Math.round((b - a) / 1.6));
    for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n); seg([x, 0, 13], [x, 1.05, 13]); }
  }
  use('garden', 0.55); for (const y of [0.45, 0.95]) { seg([16, y, 13], [16, y, -12]); seg([16, y, -12], [-14, y, -12]); }
  box(-14, 0, -12, -13.4, 1.2, 13);
  for (const [x, z, k] of [[-10, -7, 1], [-11.2, 3.5, 1.15], [15, -6.5, 0.9], [-8.5, 10.4, 0.8], [5.5, -9, 1.1]]) tree(x, z, k, 'garden');
  use('outdoor');
  for (const [x, z] of [[-0.45, 7.2], [1.95, 9.6]]) { seg([x, 0, z], [x, 0.55, z]); box(x - 0.06, 0.55, z - 0.06, x + 0.06, 0.65, z + 0.06); }
  seg([-0.6, 0, 12.4], [-0.6, 0.95, 12.4]); box(-0.8, 0.95, 12.2, -0.4, 1.3, 12.6);
  use('outdoor', 0.6); rectZ(12.6, -0.75, -0.45, 1.15, 1.2);
  use('outdoor'); seg([12.9, 0, 12.5], [12.9, 0.65, 12.5]); box(12.84, 0.65, 12.44, 12.96, 0.78, 12.56);
  box(0.65, 2.25, 4.5, 0.85, 2.4, 4.62);

  // Street lamps: two by the house, the rest come with the neighbourhood.
  const LAMPS = [];
  function lamp(x, z, dir, layer) {
    use(layer, 0.85); seg([x, 0, z], [x, 4.8, z]); seg([x, 4.8, z], [x, 4.8, z + dir * 0.9]);
    wt(0.7); seg([x - 0.18, 4.62, z + dir * 0.9], [x + 0.18, 4.62, z + dir * 0.9]);
    LAMPS.push({ p: [x, 4.55, z + dir * 0.9], town: layer !== 'outdoor' });
  }
  lamp(-21, 13.6, 1, 'outdoor'); lamp(20, 13.6, 1, 'outdoor');

  // ======================================================= the neighbourhood
  // Each home of the app has a hub. The two neighbours with no hub are
  // scenery, with a lamp or two on.
  const G = {};
  const revealAt = (x, z) => 4.6 + Math.hypot(x - 3, z - 2) / 18;

  // Next door to the left: two floors under a hipped roof.
  G.nA = revealAt(-29, 0);
  use('town'); box(-34, 0, -4.5, -24, 5.8, 4.5);
  use('tdetail', 0.6); rectY(2.9, -34, -24, -4.5, 4.5);
  use('town');
  winZ(4.5, 1, -33, -31.4, 0.9, 2.2, 'nA'); winZ(4.5, 1, -26.6, -25, 0.9, 2.2);
  rectZ(4.5, -29.6, -28.4, 0, 2.2);
  winZ(4.5, 1, -33, -31.4, 3.7, 5.0); winZ(4.5, 1, -30, -28, 3.7, 5.0, 'nA'); winZ(4.5, 1, -26.6, -25, 3.7, 5.0);
  winX(-24, 1, -2.2, -0.4, 0.9, 2.2); winX(-24, 1, -2.2, -0.4, 3.7, 5.0);
  {
    const e = 5.8, r = 8.4, x0 = -34.5, x1 = -23.5, z0 = -5, z1 = 5, rx0 = -31, rx1 = -27;
    rectY(e, x0, x1, z0, z1); seg([rx0, r, 0], [rx1, r, 0]);
    for (const [x, z, rx] of [[x0, z0, rx0], [x0, z1, rx0], [x1, z0, rx1], [x1, z1, rx1]]) seg([x, e, z], [rx, r, 0]);
    use('town', 0.25);
    for (let x = -33; x <= -25; x += 1.6) { seg([x, e, z1], [clamp(x, rx0, rx1), r, 0]); seg([x, e, z0], [clamp(x, rx0, rx1), r, 0]); }
    use('town', 0.85); box(-27, 7.2, -1.6, -26.3, 9.2, -0.9);
  }
  use('tgarden', 0.6); for (const y of [0.5, 1.0]) seg([-40, y, 13], [-18, y, 13]);
  tree(-37.5, 8, 1.05); tree(-20.5, -6, 0.9);

  // Next door to the right: a block of six flats, three floors, a flat
  // roof. The parents' flat is on the first floor, on the left.
  G.parents = revealAt(33, 0);
  use('town'); box(26, 0, -5, 40, 9, 5); box(26, 9, -5, 40, 9.6, 5);
  use('tdetail', 0.55); rectY(3, 26, 40, -5, 5); rectY(6, 26, 40, -5, 5);
  use('tdetail', 0.5); seg([33, 0, 5], [33, 9, 5]);
  for (let f = 0; f < 3; f++) {
    const y = f * 3, L = f === 1 ? 'parents' : f === 2 ? 'pb' : '', R = f === 0 ? 'pb' : '';
    use('town');
    winZ(5, 1, 27, 28.8, y + 0.9, y + 2.3, L); winZ(5, 1, 29.8, 31.6, y + 0.9, y + 2.3, L);
    if (f) { winZ(5, 1, 34.4, 36.2, y + 0.9, y + 2.3, R); winZ(5, 1, 37.2, 39, y + 0.9, y + 2.3, R); }
    winX(26, -1, -2.4, -0.6, y + 0.9, y + 2.3, L); winX(40, 1, -2.4, -0.6, y + 0.9, y + 2.3, R);
    if (f) {
      // balconies on the two upper floors
      use('tdetail', 0.7);
      for (const [a, b] of [[27.4, 31.2], [34.8, 38.6]]) {
        rectY(y, a, b, 5, 6.2); seg([a, y + 1, 6.2], [b, y + 1, 6.2]); seg([a, y + 1, 5], [a, y + 1, 6.2]); seg([b, y + 1, 5], [b, y + 1, 6.2]);
        seg([a, y, 6.2], [a, y + 1, 6.2]); seg([b, y, 6.2], [b, y + 1, 6.2]);
      }
    }
  }
  use('town'); rectZ(5, 34.4, 36.2, 0.9, 2.3); rectZ(5, 37.2, 39, 0.9, 2.3);
  use('town', 0.9); rectZ(5, 32.3, 33.7, 0, 2.4); box(31.8, 2.5, 5, 34.2, 2.65, 6.2);
  use('tdetail', 0.6); box(28.6, 3.4, 0.2, 29.0, 3.5, 0.6);
  use('tstreet', 0.6); seg([32.3, 0, 6.2], [32.3, 0, 14]); seg([33.7, 0, 6.2], [33.7, 0, 14]);
  tree(23.5, 9.5, 0.85); tree(43.5, -2, 1.0);

  // Across the street, left: an office, one floor, a shop window.
  G.office = revealAt(-23, 30);
  use('town'); box(-30, 0, 26, -16, 4.2, 34); box(-30, 4.2, 26, -16, 4.8, 34);
  winZ(26, -1, -28.8, -20.4, 0.35, 3.0, 'office', 3);
  rectZ(26, -19.4, -17.8, 0, 2.5); wt(0.5); seg([-18.6, 0, 26], [-18.6, 2.5, 26]);
  use('town', 0.8); rectZ(25.9, -28.8, -17.4, 3.3, 3.9);
  use('town'); winX(-16, 1, 28, 32, 1.0, 2.6, 'office', 2);
  use('tdetail', 0.85); box(-26, 4.8, 29, -23.5, 5.8, 31.5);
  use('tdetail', 0.45); box(-28.4, 0, 28.4, -26.6, 0.75, 29.4); box(-24.4, 0, 28.4, -22.6, 0.75, 29.4); box(-22.2, 0.8, 30.8, -21.6, 0.9, 31.2);
  use('tstreet', 0.5); for (let x = -30; x <= -16; x += 3.5) seg([x, 0, 20.5], [x, 0, 24.5]);

  // Across the street, middle: a narrow house, its gable to the street.
  G.nB = revealAt(-2, 30);
  use('town'); box(-6, 0, 26, 2, 3.2, 34);
  {
    const e = 2.7, r = 7.4;
    for (const z of [26, 34]) poly([[-6, 3.2, z], [-2, r - 0.1, z], [2, 3.2, z]]);
    seg([-6.5, e, 25.5], [-6.5, e, 34.5]); seg([2.5, e, 25.5], [2.5, e, 34.5]); seg([-2, r, 25.5], [-2, r, 34.5]);
    for (const z of [25.5, 34.5]) poly([[-6.5, e, z], [-2, r, z], [2.5, e, z]]);
    use('town', 0.25); for (let z = 27; z < 34; z += 1.5) { seg([-6.5, e, z], [-2, r, z]); seg([2.5, e, z], [-2, r, z]); }
    use('town');
    winZ(26, -1, -5.2, -3.8, 0.9, 2.2, 'nB'); rectZ(26, -2.6, -1.4, 0, 2.2); winZ(26, -1, -0.4, 1.0, 0.9, 2.2);
    winZ(26, -1, -2.6, -1.4, 4.0, 5.4, 'nB');
    use('town', 0.85); box(0, 5.2, 31, 0.6, 7.6, 31.6);
  }
  tree(5, 37, 0.95);

  // Across the street, right of it: a newer house with a single slope.
  G.nC = revealAt(15, 30);
  use('town');
  {
    const hf = 6.2, hb = 3.6;
    poly([[10, 0, 26], [20, 0, 26], [20, 0, 34], [10, 0, 34]], true);
    for (const x of [10, 20]) { seg([x, 0, 26], [x, hf, 26]); seg([x, 0, 34], [x, hb, 34]); }
    seg([10, hf, 26], [20, hf, 26]); seg([10, hb, 34], [20, hb, 34]);
    for (const x of [10, 20]) seg([x, hf, 26], [x, hb, 34]);
    use('town', 0.8); for (const x of [9.7, 20.3]) seg([x, hf + 0.3, 25.6], [x, hb + 0.3, 34.4]);
    seg([9.7, hf + 0.3, 25.6], [20.3, hf + 0.3, 25.6]); seg([9.7, hb + 0.3, 34.4], [20.3, hb + 0.3, 34.4]);
    use('town');
    winZ(26, -1, 11, 15.4, 0.3, 2.7, 'nC', 2); rectZ(26, 16.4, 17.6, 0, 2.4);
    winZ(26, -1, 11, 19, 3.6, 5.4, '', 3);
  }
  tree(23, 37.5, 0.9);

  // Across the street, far right: a building of five floors, a lobby on the
  // ground floor and 24 flats above it, six on each floor.
  G.building = revealAt(55, 31);
  const BX0 = 42, BX1 = 68, BZ0 = 25, BZ1 = 37, FH = 3.1, FLATS = [];
  use('town'); box(BX0, 0, BZ0, BX1, 5 * FH, BZ1); box(BX0, 5 * FH, BZ0, BX1, 5 * FH + 0.7, BZ1);
  use('tdetail', 0.5); for (let f = 1; f < 5; f++) rectY(f * FH, BX0, BX1, BZ0, BZ1);
  use('tdetail', 0.35); for (let k = 1; k < 6; k++) { const x = BX0 + (k * (BX1 - BX0)) / 6; seg([x, FH, BZ0], [x, 5 * FH, BZ0]); }
  use('town');
  winZ(BZ0, -1, 52.4, 57.6, 0.2, 2.8, 'lobby', 3);
  for (const x of [43.4, 46.4, 61.6, 64.6]) winZ(BZ0, -1, x, x + 2, 1.2, 2.4);
  for (let f = 1; f <= 4; f++) {
    const y0 = f * FH;
    for (let k = 0; k < 6; k++) {
      const i = FLATS.length, x0 = BX0 + (k * (BX1 - BX0)) / 6, key = 'b' + i;
      use('town', 0.9);
      winZ(BZ0, -1, x0 + 0.55, x0 + 1.85, y0 + 0.85, y0 + 2.35, key); winZ(BZ0, -1, x0 + 2.45, x0 + 3.75, y0 + 0.85, y0 + 2.35, key);
      if (k === 0) { winX(BX0, -1, 28, 29.6, y0 + 0.85, y0 + 2.35, key); winX(BX0, -1, 32.4, 34, y0 + 0.85, y0 + 2.35, key); }
      FLATS.push({ c: [x0 + 2.15, y0 + 1.5, BZ0 + 0.4], key });
    }
  }
  use('town', 0.85); box(53, 5 * FH + 0.7, 30, 57, 5 * FH + 3.2, 34); seg([60, 5 * FH + 0.7, 33], [60, 5 * FH + 4.4, 33]);
  use('tdetail', 0.6); box(54.8, 0.9, 26.2, 55.2, 1.0, 26.6);
  use('tstreet', 0.5); for (let x = BX0; x <= BX1; x += 2.6) seg([x, 0, 20.5], [x, 0, 23.5]);
  // the flats light up one by one, in no particular order
  const ORDER24 = FLATS.map((_, i) => i).sort((a, b) => hash(a + 300) - hash(b + 300));
  ORDER24.forEach((i, r) => { FLATS[i].on = 9.6 + r * 0.19; });

  // A little apart: a holiday cabin by a lake.
  G.cabin = revealAt(-58, -18);
  const LAKE = { x: -76, z: -12, r: 10.5 };
  const lakeR = (a) => LAKE.r * (1 + 0.13 * Math.sin(2 * a + 1) + 0.08 * Math.sin(3 * a + 2.2));
  {
    use('water');
    const shore = [], inner = [];
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * TAU, r = lakeR(a);
      shore.push([LAKE.x + Math.cos(a) * r, 0, LAKE.z + Math.sin(a) * r]);
      inner.push([LAKE.x + Math.cos(a) * r * 0.8, 0, LAKE.z + Math.sin(a) * r * 0.8]);
    }
    poly(shore, true);
    wt(0.32); poly(inner, true);
    wt(0.22); for (const [dx, dz, l] of [[-3, -4, 4], [2, 3, 3], [-5, 2, 2.6], [3, -2, 2.2]]) seg([LAKE.x + dx, 0, LAKE.z + dz], [LAKE.x + dx + l, 0, LAKE.z + dz]);
  }
  {
    // the A-frame: its roof comes down to the ground, its gable is glass
    const x0 = -61.5, x1 = -54.5, xm = -58, zf = -14, zb = -22, rh = 6.4;
    use('town');
    rectY(0, x0, x1, zb, zf); seg([xm, rh, zf], [xm, rh, zb]);
    for (const z of [zf, zb]) poly([[x0, 0, z], [xm, rh, z], [x1, 0, z]]);
    use('town', 0.7); for (const z of [zf + 0.3, zb - 0.3]) poly([[x0 - 0.3, -0.01, z], [xm, rh + 0.35, z], [x1 + 0.3, -0.01, z]]);
    seg([xm, rh + 0.35, zf + 0.3], [xm, rh + 0.35, zb - 0.3]);
    use('town', 0.3); for (let s = 0.2; s < 0.95; s += 0.18) { for (const xe of [x0, x1]) seg([lerp(xe, xm, s), rh * s, zf], [lerp(xe, xm, s), rh * s, zb]); }
    use('town');
    const g = [[-60.3, 0.3, zf], [-55.7, 0.3, zf], [xm, 4.55, zf]];
    poly(g, true);
    wt(0.45); for (const x of [-59.15, xm, -56.85]) { const top = 4.55 - (Math.abs(x - xm) / 2.3) * 4.25; seg([x, 0.3, zf], [x, top, zf]); }
    seg([-59.7, 1.8, zf], [-56.3, 1.8, zf]);
    WINDOWS.push({ key: 'cabin', out: [0, 1], quad: [g[0], g[1], g[2], g[2]] });
    use('town', 0.8); rectY(0.5, -62.5, -53.5, zf, -11.4);
    for (const x of [-62.5, -53.5]) { seg([x, 0, -11.4], [x, 1.45, -11.4]); seg([x, 1.45, -11.4], [x, 1.45, zf]); }
    seg([-62.5, 1.45, -11.4], [-59, 1.45, -11.4]); seg([-57, 1.45, -11.4], [-53.5, 1.45, -11.4]);
    use('tdetail', 0.7); seg([-55.8, 3.8, -19], [-55.8, 7.0, -19]); box(-58.2, 0.85, -19.2, -57.8, 0.95, -18.8);
  }
  for (const [x, z, k] of [[-52, -24, 1.1], [-64, -26, 0.95], [-50.5, -14, 0.85], [-67, -21.5, 1.2], [-86, -2.5, 1.0], [-90, -16, 1.15], [-79, -26.5, 0.9], [-46, -9, 0.9]]) pine(x, z, k);

  // The street carries on both ways; more lamps along it.
  use('tstreet');
  for (const [a, b] of [[-56, -40], [40, 80]]) { seg([a, 0, 14], [b, 0, 14]); seg([a, 0, 20.5], [b, 0, 20.5]); }
  use('tstreet', 0.55); for (let x = -57; x < 80; x += 6) if (x < -40 || x >= 41) seg([x, 0, 17.25], [x + 3, 0, 17.25]);
  for (const x of [-45, 45, 70]) lamp(x, 13.6, 1, 'tstreet');
  for (const x of [-34, -9, 24, 48]) lamp(x, 20.9, -1, 'tstreet');
  tree(-44, 31, 1.1); tree(38, 41, 0.95); tree(74, 30, 1.0);

  // The ground: the draft's fine grid round the house, a wider one beyond.
  const FOOT = [[-6.3, -4.8, 6.3, 4.8], [8.3, -1.7, 13.2, 5.2], [-34.6, -5.2, -23.4, 5.2], [25.8, -5.2, 40.2, 6.4], [-30.2, 25.8, -15.8, 34.2],
    [-6.6, 25.4, 2.6, 34.6], [9.6, 25.4, 20.4, 34.6], [41.8, 23.8, 68.2, 37.2], [-62.8, -22.6, -53.2, -11.2]];
  const inLake = (x, z) => { const dx = x - LAKE.x, dz = z - LAKE.z; return Math.hypot(dx, dz) < lakeR(Math.atan2(dz, dx)) + 0.8; };
  const inFoot = (x, z) => FOOT.some(([a, b, c, d]) => x > a && x < c && z > b && z < d) || (z > 13.8 && z < 20.7 && x > -57 && x < 81) || inLake(x, z);
  // Each line of a grid weighs by where it lies, r from the house; none
  // where something stands.
  function ground(layer, i0, i1, j0, j1, step, sx, sz, weigh) {
    use(layer);
    for (let i = i0; i <= i1; i += step) {
      for (let j = j0; j < j1; j += step) {
        for (const [a, b] of [[[i, 0, j], [i, 0, j + step]], [[j * sx, 0, i * sz], [(j + step) * sx, 0, i * sz]]]) {
          const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
          if (inFoot(mx, mz)) continue;
          wgt = weigh(mx, mz, Math.hypot(mx - 3, mz - 2));
          if (wgt > 0.03) seg(a, b);
        }
      }
    }
  }
  ground('grid', -36, 36, -36, 36, 3, 1, 1, (x, z, r) => (r > 36 ? 0 : Math.pow(1 - r / 36, 1.5)));
  ground('tgrid', -108, 90, -72, 72, 9, 1.375, 0.73, (x, z, r) => {
    const e = Math.hypot((x + 8) / 100, (z - 6) / 62);
    return e > 1 || r < 30 ? 0 : 0.75 * Math.pow(1 - e, 0.9) * clamp((r - 30) / 8);
  });

  // Packed for drawing. The house is there from the start; the
  // neighbourhood is drawn on from the house outwards, each line from its
  // lower end.
  const N = segs.length;
  const PA = new Float32Array(N * 6), LA = new Uint8Array(N), WA = new Float32Array(N), RA = new Float32Array(N);
  segs.forEach(([a, b, l, w], i) => {
    if (a[1] > b[1]) [a, b] = [b, a];
    PA.set(a, i * 6); PA.set(b, i * 6 + 3); LA[i] = l; WA[i] = w;
    const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
    RA[i] = l < TOWN0 ? -1e4 : revealAt(mx, mz) + (a[1] / 16) * 0.9 + hash(i) * (LAYERS[l] === 'tgrid' ? 0.3 : 0.5);
  });

  // ------------------------------------------------------------ the homes
  // The house's hub on the console, and the lamps of its evening: where
  // each is, how bright, how far its light falls, and where (if not below).
  const HUB = [1.68, 0.9, -1.0];
  const LIGHTS = [[[0.5, 2.62, 0.8], 1, 2.4], [[-3.9, 2.62, 2.3], 1, 2.4], [[-5.35, 1.5, 3.85], 1, 1.8], [[-3.6, 2.62, -1.85], 0.85, 2.4], [[4.0, 2.62, 2.3], 0.5, 2.4],
    [[0.75, 2.3, 4.66], 1, 2.4, [0.75, 0.01, 5.7]], [[-0.45, 0.6, 7.2], 1, 1.3], [[1.95, 0.6, 9.6], 1, 1.3]];
  const ROOMS = { living: 1, hall: 1, kitchen: 0.85, bedroom: 0.5 };
  // Five homes in the app, each with its hub. The arcs rise to the phone in
  // the order of its list. A home's name and tag are the page's words.
  const GROW = 1.1;
  const HOMES = [
    { id: 'home', hub: HUB, top: [0.4, 6.4, 0], reach: 11, tc: 12.9, dur: 0.9, rt: -1e4 },
    { id: 'cabin', hub: [-58, 0.9, -19], top: [-58, 6.8, -16], reach: 8, tc: 13.6, dur: 1.4, rt: G.cabin },
    { id: 'parents', hub: [28.8, 3.9, 0.4], top: [29.4, 9.8, 2], reach: 7, tc: 14.3, dur: 1.0, rt: G.parents },
    { id: 'office', hub: [-22.2, 1.0, 31], top: [-23, 4.9, 28], reach: 8, tc: 15.0, dur: 1.1, rt: G.office },
    { id: 'building', hub: [55, 1.0, 26.4], top: [55, 16.3, 27], reach: 10, tc: 15.7, dur: 1.2, rt: G.building },
  ];
  HOMES.forEach((h, i) => { h.i = i; h.phase = [0, 0.9, 1.7, 0.4, 1.3][i]; h.row = h.tc + GROW; h.name = TEXT[h.id] || ''; h.tag = TEXT[h.id + 'Tag'] || h.name; });
  const HM = Object.fromEntries(HOMES.map((h) => [h.id, h]));

  // Messages on the arcs: reports go up to the phone, commands come down.
  // Two you send yourself: the office lights off, the cabin's heating on.
  // Each home answers, and only then the phone shows the new state.
  const E = {};
  const MSG = [];
  const msg = (id, isUp, t0, own = false) => { const h = HM[id]; MSG.push({ h: h.i, up: isUp, t0, t1: t0 + h.dur, own }); return t0 + h.dur; };
  E.officeTap = 17.6;
  E.officeOff = msg('office', false, E.officeTap, true);
  E.officeShown = msg('office', true, E.officeOff + 0.25);
  E.cabinTap = 19.6;
  E.cabinHeat = msg('cabin', false, E.cabinTap, true);
  E.cabinShown = msg('cabin', true, E.cabinHeat + 0.3);
  const BUSY = { office: [E.officeTap - 0.7, E.officeShown + 0.3], cabin: [E.cabinTap - 0.7, E.cabinShown + 0.3] };
  HOMES.forEach((h, i) => {
    let t = h.row + 0.25, k = 0;
    while (t + h.dur < 24.3) {
      const b = BUSY[h.id], isUp = k === 0 || b || hash(i * 17 + k) > 0.42;
      if (!b || t + h.dur < b[0] || t > b[1]) msg(h.id, isUp, t);
      t += 1.3 + hash(i * 31 + k * 7) * 1.5;
      k++;
    }
  });
  const RETRACT = (h) => 24.5 + h.i * 0.08;


  // what the phone shows of each home: the key of its word, and its colour
  const STATE = {
    home: () => ['evening', 'warm'],
    cabin: (t) => (t < E.cabinShown ? ['cold', 'dim'] : ['heating', 'heat']),
    parents: () => ['warm', 'dim'],
    office: (t) => (t < E.officeShown ? ['lightsOn', 'warm'] : ['lightsOff', 'dim']),
    building: () => ['flats', 'dim'],
  };

  // --------------------------------------------------------------- camera
  // Keys: time, eye, target, field of view. A Catmull-Rom curve through
  // them, closed into a loop: the last key is the first, one loop later.
  // A wide screen sees the street from the front; a tall one from the
  // east, so the homes lie one behind the other.
  const CAM_WIDE = [
    [0, 12.5, 4.6, 19.2, 2.2, 1.0, 0.6, 50],
    [3.8, 9.5, 5.6, 21, 1.8, 1.2, 0.3, 50],
    [8.2, 5, 24, 58, -1, 5, 2, 50],
    [12.6, 0, 62, 125, 0, 11, 2, 48],
    [19, -5, 66, 129, -1, 12, 0, 48],
    [24.4, -10, 63, 123, -2, 11, 0, 48],
    [27.5, 6, 16, 40, 1, 2.5, 1, 50],
    [30, 12.5, 4.6, 19.2, 2.2, 1.0, 0.6, 50],
  ];
  const CAM_TALL = [
    [0, 9.5, 8, 20.5, 1.6, -2.4, 0.6, 50],
    [3.8, 7.5, 9, 22.5, 1.3, -2.2, 0.3, 50],
    [8.2, 30, 40, 52, -3, 4, 5, 50],
    [12.6, 66, 107, 50, -7, 16, 7, 50],
    [19, 67, 111, 45, -8, 17, 6, 50],
    [24.4, 63, 107, 49, -8, 16, 7, 50],
    [27.5, 24, 22, 40, 1, 0, 1, 50],
    [30, 9.5, 8, 20.5, 1.6, -2.4, 0.6, 50],
  ];
  let CAM = CAM_WIDE;
  function camAt(t) {
    const K = CAM, n = K.length;
    t = mod(t, END);
    let i = 0;
    while (i < n - 2 && t > K[i + 1][0]) i++;
    const k1 = K[i], k2 = K[i + 1];
    const k0 = i > 0 ? K[i - 1] : K[n - 2].map((v, j) => (j ? v : v - END));
    const k3 = i + 2 < n ? K[i + 2] : K[1].map((v, j) => (j ? v : v + END));
    const t0 = k0[0], t1 = k1[0], t2 = k2[0], t3 = k3[0], out = [];
    for (let j = 1; j < 8; j++) {
      const a1 = ((t1 - t) * k0[j] + (t - t0) * k1[j]) / (t1 - t0);
      const a2 = ((t2 - t) * k1[j] + (t - t1) * k2[j]) / (t2 - t1);
      const a3 = ((t3 - t) * k2[j] + (t - t2) * k3[j]) / (t3 - t2);
      const b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0);
      const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
      out.push(((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1));
    }
    return out;
  }
  // A tall screen sees less to the sides: the wide shots step back for it.
  let NARROW = 1;
  function frameCam(c) {
    const fl = Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]), k = lerp(1, NARROW, clamp((fl - 14) / 50));
    return [c[3] + (c[0] - c[3]) * k, c[4] + (c[1] - c[4]) * k, c[5] + (c[2] - c[5]) * k, c[3], c[4], c[5], c[6]];
  }

  // ---------------------------------------------------------- projection
  let W = 0, H = 0, DPR = 1, CX = 0, CY = 0, F = 1, FOG = 50, FL = 1, MX = 1;
  let EX = 0, EY = 0, EZ = 0, RX = 1, RZ = 0, UX = 0, UY = 1, UZ = 0, FX = 0, FY = 0, FZ = 1;
  function setCamera(c) {
    EX = c[0]; EY = c[1]; EZ = c[2];
    let fx = c[3] - EX, fy = c[4] - EY, fz = c[5] - EZ;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    FX = fx; FY = fy; FZ = fz; RX = rx; RZ = rz;
    UX = -rz * fy; UY = rz * fx - rx * fz; UZ = rx * fy;
    F = Math.min(H, W * 0.8) / 2 / Math.tan((c[6] * Math.PI) / 360);
    FL = fl;
    FOG = fl * 2 + 14;
  }
  const cam = (p) => { const dx = p[0] - EX, dy = p[1] - EY, dz = p[2] - EZ; return [dx * RX + dz * RZ, dx * UX + dy * UY + dz * UZ, dx * FX + dy * FY + dz * FZ]; };
  const P = (p) => { const c = cam(p); if (c[2] < NEAR) return null; const s = F / c[2]; return [CX + MX * c[0] * s, CY - c[1] * s, c[2]]; };
  const fogAt = (p) => { const z = cam(p)[2]; return z < NEAR ? 0 : clamp(1.2 - z / FOG) * clamp((z - 0.15) / 0.6); };
  const clip = (p, q) => { const u = (NEAR - p[2]) / (q[2] - p[2]); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, NEAR]; };
  function pathSeg(a, b) {
    let p = cam(a), q = cam(b);
    if (p[2] < NEAR && q[2] < NEAR) return;
    if (p[2] < NEAR) p = clip(p, q);
    else if (q[2] < NEAR) q = clip(q, p);
    ctx.moveTo(CX + (MX * p[0] * F) / p[2], CY - (p[1] * F) / p[2]);
    ctx.lineTo(CX + (MX * q[0] * F) / q[2], CY - (q[1] * F) / q[2]);
  }
  function strokeNow(rgb, alpha, width = 1, glow = true) {
    if (alpha <= 0.004) return;
    if (glow) { ctx.lineWidth = width * 3.5; ctx.strokeStyle = `rgba(${rgb},${alpha * HALO * 1.3})`; ctx.stroke(); }
    ctx.lineWidth = width; ctx.strokeStyle = `rgba(${rgb},${alpha})`; ctx.stroke();
  }
  function stroke3(pts, rgb, alpha, { closed = false, width = 1, glow = true } = {}) {
    if (alpha <= 0.004) return;
    ctx.beginPath();
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) pathSeg(pts[i], pts[(i + 1) % pts.length]);
    strokeNow(rgb, alpha, width, glow);
  }

  // Soft lights: a sprite per colour, drawn added onto the lines.
  function sprite(rgb, core) {
    const s = document.createElement('canvas');
    s.width = s.height = 128;
    const g = s.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (core) { r.addColorStop(0, 'rgba(255,255,245,1)'); r.addColorStop(0.08, `rgba(${rgb},0.9)`); r.addColorStop(0.3, `rgba(${rgb},0.28)`); }
    else { r.addColorStop(0, `rgba(${rgb},0.55)`); r.addColorStop(0.45, `rgba(${rgb},0.2)`); }
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    return s;
  }
  function glow(p, size, spr, alpha, minPx = 0) {
    if (alpha <= 0.004) return;
    const q = P(p);
    if (!q) return;
    const r = Math.min(H * 0.7, Math.max(minPx, (size * F) / q[2]));
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(spr, q[0] - r, q[1] - r, 2 * r, 2 * r);
    ctx.globalAlpha = 1;
  }
  // A light on the floor: the sprite laid flat, stretched by u and v.
  function pool(c, u, v, spr, alpha) {
    if (alpha <= 0.004) return;
    const q0 = P(c), q1 = P([c[0] + u[0], c[1] + u[1], c[2] + u[2]]), q2 = P([c[0] + v[0], c[1] + v[1], c[2] + v[2]]);
    if (!q0 || !q1 || !q2) return;
    const near = clamp((q0[2] - Math.hypot(...u) * 0.6 - 0.2) / 1.2);
    if (near <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha * near);
    ctx.setTransform(DPR * (q1[0] - q0[0]), DPR * (q1[1] - q0[1]), DPR * (q2[0] - q0[0]), DPR * (q2[1] - q0[1]), DPR * q0[0], DPR * q0[1]);
    ctx.drawImage(spr, -1, -1, 2, 2);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
  }
  function ring2d(p, r, alpha, rgb = C.signal) {
    if (alpha <= 0.004) return;
    const q = P(p);
    if (!q) return;
    ctx.beginPath();
    ctx.arc(q[0], q[1], r, 0, TAU);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = `rgba(${rgb},${alpha})`;
    ctx.stroke();
  }

  // ------------------------------------------------------- static lines
  // Every line is projected, faded with distance, and sorted by layer and
  // brightness into a few buckets, one path each: a wide faint stroke for
  // the glow, a thin one for the line.
  const SX = new Float32Array(N * 4), KEY = new Int16Array(N), ORDER = new Int32Array(N);
  const NB = 12, NK = LAYERS.length * NB, START = new Int32Array(NK + 1), FILL = new Int32Array(NK);
  const SPK = new Float32Array(N * 3);
  let sparks = 0;
  function drawStatic(t, LAL) {
    START.fill(0);
    sparks = 0;
    for (let i = 0; i < N; i++) {
      KEY[i] = -1;
      let al = LAL[LA[i]] * WA[i];
      if (al < 0.01) continue;
      const f = (t - RA[i]) / REVEAL;
      if (f <= 0) continue;
      const o = i * 6, ax = PA[o], ay = PA[o + 1], az = PA[o + 2];
      let bx = PA[o + 3], by = PA[o + 4], bz = PA[o + 5];
      if (f < 1) { bx = ax + (bx - ax) * f; by = ay + (by - ay) * f; bz = az + (bz - az) * f; }
      let dx = ax - EX, dy = ay - EY, dz = az - EZ;
      let x1 = dx * RX + dz * RZ, y1 = dx * UX + dy * UY + dz * UZ, z1 = dx * FX + dy * FY + dz * FZ;
      dx = bx - EX; dy = by - EY; dz = bz - EZ;
      let x2 = dx * RX + dz * RZ, y2 = dx * UX + dy * UY + dz * UZ, z2 = dx * FX + dy * FY + dz * FZ;
      if (z1 < NEAR && z2 < NEAR) continue;
      if (z1 < NEAR) { const k = (NEAR - z1) / (z2 - z1); x1 += (x2 - x1) * k; y1 += (y2 - y1) * k; z1 = NEAR; }
      else if (z2 < NEAR) { const k = (NEAR - z2) / (z1 - z2); x2 += (x1 - x2) * k; y2 += (y1 - y2) * k; z2 = NEAR; }
      al *= clamp(1.2 - (z1 + z2) / 2 / FOG);
      if (al < 0.01) continue;
      const s1 = F / z1, s2 = F / z2, q = i * 4;
      SX[q] = CX + MX * x1 * s1; SX[q + 1] = CY - y1 * s1; SX[q + 2] = CX + MX * x2 * s2; SX[q + 3] = CY - y2 * s2;
      const k = LA[i] * NB + Math.min(NB - 1, (al * NB) | 0);
      KEY[i] = k;
      START[k + 1]++;
      if (f < 1) { SPK[sparks * 3] = SX[q + 2]; SPK[sparks * 3 + 1] = SX[q + 3]; SPK[sparks * 3 + 2] = al * (1 - f); sparks++; }
    }
    for (let k = 0; k < NK; k++) START[k + 1] += START[k];
    FILL.set(START.subarray(0, NK));
    for (let i = 0; i < N; i++) if (KEY[i] >= 0) ORDER[FILL[KEY[i]]++] = i;
    // Butt ends cost less to stroke than round ones and look the same on
    // lines this thin; the faint lines' glow would barely show, so they go
    // without. Together that halves the time of a frame.
    ctx.lineCap = 'butt';
    for (let k = 0; k < NK; k++) {
      const a = START[k], b = START[k + 1];
      if (a === b) continue;
      const rgb = LAYER_RGB[(k / NB) | 0], al = ((k % NB) + 0.5) / NB;
      ctx.beginPath();
      for (let j = a; j < b; j++) { const q = ORDER[j] * 4; ctx.moveTo(SX[q], SX[q + 1]); ctx.lineTo(SX[q + 2], SX[q + 3]); }
      if (al > 0.4) { ctx.lineWidth = 3.5; ctx.strokeStyle = `rgba(${rgb},${(al * HALO).toFixed(3)})`; ctx.stroke(); }
      ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${rgb},${al.toFixed(3)})`; ctx.stroke();
    }
    ctx.lineCap = 'round';
    // the drawing tip of each line being built
    for (let i = 0; i < sparks; i++) {
      const a = SPK[i * 3 + 2];
      if (a < 0.05) continue;
      ctx.globalAlpha = Math.min(1, a * 1.4);
      ctx.drawImage(SPR.signal, SPK[i * 3] - 5, SPK[i * 3 + 1] - 5, 10, 10);
    }
    ctx.globalAlpha = 1;
  }


  // ---------------------------------------------------------- the lights
  const vis = (rt, t) => ease(t, rt + 1.0, rt + 2.0) * townFade(t);
  function levels(t) {
    const L = { ...ROOMS };
    L.nA = 0.5 * vis(G.nA, t); L.nB = 0.45 * vis(G.nB, t); L.nC = 0.5 * vis(G.nC, t);
    L.parents = vis(G.parents, t); L.pb = 0.35 * vis(G.parents, t);
    L.office = vis(G.office, t) * (1 - ease(t, E.officeOff, E.officeOff + 0.6));
    L.lobby = 0.7 * vis(G.building, t);
    for (const fl of FLATS) L[fl.key] = ease(t, fl.on, fl.on + 0.35) * townFade(t);
    L.cabin = 0.8 * ease(t, E.cabinHeat, E.cabinHeat + 1.4) * townFade(t);
    return L;
  }
  function drawWindows(L) {
    for (const w of WINDOWS) {
      const lv0 = L[w.key] || 0;
      if (lv0 < 0.01) continue;
      // a lit window glows to the outside only
      const c = w.quad[0], outside = (EX - c[0]) * w.out[0] + (EZ - c[2]) * w.out[1];
      if (outside <= 0.05) continue;
      const q = w.quad.map(P);
      if (q.some((v) => !v)) continue;
      ctx.beginPath();
      q.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
      ctx.closePath();
      ctx.fillStyle = `rgba(${w.key === 'cabin' ? C.heat : C.warm},${(w.house ? 0.22 : 0.4) * lv0 * clamp(outside / 1.5) * fogAt(c)})`;
      ctx.fill();
    }
  }
  function drawLights(t, L) {
    for (const [p, lv, R, c = [p[0], 0.01, p[2]]] of LIGHTS) {
      pool(c, [R, 0, 0], [0, 0, R], SPR.pool, 0.55 * lv * fogAt(c));
      glow(p, R < 1.5 ? 0.45 : 0.75, SPR.warm, 0.95 * lv * fogAt(p), 2);
    }
    for (const l of LAMPS) {
      const a = l.town ? ease(t, revealAt(l.p[0], l.p[2]) + 1.2, revealAt(l.p[0], l.p[2]) + 2.0) * townFade(t) : 1;
      if (a <= 0.01) continue;
      const f = fogAt(l.p) * a;
      pool([l.p[0], 0.01, l.p[2]], [3.2, 0, 0], [0, 0, 3.2], SPR.pool, 0.32 * f);
      glow(l.p, 0.5, SPR.warm, 0.8 * f, 2);
    }
    // the other homes' rooms, as soft light behind their windows
    for (const fl of FLATS) { const lv = L[fl.key]; if (lv > 0.01) glow(fl.c, 2.3, SPR.pool, 0.85 * lv * fogAt(fl.c), 2); }
    if (L.parents > 0.01) glow([29.3, 4.6, 4.2], 3.2, SPR.pool, 0.7 * L.parents, 2);
    if (L.office > 0.01) { glow([-24.6, 1.8, 26.6], 4.6, SPR.pool, 0.8 * L.office, 2); pool([-24.6, 0.02, 24], [4.5, 0, 0], [0, 0, 2.2], SPR.pool, 0.35 * L.office); }
    if (L.lobby > 0.01) glow([55, 1.6, 25.6], 2.6, SPR.pool, 0.55 * L.lobby, 1.5);
    for (const [key, p, s] of [['nA', [-29, 4.3, 4.2], 1.6], ['nB', [-2, 2.8, 26.4], 1.6], ['nC', [13.2, 1.6, 26.4], 2.4]]) if (L[key] > 0.01) glow(p, s, SPR.pool, 0.6 * L[key], 1.5);
    if (L.cabin > 0.01) {
      // warmth spreads through the cabin and shimmers up inside it
      const f = fogAt([-58, 1, -18]);
      pool([-58, 0.03, -18], [3.4, 0, 0], [0, 0, 4], SPR.heat, 0.55 * L.cabin * f);
      glow([-58, 1.8, -15], 2.6, SPR.heat, 0.5 * L.cabin * f, 2);
      for (let k = 0; k < 4; k++) {
        const x = -59.8 + k * 1.2, pts = [];
        for (let y = 0.6; y < 3.6; y += 0.15) pts.push([x + Math.sin(y * 3 - t * 3.2 + k) * 0.12, y, -16.5]);
        stroke3(pts, C.heat, 0.3 * L.cabin * f, { glow: false });
      }
    }
  }
  // --------------------------------------------------------------- hubs
  const hubVis = (h, t) => (h.id === 'home' ? 1 : ease(t, h.rt + 1.3, h.rt + 2.0) * townFade(t));
  function drawHubs(t) {
    for (const h of HOMES) {
      const a = hubVis(h, t);
      if (a <= 0.01) continue;
      const p = h.hub, f = Math.max(0.4, fogAt(p)) * a, beat = mod(t - h.phase, 2.5);
      const kick = Math.exp(-beat * 3);
      glow(p, (h.id === 'home' ? 0.5 : 0.9) * (1 + 0.5 * kick), SPR.signal, (0.75 + 0.25 * kick) * f, 4 + 3 * kick);
      // each beat, the hub's call spreads round it
      for (let j = 0; j < 2; j++) {
        const k = (beat - j * 0.4) / 1.8;
        if (k > 0 && k < 1) stroke3(ring(p, 0.3 + k * h.reach, 'y', 40), C.signal, (1 - k) * 0.5 * f, { width: 1.2 });
      }
    }
    // the building's hub reaches each flat as it joins
    const bh = HM.building.hub;
    for (const fl of FLATS) {
      const k = (t - (fl.on - 0.45)) / 0.45;
      if (k <= 0 || k > 1.6) continue;
      if (k < 1) {
        const head = mix3(bh, fl.c, smooth(k)), tail = mix3(bh, fl.c, smooth(Math.max(0, k - 0.3))), f = fogAt(head);
        stroke3([tail, head], C.signal, 0.7 * f, { width: 1.4 });
        glow(head, 0.5, SPR.signal, 0.9 * f, 2);
      } else ring2d(fl.c, 3 + (k - 1) * 22, (1.6 - k) * 1.2 * fogAt(fl.c));
    }
  }

  // ---------------------------------------------------------- the phone
  // It floats over the neighbourhood. Its place is worked out from the
  // camera at the middle of the story, so there it sits at the top of the
  // screen; it moves with the scene the rest of the time.
  const PH = { c: [0, 0, 0], h: 1, w: 0.5, att: [] };
  // Where the arcs come in, from the leftmost home on screen to the
  // rightmost: across, down (as a share of the phone's size), and how far up
  // the arc climbs before it turns towards the phone.
  const ATTACH = [[-0.48, -0.1, 1], [-0.2, 0.48, 0.6], [0.06, 0.48, 0.6], [0.48, 0.22, 1], [0.48, -0.12, 1]];
  function placePhone() {
    setCamera(frameCam(camAt(T_REF)));
    const h = Math.min(320, H * (CAM === CAM_TALL ? 0.5 : 0.44), W * 0.62), w = h * 0.54, top = Math.max(14, H * 0.07), sy = top + h / 2, z = FL * 0.85;
    const cy = ((CY - sy) * z) / F;
    PH.c = [EX + cy * UX + z * FX, EY + cy * UY + z * FY, EZ + cy * UZ + z * FZ];
    PH.h = (h * z) / F; PH.w = (w * z) / F;
    const xs = HOMES.map((hm, i) => [(P(hm.hub) || [0])[0], i]).sort((a, b) => a[0] - b[0]);
    xs.forEach(([, i], r) => { PH.att[i] = ATTACH[r]; });
  }
  const phoneAt = (t) => [PH.c[0], PH.c[1] + Math.sin(t * 1.3) * PH.h * 0.012, PH.c[2]];
  function phoneEnd(i, t) {
    const c = phoneAt(t), dx = MX * PH.att[i][0] * PH.w, dy = -PH.att[i][1] * PH.h;
    return [c[0] + RX * dx + UX * dy, c[1] + UY * dy, c[2] + RZ * dx + UZ * dy];
  }
  const phoneShown = (t) => ease(t, 11.3, 11.9) * (1 - ease(t, 25.0, 25.9));

  const bez = (p0, c, p1, u) => { const v = 1 - u, a = v * v, b = 2 * v * u, d = u * u; return [a * p0[0] + b * c[0] + d * p1[0], a * p0[1] + b * c[1] + d * p1[1], a * p0[2] + b * c[2] + d * p1[2]]; };
  const arcPts = (p0, c, p1, u0, u1, n) => { const pts = []; for (let k = 0; k <= n; k++) pts.push(bez(p0, c, p1, lerp(u0, u1, k / n))); return pts; };
  function drawArcs(t) {
    if (phoneShown(t) <= 0) return;
    for (const h of HOMES) {
      const grow = smooth((t - h.tc) / GROW) * (1 - smooth((t - RETRACT(h)) / 0.8));
      if (grow <= 0.002) continue;
      const p0 = h.hub, p1 = phoneEnd(h.i, t), c = [p0[0], lerp(p0[1], p1[1], PH.att[h.i][2]), p0[2]];
      stroke3(arcPts(p0, c, p1, 0, grow, 32), C.signal, 0.5, { width: 1.1 });
      if (t < h.tc + GROW) glow(bez(p0, c, p1, grow), 1.2, SPR.signal, 0.95, 5);
      for (const m of MSG) {
        if (m.h !== h.i || t < m.t0 || t > m.t1 + 0.7) continue;
        const k = (t - m.t0) / (m.t1 - m.t0);
        if (k >= 1) { if (!m.up) ring2d(p0, 6 + (k - 1) * 50, (1 - (k - 1) / 0.6) * 0.9); continue; }
        const u = m.up ? k : 1 - k;
        if (u > grow) continue;
        const head = bez(p0, c, p1, u), tail = arcPts(p0, c, p1, u, clamp(m.up ? u - 0.07 : u + 0.07), 5);
        stroke3(tail, C.signal, 0.95, { width: 2.2 });
        glow(head, 1.3, SPR.signal, 1, 6);
        if (m.up && k < 0.3) ring2d(p0, 4 + k * 60, (1 - k / 0.3) * 0.8);
      }
    }
  }

  // The phone is laid out 320 px tall and scaled to its size on screen; in
  // a right-to-left language its list reads from the right.
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  function drawPhone(t) {
    const a = phoneShown(t), q = a > 0.01 && P(phoneAt(t));
    // where it stands, so the tags keep clear of it
    PH.box = null;
    if (!q) return;
    const k = (PH.h * F) / q[2] / 320, w = 172.8, h = 320, r = 26, ink = INK, X = (x) => (MX < 0 ? w - x : x);
    PH.box = [q[0] - (w * k) / 2, q[1] - (h * k) / 2, w * k, h * k];
    const drawn = ease(t, 11.3, 12.4), inside = ease(t, 12.0, 12.7) * a;
    ctx.save();
    ctx.setTransform(DPR * k, 0, 0, DPR * k, DPR * (q[0] - (w * k) / 2), DPR * (q[1] - (h * k) / 2));
    ctx.direction = DIR;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.roundRect(0, 0, w, h, r);
    ctx.fillStyle = `rgba(${ink.fill},${0.9 * ease(t, 11.9, 12.5)})`; ctx.fill();
    const per = 2 * (w + h);
    ctx.setLineDash([per * drawn, per]);
    ctx.lineWidth = 5; ctx.strokeStyle = `rgba(${ink.line},0.16)`; ctx.stroke();
    ctx.lineWidth = 1.4; ctx.strokeStyle = `rgba(${ink.line},0.95)`; ctx.stroke();
    ctx.setLineDash([]);
    if (inside > 0.01) {
      ctx.globalAlpha = inside;
      ctx.beginPath(); ctx.roundRect(5, 5, w - 10, h - 10, r - 4);
      ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${ink.line},0.22)`; ctx.stroke();
      ctx.fillStyle = `rgba(${ink.line},0.3)`;
      ctx.beginPath(); ctx.roundRect(w * 0.38, 11, w * 0.24, 5, 2.5); ctx.fill();
      ctx.beginPath(); ctx.roundRect(w * 0.34, h - 12, w * 0.32, 3, 1.5); ctx.fill();
      const pad = 14, rows = HOMES.filter((hm) => t >= hm.row).length;
      ctx.textAlign = 'start';
      ctx.fillStyle = `rgb(${ink.ink})`; ctx.font = `600 14px ${FONT}`;
      ctx.fillText(TEXT.title || '', X(pad), 44, w - 60);
      if (rows) {
        ctx.fillStyle = `rgb(${ink.text.dim})`; ctx.font = `500 12px ${FONT}`; ctx.textAlign = 'end';
        ctx.fillText(TEXT['n' + rows] || '', X(w - pad), 44);
        ctx.textAlign = 'start';
      }
      ctx.fillStyle = `rgba(${ink.line},0.2)`; ctx.fillRect(pad, 54, w - 2 * pad, 1);
      for (const hm of HOMES) {
        const ra = ease(t, hm.row, hm.row + 0.35);
        if (ra <= 0.01) continue;
        const ry = 62 + hm.i * 42, dy = ry + 18;
        let flash = 0, tap = 0;
        for (const m of MSG) {
          if (m.h !== hm.i) continue;
          if (m.up) flash = Math.max(flash, span(t, m.t1, m.t1 + 0.7, 0.12));
          if (m.own) tap = Math.max(tap, span(t, m.t0 - 0.55, m.t0 + 0.2, 0.15));
        }
        if (t < hm.row + 0.6) flash = Math.max(flash, 1 - (t - hm.row) / 0.6);
        ctx.globalAlpha = inside * ra;
        ctx.beginPath(); ctx.roundRect(8, ry, w - 16, 36, 8);
        ctx.fillStyle = `rgba(${ink.line},${0.05 + 0.16 * tap + 0.06 * flash})`; ctx.fill();
        if (tap > 0.01) { ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${C.signal},${0.7 * tap})`; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(X(19), dy, 3 + 1.5 * flash, 0, TAU);
        ctx.fillStyle = `rgba(${C.signal},${0.65 + 0.35 * flash})`; ctx.fill();
        if (flash > 0.02) { ctx.globalAlpha = inside * ra * flash; ctx.drawImage(SPR.signal, X(19) - 12, dy - 12, 24, 24); ctx.globalAlpha = inside * ra; }
        const [st, tone] = STATE[hm.id](t);
        ctx.fillStyle = `rgb(${ink.ink})`; ctx.font = `600 12px ${FONT}`;
        ctx.fillText(hm.name, X(30), dy - 2, w - 42);
        ctx.fillStyle = `rgb(${ink.text[tone]})`; ctx.font = `500 11px ${FONT}`;
        ctx.fillText(TEXT[st] || '', X(30), dy + 12, w - 42);
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- tags
  function tag(p, text, a, tone = 'signal', dx = 16, dy = -26) {
    if (a < 0.02 || !text) return;
    const q = P(p);
    if (!q || q[0] < -40 || q[0] > W + 40 || q[1] < -40 || q[1] > H + 40) return;
    const col = TONE[tone], w = ctx.measureText(text).width + 18, h = FS + 10;
    // on the side its language reads from, unless it would leave the stage
    const left = MX < 0 ? q[0] - dx - w > 12 : q[0] + dx + w > W - 12;
    const x = left ? q[0] - dx - w : q[0] + dx;
    let y = q[1] + dy;
    // clear of the phone and of the tags drawn before it: on the side of
    // what it would cover where its point is, and below at the stage's top
    for (const o of PLACED) if (x < o[0] + o[2] && o[0] < x + w && y < o[1] + o[3] + 3 && o[1] < y + h + 3) y = q[1] > o[1] + o[3] / 2 || o[1] - h < 8 ? o[1] + o[3] + 4 : o[1] - h - 4;
    PLACED.push([x, y, w, h]);
    ctx.globalAlpha = a;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${col},0.75)`;
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(left ? x + w : x, y + h / 2); ctx.stroke();
    ctx.fillStyle = `rgb(${col})`;
    ctx.beginPath(); ctx.arc(q[0], q[1], 2.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 11);
    ctx.fillStyle = `rgba(${INK.fill},${INK === DARK ? 0.82 : 0.92})`; ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.55)`; ctx.stroke();
    ctx.fillStyle = `rgb(${INK.ink})`;
    ctx.fillText(text, x + w / 2, y + FS + 3);
    ctx.globalAlpha = 1;
  }
  // the tags' type, smaller on a narrow stage
  const PLACED = [];
  let FS = 12;
  function drawTags(t) {
    PLACED.length = 0;
    if (PH.box) PLACED.push(PH.box);
    FS = W < 500 ? 10.5 : 12;
    ctx.font = `500 ${FS}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.direction = DIR;
    tag(HUB, TEXT.hub, span(t, 0.8, 4.4, 0.4));
    for (const h of HOMES) tag(h.top, h.tag, span(t, h.row, RETRACT(h) - 0.1, 0.35) * hubVis(h, t));
  }

  // ---------------------------------------------------------------- frame
  function render(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    setCamera(frameCam(camAt(t)));
    const LAL = LAYERS.map((n) => GAIN * track(TRACKS[n], t));
    const L = levels(t);
    ctx.globalCompositeOperation = MODE;
    ctx.lineCap = 'round';
    drawWindows(L);
    drawLights(t, L);
    drawStatic(t, LAL);
    drawHubs(t);
    drawArcs(t);
    ctx.globalCompositeOperation = 'source-over';
    drawPhone(t);
    drawTags(t);
  }

  // ------------------------------------------------------------ running
  const DIR = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
  // a right-to-left page sees the street mirrored
  MX = DIR === 'rtl' ? -1 : 1;
  let T = 0, last = 0, raf = 0, playing = true, visible = false;

  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    DPR = Math.min(W < 700 ? 1.5 : 2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    CX = W / 2; CY = H / 2;
    // a tall stage sees the street from the east, the homes one behind
    // the other; a wide one from the front
    CAM = W / H < 1 ? CAM_TALL : CAM_WIDE;
    NARROW = CAM === CAM_TALL ? 1 : Math.max(1, (1.78 * Math.min(H, W * 0.8)) / W);
    placePhone();
    redraw();
  }
  const running = () => playing && visible && !document.hidden;
  function frame(now) {
    raf = 0;
    if (!running()) { last = 0; return; }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    T += dt;
    if (T >= END) T -= END;
    render(T);
    stage.classList.add('has-homes');
    raf = window.requestAnimationFrame(frame);
  }
  function schedule() { if (!raf && running()) raf = window.requestAnimationFrame(frame); }
  function redraw() { if (!running() && W > 0) { render(T); stage.classList.add('has-homes'); } }

  // The button pauses and plays; pressed means paused.
  function setPlay(go) {
    playing = go;
    button.setAttribute('aria-pressed', String(!go));
    if (go) schedule(); else redraw();
  }
  button.addEventListener('click', () => setPlay(!playing));

  // The look follows the theme the visitor chose, or the system's.
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  function readTheme() {
    const set = document.documentElement.getAttribute('data-theme');
    paint(set === 'light' || set === 'dark' ? set : darkQuery.matches ? 'dark' : 'light');
    redraw();
  }
  new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  darkQuery.addEventListener('change', readTheme);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(stage);
  document.addEventListener('visibilitychange', schedule);
  stage.prepend(canvas);
  readTheme();
  new ResizeObserver(resize).observe(stage);
  button.hidden = false;
  setPlay(playing);
})();
