// Line drawings of the boards of site/data/boards.json, by their
// "illustration" id. All are drawn the same way: in isometric view
// (the x axis to the lower right, the y axis to the lower left, z up), from
// boxes, faces and discs, then fitted into one frame of 240 by 170 so the
// cards line up and every drawing has about the same size and weight. Lines
// stay 1.5 px at any size (vector-effect in art.css).
//
//   board(ctx, id, { label, className })   decorative unless it has a label
//
// The parts that matter carry the accent: the processor of a bare board;
// what is alive (a status LED, the light ring) carries the glow.

import { raw } from '../../../tools/lib/html.mjs';
import { f, svg } from './svg.mjs';

const WIDTH = 240;
const HEIGHT = 170;
// The box each drawing is fitted into: narrower than the frame, so a flat
// board is not drawn larger than an enclosure.
const FIT_WIDTH = 196;
const FIT_HEIGHT = 142;
const C30 = Math.cos(Math.PI / 6);
const iso = (x, y, z = 0) => [(x - y) * C30, (x + y) / 2 - z];
// A circle of radius 1 lying flat is an ellipse with these half axes.
const FLAT_RX = Math.sqrt(1.5);
const FLAT_RY = Math.sqrt(0.5);
// The slope on the page of an edge along x, and of one along y.
const SLOPE_X = 0.5 / C30;
const SLOPE_Y = -0.5 / C30;

// Where the line from p along u meets the line through a and b, on the page.
const meet = ([px, py], [ux, uy], [ax, ay], [bx, by]) => {
  const [ex, ey] = [bx - ax, by - ay];
  const t = ((ax - px) * ey - (ay - py) * ex) / (ux * ey - uy * ex);
  return [px + ux * t, py + uy * t];
};

// A drawing in the making: parts in page coordinates, by class. render()
// fits them into the frame and writes one path per class.
class Sketch {
  constructor() {
    this.layers = new Map();
  }

  add(cls, part) {
    if (!this.layers.has(cls)) this.layers.set(cls, []);
    this.layers.get(cls).push(part);
    return this;
  }

  poly(cls, points, closed = false) {
    return this.add(cls, { points, closed });
  }

  ellipse(cls, [x, y], rx, ry) {
    return this.add(cls, { ellipse: [x, y, rx, ry] });
  }

  dot(cls, point) {
    return this.add(cls, { dot: point });
  }

  // A box: its outline and the three edges that meet at the front corner.
  box(cls, x, y, z, w, d, h) {
    const a = iso(x, y, z + h);
    const b = iso(x + w, y, z + h);
    const front = iso(x + w, y + d, z + h);
    const dd = iso(x, y + d, z + h);
    const e = iso(x + w, y, z);
    const ff = iso(x + w, y + d, z);
    const g = iso(x, y + d, z);
    this.poly(cls, [a, b, e, ff, g, dd], true);
    this.poly(cls, [b, front, dd]);
    return this.poly(cls, [front, ff]);
  }

