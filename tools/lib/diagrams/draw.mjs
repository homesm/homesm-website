// The SVG of a diagram: its boxes, lines, heads, labels and frames, as paths
// and text with classes, never a colour or a stroke; docs.css draws them
// from the site's tokens, so a diagram follows the light and the dark theme.
// Every number is written with at most one decimal (f of the site's art).

import { esc } from '../html.mjs';
import { circle, f, rect } from '../../../site/components/art/svg.mjs';
import { LABEL, TEXT, TITLE } from './text.mjs';

// The radii: of a box (the site's --radius-2), of a frame (--radius-3), of a
// label's ground, and of a line's turn.
export const RADIUS = { box: 12, frame: 16, ground: 4, turn: 6 };
// An arrowhead: its length and half its width.
const HEAD = { length: 8, half: 4 };

// Lines of text centred on x, the block centred on y; `start` sets them from
// x instead. A line's baseline is a third of its size below its middle.
export function textBlock(lines, x, y, { className = 'dg-text', size = TEXT.size, line = TEXT.line, start = false } = {}) {
  const top = y - (lines.length * line) / 2;
  const spans = lines.map((text, i) => `<tspan x="${f(x)}" y="${f(top + line * i + line / 2 + size * 0.35)}">${esc(text)}</tspan>`).join('');
  return `<text class="${className}${start ? ' dg-from-start' : ''}">${spans}</text>`;
}

// A line through points, its turns rounded.
export function polyline(points, radius = RADIUS.turn) {
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    if (i === points.length - 1) {
      d += `L${f(x)} ${f(y)}`;
      continue;
    }
    const [px, py] = points[i - 1];
    const [nx, ny] = points[i + 1];
    const r = Math.min(radius, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    const [ax, ay] = toward([x, y], [px, py], r);
    const [bx, by] = toward([x, y], [nx, ny], r);
    d += `L${f(ax)} ${f(ay)}Q${f(x)} ${f(y)} ${f(bx)} ${f(by)}`;
  }
  return d;
}

// The point at distance d from a toward b.
const toward = ([ax, ay], [bx, by], d) => {
  const length = Math.hypot(bx - ax, by - ay) || 1;
  return [ax + ((bx - ax) * d) / length, ay + ((by - ay) * d) / length];
};

// A line's points shortened at an end that has a head, so the line stops
// inside the head and does not show beyond its point.
export const shortened = (points, startHead, endHead) => {
  const out = points.map((point) => [...point]);
  if (endHead) out[out.length - 1] = toward(out.at(-1), out.at(-2), HEAD.length - 1);
  if (startHead) out[0] = toward(out[0], out[1], HEAD.length - 1);
  return out;
};

// The heads of a line, at the given point coming from the point before it:
// a filled one, an open one (two strokes) or a cross.
export function head(tip, from, kind = 'filled') {
  const [tx, ty] = tip;
  const length = Math.hypot(tx - from[0], ty - from[1]) || 1;
  const [ux, uy] = [(tx - from[0]) / length, (ty - from[1]) / length];
  const [bx, by] = [tx - ux * HEAD.length, ty - uy * HEAD.length];
  const [px, py] = [-uy * HEAD.half, ux * HEAD.half];
  if (kind === 'cross') {
    const [cx, cy] = [tx - ux * HEAD.half, ty - uy * HEAD.half];
    return `<path class="dg-cross" d="M${f(cx - ux * 4 + px)} ${f(cy - uy * 4 + py)}L${f(cx + ux * 4 - px)} ${f(cy + uy * 4 - py)}M${f(cx - ux * 4 - px)} ${f(cy - uy * 4 - py)}L${f(cx + ux * 4 + px)} ${f(cy + uy * 4 + py)}"/>`;
  }
  const d = `M${f(bx + px)} ${f(by + py)}L${f(tx)} ${f(ty)}L${f(bx - px)} ${f(by - py)}`;
  return kind === 'open' ? `<path class="dg-open" d="${d}"/>` : `<path class="dg-head" d="${d}z"/>`;
}

// A label on its small ground.
export function labelAt(label) {
  const ground = `<path class="dg-ground" d="${rect(label.x - label.w / 2, label.y - label.h / 2, label.w, label.h, RADIUS.ground)}"/>`;
  return ground + textBlock(label.lines, label.x, label.y, { className: 'dg-label', size: LABEL.size, line: LABEL.line });
}

// ---- A flowchart or a state diagram -------------------------------------------

// The SVG body of a graph laid out by layered.mjs, and its bounds.
export function drawGraph(layout) {
  const frames = layout.frames.map((frame) => `<path class="dg-frame" d="${rect(frame.x, frame.y, frame.w, frame.h, RADIUS.frame)}"/>`).join('');
  const lines = layout.lines.map(drawLine).join('');
  const labels = layout.lines.filter((line) => line.label).map((line) => labelAt(line.label)).join('');
  const titles = layout.frames.map((frame) => drawTitle(frame, layout.lines)).join('');
  const nodes = layout.nodes.map(drawNode).join('');
  return { body: frames + lines + labels + titles + nodes, bounds: boundsOf(layout) };
}

