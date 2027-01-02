// The documents' diagrams: the site's own reader and layout of their Mermaid
// text (tools/lib/diagrams/), first on small diagrams of each kind and on
// lines it must refuse; then on the built site, where every Mermaid block of
// a document is a drawing, named, with its text beside it, no wider than
// the text column it is laid out for and never in anything that scrolls, and
// every flowchart and state diagram is laid out without a box over another,
// a line through a box or a line that misses its box.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { decode, classesOfTag, elementsOf, fail, step, proves, testPage, walk } from './common.mjs';
import { declarationsOf } from './css.mjs';
import { drawDiagram, kindOf, TARGET } from '../lib/diagrams/index.mjs';
import { readFlowchart } from '../lib/diagrams/flowchart.mjs';
import { layoutGraph } from '../lib/diagrams/layered.mjs';
import { readSequence } from '../lib/diagrams/sequence.mjs';
import { readState } from '../lib/diagrams/state.mjs';

// What a diagram cannot be drawn from, as "line n: message".
const refusal = (source) => {
  try {
    drawDiagram(source);
    return [];
  } catch (error) {
    return [`line ${error.line}: ${error.message}`];
  }
};

// How many of a class a drawing has.
const count = (svg, className) => (svg.match(new RegExp(`class="${className}"`, 'g')) ?? []).length;

// ---- The layout ---------------------------------------------------------------

const inside = (x, y, box, margin = 0) => x > box.x - box.w / 2 + margin && x < box.x + box.w / 2 - margin && y > box.y - box.h / 2 + margin && y < box.y + box.h / 2 - margin;
const overlaps = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.5 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.5;
// The points of a straight piece of line, every 2 units.
const along = ([x1, y1], [x2, y2]) => {
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
  return Array.from({ length: steps + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps]);
};
const onBorder = ([x, y], box) => {
  const [left, right, top, bottom] = [box.x - box.w / 2, box.x + box.w / 2, box.y - box.h / 2, box.y + box.h / 2];
  const near = (a, b) => Math.abs(a - b) < 0.6;
  return ((near(y, top) || near(y, bottom)) && x >= left - 0.6 && x <= right + 0.6) || ((near(x, left) || near(x, right)) && y >= top - 0.6 && y <= bottom + 0.6);
};

// The faults of a laid-out graph: boxes over boxes, a label over a box or a
// label, a piece of line that is not straight across or along, a line that
// does not start and end on the side of its boxes, a line through another
// box, a frame without one of its boxes or with a box of another.
export const layoutProblems = (graph, layout) => {
  const found = [];
  const boxes = new Map(layout.nodes.map((node) => [node.id, node]));
  const labels = layout.lines.filter((line) => line.label).map((line) => line.label);
  layout.nodes.forEach((a, i) => layout.nodes.slice(i + 1).forEach((b) => overlaps(a, b) && found.push(`the boxes "${a.id}" and "${b.id}" overlap`)));
  for (const label of labels) {
    for (const node of layout.nodes) if (overlaps(label, node)) found.push(`the label "${label.lines.join(' ')}" lies over the box "${node.id}"`);
    for (const other of labels) if (other !== label && overlaps(label, other)) found.push(`the labels "${label.lines.join(' ')}" and "${other.lines.join(' ')}" overlap`);
  }
  for (const line of layout.lines) {
    const name = `the line from "${line.ends[0]}" to "${line.ends[1]}"`;
    line.points.slice(1).forEach(([x, y], i) => {
      const [px, py] = line.points[i];
      if (Math.abs(x - px) > 0.05 && Math.abs(y - py) > 0.05) found.push(`${name} has a piece that is neither straight across nor along`);
    });
    if (!onBorder(line.points[0], boxes.get(line.ends[0])) || !onBorder(line.points.at(-1), boxes.get(line.ends[1]))) found.push(`${name} does not start and end on the sides of its boxes`);
    for (const node of layout.nodes) {
      if (line.ends.includes(node.id)) continue;
      if (line.points.slice(1).some((point, i) => along(line.points[i], point).some(([x, y]) => inside(x, y, node, 1)))) found.push(`${name} runs through the box "${node.id}"`);
    }
  }
  for (const frame of layout.frames) {
    const members = new Set(graph.groups.find((group) => group.id === frame.id).nodes);
    const box = { x: frame.x + frame.w / 2, y: frame.y + frame.h / 2, w: frame.w, h: frame.h };
    for (const node of layout.nodes) {
      const within = inside(node.x, node.y, box) && overlaps(node, box) && Math.abs(node.x - box.x) + node.w / 2 <= box.w / 2 && Math.abs(node.y - box.y) + node.h / 2 <= box.h / 2;
      if (members.has(node.id) && !within) found.push(`the box "${node.id}" is not inside the frame of "${frame.id}"`);
      if (!members.has(node.id) && overlaps(node, box)) found.push(`the box "${node.id}" lies in the frame of "${frame.id}", which is not its group`);
    }
  }
  return found;
};