  // A rectangle lying flat at height z.
  flat(cls, x, y, z, w, d) {
    return this.poly(cls, [iso(x, y, z), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z)], true);
  }

  // A shape on the right face (the plane x = X), points as [y, z].
  faceX(cls, X, points, closed = true) {
    return this.poly(cls, points.map(([y, z]) => iso(X, y, z)), closed);
  }

  // A shape on the left face (the plane y = Y), points as [x, z].
  faceY(cls, Y, points, closed = true) {
    return this.poly(cls, points.map(([x, z]) => iso(x, Y, z)), closed);
  }

  // A disc lying flat.
  disc(cls, x, y, z, r) {
    return this.ellipse(cls, iso(x, y, z), r * FLAT_RX, r * FLAT_RY);
  }

  // A small round mark (an LED, a button) on a face, seen nearly round.
  spot(cls, point, r) {
    return this.ellipse(cls, point, r, r);
  }

  // An antenna standing on a back edge: a rod with a round top whose foot
  // is hidden behind the edge. slope is the edge's slope on the page.
  rod(cls, jointCls, foot, slope, length, half = 3.2) {
    const [x, y] = foot;
    const top = y - length;
    const cap = [];
    for (let angle = 180; angle >= 0; angle -= 30) {
      const r = (angle * Math.PI) / 180;
      cap.push([x + half * Math.cos(r), top - half * Math.sin(r)]);
    }
    this.poly(cls, [[x - half, y - slope * half], [x - half, top], ...cap, [x + half, top], [x + half, y + slope * half]]);
    const joint = y - length * 0.32;
    return this.poly(jointCls, [[x - half, joint], [x + half, joint]]);
  }

  // An antenna leaning out from behind the back of a case: a rod from foot
  // to tip (points on the page), drawn from where it rises over the edge
  // through edgeA and edgeB, so its foot stays hidden, with a round tip and
  // the joint of its thicker foot.
  antenna(cls, jointCls, foot, tip, edgeA, edgeB, half = 3.2) {
    const [fx, fy] = foot;
    const [tx, ty] = tip;
    const length = Math.hypot(tx - fx, ty - fy);
    const [ux, uy] = [(tx - fx) / length, (ty - fy) / length];
    const [nx, ny] = [-uy, ux];
    const one = meet([fx + nx * half, fy + ny * half], [ux, uy], edgeA, edgeB);
    const other = meet([fx - nx * half, fy - ny * half], [ux, uy], edgeA, edgeB);
    const cap = [];
    const start = Math.atan2(ny, nx);
    for (let i = 0; i <= 6; i++) {
      const angle = start - (i * Math.PI) / 6;
      cap.push([tx + half * Math.cos(angle), ty + half * Math.sin(angle)]);
    }
    this.poly(cls, [one, ...cap, other]);
    const shown = ((one[0] + other[0]) / 2 - fx) * ux + ((one[1] + other[1]) / 2 - fy) * uy;
    const at = shown + (length - shown) * 0.3;
    const [jx, jy] = [fx + ux * at, fy + uy * at];
    return this.poly(jointCls, [[jx + nx * half, jy + ny * half], [jx - nx * half, jy - ny * half]]);
  }

  render() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const take = (x, y) => {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    };
    for (const parts of this.layers.values()) {
      for (const part of parts) {
        if (part.points) part.points.forEach(([x, y]) => take(x, y));
        else if (part.ellipse) {
          const [x, y, rx, ry] = part.ellipse;
          take(x - rx, y - ry);
          take(x + rx, y + ry);
        } else take(...part.dot);
      }
    }
    const k = Math.min(FIT_WIDTH / (maxX - minX), FIT_HEIGHT / (maxY - minY));
    const ox = (WIDTH - (maxX - minX) * k) / 2 - minX * k;
    const oy = (HEIGHT - (maxY - minY) * k) / 2 - minY * k;
    const at = ([x, y]) => `${f(x * k + ox)} ${f(y * k + oy)}`;
    const paths = [];
    // A dot that follows another dot is written as a move from it (m), from
    // the rounded places of both, so a row of pins repeats one short piece.
    const tenths = (value) => Math.round(value * 10);
    for (const [cls, parts] of this.layers) {
      let last = null;
      const d = parts
        .map((part) => {
          const before = last;
          last = null;
          if (part.points) {
            // the first point where it is, the others as steps from the one
            // before, between the rounded places, so nothing drifts
            const places = part.points.map(([x, y]) => [tenths(x * k + ox), tenths(y * k + oy)]);
            const steps = places.slice(1).map(([x, y], i) => `${f((x - places[i][0]) / 10)} ${f((y - places[i][1]) / 10)}`);
            return `M${f(places[0][0] / 10)} ${f(places[0][1] / 10)}${steps.length ? `l${steps.join(' ')}` : ''}${part.closed ? 'z' : ''}`;
          }
          if (part.ellipse) {
            const [x, y, rx, ry] = part.ellipse;
            const a = f(rx * k);
            const b = f(ry * k);
            return `M${at([x - rx, y])}a${a} ${b} 0 1 0 ${f(2 * rx * k)} 0a${a} ${b} 0 1 0 ${f(-2 * rx * k)} 0`;
          }
          last = [tenths(part.dot[0] * k + ox), tenths(part.dot[1] * k + oy)];
          if (!before) return `M${at(part.dot)}h.01`;
          // the pen stands 0.01 to the right of the dot before
          return `m${((last[0] - before[0]) * 10 - 1) / 100} ${f((last[1] - before[1]) / 10)}h.01`;
        })
        .join('');
      paths.push(cls ? `<path class="${cls}" d="${d}"/>` : `<path d="${d}"/>`);
    }
    return paths.join('');
  }
}