function drawLine(line) {
  const points = shortened(line.points, line.startHead, line.endHead);
  const stroke = line.stroke === 'dotted' ? ' dg-dotted' : line.stroke === 'thick' ? ' dg-thick' : '';
  let out = `<path class="dg-line${stroke}" d="${polyline(points)}"/>`;
  if (line.endHead) out += head(line.points.at(-1), line.points.at(-2));
  if (line.startHead) out += head(line.points[0], line.points[1]);
  return out;
}

// A group's title at the top of its frame: at the start unless a line enters
// the frame there, then at the end; where lines enter at both, at the start
// on a ground of the frame's colour, which the lines pass under.
function drawTitle(frame, lines) {
  const pad = 12;
  const titleTop = frame.y + 10;
  const titleBottom = titleTop + frame.titleSize.height;
  const crosses = (x1, x2) =>
    lines.some((line) =>
      line.points.some((point, i) => {
        const next = line.points[i + 1];
        if (!next || Math.abs(point[0] - next[0]) > 0.5) return false;
        const [low, high] = [Math.min(point[1], next[1]), Math.max(point[1], next[1])];
        return point[0] > x1 - 6 && point[0] < x2 + 6 && low < titleBottom + 4 && high > titleTop - 4;
      }),
    );
  const atStart = crosses(frame.x + pad, frame.x + pad + frame.titleSize.width);
  const atEnd = crosses(frame.x + frame.w - pad - frame.titleSize.width, frame.x + frame.w - pad);
  const fromStart = !atStart || atEnd;
  const x = fromStart ? frame.x + pad : frame.x + frame.w - pad;
  const ground = atStart && atEnd ? `<path class="dg-title-ground" d="${rect(x - 4, titleTop - 2, frame.titleSize.width + 8, frame.titleSize.height + 4, RADIUS.ground)}"/>` : '';
  return ground + textBlock(frame.title, x, titleTop + frame.titleSize.height / 2, { className: `dg-title${fromStart ? '' : ' dg-from-end'}`, size: TITLE.size, line: TITLE.line, start: fromStart });
}

// A box in its shape, its text in the middle.
function drawNode(node) {
  const { x, y, w, h } = node;
  const [left, top] = [x - w / 2, y - h / 2];
  let shape;
  switch (node.shape) {
    case 'start':
      return `<path class="dg-dot" d="${circle(x, y, w / 2)}"/>`;
    case 'end':
      return `<path class="dg-ring" d="${circle(x, y, w / 2)}"/><path class="dg-dot" d="${circle(x, y, w / 2 - 4)}"/>`;
    case 'round':
      shape = rect(left, top, w, h, Math.min(h / 2, 20));
      break;
    case 'stadium':
      shape = rect(left, top, w, h, h / 2);
      break;
    case 'circle':
      shape = circle(x, y, w / 2);
      break;
    case 'diamond':
      shape = `M${f(x)} ${f(top)}L${f(x + w / 2)} ${f(y)}L${f(x)} ${f(top + h)}L${f(left)} ${f(y)}z`;
      break;
    case 'cylinder': {
      const ry = 6;
      shape = `M${f(left)} ${f(top + ry)}a${f(w / 2)} ${ry} 0 0 1 ${f(w)} 0v${f(h - 2 * ry)}a${f(w / 2)} ${ry} 0 0 1 ${f(-w)} 0z`;
      const rim = `M${f(left)} ${f(top + ry)}a${f(w / 2)} ${ry} 0 0 0 ${f(w)} 0`;
      return `<path class="dg-box" d="${shape}"/><path class="dg-rim" d="${rim}"/>${textBlock(node.lines, x, y + ry / 2)}`;
    }
    default:
      shape = rect(left, top, w, h, RADIUS.box);
  }
  return `<path class="dg-box" d="${shape}"/>${textBlock(node.lines, x, y)}`;
}

// What a laid-out graph covers: its boxes, frames, lines and labels.
function boundsOf(layout) {
  const boxes = [
    ...layout.nodes.map((node) => [node.x - node.w / 2, node.y - node.h / 2, node.x + node.w / 2, node.y + node.h / 2]),
    ...layout.frames.map((frame) => [frame.x, frame.y, frame.x + frame.w, frame.y + frame.h]),
    ...layout.lines.flatMap((line) => line.points.map(([x, y]) => [x - HEAD.half, y - HEAD.half, x + HEAD.half, y + HEAD.half])),
    ...layout.lines.filter((line) => line.label).map(({ label }) => [label.x - label.w / 2, label.y - label.h / 2, label.x + label.w / 2, label.y + label.h / 2]),
  ];
  return {
    x1: Math.min(...boxes.map((b) => b[0])),
    y1: Math.min(...boxes.map((b) => b[1])),
    x2: Math.max(...boxes.map((b) => b[2])),
    y2: Math.max(...boxes.map((b) => b[3])),
  };
}