// A flowchart or a state diagram read and laid out as it is drawn (in the
// direction and with the lines of words that make it fit), and its faults.
const laidOut = (source) => {
  const graph = kindOf(source) === 'state' ? readState(source) : readFlowchart(source);
  const { direction, wrap } = drawDiagram(source);
  return layoutProblems(graph, layoutGraph({ ...graph, direction }, { wrap }));
};

// A diagram wider than the text column it is laid out for.
const tooWide = (source) => {
  const { width } = drawDiagram(source);
  return width > TARGET ? [`it is ${width} units wide, more than the ${TARGET} it is laid out for`] : [];
};

// ---- Small diagrams -------------------------------------------------------------

const FLOW_TB = `flowchart TB
  people["People"] --> faces
  others["Other systems"] --> faces
  subgraph core["Core: one process"]
    faces["Faces: web UI, API, bridges"]
    access(["Access"])
    model[("Home model")]
    faces --> access
    access -->|"one command path"| model
    access -.-> model
  end
  model ==>|module contract| local{"Modules on this node"}
  model <--> remote(("Other nodes"))
  local --- remote`;
const FLOW_LR = `flowchart LR
  %% a chain, and a link to itself
  home["Home"] --> floor["Floors"] --> room["Rooms"]
  room -->|checks itself| room`;
const STATE = `stateDiagram-v2
  [*] --> none
  none --> active: linked
  active --> grace: a payment failed
  grace --> active: paid
  state "Ended for good" as ended
  grace --> ended
  ended --> [*]`;
const SEQUENCE = `sequenceDiagram
  participant H as Home
  participant R as Relay
  H->>R: hello
  R-->>H: welcome
  R->>R: check the token
  Note over H,R: a tunnel
  alt no trial
    H-)R: pay
  else trial
    H-xR: no payment
  end
  rect rgb(200, 220, 255)
    V->>H: a visitor named only here
  end`;
// Wide ones: a chain that does not fit start to end, and six participants
// with long names and messages, the last talking to itself.
const CHAIN = `flowchart LR
  a["The first part of a long chain"] --> b["The second part of a long chain"] --> c["The third part of a long chain"] --> d["The fourth part of a long chain"] --> e["The last part of the chain"]`;
const SIX = `sequenceDiagram
  participant O as The owner of the home
  participant H as The home's machine
  participant A as Account service and pages
  participant S as The payment provider
  participant R as Relays of the group
  participant C as Certificate authority
  O->>C: a message from the first participant to the last, long enough to be broken
  H->>A: request a link code with the hub's public key, the home's name and version
  C->>C: check the name on port 443 once more
  C-->>O: done`;