// The opening of a network jack on a face, as [u, v] points: u along the
// face, v up, with the latch's notch on top.
const jack = (u, v, w = 16, h = 10) => {
  const n = w * 0.3;
  return [
    [u, v],
    [u + w, v],
    [u + w, v + h],
    [u + w / 2 + n / 2, v + h],
    [u + w / 2 + n / 2, v + h + 2.6],
    [u + w / 2 - n / 2, v + h + 2.6],
    [u + w / 2 - n / 2, v + h],
    [u, v + h],
  ];
};

// A slot (USB-C) on a face, as [u, v] points.
const slot = (u, v, w, h) => {
  const r = h / 2;
  return [
    [u + r, v],
    [u + w - r, v],
    [u + w, v + r],
    [u + w - r, v + h],
    [u + r, v + h],
    [u, v + r],
  ];
};

// An LED: a glowing dot with a faint halo.
const led = (s, point) => s.spot('a-fg', point, 1.7).spot('a-glow a-soft', point, 4.2);

// The case both SMHUB Nanos have, x to z, and how much of its length is the
// block with the network jack, at its front end.
const NANO = [30, 136, 28, 40];

// What is on that case: rows of vents on its top and, from y = side on, down
// its side, one every so many steps, the pattern of its block, the jack and
// a status LED.
function nanoFaces(s, { side, top = 8, down = 6 }) {
  const [W, D, H, BLOCK] = NANO;
  s.poly('a-2', [iso(0, D - BLOCK, H), iso(W, D - BLOCK, H), iso(W, D - BLOCK, 0)]);
  for (let y = 8; y < D - BLOCK - 6; y += top) for (const x of [7, 15, 23]) s.poly('a-2', [iso(x, y, H), iso(x, y + top / 2, H)]);
  for (let y = side; y < D - BLOCK - 4; y += down) s.faceX('a-2', W, [[y, 4], [y, 13]], false);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) s.dot('a-pin', iso(8 + j * 7, D - BLOCK + 8 + i * 7, H));
  s.faceY('', D, jack(6, 7, 18, 12));
  led(s, iso(W / 2, D - BLOCK - 10, H));
}

