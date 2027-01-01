// The diagrams of HomeSM's documents: every ```mermaid block is drawn when
// the site is built, as an inline SVG, by the site's own code (no Mermaid,
// no other package). It reads the kinds the documents write, flowcharts,
// sequence diagrams and state diagrams, and refuses anything it cannot draw
// with the line, so a diagram is never shown wrong.
//
//   drawDiagram(source)               { svg, kind, count, width, height, direction, wrap }
//   diagramFigure(source, { name })   the figure a document shows: the drawing,
//                                     as wide as the text or narrower, and the
//                                     Mermaid text below it
//
// A diagram is laid out for the documents' text column (TARGET units wide,
// the column is 584 px at its widest): the words of its boxes and labels are
// broken into shorter lines until it fits, and a flowchart from start to end
// that still does not fit is laid out from top to bottom. It never scrolls:
// it is drawn as wide as the column allows and never larger than its size.
//
// Its parts: source.mjs reads lines and names the line of an error; text.mjs
// says how wide words are; flowchart.mjs and state.mjs read their kinds into
// a graph that layered.mjs lays out and draw.mjs draws; sequence.mjs reads,
// lays out and draws a sequence diagram. docs.css colours every part from the
// site's tokens.

import { esc } from '../html.mjs';
import { f } from '../../../site/components/art/svg.mjs';
import { drawGraph } from './draw.mjs';
import { readFlowchart } from './flowchart.mjs';
import { layoutGraph } from './layered.mjs';
import { drawSequence, readSequence } from './sequence.mjs';
import { DiagramError, statements } from './source.mjs';
import { readState } from './state.mjs';

export { DiagramError } from './source.mjs';

// Room around a drawing inside its viewBox; the width it is laid out for;
// the lengths of line, in characters, a flowchart's words are tried at,
// longest first.
const MARGIN = 4;
export const TARGET = 600;
const WRAPS = [28, 24, 20, 18];

// The kinds, by the word a diagram starts with.
const KINDS = [
  [/^(flowchart|graph)\b/, 'flowchart'],
  [/^sequenceDiagram\b/, 'sequence'],
  [/^stateDiagram(-v2)?\b/, 'state'],
];

export function kindOf(source) {
  const first = statements(source)[0];
  if (!first) throw new DiagramError(1, 'the diagram is empty');
  const kind = KINDS.find(([test]) => test.test(first.text))?.[1];
  if (!kind) throw new DiagramError(first.line, `"${first.text}": this kind of diagram is not drawn by this site; it draws flowcharts, sequence diagrams and state diagrams`);
  return kind;
}

// A diagram drawn: its SVG, its kind, how many parts or steps it has, its
// size and the direction it was laid out in.
export function drawDiagram(source, { name = 'Diagram' } = {}) {
  const kind = kindOf(source);
  let drawn;
  let count;
  if (kind === 'sequence') {
    drawn = fitting(drawSequence(readSequence(source), { width: TARGET - 2 * MARGIN }));
    count = drawn.count;
  } else {
    const graph = kind === 'flowchart' ? readFlowchart(source) : readState(source);
    drawn = layoutFitting(graph);
    count = [...graph.nodes.values()].filter((node) => node.shape !== 'start' && node.shape !== 'end').length;
  }
  const { x1, y1 } = drawn.bounds;
  const { width, height } = drawn;
  const label = `${name}: a diagram of ${count} ${UNITS[kind](count)}`;
  const svg = `<svg class="dg dg-${kind}" viewBox="${f(x1 - MARGIN)} ${f(y1 - MARGIN)} ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">${drawn.body}</svg>`;
  return { svg, kind, count, width, height, direction: drawn.direction ?? null, wrap: drawn.wrap, label };
}

// A drawing with its size, margin included.
const fitting = (drawn) => ({
  ...drawn,
  width: Math.ceil(drawn.bounds.x2 - drawn.bounds.x1 + 2 * MARGIN),
  height: Math.ceil(drawn.bounds.y2 - drawn.bounds.y1 + 2 * MARGIN),
});

// A flowchart or a state diagram laid out to fit TARGET: in its own
// direction with ever shorter lines of words, then (start to end only) top
// to bottom the same way; the first that fits, or the narrowest.
function layoutFitting(graph) {
  const directions = graph.direction === 'LR' ? ['LR', 'TB'] : ['TB'];
  let narrowest;
  for (const direction of directions) {
    for (const wrap of WRAPS) {
      const drawn = { ...fitting(drawGraph(layoutGraph({ ...graph, direction }, { wrap }))), direction, wrap };
      if (drawn.width <= TARGET) return drawn;
      if (!narrowest || drawn.width < narrowest.width) narrowest = drawn;
    }
  }
  return narrowest;
}

const UNITS = {
  flowchart: (n) => (n === 1 ? 'part' : 'parts'),
  state: (n) => (n === 1 ? 'state' : 'states'),
  sequence: (n) => (n === 1 ? 'step' : 'steps'),
};

// The figure of a document's diagram, written left to right on every page:
// the drawing in its frame, and its Mermaid text under it.
export function diagramFigure(source, { name } = {}) {
  const drawing = drawDiagram(source, { name });
  return `<figure class="diagram" dir="ltr">
<div class="diagram-frame">${drawing.svg}</div>
<details class="diagram-text">
<summary>The diagram as text</summary>
<pre tabindex="0"><code class="language-mermaid">${esc(source)}</code></pre>
</details>
</figure>
`;
}