export const diagramRules = step('the diagrams: the reader and the layout of flowcharts, state and sequence diagrams on small diagrams of each kind, and every line they cannot draw refused with its line', () => {
  const problems = [];
  const expect = (ok, what) => ok || problems.push(what);
  // A flowchart: its nodes, groups, links and shapes as written.
  const tb = readFlowchart(FLOW_TB);
  expect(tb.direction === 'TB' && tb.nodes.size === 7 && tb.edges.length === 8, `the flowchart TB was read as ${tb.nodes.size} nodes and ${tb.edges.length} links, expected 7 and 8`);
  expect(JSON.stringify(tb.groups[0].nodes) === '["faces","access","model"]' && tb.groups[0].title === 'Core: one process', `the subgraph of the flowchart TB holds ${JSON.stringify(tb.groups[0].nodes)}`);
  expect(['stadium', 'cylinder', 'diamond', 'circle'].every((shape, i) => tb.nodes.get(['access', 'model', 'local', 'remote'][i]).shape === shape), 'the shapes of the flowchart TB were not read as written');
  const kinds = tb.edges.map((edge) => `${edge.stroke}${edge.startHead ? '<' : ''}${edge.endHead ? '>' : ''}:${edge.label}`).join(' ');
  expect(kinds === 'solid>: solid>: solid>: solid>:one command path dotted>: thick>:module contract solid<>: solid:', `the links of the flowchart TB were read as ${kinds}`);
  const drawnTb = drawDiagram(FLOW_TB, { name: 'How it is built' });
  expect(drawnTb.svg.includes('role="img" aria-label="How it is built: a diagram of 7 parts"') && /viewBox="-?[\d.]+ -?[\d.]+ \d+ \d+"/.test(drawnTb.svg), 'the flowchart TB is not an image named "How it is built: a diagram of 7 parts" with a viewBox');
  expect(count(drawnTb.svg, 'dg-frame') === 1 && count(drawnTb.svg, 'dg-ground') === 2 && count(drawnTb.svg, 'dg-head') === 8 && count(drawnTb.svg, 'dg-line dg-dotted') === 1 && count(drawnTb.svg, 'dg-line dg-thick') === 1, 'the flowchart TB is not drawn with one frame, two labels, eight heads, one dotted and one thick line');
  expect(!/ style=|<script|fill="|stroke="/.test(drawnTb.svg), 'a drawing holds a style, a script, a fill or a stroke');
  // A chain on one line and a link to itself, start to end.
  const lr = readFlowchart(FLOW_LR);
  expect(lr.edges.map((edge) => `${edge.from}-${edge.to}`).join(' ') === 'home-floor floor-room room-room', 'the chain of the flowchart LR was not read link by link');
  const drawnLr = drawDiagram(FLOW_LR);
  expect(drawnLr.count === 3 && drawnLr.width > drawnLr.height && drawnLr.svg.includes('>checks itself<'), 'the flowchart LR is not drawn start to end with the label of its loop');
  // A state diagram: one start, one end, its states' texts and labels.
  const state = readState(STATE);
  expect(state.nodes.size === 6 && state.nodes.get('ended').text === 'Ended for good', `the state diagram was read as ${state.nodes.size} states`);
  const drawnState = drawDiagram(STATE, { name: 'The subscription' });
  expect(drawnState.svg.includes('aria-label="The subscription: a diagram of 4 states"') && count(drawnState.svg, 'dg-dot') === 2 && count(drawnState.svg, 'dg-ring') === 1, 'the state diagram is not drawn with its start, its end and 4 states');
  // A sequence diagram: every kind of message, a loop, a note and blocks.
  const sequence = readSequence(SEQUENCE);
  expect(sequence.parties.map((party) => party.text).join() === 'Home,Relay,V', `the participants were read as ${sequence.parties.map((party) => party.text).join()}`);
  const drawnSequence = drawDiagram(SEQUENCE, { name: 'Linking' });
  expect(drawnSequence.count === 6 && drawnSequence.svg.includes('aria-label="Linking: a diagram of 6 steps"'), `the sequence diagram has ${drawnSequence.count} steps, expected 6`);
  expect(count(drawnSequence.svg, 'dg-head') === 4 && count(drawnSequence.svg, 'dg-open') === 1 && count(drawnSequence.svg, 'dg-cross') === 1 && count(drawnSequence.svg, 'dg-line dg-dotted') === 1, 'the messages of the sequence diagram are not drawn with their heads and lines');
  expect(count(drawnSequence.svg, 'dg-note') === 1 && count(drawnSequence.svg, 'dg-block') === 1 && count(drawnSequence.svg, 'dg-divide') === 1 && count(drawnSequence.svg, 'dg-band') === 1 && count(drawnSequence.svg, 'dg-life') === 3, 'the note, the blocks and the lifelines of the sequence diagram are not drawn');
  // A diagram is laid out for the text column: a chain too long start to
  // end goes top to bottom, six participants fit, a loop on the last line
  // goes to its other side.
  const chain = drawDiagram(CHAIN);
  expect(chain.direction === 'TB' && chain.width <= TARGET, `the long chain was laid out ${chain.direction}, ${chain.width} units wide`);
  expect(drawnLr.direction === 'LR', 'the short flowchart LR was not kept start to end');
  const six = drawDiagram(SIX);
  expect(six.width <= TARGET, `six participants are ${six.width} units wide, more than ${TARGET}`);
  expect(six.svg.includes('dg-message dg-from-end'), 'the loop of the last participant does not go to its other side');
  for (const [name, source] of [['the long chain', CHAIN], ['the six participants', SIX], ['the flowchart TB', FLOW_TB], ['the flowchart LR', FLOW_LR], ['the state diagram', STATE], ['the sequence diagram', SEQUENCE]]) {
    for (const problem of tooWide(source)) problems.push(`${name}: ${problem}`);
  }
  // The layouts keep their boxes apart and their lines on their boxes.
  for (const [name, source] of [['the long chain', CHAIN], ['the flowchart TB', FLOW_TB], ['the flowchart LR', FLOW_LR], ['the state diagram', STATE]]) for (const problem of laidOut(source)) problems.push(`${name}: ${problem}`);
  for (const problem of problems) fail(`the diagrams: ${problem}`);
  // Every line the reader cannot draw is refused, with its line.
  const refused = proves(
    refusal,
    'a diagram',
    [
      ['pie title Pets', 'line 1: "pie title Pets": this kind of diagram is not drawn by this site'],
      ['flowchart RL\n  a --> b', 'line 1: "flowchart RL": a flowchart starts with flowchart TB'],
      ['flowchart LR\n  a --> b\n  classDef hot fill:#f00', 'line 3: "classDef hot fill:#f00": classDef is not drawn by this site'],
      ['flowchart LR\n  a --o b', 'line 2: "a --o b" cannot be read at "--o b"'],
      ['flowchart LR\n  a -- text --> b', 'line 2: "a -- text --> b" cannot be read'],
      ['flowchart LR\n  a & b --> c', 'line 2: "a & b --> c" cannot be read at "& b --> c"'],
      ['flowchart LR\n  a{{"hex"}} --> b', 'line 2: "a{{"hex"}} --> b": the shape {{…, of the node "a", is not drawn'],
      ['flowchart LR\n  subgraph one\n    subgraph two\n      a\n    end\n  end', 'line 3: "subgraph two": a subgraph inside a subgraph'],
      ['flowchart LR\n  subgraph one\n    a\n  end\n  b --> one', 'line 5: "one" is a subgraph; a link to a subgraph is not drawn'],
      ['flowchart LR\n  subgraph one\n    a', 'line 2: the subgraph "one" has no "end"'],
      ['flowchart LR\n  a["one"] --> b\n  a["two"]', 'line 3: the node "a" is given a second text or shape'],
      ['flowchart LR\n  a["<b>bold</b>"] --> b', 'line 2: the label "<b>bold</b>" holds HTML'],
      ['flowchart LR\n  a["#quot;x#quot;"] --> b', 'line 2: the label "#quot;x#quot;" holds an entity'],
      ['flowchart LR\n  a --> a\n  a -->|again| a', 'line 3: the node "a" has a second link to itself'],
      ['stateDiagram-v2\n  [*] --> a\n  state a {\n  }', 'line 3: "state a {" cannot be read'],
      ['stateDiagram-v2\n  [*] --> a\n  note right of a: x', 'line 3: "note right of a: x" cannot be read'],
      ['sequenceDiagram\n  A->>+B: hello', 'line 2: "A->>+B: hello": activation (+) is not drawn'],
      ['sequenceDiagram\n  autonumber\n  A->>B: hello', 'line 2: "autonumber" cannot be read'],
      ['sequenceDiagram\n  actor A\n  A->>B: hello', 'line 2: "actor A" cannot be read'],
      ['sequenceDiagram\n  A->>B: hello\n  else other', 'line 3: "else" stands only inside alt'],
      ['sequenceDiagram\n  loop always\n    A->>B: hello', 'line 2: the block "loop" has no "end"'],
      ['sequenceDiagram\n  A<<->>B: both ways', 'line 2: "A<<->>B: both ways" cannot be read'],
    ],
    [
      [FLOW_TB, 'a flowchart top to bottom with a group, shapes and every link'],
      [FLOW_LR, 'a flowchart start to end with a chain and a loop'],
      ['graph TD\n  a["Semicolons; as text"] --> b', 'a graph top to bottom with a semicolon in a label'],
      [STATE, 'a state diagram'],
      [SEQUENCE, 'a sequence diagram with every kind of message and block'],
    ],
  );
  return `6 diagrams of three kinds read, drawn and laid out, each at most ${TARGET} units wide; ${refused} test cases`;
});