const DRAW = {
  // SMHUB Nano, after the product's photo: a long narrow case with the
  // network jack in its front end, an antenna leaning up and away from its
  // far end, rows of vents on top and down its side, a status LED.
  'smhub-nano'(s) {
    const [W, D, H] = NANO;
    const lean = 0.42;
    s.antenna('', 'a-2', iso(W / 2, -3, H / 2), iso(W / 2, -3 - 66 * Math.sin(lean), H / 2 + 66 * Math.cos(lean)), iso(0, 0, H), iso(W, 0, H));
    s.box('', 0, 0, 0, W, D, H);
    nanoFaces(s, { side: 8 });
  },

  // SMHUB NanoMR, after the product's photos: the Nano's case with two
  // antennas, one out of each side near its far end. The left one's foot is
  // behind the case; the right one stands before it on its plug, which
  // covers a piece of the case's far edge. Its vents are fewer, for the case
  // is drawn smaller beside its antennas.
  'smhub-nanomr'(s) {
    const [W, D, H] = NANO;
    const [at, z, plug, r, half, rod, lean] = [10, 17, 17, 3, 3.2, 74, 0.32];
    const [out, up] = [rod * Math.sin(lean), z + rod * Math.cos(lean)];
    s.antenna('', 'a-2', iso(-plug, at, z), iso(-plug - out, at, up), iso(0, 0, H), iso(0, D, H));

    const [hinge, tip] = [iso(W + plug, at, z), iso(W + plug + out, at, up)];
    const length = Math.hypot(tip[0] - hinge[0], tip[1] - hinge[1]);
    const u = [(tip[0] - hinge[0]) / length, (tip[1] - hinge[1]) / length];
    // a point beside the antenna's axis: along it from the hinge, and across
    const by = (along, across) => [hinge[0] + u[0] * along - u[1] * across, hinge[1] + u[1] * along + u[0] * across];
    const round = (along, way) => [0, 1, 2, 3, 4, 5, 6].map((i) => by(along + way * half * Math.sin((i * Math.PI) / 6), way * half * Math.cos((i * Math.PI) / 6)));
    s.poly('', [...round(length, 1), ...round(-5, -1)], true);
    s.poly('a-2', [by(length * 0.3, half), by(length * 0.3, -half)]);
    const side = (dz) => meet(iso(W, at, z + dz), [C30, 0.5], by(0, -half), by(length, -half));
    s.poly('', [side(r), iso(W, at, z + r), iso(W, at, z - r), side(-r)]);

    const [far, front, left] = [iso(W, 0, H), iso(W, D, H), iso(0, D, H)];
    s.poly('', [iso(W + at, at, z - r), iso(W, 0, 0), iso(W, D, 0), iso(0, D, 0), left, iso(0, 0, H), far, iso(W + at, at, z + r)]);
    s.poly('', [far, front, left]).poly('', [front, iso(W, D, 0)]);
    nanoFaces(s, { side: 22, top: 12, down: 9 });
  },

  // SMHUB Essentials and Premium, after the product's photo: a case wider
  // than deep with its front corners cut, two antennas leaning apart from
  // behind it, vents along the back of the top and in front, a row of
  // status LEDs and the button, the network port on its side and two USB
  // ports in front.
  smhub(s) {
    const [W, D, H, CX, CY] = [112, 76, 28, 16, 7];
    const top = [[0, 0], [W, 0], [W, D - CY], [W - CX, D], [CX, D], [0, D - CY]];
    const back = [iso(0, 0, H), iso(W, 0, H)];
    const [lean, rod] = [0.3, 74];
    s.antenna('', 'a-2', iso(14, -3, H - 8), iso(14 - rod * Math.sin(lean), -3, H - 8 + rod * Math.cos(lean)), ...back);
    s.antenna('', 'a-2', iso(W - 14, -3, H - 8), iso(W - 14 + rod * Math.sin(lean), -3, H - 8 + rod * Math.cos(lean)), ...back);
    s.poly('', top.map(([x, y]) => iso(x, y, H)), true);
    for (const [x, y] of top.slice(1)) s.poly('', [iso(x, y, H), iso(x, y, 0)]);
    s.poly('', top.slice(1).map(([x, y]) => iso(x, y, 0)));
    for (let x = 26; x <= W - 26; x += 5) s.poly('a-2', [iso(x, 5, H), iso(x, 12, H)]);
    for (let x = CX + 12; x <= W - CX - 12; x += 4.5) s.faceY('a-2', D, [[x, 11], [x, 23]], false);
    s.faceY('', D, slot(CX + 6, 3.5, 11, 3.6)).faceY('', D, slot(CX + 22, 3.5, 11, 3.6));
    for (const x of [42, 48, 54]) s.spot('', iso(x, D - 24, H), 1.3);
    led(s, iso(36, D - 24, H));
    s.disc('', 80, D - 24, H, 4.5);
    s.faceX('', W, jack(18, 7, 20, 11));
  },

  // Milk-V Duo S: a bare small board with the processor, rows of pin
  // holes, a network jack and a USB-C port.
  'duo-s'(s) {
    const [W, D, T] = [86, 86, 3];
    s.box('', 0, 0, 0, W, D, T);
    for (const [x, y] of [[6, 6], [80, 6], [6, 80]]) s.disc('a-2', x, y, T, 2.6);
    for (let i = 0; i < 12; i++) {
      s.dot('a-pin', iso(16 + i * 5, 5, T)).dot('a-pin', iso(16 + i * 5, 9.5, T));
      s.dot('a-pin', iso(5, 16 + i * 5, T)).dot('a-pin', iso(9.5, 16 + i * 5, T));
    }
    // The jack stands in the front corner, where nothing is behind it.
    s.box('a-acc', 28, 18, T, 22, 22, 2.6).dot('a-acc', iso(31.5, 21.5, T + 2.6));
    s.box('', 58, 22, T, 12, 11, 1.6);
    s.box('', 16, 46, T, 11, 9, 1.6);
    s.box('', 62, 60, T, 24, 24, 14).faceX('', W, jack(64, T + 2.2, 16, 8.5));
    s.box('', 24, 78, T, 12, 8, 4).faceY('', D, slot(25.5, T + 1, 9, 2.2));
    s.disc('a-fg', 46, 70, T, 1.4).disc('a-glow a-soft', 46, 70, T, 3.4);
  },

  // Luckfox Pico Ultra: a bare tiny board with the processor, its eMMC
  // memory, a network jack and pads along its edges.
  'pico-ultra'(s) {
    const [W, D, T] = [112, 50, 3];
    s.box('', 0, 0, 0, W, D, T);
    for (let i = 0; i < 13; i++) {
      s.dot('a-pin', iso(8 + i * 6, 3.5, T));
      if (i > 2 && i < 13) s.dot('a-pin', iso(8 + i * 6, D - 3.5, T));
    }
    s.box('a-acc', 38, 13, T, 18, 18, 2.4).dot('a-acc', iso(41, 16, T + 2.4));
    s.box('', 62, 12, T, 16, 13, 1.8).dot('a-2', iso(65, 15, T + 1.8));
    s.box('', 86, 26, T, 22, 24, 13).faceX('', 108, jack(30, T + 2, 16, 8));
    s.box('', 4, 42, T, 12, 8, 3.5).faceY('', D, slot(5.5, T + 0.8, 9, 2));
    s.disc('a-fg', 28, 34, T, 1.4).disc('a-glow a-soft', 28, 34, T, 3.4);
  },

  // A Raspberry Pi, without its logo: a board the size of a card, the
  // 40-pin header along its back long edge, the processor's square, the
  // mounting holes, and on its short edge the two stacked USB blocks and
  // the network jack.
  'raspberry-pi'(s) {
    const [W, D, T] = [85, 56, 3];
    s.box('', 0, 0, 0, W, D, T);
    for (const [x, y] of [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]]) s.disc('a-2', x, y, T, 1.8);
    s.box('', 8, 1, T, 51, 5, 2.4);
    for (let i = 0; i < 20; i++) s.dot('a-pin', iso(9.3 + i * 2.54, 2.4, T + 2.4)).dot('a-pin', iso(9.3 + i * 2.54, 4.9, T + 2.4));
    s.box('a-acc', 26, 20, T, 15, 15, 1.4).dot('a-acc', iso(28, 22, T + 1.4));
    for (const y of [2, 20]) s.box('', W - 18, y, T, 20, 14, 16).faceX('', W + 2, slot(y + 2, T + 2, 10, 4.2)).faceX('', W + 2, slot(y + 2, T + 9.5, 10, 4.2));
    s.box('', W - 20, 38, T, 22, 17, 13.5).faceX('', W + 2, jack(39.5, T + 1.5, 14, 8));
    led(s, iso(3, 40, T));
  },

  // A small single-board computer, one of many and none in particular: a
  // squarer board, a heat sink with its fins on the processor, a row of
  // pins along two edges, one network jack and one USB port.
  sbc(s) {
    const [W, D, T] = [64, 60, 3];
    s.box('', 0, 0, 0, W, D, T);
    for (let i = 0; i < 12; i++) s.dot('a-pin', iso(10 + i * 3.6, 3, T)).dot('a-pin', iso(3, 10 + i * 3.6, T));
    s.box('a-acc', 14, 14, T, 20, 20, 7);
    for (let x = 18; x < 34; x += 4) s.poly('a-acc', [iso(x, 14, T + 7), iso(x, 34, T + 7)]);
    s.box('', W - 18, 6, T, 20, 16, 13).faceX('', W + 2, jack(7.5, T + 1.5, 13, 8));
    s.box('', W - 15, 32, T, 17, 13, 7).faceX('', W + 2, slot(34, T + 2, 9, 3.4));
    led(s, iso(10, D - 6, T));
  },

  // A laptop, open: a thin base with its keys and touchpad, the lid
  // standing behind it with its screen.
  laptop(s) {
    const [W, D, H, L] = [120, 80, 5, 76];
    s.box('', 0, -4, H, W, 4, L);
    s.faceY('a-2', 0, [[7, H + 7], [W - 7, H + 7], [W - 7, H + L - 9], [7, H + L - 9]]);
    s.box('', 0, 0, 0, W, D, H);
    s.flat('a-2', 9, 7, H, W - 18, 36);
    for (let i = 1; i < 4; i++) s.poly('a-2', [iso(9, 7 + i * 9, H), iso(W - 9, 7 + i * 9, H)]);
    s.flat('a-2', W / 2 - 18, 50, H, 36, 22);
    led(s, iso(W - 12, D, H / 2));
  },

  // A desktop PC: a tower, its front with the drive bay, the power button
  // and a vent, a window in its side.
  desktop(s) {
    const [W, D, H] = [46, 96, 100];
    s.box('', 0, 0, 0, W, D, H);
    s.faceY('a-2', D, [[6, H - 10], [W - 6, H - 10]], false).faceY('a-2', D, [[6, H - 18], [W - 6, H - 18]], false);
    s.spot('', iso(W / 2, D, H - 31), 4.4).spot('a-fg', iso(W / 2, D, H - 31), 1.7);
    for (let z = 12; z <= 48; z += 6) s.faceY('a-2', D, [[10, z], [W - 10, z]], false);
    s.faceX('a-2', W, [[12, 12], [D - 12, 12], [D - 12, H - 12], [12, H - 12]]);
  },

  // An Android tablet standing in landscape: its screen with the tiles of
  // the home screen, one of them lit, and the camera in its frame.
  'android-tablet'(s) {
    const [W, D, H] = [124, 5, 82];
    s.box('', 0, 0, 0, W, D, H);
    s.faceY('a-2', D, [[5, 5], [W - 5, 5], [W - 5, H - 5], [5, H - 5]]);
    s.spot('', iso(W / 2, D, H - 2.5), 1.1);
    const [x0, z0, w, h, gap] = [13, 13, 28.6, 25, 6];
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 2; r++) {
        const x = x0 + c * (w + gap);
        const z = z0 + r * (h + gap);
        s.faceY(c === 0 && r === 1 ? 'a-acc' : 'a-2', D, [[x, z], [x + w, z], [x + w, z + h], [x, z + h]]);
      }
    }
  },

  // A MacBook, open: a thin base with its keys, a wide touchpad and the
  // notch in its front edge, the lid with the notch at the top of its
  // screen.
  macbook(s) {
    const [W, D, H, L] = [124, 82, 3.5, 78];
    s.box('', 0, -3, H, W, 3, L);
    s.faceY('a-2', 0, [[5, H + 5], [W - 5, H + 5], [W - 5, H + L - 5], [5, H + L - 5]]);
    s.faceY('', 0, [[W / 2 - 10, H + L - 5], [W / 2 - 10, H + L - 9], [W / 2 + 10, H + L - 9], [W / 2 + 10, H + L - 5]], false);
    s.box('', 0, 0, 0, W, D, H);
    s.flat('a-2', 12, 7, H, W - 24, 34);
    for (let i = 1; i < 5; i++) s.poly('a-2', [iso(12, 7 + i * 6.8, H), iso(W - 12, 7 + i * 6.8, H)]);
    s.flat('a-2', W / 2 - 27, 48, H, 54, 28);
    s.faceY('', D, [[W / 2 - 9, H], [W / 2 - 7, H - 1.6], [W / 2 + 7, H - 1.6], [W / 2 + 9, H]], false);
  },

  // A mini PC: a low square box, ports in front, vents on the side.
  'mini-pc'(s) {
    const [W, D, H] = [100, 100, 32];
    s.box('', 0, 0, 0, W, D, H);
    s.flat('a-2', 6, 6, H, W - 12, D - 12);
    s.faceY('', D, [[14, 11], [27, 11], [27, 17], [14, 17]]).faceY('', D, [[33, 11], [46, 11], [46, 17], [33, 17]]);
    s.faceY('a-2', D, [[16.5, 13], [24.5, 13]], false).faceY('a-2', D, [[35.5, 13], [43.5, 13]], false);
    s.spot('', iso(56, D, 14), 1.8);
    s.spot('', iso(84, D, 16), 4.4).spot('a-fg', iso(84, D, 16), 1.7);
    for (let i = 0; i < 7; i++) s.faceX('a-2', W, [[20 + i * 9, 10], [20 + i * 9, 23]], false);
  },
};

export const BOARDS = Object.keys(DRAW);
const drawn = new Map();

export function board(ctx, id, { label = '', className = '' } = {}) {
  if (!DRAW[id]) throw new Error(`No board drawing "${id}": the drawings are ${BOARDS.join(', ')}`);
  if (!drawn.has(id)) {
    const sketch = new Sketch();
    DRAW[id](sketch);
    drawn.set(id, sketch.render());
  }
  return svg({ className: [`art-board art-ns art-board-${id}`, className].filter(Boolean).join(' '), viewBox: `0 0 ${WIDTH} ${HEIGHT}`, label, body: raw(drawn.get(id)) });
}
