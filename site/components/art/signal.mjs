// The signal graph behind the first page's hero (requirements 6.4): the hub
// at the centre of its own picture, eight devices around it in rings, thin
// curved lines from the hub to each, and now and then a short pulse of light
// along a line. The lamp is on. Wide (16:9) and decorative; the left part is
// kept sparse for the text above it, and art.css fades the edges into the
// page and mirrors the picture on a right-to-left page.
//
//   signalGraph(ctx, { label, className })
//
// The pulses move only when the visitor allows motion; then each line
// carries one pulse every twelve seconds, one line after the other. With
// reduced motion three pulses stand still on their lines.

import { raw } from '../../../tools/lib/html.mjs';
import { DEVICE } from './icons.mjs';
import { circle, f, svg } from './svg.mjs';

const HUB = [1010, 450];
const HUB_RIM = 50;
const NODE_RIM = 34;
// out: the hub sends to the device; in: the device reports to the hub.
// still: the pulses shown when nothing moves.
const NODES = [
  { id: 'lamp', at: [1300, 200], flow: 'out', delay: 1, on: true },
  { id: 'motion', at: [1130, 790], flow: 'in', delay: 2, still: true },
  { id: 'lock', at: [830, 760], flow: 'out', delay: 3 },
  { id: 'thermostat', at: [730, 540], flow: 'in', delay: 4 },
  { id: 'plug', at: [1450, 440], flow: 'out', delay: 5, still: true },
  { id: 'camera', at: [990, 130], flow: 'in', delay: 6 },
  { id: 'blind', at: [760, 250], flow: 'out', delay: 7, still: true },
  { id: 'speaker', at: [1370, 700], flow: 'out', delay: 8 },
];
// Faint links between neighbours: the devices form a network of their own.
const MESH = [['camera', 'lamp'], ['plug', 'speaker'], ['lock', 'motion'], ['thermostat', 'blind']];

const unit = ([x1, y1], [x2, y2]) => {
  const length = Math.hypot(x2 - x1, y2 - y1);
  return [(x2 - x1) / length, (y2 - y1) / length];
};
const pt = ([x, y]) => `${f(x)} ${f(y)}`;

// The curve from the hub to a node: bowed to one side, cut at the hub's and
// the node's rims.
const curve = (node, i) => {
  const [x, y] = node.at;
  const mid = [(HUB[0] + x) / 2, (HUB[1] + y) / 2];
  const length = Math.hypot(x - HUB[0], y - HUB[1]);
  const [ux, uy] = unit(HUB, node.at);
  const bow = (i % 2 ? -1 : 1) * length * 0.14;
  const control = [mid[0] - uy * bow, mid[1] + ux * bow];
  const [sx, sy] = unit(HUB, control);
  const [ex, ey] = unit(control, node.at);
  const start = [HUB[0] + sx * HUB_RIM, HUB[1] + sy * HUB_RIM];
  const end = [x - ex * NODE_RIM, y - ey * NODE_RIM];
  return { start, control, end };
};

let body;
const draw = () => {
  const byId = Object.fromEntries(NODES.map((node) => [node.id, node]));
  // A soft glow round the hub: discs of faint light, one on the other.
  const halo = [160, 138, 118, 100, 84, 70, 58].map((r) => `<circle class="sg-halo" cx="${HUB[0]}" cy="${HUB[1]}" r="${r}"/>`).join('');
  const rings = [230, 390].map((r) => `<circle class="sg-orbit" cx="${HUB[0]}" cy="${HUB[1]}" r="${r}"/>`).join('');
  const mesh = MESH.map(([a, b]) => {
    const [ux, uy] = unit(byId[a].at, byId[b].at);
    const [x1, y1] = byId[a].at;
    const [x2, y2] = byId[b].at;
    return `M${pt([x1 + ux * NODE_RIM, y1 + uy * NODE_RIM])}L${pt([x2 - ux * NODE_RIM, y2 - uy * NODE_RIM])}`;
  }).join('');
  const links = NODES.map((node, i) => {
    const { start, control, end } = curve(node, i);
    const outward = `M${pt(start)}Q${pt(control)} ${pt(end)}`;
    const pulse = node.flow === 'out' ? outward : `M${pt(end)}Q${pt(control)} ${pt(start)}`;
    const classes = ['sg-pulse', `d${node.delay}`, node.still ? 'sg-still' : ''].filter(Boolean).join(' ');
    return `<path class="sg-link" d="${outward}"/><path class="${classes}" d="${pulse}" pathLength="100"/>`;
  }).join('');
  const nodes = NODES.map((node) => {
    const [x, y] = node.at;
    // The device glyph is drawn on its 24-unit grid, one and a half times.
    const classes = ['sg-node', `sg-${node.flow}`, `d${node.delay}`, node.on ? 'sg-on' : ''].filter(Boolean).join(' ');
    const glow = node.on ? `<path class="sg-lamp-glow" d="${circle(12, 12, 26)}"/>` : '';
    return `<g class="${classes}" transform="translate(${f(x - 18)} ${f(y - 18)}) scale(1.5)">${glow}<circle class="sg-ring" cx="12" cy="12" r="20"/><path class="sg-glyph" d="${DEVICE[node.id]}"/></g>`;
  }).join('');
  // The hub: the app's mark, drawn in line, at the centre.
  const hub = `<g class="sg-hub" transform="translate(${HUB[0] - 36} ${HUB[1] - 36}) scale(2.25)"><rect width="32" height="32" rx="9"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z"/></g>`;
  return `${halo}${rings}<path class="sg-mesh" d="${mesh}"/>${links}${nodes}${hub}`;
};

// className adds classes, such as art-cover for the hero's background.
export function signalGraph(ctx, { label = '', className = '' } = {}) {
  body ??= draw();
  return svg({ className: ['art-signal art-ns', className].filter(Boolean).join(' '), viewBox: '0 0 1600 900', aspect: 'xMidYMid slice', label, body: raw(body) });
}

export const SIGNAL_DEVICES = NODES.map((node) => node.id);