// ---- The built site -----------------------------------------------------------

// The problems of the diagrams of a page: a Mermaid block left as code, a
// figure without its drawing (an svg.dg with role="img", a name and a
// viewBox) or its text in "The diagram as text", one written right to left,
// and one in a wrapper that scrolls (a group a key reaches, a table's
// frame, or the empty drawing that held a frame open).
export const diagramProblems = (html, url) => {
  const found = [];
  const elements = elementsOf(html);
  const within = (figure) => elements.filter(({ ancestors }) => ancestors.includes(figure));
  let figures = 0;
  for (const { tag, ancestors } of elements) {
    const classes = classesOfTag(tag);
    if (tag.name === 'code' && classes.includes('language-mermaid')) {
      const shown = ancestors.some((one) => one.name === 'details' && classesOfTag(one).includes('diagram-text')) && ancestors.some((one) => one.name === 'figure' && classesOfTag(one).includes('diagram'));
      if (!shown) found.push(`${url}: a Mermaid block is shown as code, not drawn`);
    }
    if (tag.name !== 'figure' || !classes.includes('diagram')) continue;
    figures++;
    const parts = within(tag).map(({ tag: part }) => part);
    const drawings = parts.filter((part) => part.name === 'svg' && classesOfTag(part).includes('dg'));
    const frame = parts.find((part) => classesOfTag(part).includes('diagram-frame'));
    const text = parts.find((part) => part.name === 'details' && classesOfTag(part).includes('diagram-text'));
    if (drawings.length !== 1) found.push(`${url}: a diagram with ${drawings.length} drawings, expected one`);
    for (const svg of drawings) {
      if (svg.attrs.role !== 'img' || !svg.attrs['aria-label']?.trim()) found.push(`${url}: a diagram's drawing is not an image with a name`);
      if (!/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/.test(svg.attrs.viewBox ?? svg.attrs.viewbox ?? '')) found.push(`${url}: a diagram's drawing has no viewBox`);
    }
    if (!frame) found.push(`${url}: a diagram without its frame`);
    const scrolling = [...ancestors, ...parts.filter((part) => part !== text && !within(text ?? {}).some(({ tag: inner }) => inner === part))].filter((one) => one.attrs.role === 'group' || one.attrs.tabindex === '0' || classesOfTag(one).some((name) => ['table-wrap', 'diagram-room'].includes(name)));
    if (scrolling.length) found.push(`${url}: a diagram in a wrapper that scrolls (<${scrolling[0].name} class="${scrolling[0].attrs.class ?? ''}">)`);
    if (!text || !within(text).some(({ tag: part }) => part.name === 'code' && classesOfTag(part).includes('language-mermaid'))) found.push(`${url}: a diagram without its Mermaid text in "The diagram as text"`);
    if (tag.attrs.dir !== 'ltr') found.push(`${url}: a diagram that is not written left to right`);
  }
  return { found, figures };
};

