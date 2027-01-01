// Small helpers shared by the drawings of site/components/art/: numbers
// written short, path pieces on the 24-unit grid of the icons, how a drawing
// names itself, and the root <svg> every drawing starts with.
//
// A drawing never holds a colour or a stroke: its parts carry classes that
// site/assets/css/art.css colours from the tokens, and art.css draws every
// svg.art, svg.art-part and svg.icon with no fill, currentColor, a 1.5 stroke
// and round ends and corners, which its parts inherit. A root inside a
// diagram (a part of a figure that names itself) has the class art-part.

import { html, raw } from '../../../tools/lib/html.mjs';

// A coordinate with at most one decimal, and never "-0".
export const f = (value) => {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? '0' : String(rounded);
};

// Pieces of a path: a circle, a rectangle (rounded when r is given) and a
// dot (a zero-length line that the round cap turns into a dot).
export const circle = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
export const rect = (x, y, w, h, r = 0) =>
  r
    ? `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(h - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(-(w - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}v${f(-(h - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z`
    : `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
export const dot = (x, y) => `M${f(x)} ${f(y)}h.01`;

// Nodes joined by lines that stop at the nodes' rims: nodes [[x, y], ...],
// edges [[i, j], ...], every node a circle of radius r. Returns
// { rings, links }, two path strings.
export function mesh(nodes, edges, r, gap = 0) {
  const rings = nodes.map(([x, y]) => circle(x, y, r)).join('');
  const links = edges
    .map(([i, j]) => {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[j];
      const length = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / length;
      const uy = (y2 - y1) / length;
      const cut = r + gap;
      return `M${f(x1 + ux * cut)} ${f(y1 + uy * cut)}L${f(x2 - ux * cut)} ${f(y2 - uy * cut)}`;
    })
    .join('');
  return { rings, links };
}

// How a drawing names itself: decorative unless it has a label.
export const naming = (label) => (label ? html` role="img" aria-label="${label}"` : raw(' aria-hidden="true"'));

// The root of a drawing. `className` names it (art-board, art-signal ...);
// `aspect` is preserveAspectRatio when it is not the default.
export function svg({ className, viewBox, label = '', aspect = '', body }) {
  const ratio = aspect ? raw(` preserveAspectRatio="${aspect}"`) : '';
  return html`<svg class="art ${className}" viewBox="${viewBox}"${ratio}${naming(label)}>${body}</svg>`;
}
