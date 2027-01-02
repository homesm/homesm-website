// The first page's hero: a house drawn in lines behind the headline. It
// builds itself, the camera flies in, a car comes home and the garage
// opens, the post arrives, someone walks to the door, and inside the
// lights, the blinds, the heating and the vacuum go to work; then the view
// from above and back out: 40 seconds, again and again. One canvas, no
// library.
//
// The page gives the hero its button [data-house-motion], hidden until this
// script shows it, which pauses and plays, and the words of the tags as
// elements [data-house-tag], so each word is the page's own and is
// translated with it; a tag without its word is not drawn. The drawing
// starts after the page has loaded, for every visitor, and runs only while
// the hero is on screen and the tab is shown. Without this script, or in a
// browser it cannot run in, the hero keeps its still drawing.
'use strict';
(() => {
  const button = document.querySelector('[data-house-motion]');
  const hero = button && button.closest('.hero');
  const backdrop = hero && hero.querySelector('.hero-backdrop');
  if (!backdrop || !window.ResizeObserver || !window.IntersectionObserver || !window.CanvasRenderingContext2D || !CanvasRenderingContext2D.prototype.roundRect) return;
  const later = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 2000 }) : window.setTimeout(fn, 300));
  if (document.readyState === 'complete') later(run);
  else window.addEventListener('load', () => later(run), { once: true });

  function run() {
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-house';
    canvas.setAttribute('aria-hidden', 'true');
    backdrop.append(canvas);
    const ctx = canvas.getContext('2d');
    const END = 40, NEAR = 0.12, EDGE = 0.2, REVEAL = 0.9, TAU = Math.PI * 2;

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

    // ------------------------------------------------------------- colours
    const C = { warm: '255,190,110', signal: '96,255,176', heat: '255,118,82', car: '178,226,255', you: '196,238,255', fixture: '170,240,226' };
    const TONE = { signal: '96,255,176', warm: '255,196,120', heat: '255,140,100', you: '196,238,255' };
    const LAYERS = ['grid', 'street', 'garden', 'outdoor', 'shell', 'roof', 'inner', 'furn', 'fixture', 'garage'];
    const LAYER_RGB = ['44,124,108', '72,160,140', '84,190,132', '160,236,220', '128,240,206', '128,240,206', '104,220,192', '88,186,172', '170,240,226', '128,240,206'];
    // How strongly each layer shows over the story: the house turns to glass
    // when the camera goes in, the roof opens for the view from above.
    const TRACKS = {
      grid: [[0, 1], [20.5, 1], [22, 0.4], [29, 0.4], [31.5, 0.85]],
      street: [[0, 1], [20.5, 1], [22, 0.5], [29, 0.5], [31.5, 1]],
      garden: [[0, 0.9], [20.5, 0.9], [22, 0.45], [29, 0.45], [31.5, 0.9]],
      outdoor: [[0, 1], [20.5, 1], [22, 0.6], [29, 0.6], [31.5, 1]],
      shell: [[0, 0.95], [20.6, 0.95], [22.2, 0.3], [28.6, 0.3], [30.5, 0.5], [34, 0.5], [36.5, 0.9]],
      roof: [[0, 0.95], [20.2, 0.95], [21.8, 0.14], [28.4, 0.14], [29.6, 0.04], [34, 0.04], [36.8, 0.75]],
      inner: [[0, 0.42], [20, 0.42], [22, 1], [28.6, 1], [30.5, 0.9], [34, 0.9], [36.5, 0.5]],
      furn: [[0, 0.3], [20, 0.3], [22, 0.9], [28.6, 0.9], [30.5, 0.8], [34, 0.8], [36.5, 0.38]],
      fixture: [[0, 0.5], [20, 0.5], [22, 1], [28.6, 1], [34, 1], [36.5, 0.6]],
      garage: [[0, 0.95]],
    };

    // ----------------------------------------------- the scene, line by line
    const segs = [];
    let lay = 0, wgt = 1;
    const use = (name, w = 1) => { lay = LAYERS.indexOf(name); wgt = w; };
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

    // Openings: the outer face, the inner face, the depth between them, the
    // glazing bars and a sill. A window with a room glows when its room is lit.
    const WINDOWS = [];
    function openZ(z, dz, x0, x1, y0, y1, { room = '', bars = 0, layer = 'shell' } = {}) {
      use(layer); rectZ(z, x0, x1, y0, y1);
      use(layer, 0.5); rectZ(z + dz, x0, x1, y0, y1);
      for (const x of [x0, x1]) for (const y of [y0, y1]) seg([x, y, z], [x, y, z + dz]);
      use(layer, 0.4);
      for (let i = 1; i <= bars; i++) { const x = lerp(x0, x1, i / (bars + 1)); seg([x, y0, z + dz / 2], [x, y1, z + dz / 2]); }
      if (y0 > 0.1) { use(layer, 0.7); const s = z - Math.sign(dz) * 0.07; seg([x0 - 0.1, y0 - 0.04, s], [x1 + 0.1, y0 - 0.04, s]); }
      if (room) WINDOWS.push({ room, out: [0, -Math.sign(dz)], quad: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] });
    }
    function openX(x, dx, z0, z1, y0, y1, { room = '', bars = 0, layer = 'shell' } = {}) {
      use(layer); rectX(x, z0, z1, y0, y1);
      use(layer, 0.5); rectX(x + dx, z0, z1, y0, y1);
      for (const z of [z0, z1]) for (const y of [y0, y1]) seg([x, y, z], [x + dx, y, z]);
      use(layer, 0.4);
      for (let i = 1; i <= bars; i++) { const z = lerp(z0, z1, i / (bars + 1)); seg([x + dx / 2, y0, z], [x + dx / 2, y1, z]); }
      if (y0 > 0.1) { use(layer, 0.7); const s = x - Math.sign(dx) * 0.07; seg([s, y0 - 0.04, z0 - 0.1], [s, y0 - 0.04, z1 + 0.1]); }
      if (room) WINDOWS.push({ room, out: [-Math.sign(dx), 0], quad: [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]] });
    }

    // An inner wall, both faces, with door openings [from, to] along it.
    function wall(ax, az, bx, bz, gaps = []) {
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      const p = (s, y, o) => [ax + dx * s - dz * o, y, az + dz * s + dx * o];
      use('inner');
      for (const o of [-0.06, 0.06]) {
        seg(p(0, WH, o), p(len, WH, o)); seg(p(0, 0, o), p(0, WH, o)); seg(p(len, 0, o), p(len, WH, o));
        let s = 0;
        for (const [a, b] of [...gaps, [len, len]]) { if (a > s) seg(p(s, 0, o), p(a, 0, o)); s = b; }
        for (const [a, b] of gaps) { seg(p(a, 0, o), p(a, 2.1, o)); seg(p(b, 0, o), p(b, 2.1, o)); seg(p(a, 2.1, o), p(b, 2.1, o)); }
      }
      use('inner', 0.5);
      for (const [a, b] of gaps) for (const s of [a, b]) for (const y of [0, 2.1]) seg(p(s, y, -0.06), p(s, y, 0.06));
    }

    function tree(x, z, s) {
      use('garden'); seg([x, 0, z], [x, 1.7 * s, z]);
      const cy = 2.8 * s, r = 1.3 * s;
      use('garden', 0.7);
      circle([x, cy - 0.75 * r, z], 0.66 * r, 'y', 18); circle([x, cy, z], r, 'y', 18); circle([x, cy + 0.75 * r, z], 0.66 * r, 'y', 18);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3, pts = [];
        for (let i = 0; i <= 18; i++) { const b = (i / 18) * TAU; pts.push([x + Math.cos(b) * r * Math.cos(a), cy + Math.sin(b) * r, z + Math.cos(b) * r * Math.sin(a)]); }
        poly(pts);
      }
    }

    function pendant(x, z) {
      use('fixture'); seg([x, WH, z], [x, 2.78, z]);
      const a = ring([x, 2.78, z], 0.07, 'y', 12), b = ring([x, 2.6, z], 0.24, 'y', 12);
      poly(a); poly(b);
      for (let i = 0; i < 12; i += 2) seg(a[i], b[i]);
    }

    // The house: 12 by 9 metres, one floor, a gable roof.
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

    // Rooms: living room front left, kitchen behind it, the hall in the
    // middle, bedroom front right, bathroom behind it.
    wall(-1, -4.2, -1, 4.2, [[1.6, 2.6], [5.8, 6.8]]);
    wall(2, -4.2, 2, 4.2, [[2.2, 3.1], [5.2, 6.2]]);
    wall(-5.7, 0, -1.06, 0, [[1.4, 3.4]]);
    wall(2.06, 0, 5.7, 0);

    use('furn', 0.3);
    for (let x = -5.1; x < -1.0; x += 0.6) seg([x, 0.004, -4.2], [x, 0.004, -0.06]);
    for (let z = -3.6; z < -0.06; z += 0.6) seg([-5.7, 0.004, z], [-1.06, 0.004, z]);
    for (let x = 2.66; x < 5.7; x += 0.6) seg([x, 0.004, -4.2], [x, 0.004, -0.06]);
    for (let z = -3.6; z < -0.06; z += 0.6) seg([2.06, 0.004, z], [5.7, 0.004, z]);
    use('furn', 0.6); rectY(0.01, -4.9, -3.05, 1.0, 3.6); rectY(0.01, -0.1, 1.1, 0.4, 3.8);

    use('furn');
    box(-5.7, 0, 1.5, -5.25, 0.5, 3.1);
    use('furn', 0.8); rectX(-5.6, 1.45, 3.15, 0.85, 1.75); rectX(-5.6, 1.5, 3.1, 0.9, 1.7);
    use('furn');
    box(-3.0, 0.12, 1.2, -2.1, 0.45, 3.4); box(-2.3, 0.45, 1.2, -2.05, 0.92, 3.4);
    box(-3.0, 0.12, 1.05, -2.05, 0.66, 1.2); box(-3.0, 0.12, 3.4, -2.05, 0.66, 3.55);
    use('furn', 0.5); seg([-3.0, 0.45, 2.3], [-2.3, 0.45, 2.3]);
    use('furn'); box(-4.4, 0.32, 1.7, -3.5, 0.4, 2.9);
    use('furn', 0.7); for (const [x, z] of [[-4.35, 1.75], [-3.55, 1.75], [-3.55, 2.85], [-4.35, 2.85]]) seg([x, 0, z], [x, 0.32, z]);
    use('furn', 0.8); box(-4.6, 0.15, 3.98, -2.0, 0.65, 4.12);
    use('furn', 0.35); for (let x = -4.45; x < -2.0; x += 0.15) seg([x, 0.15, 3.98], [x, 0.65, 3.98]);
    use('furn'); box(-5.7, 0, -4.2, -3.0, 0.9, -3.6); box(-5.7, 0, -3.6, -5.1, 0.9, -1.8); box(-5.7, 1.5, -3.6, -5.35, 2.2, -1.8);
    use('furn', 0.6); circle([-4.4, 0.905, -3.9], 0.11, 'y', 14); circle([-3.9, 0.905, -3.9], 0.11, 'y', 14);
    use('furn'); box(-4.6, 0.72, -2.4, -2.6, 0.77, -1.3);
    use('furn', 0.7); for (const [x, z] of [[-4.5, -2.3], [-2.7, -2.3], [-2.7, -1.4], [-4.5, -1.4]]) seg([x, 0, z], [x, 0.72, z]);
    for (const x of [-4.1, -3.1]) for (const z of [-2.75, -0.95]) { box(x - 0.2, 0, z - 0.2, x + 0.2, 0.45, z + 0.2); rectZ(z + (z < -2 ? -0.2 : 0.2), x - 0.2, x + 0.2, 0.45, 0.9); }
    use('furn'); box(1.5, 0, -1.02, 1.88, 0.78, 0.22); box(-0.9, 0, 3.0, -0.5, 0.45, 4.1);
    box(3.6, 0.2, 1.4, 5.7, 0.55, 3.4); box(5.55, 0.55, 1.4, 5.7, 1.15, 3.4);
    use('furn', 0.7); box(5.0, 0.55, 1.6, 5.5, 0.7, 2.3); box(5.0, 0.55, 2.5, 5.5, 0.7, 3.2); seg([4.4, 0.55, 1.4], [4.4, 0.55, 3.4]);
    use('furn'); box(5.2, 0, 0.9, 5.7, 0.5, 1.35); box(5.2, 0, 3.45, 5.7, 0.5, 3.9); box(2.15, 0, 0.12, 3.5, 2.2, 0.7);
    use('furn', 0.6); seg([2.82, 0, 0.7], [2.82, 2.2, 0.7]);
    use('furn'); box(3.9, 0, -4.2, 5.7, 0.55, -3.4); use('furn', 0.6); rectY(0.55, 4.05, 5.55, -4.08, -3.52);
    use('furn'); box(2.1, 0.75, -1.2, 2.55, 0.85, -0.6); use('furn', 0.7); rectX(2.08, -1.15, -0.65, 1.2, 1.8);
    use('furn'); box(5.25, 0, -1.6, 5.7, 0.42, -1.1);

    // Lamps, sensors, the hub.
    pendant(0.5, 0.8); pendant(-3.9, 2.3); pendant(-3.6, -1.85); pendant(4.0, 2.3); pendant(4.0, -2.2);
    use('fixture'); circle([-5.35, 0.02, 3.85], 0.16, 'y', 12); seg([-5.35, 0.02, 3.85], [-5.35, 1.42, 3.85]);
    {
      const a = ring([-5.35, 1.42, 3.85], 0.24, 'y', 12), b = ring([-5.35, 1.68, 3.85], 0.14, 'y', 12);
      poly(a); poly(b);
      for (let i = 0; i < 12; i += 3) seg(a[i], b[i]);
    }
    use('fixture', 0.8); rectX(-1.1, 0.88, 1.12, 1.38, 1.62);
    use('fixture'); box(1.6, 0.78, -0.51, 1.78, 0.825, -0.29);
    use('fixture', 0.8); box(1.8, 2.6, 4.03, 1.9, 2.7, 4.13); box(-1.2, 2.6, 4.03, -1.1, 2.7, 4.13); box(1.17, 2.12, 4.16, 1.27, 2.2, 4.22);
    box(-5.0, 2.42, 4.06, -1.6, 2.52, 4.16); box(-5.68, 0, 0.3, -5.45, 0.12, 0.7);

    // The garage, detached, to the right.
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
    use('furn', 0.8); box(9.0, 0, -1.3, 12.4, 1.9, -0.9); use('furn', 0.5); for (const y of [0.65, 1.3]) rectY(y, 9.0, 12.4, -1.3, -0.9);
    use('fixture'); box(10.2, 2.7, 1.0, 11.3, 2.78, 1.3);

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
    tree(-10, -7, 1); tree(-11.2, 3.5, 1.15); tree(15, -6.5, 0.9); tree(-8.5, 10.4, 0.8); tree(5.5, -9, 1.1);
    use('outdoor');
    for (const [x, z] of [[-0.45, 7.2], [1.95, 9.6]]) { seg([x, 0, z], [x, 0.55, z]); box(x - 0.06, 0.55, z - 0.06, x + 0.06, 0.65, z + 0.06); }
    seg([-0.6, 0, 12.4], [-0.6, 0.95, 12.4]); box(-0.8, 0.95, 12.2, -0.4, 1.3, 12.6);
    use('outdoor', 0.6); rectZ(12.6, -0.75, -0.45, 1.15, 1.2);
    use('outdoor'); seg([12.9, 0, 12.5], [12.9, 0.65, 12.5]); box(12.84, 0.65, 12.44, 12.96, 0.78, 12.56);
    box(0.65, 2.25, 4.5, 0.85, 2.4, 4.62);

    // The ground: a grid that fades with distance, not under the buildings.
    use('grid');
    const inFoot = (x, z) => (x > -6.3 && x < 6.3 && z > -4.8 && z < 4.8) || (x > 8.3 && x < 13.2 && z > -1.7 && z < 5.2) || (z > 13.8 && z < 20.7);
    for (let i = -36; i <= 36; i += 3) {
      for (let j = -36; j < 36; j += 3) {
        for (const [a, b] of [[[i, 0, j], [i, 0, j + 3]], [[j, 0, i], [j + 3, 0, i]]]) {
          const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, r = Math.hypot(mx - 3, mz - 2);
          if (r > 36 || inFoot(mx, mz)) continue;
          wgt = Math.pow(1 - r / 36, 1.5);
          seg(a, b);
        }
      }
    }

    // Packed for drawing. Each line is drawn on from its lower end, at a time
    // that builds the house from the ground up.
    const NB = 12;
    let N, PA, LA, WA, RA, SX, KEY, ORDER, NK, START, FILL, SPK;
    function pack() {
      N = segs.length;
      PA = new Float32Array(N * 6); LA = new Uint8Array(N); WA = new Float32Array(N); RA = new Float32Array(N);
      segs.forEach(([a, b, l, w], i) => {
        if (a[1] > b[1]) [a, b] = [b, a];
        PA.set(a, i * 6); PA.set(b, i * 6 + 3); LA[i] = l; WA[i] = w;
        const h = hash(i), y = a[1], name = LAYERS[l], r = Math.hypot((a[0] + b[0]) / 2 - 3, (a[2] + b[2]) / 2 - 2);
        RA[i] = name === 'grid' ? 0.3 + (r / 36) * 2.4
          : name === 'street' || name === 'garden' || name === 'outdoor' ? 1.4 + h * 2.6
          : name === 'shell' ? 1.1 + (y / 3) * 1.9 + h * 0.6
          : name === 'roof' ? 3.5 + ((y - 2.6) / 3.6) * 1.3 + h * 0.5
          : name === 'garage' ? 2.0 + (y / 3) * 1.6 + h * 0.6
          : name === 'inner' ? 2.6 + h * 1.6
          : 3.8 + h * 2.2;
      });
      SX = new Float32Array(N * 4); KEY = new Int16Array(N); ORDER = new Int32Array(N);
      NK = LAYERS.length * NB; START = new Int32Array(NK + 1); FILL = new Int32Array(NK);
      SPK = new Float32Array(N * 3);
    }
    pack();

    // The car, in its own frame: x forward, y up, z to its right.
    const CAR = [];
    {
      const prof = [[-2.2, 0.32], [2.15, 0.32], [2.25, 0.55], [2.2, 0.78], [1.2, 0.92], [0.45, 1.38], [-0.95, 1.42], [-1.85, 0.98], [-2.25, 0.88], [-2.3, 0.5]];
      const side = (s) => prof.map(([x, y]) => [x, y, s * (y > 1.0 ? 0.72 : 0.86)]);
      const L = side(-1), R = side(1);
      for (let i = 0; i < prof.length; i++) { const j = (i + 1) % prof.length; CAR.push([L[i], L[j]], [R[i], R[j]], [L[i], R[i]]); }
      const win = [[0.38, 0.97], [0.5, 1.3], [-0.88, 1.34], [-1.62, 0.98]];
      for (const s of [-0.8, 0.8]) for (let i = 0; i < win.length; i++) { const a = win[i], b = win[(i + 1) % win.length]; CAR.push([[a[0], a[1], s], [b[0], b[1], s]]); }
      for (const x of [-1.38, 1.38]) for (const s of [-0.88, 0.88]) for (const r of [0.33, 0.15]) { const pts = ring([x, 0.33, s], r, 'z', 14); for (let i = 0; i < 14; i++) CAR.push([pts[i], pts[i + 1]]); }
    }
    const carWorld = (l, [x, z, th]) => { const c = Math.cos(th), s = Math.sin(th); return [x + c * l[0] - s * l[2], l[1], z + s * l[0] + c * l[2]]; };
    const CARPATH = [];
    {
      const pts = [];
      for (let x = -18; x < 6.75; x += 0.25) pts.push([x, 15.6]);
      for (let i = 0; i <= 40; i++) { const a = (i / 40) * (Math.PI / 2); pts.push([6.75 + 4 * Math.sin(a), 11.6 + 4 * Math.cos(a)]); }
      for (let z = 11.35; z >= 1.9; z -= 0.25) pts.push([10.75, z]);
      let s = 0;
      pts.forEach((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); CARPATH.push([p[0], p[1], s]); });
    }
    const S_END = CARPATH[CARPATH.length - 1][2];
    const S_GATE = CARPATH.find((p) => p[0] > 10.7 && p[1] <= 9.6)[2];
    function carPose(s) {
      let i = 1;
      while (i < CARPATH.length - 1 && CARPATH[i][2] < s) i++;
      const a = CARPATH[i - 1], b = CARPATH[i], u = clamp((s - a[2]) / (b[2] - a[2] || 1));
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[1] - a[1], b[0] - a[0])];
    }

    // ------------------------------------------------- devices and network
    // Each device reports through its parent towards the hub: lamps relay,
    // sensors hang off the nearest lamp. That is the mesh drawn in green.
    const DEV = {
      hub: { p: [1.69, 0.84, -0.4] },
      hall: { p: [0.5, 2.62, 0.8], parent: 'hub', kind: 'pendant' },
      living: { p: [-3.9, 2.62, 2.3], parent: 'hub', kind: 'pendant' },
      kitchen: { p: [-3.6, 2.62, -1.85], parent: 'hub', kind: 'pendant' },
      bedroom: { p: [4.0, 2.62, 2.3], parent: 'hub', kind: 'pendant' },
      bath: { p: [4.0, 2.62, -2.2], parent: 'hub', kind: 'pendant' },
      floorLamp: { p: [-5.35, 1.5, 3.85], parent: 'living', kind: 'floor' },
      thermo: { p: [-1.12, 1.5, 1.0], parent: 'living' },
      blinds: { p: [-3.3, 2.47, 4.1], parent: 'living' },
      vacuum: { p: null, parent: 'living' },
      door: { p: [1.22, 2.16, 4.2], parent: 'hall' },
      motion: { p: [1.85, 2.65, 4.08], parent: 'hall' },
      motion2: { p: [-1.15, 2.65, 4.08], parent: 'living' },
      porch: { p: [0.75, 2.3, 4.66], parent: 'hall', kind: 'porch' },
      path1: { p: [-0.45, 0.6, 7.2], parent: 'porch', kind: 'path' },
      path2: { p: [1.95, 0.6, 9.6], parent: 'path1', kind: 'path' },
      letterbox: { p: [-0.6, 1.15, 12.4], parent: 'path2' },
      garage: { p: [10.75, 2.5, 2.5], parent: 'bedroom' },
      garageLight: { p: [10.75, 2.66, 1.15], parent: 'garage', kind: 'pendant' },
      drive: { p: [12.9, 0.72, 12.5], parent: 'garage' },
    };
    const IDS = Object.keys(DEV);
    const LIGHT_IDS = IDS.filter((id) => DEV[id].kind);
    const depthOf = (id) => (id === 'hub' ? 0 : 1 + depthOf(DEV[id].parent));
    IDS.forEach((id, i) => { DEV[id].join = id === 'hub' ? 7.2 : 7.7 + depthOf(id) * 0.5 + hash(i + 50) * 0.25; });
    const up = (id) => { const r = [id]; while (r[r.length - 1] !== 'hub') r.push(DEV[r[r.length - 1]].parent); return r; };
    const route = (a, b) => [...up(a), ...up(b).reverse().slice(1)];

    // ------------------------------------------------------------ the story
    // A message hops one link every EDGE seconds; a rule acts when it lands.
    const PULSES = [];
    const send = (a, b, t0) => { const r = route(a, b); PULSES.push({ r, t0 }); return t0 + (r.length - 1) * EDGE; };
    const E = { carStart: 10.0, carSeen: 12.6, carGate: 13.6, carIn: 14.9, carParked: 17.0, post: 16.0, doorOpen: 20.8, doorClose: 22.3 };
    const on = {};
    let at = send('drive', 'hub', E.carSeen);
    E.garageOpen = send('hub', 'garage', at);
    on.garageLight = [[send('hub', 'garageLight', at), 21.4]];
    on.porch = [[send('hub', 'porch', at), 1e9]];
    on.path1 = [[send('hub', 'path1', at), 1e9]];
    on.path2 = [[send('hub', 'path2', at), 1e9]];
    E.notify = send('letterbox', 'hub', E.post);
    E.garageClose = send('hub', 'garage', 18.6);
    at = send('door', 'hub', E.doorOpen);
    on.hall = [[send('hub', 'hall', at), 1e9]];
    send('motion', 'hub', E.doorOpen + 0.7);
    at = send('motion2', 'hub', 22.7) + 0.2;
    on.living = [[send('hub', 'living', at), 1e9]];
    on.floorLamp = [[send('hub', 'floorLamp', at + 0.3), 1e9]];
    E.blinds = send('hub', 'blinds', at + 0.6);
    E.heat = send('hub', 'thermo', at + 0.9);
    E.dock = send('hub', 'vacuum', at + 1.2);

    const level = (id, t) => {
      let m = 0;
      for (const [a, b] of on[id] || []) m = Math.max(m, ease(t, a, a + 0.5) * (1 - ease(t, b, b + 0.7)));
      return m;
    };

    // The tags: what each points at, the name of its word in the page
    // (data-house-tag), when it shows, its colour.
    const LABELS = [
      ['hub', 'hub', 7.4, 11.4],
      ['drive', 'car', E.carSeen, E.carSeen + 2.2],
      ['garage', 'garage', E.garageOpen, E.garageOpen + 2.6],
      ['porch', 'porch', on.porch[0][0] + 0.2, on.porch[0][0] + 2.8, 'warm'],
      ['letterbox', 'post', E.post, E.post + 2.6, 'warm'],
      ['you', 'you', 17.2, 21.2, 'you'],
      ['door', 'door', E.doorOpen, E.doorOpen + 2.0],
      ['hall', 'hall', on.hall[0][0], on.hall[0][0] + 2.4, 'warm'],
      ['living', 'evening', on.living[0][0], on.living[0][0] + 2.6, 'warm'],
      ['blinds', 'blinds', E.blinds, E.blinds + 2.6],
      ['thermo', 'heating', E.heat, E.heat + 3.2, 'heat'],
      ['vacuum', 'vacuum', E.dock, E.dock + 3.2],
    ];
    // The rooms' names in the view from above.
    const ROOMS = [
      [[-3.4, 0.05, 2.6], 'livingRoom'], [[-3.4, 0.05, -2.6], 'kitchen'], [[0.45, 0.05, -2.8], 'hallRoom'],
      [[4.6, 0.05, 2.0], 'bedroom'], [[4.0, 0.05, -1.4], 'bathroom'], [[10.75, 0.05, 0.2], 'garageRoom'],
    ];

    function vacAt(t) {
      const loop = (u) => [-3.95 + 0.75 * Math.cos(0.5 * u), 0.14, 2.3 + 1.25 * Math.sin(0.5 * u)];
      if (t < E.dock) return loop(t);
      const p0 = loop(E.dock), p1 = [-4.9, 0.14, 1.1], p2 = [-5.3, 0.14, 0.5], u = smooth((t - E.dock) / 2.6), v = 1 - u;
      return [v * v * p0[0] + 2 * v * u * p1[0] + u * u * p2[0], 0.14, v * v * p0[2] + 2 * v * u * p1[2] + u * u * p2[2]];
    }
    const pos = (id, t) => (id === 'vacuum' ? vacAt(t) : DEV[id].p);

    // You: out of the car, round to the front door, in, onto the sofa.
    const WALK = [[16.9, 9.6, 2.4], [17.5, 8.4, 3.45], [18.4, 7.0, 5.5], [20.3, 1.9, 5.7], [20.8, 0.75, 5.05], [21.3, 0.75, 4.0], [21.8, 0.5, 2.9], [22.6, -1.0, 2.1], [23.2, -1.7, 0.8], [24.0, -3.3, 0.75], [24.5, -3.4, 1.7], [25.0, -2.65, 2.3]];
    function youAt(t) {
      const k = WALK;
      if (t <= k[0][0]) return [k[0][1], 1.15, k[0][2]];
      for (let i = 1; i < k.length; i++) {
        if (t < k[i][0]) { const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return [lerp(k[i - 1][1], k[i][1], u), 1.15, lerp(k[i - 1][2], k[i][2], u)]; }
      }
      const l = k[k.length - 1];
      return [l[1], lerp(1.15, 0.85, ease(t, 25, 25.6)), l[2]];
    }

    function carS(t) {
      if (t < E.carGate) { const u = clamp((t - E.carStart) / (E.carGate - E.carStart)); return S_GATE * (1 - (1 - u) * (1 - u)); }
      if (t < E.carIn) return S_GATE;
      return lerp(S_GATE, S_END, smooth((t - E.carIn) / (E.carParked - E.carIn)));
    }

    // --------------------------------------------------------------- camera
    // Keys: time, eye, target, field of view. A Catmull-Rom curve through
    // them, timed by the keys, so the flight never stops at a key.
    const CAM = [
      [0, -36, 30, 54, 4, 0, 0, 40],
      [4.5, -27, 21, 40, 3.5, 0.6, 1, 42],
      [8.5, -17, 13.5, 27, 3.5, 1.2, 2, 46],
      [11.5, -7, 8.5, 30, 4.5, 0.6, 9, 50],
      [14.5, 15.5, 6.5, 24, 9.5, 1.0, 7, 50],
      [17.5, 12, 4.2, 15, 6.5, 1.0, 4.5, 52],
      [20.6, 2.2, 1.8, 9.8, 0.8, 1.3, 4.0, 54],
      [22.4, 0.85, 1.7, 5.4, -0.6, 1.3, 2.2, 58],
      [24.4, 0.4, 1.7, 3.2, -3.6, 1.0, 2.6, 62],
      [26.2, -1.0, 1.75, 2.1, -4.2, 0.9, 3.0, 62],
      [28.4, -2.2, 2.2, 0.6, -3.4, 0.5, 2.6, 62],
      [31.0, -0.2, 10.5, 3.0, 0.6, 0, 0.4, 56],
      [33.6, 2.0, 15, 10, 3.0, 0, 0.6, 50],
      [36.5, -14, 13, 25, 3.5, 0.8, 1, 46],
      [40, -27, 19, 33, 3.5, 0.5, 0.5, 44],
    ];
    function camAt(t) {
      const K = CAM, n = K.length;
      t = clamp(t, K[0][0], K[n - 1][0]);
      let i = 0;
      while (i < n - 2 && t > K[i + 1][0]) i++;
      const k1 = K[i], k2 = K[i + 1];
      const k0 = i > 0 ? K[i - 1] : k1.map((v, j) => 2 * v - k2[j]);
      const k3 = i + 2 < n ? K[i + 2] : k2.map((v, j) => 2 * v - k1[j]);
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

    // ---------------------------------------------------------- projection
    let W = 0, H = 0, DPR = 1, CX = 0, CY = 0, F = 1, FOG = 50, BG = null;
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
      FOG = fl * 1.5 + 12;
    }
    const cam = (p) => { const dx = p[0] - EX, dy = p[1] - EY, dz = p[2] - EZ; return [dx * RX + dz * RZ, dx * UX + dy * UY + dz * UZ, dx * FX + dy * FY + dz * FZ]; };
    const P = (p) => { const c = cam(p); if (c[2] < NEAR) return null; const s = F / c[2]; return [CX + c[0] * s, CY - c[1] * s, c[2]]; };
    const fogAt = (p) => { const z = cam(p)[2]; return z < NEAR ? 0 : clamp(1.2 - z / FOG) * clamp((z - 0.15) / 0.6); };
    const clip = (p, q) => { const u = (NEAR - p[2]) / (q[2] - p[2]); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, NEAR]; };
    function pathSeg(a, b) {
      let p = cam(a), q = cam(b);
      if (p[2] < NEAR && q[2] < NEAR) return;
      if (p[2] < NEAR) p = clip(p, q);
      else if (q[2] < NEAR) q = clip(q, p);
      ctx.moveTo(CX + (p[0] * F) / p[2], CY - (p[1] * F) / p[2]);
      ctx.lineTo(CX + (q[0] * F) / q[2], CY - (q[1] * F) / q[2]);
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
    const SPR = {};
    // Two looks: added light on the dark theme, ink on the light one.
    const DARK = { C: { ...C }, layer: [...LAYER_RGB], tone: { ...TONE } };
    const LIGHT = {
      C: { warm: '236,140,32', signal: '16,150,88', heat: '214,84,44', car: '40,96,150', you: '30,110,160', fixture: '40,115,85' },
      layer: ['150,180,165', '110,150,132', '100,160,125', '40,120,85', '25,118,74', '25,118,74', '45,128,95', '80,145,120', '40,115,85', '25,118,74'],
      tone: { signal: '16,150,88', warm: '196,104,16', heat: '196,76,40', you: '30,110,160' },
    };
    let MODE = 'lighter', HALO = 0.14, GAIN = 1, PILL = ['rgba(3,14,13,0.82)', '#e4fff3', 'rgba(3,14,13,0.7)', '#cfeee4'];
    function paint(theme) {
      const p = theme === 'light' ? LIGHT : DARK, dark = p === DARK;
      Object.assign(C, p.C);
      LAYER_RGB.splice(0, LAYER_RGB.length, ...p.layer);
      Object.assign(TONE, p.tone);
      MODE = dark ? 'lighter' : 'source-over'; HALO = dark ? 0.14 : 0.03; GAIN = dark ? 1 : 0.85;
      PILL = dark ? ['rgba(3,14,13,0.82)', '#e4fff3', 'rgba(3,14,13,0.7)', '#cfeee4'] : ['rgba(255,255,255,0.92)', '#0f2a1f', 'rgba(255,255,255,0.85)', '#21463a'];
      Object.assign(SPR, { warm: sprite(C.warm, dark), pool: sprite(C.warm, false), signal: sprite(C.signal, dark), cool: sprite(dark ? '210,238,255' : '90,150,210', dark), beam: sprite(dark ? '170,215,255' : '90,150,210', false), red: sprite(dark ? '255,70,70' : '210,50,50', dark), you: sprite(C.you, dark), heat: sprite(C.heat, false) });
    }
    paint('dark');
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
        // lines that brush past the lens fade out instead of sweeping the screen
        const ex = x2 - x1, ey = y2 - y1, ez = z2 - z1, ll = ex * ex + ey * ey + ez * ez || 1;
        const u = clamp(-(x1 * ex + y1 * ey + z1 * ez) / ll), cx = x1 + ex * u, cy = y1 + ey * u, cz = z1 + ez * u;
        al *= clamp((Math.sqrt(cx * cx + cy * cy + cz * cz) - 0.25) / 0.6);
        if (z1 < NEAR) { const k = (NEAR - z1) / (z2 - z1); x1 += (x2 - x1) * k; y1 += (y2 - y1) * k; z1 = NEAR; }
        else if (z2 < NEAR) { const k = (NEAR - z2) / (z1 - z2); x2 += (x1 - x2) * k; y2 += (y1 - y2) * k; z2 = NEAR; }
        al *= clamp(1.2 - (z1 + z2) / 2 / FOG);
        if (al < 0.01) continue;
        const s1 = F / z1, s2 = F / z2, q = i * 4;
        SX[q] = CX + x1 * s1; SX[q + 1] = CY - y1 * s1; SX[q + 2] = CX + x2 * s2; SX[q + 3] = CY - y2 * s2;
        const k = LA[i] * NB + Math.min(NB - 1, (al * NB) | 0);
        KEY[i] = k;
        START[k + 1]++;
        if (f < 1) { SPK[sparks * 3] = SX[q + 2]; SPK[sparks * 3 + 1] = SX[q + 3]; SPK[sparks * 3 + 2] = al * (1 - f); sparks++; }
      }
      for (let k = 0; k < NK; k++) START[k + 1] += START[k];
      FILL.set(START.subarray(0, NK));
      for (let i = 0; i < N; i++) if (KEY[i] >= 0) ORDER[FILL[KEY[i]]++] = i;
      for (let k = 0; k < NK; k++) {
        const a = START[k], b = START[k + 1];
        if (a === b) continue;
        const rgb = LAYER_RGB[(k / NB) | 0], al = ((k % NB) + 0.5) / NB;
        ctx.beginPath();
        for (let j = a; j < b; j++) { const q = ORDER[j] * 4; ctx.moveTo(SX[q], SX[q + 1]); ctx.lineTo(SX[q + 2], SX[q + 3]); }
        ctx.lineWidth = 3.5; ctx.strokeStyle = `rgba(${rgb},${(al * HALO).toFixed(3)})`; ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${rgb},${al.toFixed(3)})`; ctx.stroke();
      }
      // the drawing tip of each line being built
      for (let i = 0; i < sparks; i++) {
        const a = SPK[i * 3 + 2];
        if (a < 0.05) continue;
        ctx.globalAlpha = Math.min(1, a * 1.4);
        ctx.drawImage(SPR.signal, SPK[i * 3] - 5, SPK[i * 3 + 1] - 5, 10, 10);
      }
      ctx.globalAlpha = 1;
    }

    // --------------------------------------------------------- the moving parts
    const ROOM_LIGHTS = { living: ['living', 'floorLamp'], hall: ['hall'], kitchen: ['kitchen'], bedroom: ['bedroom'], bath: ['bath'], garage: ['garageLight'] };
    function drawWindows(t) {
      for (const w of WINDOWS) {
        // a lit window glows to the outside only
        const c = w.quad[0], outside = (EX - c[0]) * w.out[0] + (EZ - c[2]) * w.out[1];
        if (outside <= 0.05) continue;
        const lv = Math.max(...ROOM_LIGHTS[w.room].map((id) => level(id, t))) * clamp(outside / 1.5);
        if (lv < 0.01) continue;
        const q = w.quad.map(P);
        if (q.some((v) => !v)) continue;
        ctx.beginPath();
        q.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
        ctx.closePath();
        ctx.fillStyle = `rgba(${C.warm},${0.22 * lv * fogAt(w.quad[0])})`;
        ctx.fill();
      }
    }

    function drawLights(t) {
      for (const id of LIGHT_IDS) {
        const lv = level(id, t);
        if (lv <= 0.002) continue;
        const d = DEV[id], p = d.p, f = fogAt(p);
        const R = d.kind === 'path' ? 1.3 : d.kind === 'floor' ? 1.8 : 2.4;
        const c = d.kind === 'porch' ? [0.75, 0.01, 5.7] : [p[0], 0.01, p[2]];
        pool(c, [R, 0, 0], [0, 0, R], SPR.pool, 0.55 * lv * fogAt(c));
        if (d.kind === 'pendant') {
          const pts = ring([p[0], 0.02, p[2]], 1.25, 'y', 10);
          ctx.beginPath();
          for (let i = 0; i < 10; i++) pathSeg(p, pts[i]);
          strokeNow(C.warm, 0.07 * lv * f, 1, false);
          stroke3(ring([p[0], 2.6, p[2]], 0.24, 'y', 16), C.warm, 0.8 * lv * f);
        }
        glow(p, d.kind === 'path' ? 0.45 : 0.75, SPR.warm, 0.95 * lv * f, 2);
      }
    }

    function drawMesh(t) {
      const focus = span(t, 7.2, 12.0, 0.6);
      const base = track([[0, 0.12], [20.5, 0.12], [21.5, 0.06], [29, 0.06], [30, 0.1]], t);
      ctx.setLineDash([3, 5]);
      for (const id of IDS) {
        if (id === 'hub') continue;
        const d = DEV[id], u = ease(t, d.join - 0.45, d.join);
        if (u <= 0) continue;
        const a = pos(d.parent, t), b = pos(id, t);
        ctx.beginPath();
        pathSeg(a, mix3(a, b, u));
        strokeNow(C.signal, (base + 0.32 * focus) * fogAt(b), 1, false);
      }
      ctx.setLineDash([]);
      for (const id of IDS) {
        const d = DEV[id];
        if (t < d.join) continue;
        const p = pos(id, t), f = fogAt(p);
        glow(p, id === 'hub' ? 0.4 : 0.16, SPR.signal, (id === 'hub' ? 0.9 : 0.7) * f, id === 'hub' ? 4 : 1.5);
        const k = (t - d.join) / 0.9;
        if (k < 1) ring2d(p, 4 + k * 26, (1 - k) * 0.8 * f);
      }
      // the hub's call goes out through the house
      for (let i = 0; i < 3; i++) {
        const k = (t - 7.2 - i * 0.45) / 1.8;
        if (k > 0 && k < 1) stroke3(ring(DEV.hub.p, 0.3 + k * 11, 'y', 64), C.signal, (1 - k) * 0.5, { width: 1.2 });
      }
    }

    // One message along its route r, sent at t0, at the moment t; g dims it.
    function drawPulse(r, t0, t, g = 1) {
      const L = r.length - 1, ta = t0 + L * EDGE;
      if (t < t0 || t > ta + 0.8) return;
      if (t >= ta) { const p = pos(r[L], t), k = (t - ta) / 0.8; ring2d(p, 5 + k * 30, (1 - k) * 0.9 * g * fogAt(p)); return; }
      const k = (t - t0) / EDGE, h = Math.floor(k), u = k - h;
      if (k < 1) { const p = pos(r[0], t); ring2d(p, 4 + k * 20, (1 - k) * 0.7 * g * fogAt(p)); }
      const a = pos(r[h], t), b = pos(r[h + 1], t), head = mix3(a, b, u), tail = mix3(a, b, Math.max(0, u - 0.45)), f = fogAt(head) * g;
      stroke3([tail, head], C.signal, 0.9 * f, { width: 2 });
      glow(head, 0.3, SPR.signal, f, 3);
    }
    const drawPulses = (t) => PULSES.forEach(({ r, t0 }) => drawPulse(r, t0, t));

    function drawDoor(t, a) {
      const ang = Math.PI * 0.52 * (ease(t, E.doorOpen, E.doorOpen + 0.7) - ease(t, E.doorClose, E.doorClose + 0.9));
      const hx = 0.22, hz = 4.24, ex = hx + 1.06 * Math.cos(ang), ez = hz - 1.06 * Math.sin(ang);
      stroke3([[hx, 0.02, hz], [ex, 0.02, ez], [ex, 2.07, ez], [hx, 2.07, hz]], LAYER_RGB[4], 0.85 * a * fogAt([0.75, 1, 4.2]), { closed: true });
      const hx2 = hx + 0.92 * Math.cos(ang), hz2 = hz - 0.92 * Math.sin(ang);
      stroke3([[hx2, 1.0, hz2], [hx2, 1.12, hz2]], LAYER_RGB[4], 0.8 * a, { width: 2 });
    }

    function drawGarageDoor(t, a) {
      const g = ease(t, E.garageOpen, E.garageOpen + 1.9) * (1 - ease(t, E.garageClose, E.garageClose + 1.9));
      const HD = 2.3, yb = g * HD, z0 = 4.92, bend = HD - yb;
      const at = (s) => (s < bend ? [yb + s, z0] : [2.36, z0 - (s - bend)]);
      const stops = [0, 0.575, 1.15, 1.725, 2.3, bend].sort((p, q) => p - q);
      ctx.beginPath();
      for (const s of [0, 0.575, 1.15, 1.725, 2.3]) { const [y, z] = at(s); pathSeg([9.15, y, z], [12.35, y, z]); }
      for (const x of [9.15, 12.35]) for (let i = 1; i < stops.length; i++) { const [y0, za] = at(stops[i - 1]), [y1, zb] = at(stops[i]); pathSeg([x, y0, za], [x, y1, zb]); }
      strokeNow(LAYER_RGB[9], 0.8 * a * fogAt([10.75, 1.2, 5]));
    }

    function drawCar(t) {
      const a = ease(t, E.carStart, E.carStart + 0.8);
      if (a <= 0) return;
      const pose = carPose(carS(t)), w = (l) => carWorld(l, pose), f = fogAt([pose[0], 0.8, pose[1]]) * a;
      ctx.beginPath();
      for (const [p, q] of CAR) pathSeg(w(p), w(q));
      strokeNow(C.car, 0.85 * f);
      const lights = 1 - ease(t, E.carParked + 0.6, E.carParked + 1.2);
      if (lights <= 0) return;
      const c = Math.cos(pose[2]), s = Math.sin(pose[2]);
      pool(w([6.5, 0.01, 0]), [c * 4.2, 0, s * 4.2], [-s * 2.4, 0, c * 2.4], SPR.beam, 0.35 * f * lights);
      ctx.beginPath();
      for (const z of [-0.6, 0.6]) for (const e of [-1.3, 1.3]) pathSeg(w([2.22, 0.66, z]), w([9.5, 0.02, z * 2 + e]));
      strokeNow('200,235,255', 0.07 * f * lights, 1, false);
      for (const z of [-0.6, 0.6]) { glow(w([2.22, 0.66, z]), 0.35, SPR.cool, f * lights, 2); glow(w([-2.3, 0.72, z]), 0.18, SPR.red, 0.8 * f * lights, 1.5); }
    }

    function drawYou(t) {
      const a = ease(t, 16.9, 17.3);
      if (a <= 0) return;
      const p = youAt(t), f = fogAt(p) * a;
      glow(p, 0.32, SPR.you, 0.95 * f, 3);
      stroke3([[p[0], 0.02, p[2]], [p[0], p[1] - 0.2, p[2]]], C.you, 0.35 * f, { glow: false });
      stroke3(ring([p[0], 0.02, p[2]], 0.28, 'y', 20), C.you, 0.5 * f);
      for (let k = 1; k <= 8; k++) {
        if (t - k * 0.18 < 16.9) break;
        const s = youAt(t - k * 0.18);
        glow([s[0], 0.03, s[2]], 0.1, SPR.you, (1 - k / 9) * 0.5 * f, 1.5);
      }
    }

    function drawBlinds(t, a) {
      const b = ease(t, E.blinds, E.blinds + 2.2);
      if (b <= 0.001) return;
      const yb = lerp(2.42, 0.82, b);
      ctx.beginPath();
      for (let y = 2.42; y >= yb - 0.001; y -= 0.09) pathSeg([-4.98, y, 4.1], [-1.62, y, 4.1]);
      pathSeg([-4.98, 2.42, 4.1], [-4.98, yb, 4.1]); pathSeg([-1.62, 2.42, 4.1], [-1.62, yb, 4.1]); pathSeg([-4.98, yb, 4.1], [-1.62, yb, 4.1]);
      strokeNow(C.fixture, 0.5 * a * fogAt([-3.3, 1.6, 4.1]));
    }

    function drawHeat(t, a) {
      const c = [-1.12, 1.5, 1.0], f = fogAt(c) * a, h = ease(t, E.heat, E.heat + 1.6);
      stroke3(ring(c, 0.11, 'x', 24), C.fixture, 0.7 * f);
      if (h <= 0) return;
      stroke3(ring(c, 0.11, 'x', 24, Math.PI * 1.25, Math.PI * 1.25 - h * Math.PI * 1.5), C.heat, f, { width: 2 });
      const fr = fogAt([-3.3, 0.4, 4.0]) * a;
      stroke3([[-4.6, 0.15, 3.97], [-2.0, 0.15, 3.97], [-2.0, 0.65, 3.97], [-4.6, 0.65, 3.97]], C.heat, 0.55 * h * fr, { closed: true });
      pool([-3.3, 0.4, 3.9], [1.6, 0, 0], [0, 0.6, 0], SPR.heat, 0.25 * h * fr);
      for (let k = 0; k < 5; k++) {
        const x = -4.3 + k * 0.5, pts = [];
        for (let y = 0.72; y < 1.7; y += 0.05) pts.push([x + Math.sin(y * 9 - t * 3.2 + k) * 0.04, y, 3.95]);
        stroke3(pts, C.heat, 0.22 * h * fr, { glow: false });
      }
    }

    function drawVacuum(t, a) {
      const p = vacAt(t), q = vacAt(t - 0.05), th = Math.atan2(p[2] - q[2], p[0] - q[0]), f = fogAt(p) * a;
      if (f < 0.01) return;
      const trail = [];
      for (let k = 0; k <= 16; k++) { const s = vacAt(t - k * 0.12); trail.push([s[0], 0.012, s[2]]); }
      stroke3(trail, C.signal, 0.1 * f, { glow: false, width: 5 });
      stroke3(ring([p[0], 0.03, p[2]], 0.17, 'y', 20), C.fixture, 0.9 * f);
      stroke3(ring([p[0], 0.1, p[2]], 0.17, 'y', 20), C.fixture, 0.7 * f);
      const moving = Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.001;
      if (moving) stroke3([[p[0] + Math.cos(th) * 0.17, 0.1, p[2] + Math.sin(th) * 0.17], [p[0] + Math.cos(th) * 0.05, 0.1, p[2] + Math.sin(th) * 0.05]], C.signal, 0.9 * f);
    }

    function drawMotion(t, id, t0) {
      const s = DEV[id].p, c = [s[0], 0.02, s[2]], aim = Math.atan2(0.4 - s[2], (id === 'motion' ? 0.5 : -3.4) - s[0]);
      for (let i = 0; i < 3; i++) {
        const k = (t - t0 - i * 0.22) / 1.0;
        if (k <= 0 || k >= 1) continue;
        const r = 0.4 + k * 3.0;
        stroke3(ring(c, r, 'y', 18, aim - 0.7, aim + 0.7), C.signal, (1 - k) * 0.55 * fogAt(c), { width: 1.2 });
      }
    }

    function drawLetterbox(t, a) {
      const r = ease(t, E.post, E.post + 0.5), ang = r * Math.PI * 0.5, o = [-0.38, 1.18, 12.45];
      const tip = [o[0], o[1] + Math.sin(ang) * 0.28, o[2] - Math.cos(ang) * 0.28];
      const tone = r > 0.5 ? C.warm : LAYER_RGB[3], f = fogAt(o) * a;
      stroke3([o, tip], tone, 0.9 * f, { width: 1.5 });
      stroke3([tip, [tip[0], tip[1] - 0.1 * Math.cos(ang), tip[2] - 0.1 * Math.sin(ang)]], tone, 0.9 * f, { width: 3 });
      if (r > 0) glow([-0.6, 1.12, 12.62], 0.25, SPR.warm, span(t, E.post, E.post + 3, 0.4) * 0.8 * f, 2);
    }

    // ---------------------------------------------------------------- tags
    function tag(p, text, a, tone = 'signal', dx = 16, dy = -26) {
      if (a < 0.02) return;
      const q = P(p);
      if (!q || q[0] < -40 || q[0] > W + 40 || q[1] < -40 || q[1] > H + 40) return;
      const col = TONE[tone], w = ctx.measureText(text).width + 18, h = 22;
      const left = q[0] + dx + w > W - 12;
      const x = left ? q[0] - dx - w : q[0] + dx, y = q[1] + dy;
      ctx.globalAlpha = a;
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${col},0.75)`;
      ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(left ? x + w : x, y + h / 2); ctx.stroke();
      ctx.fillStyle = `rgb(${col})`;
      ctx.beginPath(); ctx.arc(q[0], q[1], 2.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 11);
      ctx.fillStyle = PILL[0]; ctx.fill();
      ctx.strokeStyle = `rgba(${col},0.55)`; ctx.stroke();
      ctx.fillStyle = PILL[1];
      ctx.fillText(text, x + 9, y + 15);
      ctx.globalAlpha = 1;
    }
    function roomTag(p, text, a) {
      if (a < 0.02) return;
      const q = P(p);
      if (!q) return;
      const w = ctx.measureText(text).width + 16;
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.roundRect(q[0] - w / 2, q[1] - 11, w, 22, 11);
      ctx.fillStyle = PILL[2]; ctx.fill();
      ctx.strokeStyle = 'rgba(110,231,196,0.4)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = PILL[3];
      ctx.fillText(text, q[0] - w / 2 + 8, q[1] + 4);
      ctx.globalAlpha = 1;
    }
    function drawTags(t) {
      ctx.font = '500 12px ui-monospace, SFMono-Regular, Consolas, monospace';
      ctx.textAlign = 'left';
      for (const [what, key, t0, t1, tone] of LABELS) {
        const a = span(t, t0, t1, 0.35);
        if (a <= 0.01 || !TEXT[key]) continue;
        const p = what === 'you' ? youAt(t) : pos(what, t);
        tag(p, TEXT[key], a * clamp(fogAt(p) * 1.6), tone);
      }
      const ra = span(t, 30.0, 34.2, 0.6);
      if (ra > 0) for (const [p, key] of ROOMS) if (TEXT[key]) roomTag(p, TEXT[key], ra);
    }

    // ---------------------------------------------------------------- frame
    function render(t) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      setCamera(camAt(t));
      const LAL = LAYERS.map((n) => (TRACKS[n] ? GAIN * track(TRACKS[n], t) : 0));
      const fx = LAL[8], shell = LAL[4];
      ctx.globalCompositeOperation = MODE;
      ctx.lineCap = 'round';
      drawWindows(t);
      drawLights(t);
      drawStatic(t, LAL);
      const built = ease(t, 4.5, 6);
      drawDoor(t, shell * ease(t, 2.2, 3.2));
      drawGarageDoor(t, LAL[9] * ease(t, 2.4, 3.4));
      drawBlinds(t, Math.max(0.6, fx) * built);
      drawHeat(t, fx * built);
      drawVacuum(t, fx * built);
      drawLetterbox(t, LAL[3] * ease(t, 3, 4));
      drawMotion(t, 'motion', E.doorOpen + 0.7);
      drawMotion(t, 'motion2', 22.7);
      drawMesh(t);
      drawPulses(t);
      drawCar(t);
      drawYou(t);
      ctx.globalCompositeOperation = 'source-over';
      drawTags(t);
      const fade = Math.max(1 - ease(t, 0, 1.2), ease(t, END - 1, END));
      if (fade > 0) { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
    }

    // ------------------------------------------------------------ running
    const RTL = document.documentElement.dir === 'rtl';
    const FRAME = { cx: 0.6, cy: 0.56 };
    const TEXT = {};
    hero.querySelectorAll('[data-house-tag]').forEach((el) => { TEXT[el.getAttribute('data-house-tag')] = el.textContent.trim(); });
    let T = 0, last = 0, raf = 0, playing = true, visible = true;

    function resize() {
      W = backdrop.clientWidth; H = backdrop.clientHeight;
      DPR = Math.min(W < 700 ? 1.5 : 2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * DPR)); canvas.height = Math.max(1, Math.round(H * DPR));
      CX = W * (RTL ? 1 - FRAME.cx : FRAME.cx); CY = H * FRAME.cy;
      redraw();
    }
    const running = () => playing && visible && !document.hidden;
    function frame(now) {
      raf = 0;
      if (!running()) { last = 0; return; }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      T += dt;
      if (T >= END) T = 0;
      render(T);
      show();
      raf = window.requestAnimationFrame(frame);
    }
    function schedule() { if (!raf && running()) raf = window.requestAnimationFrame(frame); }
    function redraw() { if (!running() && W > 0) { render(T); show(); } }
    function show() { if (!canvas.classList.contains('on')) { canvas.classList.add('on'); backdrop.classList.add('has-house'); } }

    // The button pauses and plays; pressed means paused.
    const setPlay = (go) => {
      playing = go;
      button.setAttribute('aria-pressed', String(!go));
      if (go) schedule(); else redraw();
    };
    button.addEventListener('click', () => setPlay(!playing));
    button.hidden = false;
    setPlay(playing);

    // The look follows the theme the visitor chose, or the system's.
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    function readTheme() {
      const set = document.documentElement.getAttribute('data-theme');
      paint(set === 'light' || set === 'dark' ? set : darkQuery.matches ? 'dark' : 'light');
      redraw();
    }
    new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    darkQuery.addEventListener('change', readTheme);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(hero);
    document.addEventListener('visibilitychange', schedule);
    new ResizeObserver(resize).observe(backdrop);
    readTheme();
    resize();
    schedule();
  }
})();