// The rules of the style sheets that would make a diagram scroll: an
// overflow, or a least width, on the figure, its frame or its drawing.
export const scrollingProblems = (css, name) =>
  declarationsOf(css)
    .filter(({ preludes }) => /\.(diagram|diagram-frame|dg)(?![\w-])/.test(preludes.join(' ')))
    .filter(({ property }) => /^overflow|^min-(inline-size|width)$/.test(property))
    .map(({ property, value, line }) => `${name}:${line}: ${property}: ${value} on a diagram, which never scrolls`);

// The Mermaid text of every diagram of a page.
const sourcesOf = (html) => [...html.matchAll(/<code class="language-mermaid">([\s\S]*?)<\/code>/g)].map((m) => decode(m[1]));

export const diagrams = step(`the documents' diagrams: every Mermaid block drawn, named, framed and with its text, at most ${TARGET} units wide and in nothing that scrolls, and every flowchart and state diagram laid out without overlaps`, ({ site }) => {
  let figures = 0;
  let laid = 0;
  let widest = 0;
  for (const [url, html] of site.pages) {
    const result = diagramProblems(html, url);
    figures += result.figures;
    for (const problem of result.found) fail(problem);
    for (const source of sourcesOf(html)) {
      widest = Math.max(widest, drawDiagram(source).width);
      for (const problem of tooWide(source)) fail(`${url}: a diagram: ${problem}`);
      if (kindOf(source) === 'sequence') continue;
      laid++;
      for (const problem of laidOut(source)) fail(`${url}: a diagram: ${problem}`);
    }
  }
  const sheets = walk(join(root, 'site', 'assets', 'css')).filter((file) => file.endsWith('.css'));
  for (const file of sheets) for (const problem of scrollingProblems(readFileSync(file, 'utf8'), file.slice(root.length + 1).replace(/\\/g, '/'))) fail(problem);
  const sheetCases = proves(
    (css) => scrollingProblems(css, 'test.css'),
    'the style of a diagram',
    [
      ['.diagram-frame {\n  overflow-x: auto;\n}\n', 'overflow-x: auto on a diagram'],
      ['.doc-body > .diagram {\n  overflow: auto;\n}\n', 'overflow: auto on a diagram'],
      ['.dg {\n  min-inline-size: 40rem;\n}\n', 'min-inline-size: 40rem on a diagram'],
    ],
    [['.diagram-text > pre {\n  overflow: auto;\n}\n.dg {\n  max-inline-size: 100%;\n}\n', 'a diagram that fits, and its text that scrolls']],
  );
  const figure = (svg = '<svg class="dg dg-flowchart" viewBox="0 0 10 10" width="10" height="10" role="img" aria-label="A: a diagram of 1 part"></svg>', dir = ' dir="ltr"') =>
    `<figure class="diagram"${dir}><div class="diagram-frame">${svg}</div><details class="diagram-text"><summary>The diagram as text</summary><pre tabindex="0"><code class="language-mermaid">flowchart LR\n  a</code></pre></details></figure>`;
  const cases = proves(
    (html) => diagramProblems(html, '/docs/x/').found,
    'the diagrams of a page',
    [
      [testPage({ body: '<pre tabindex="0"><code class="language-mermaid">flowchart LR\n  a --&gt; b</code></pre>' }), 'a Mermaid block is shown as code, not drawn'],
      [testPage({ body: figure('') }), 'a diagram with 0 drawings'],
      [testPage({ body: figure('<svg class="dg" viewBox="0 0 10 10"></svg>') }), 'is not an image with a name'],
      [testPage({ body: figure('<svg class="dg" role="img" aria-label="A"></svg>') }), 'has no viewBox'],
      [testPage({ body: figure(undefined, '') }), 'not written left to right'],
      [testPage({ body: figure().replace('<div class="diagram-frame">', '<div class="diagram-frame" role="group" aria-label="Diagram" tabindex="0">') }), 'a diagram in a wrapper that scrolls'],
      [testPage({ body: `<div class="table-wrap">${figure()}</div>` }), 'a diagram in a wrapper that scrolls'],
      [testPage({ body: figure().replace('</svg>', '</svg><svg class="diagram-room" width="600" height="0" aria-hidden="true"></svg>') }), 'a diagram in a wrapper that scrolls'],
      [testPage({ body: figure().replace(/<details[\s\S]*<\/details>/, '') }), 'without its Mermaid text'],
    ],
    [[testPage({ body: figure() }), 'a page with a diagram drawn']],
  );
  const layouts = proves(
    ({ graph, layout }) => layoutProblems(graph, layout),
    'the layout of a diagram',
    [
      [shifted((layout) => (layout.nodes[1].x = layout.nodes[0].x) && (layout.nodes[1].y = layout.nodes[0].y)), 'overlap'],
      [shifted((layout) => (layout.lines[0].points[0] = [layout.lines[0].points[0][0] + 3, layout.lines[0].points[0][1] + 40])), 'does not start and end on the sides of its boxes'],
      [shifted((layout) => layout.lines[0].points.splice(1, 0, [layout.nodes[2].x, layout.nodes[2].y], [layout.nodes[2].x, layout.lines[0].points[0][1]])), 'runs through the box'],
      [shifted((layout) => (layout.lines[0].points[1] = [layout.lines[0].points[1][0] + 7, layout.lines[0].points[1][1] + 7])), 'neither straight across nor along'],
      [shifted((layout) => (layout.frames[0].w = 2)), 'is not inside the frame'],
    ],
    [[shifted(() => {}), 'a flowchart as laid out']],
  );
  const widths = proves(tooWide, 'the width of a diagram', [[`flowchart TB\n  ${Array.from({ length: 30 }, (_, i) => `n${i}["A box among thirty"]`).join(' & ').replace(/ & /g, '\n  ')}\n  ${Array.from({ length: 29 }, (_, i) => `n0 --> n${i + 1}`).join('\n  ')}`, 'more than the']], [[CHAIN, 'a long chain laid out top to bottom']]);
  return `${figures} diagrams, the widest ${widest} units, ${laid} of them laid out in layers; ${cases + layouts + sheetCases + widths} test cases`;
});

// The flowchart TB laid out, then changed to break a rule of the layout.
function shifted(change) {
  const graph = readFlowchart(FLOW_TB);
  const layout = layoutGraph(graph);
  change(layout);
  return { graph, layout };
}
