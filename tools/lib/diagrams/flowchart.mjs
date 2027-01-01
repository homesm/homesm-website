// Reads a Mermaid flowchart into a graph that layered.mjs lays out.
//
//   flowchart TB | TD | LR       (or graph): the direction
//   id   id["text"]   id[text]   a box; ("...") a rounded box, (["..."]) a
//                                pill, [("...")] a cylinder, (("...")) a
//                                circle, {"..."} a diamond
//   a --> b   a --- b   a -.-> b   a -.- b   a ==> b   a === b   a <--> b
//                                links, solid, dotted or thick, with an
//                                arrowhead at the end, none, or both;
//                                -->|text| or -->|"text"| gives one a label
//   a --> b --> c                a chain of links on one line
//   subgraph id["title"] ... end a group of the nodes named inside it
//
// A node belongs to the group in whose lines it is named. Anything else
// (classes, styles, clicks, &, a group inside a group, a link to a group, a
// direction inside a group, other shapes and links) is refused with the line.

import { DiagramError, ID, label, statements } from './source.mjs';

const DIRECTIONS = { TB: 'TB', TD: 'TB', LR: 'LR' };

// The shapes, by the brackets around their text, longest first.
const SHAPES = [
  ['((', '))', 'circle'],
  ['([', '])', 'stadium'],
  ['[(', ')]', 'cylinder'],
  ['[', ']', 'box'],
  ['(', ')', 'round'],
  ['{', '}', 'diamond'],
];
const OTHER_SHAPES = ['[[', '[/', '[\\', '{{', '>'];

// The links, longest first: the line they are drawn with and where their
// arrowheads are.
const LINKS = [
  ['<-.->', 'dotted', true, true],
  ['<-->', 'solid', true, true],
  ['<==>', 'thick', true, true],
  ['-.->', 'dotted', false, true],
  ['-->', 'solid', false, true],
  ['---', 'solid', false, false],
  ['-.-', 'dotted', false, false],
  ['==>', 'thick', false, true],
  ['===', 'thick', false, false],
];

const REFUSED = /^(classDef|class|style|linkStyle|click|direction)\b/;

export function readFlowchart(source) {
  const lines = statements(source);
  const head = lines[0];
  const direction = DIRECTIONS[/^(?:flowchart|graph)\s+([A-Z]{2})$/.exec(head?.text ?? '')?.[1]];
  if (!direction) throw new DiagramError(head?.line ?? 1, `"${head?.text ?? ''}": a flowchart starts with flowchart TB, flowchart TD or flowchart LR`);
  const graph = { kind: 'flowchart', direction, nodes: new Map(), edges: [], groups: [] };
  let group = null;
  for (const { text, line } of lines.slice(1)) {
    if (REFUSED.test(text)) throw new DiagramError(line, `"${text}": ${text.split(/\s/)[0]} is not drawn by this site`);
    if (text === 'end') {
      if (!group) throw new DiagramError(line, '"end" closes no subgraph');
      if (!group.nodes.length) throw new DiagramError(group.line, `the subgraph "${group.id}" names no node`);
      group = null;
    } else if (/^subgraph\b/.test(text)) {
      if (group) throw new DiagramError(line, `"${text}": a subgraph inside a subgraph is not drawn by this site`);
      group = readGroup(text, line, graph);
    } else readChain(text, line, graph, group);
  }
  if (group) throw new DiagramError(group.line, `the subgraph "${group.id}" has no "end"`);
  for (const node of graph.nodes.values()) {
    if (graph.groups.some((one) => one.id === node.id)) throw new DiagramError(node.line, `"${node.id}" is a subgraph; a link to a subgraph is not drawn by this site`);
  }
  return graph;
}

// subgraph id, subgraph id["title"] or subgraph id[title].
function readGroup(text, line, graph) {
  const rest = text.slice('subgraph'.length).trim();
  const ref = readRef(rest, 0, line);
  if (!ref || ref.end !== rest.length || (ref.shape && ref.shape !== 'box')) throw new DiagramError(line, `"${text}": a subgraph is written subgraph id or subgraph id["title"]`);
  if (graph.groups.some((one) => one.id === ref.id)) throw new DiagramError(line, `the subgraph "${ref.id}" is there twice`);
  const group = { id: ref.id, title: ref.text ?? ref.id, nodes: [], line };
  graph.groups.push(group);
  return group;
}

// A node, then any number of links each followed by a node.
function readChain(text, line, graph, group) {
  let ref = readRef(text, 0, line);
  if (!ref) throw unreadable(text, 0, line);
  let from = addNode(graph, ref, line, group);
  let at = skipSpace(text, ref.end);
  while (at < text.length) {
    const link = readLink(text, at, line);
    if (!link) throw unreadable(text, at, line);
    at = skipSpace(text, link.end);
    ref = readRef(text, at, line);
    if (!ref) throw unreadable(text, at, line);
    const to = addNode(graph, ref, line, group);
    graph.edges.push({ from: from.id, to: to.id, label: link.label, stroke: link.stroke, startHead: link.startHead, endHead: link.endHead, line });
    from = to;
    at = skipSpace(text, ref.end);
  }
}

const skipSpace = (text, at) => {
  while (text[at] === ' ' || text[at] === '\t') at++;
  return at;
};

const unreadable = (text, at, line) =>
  new DiagramError(line, `"${text}" cannot be read at "${text.slice(at)}": this site draws nodes as id or id["text"] (in [ ], ( ), ([ ]), [( )], (( )) or { }), links as -->, ---, -.->, -.-, ==>, === or <-->, with |text| after one, and subgraphs`);

// A node at `at`: its id, and the shape and text when they are given.
function readRef(text, at, line) {
  const id = new RegExp(`^${ID}`).exec(text.slice(at))?.[0];
  if (!id) return null;
  let end = at + id.length;
  const rest = text.slice(end);
  const other = OTHER_SHAPES.find((open) => rest.startsWith(open));
  if (other) throw new DiagramError(line, `"${text}": the shape ${other}…, of the node "${id}", is not drawn by this site`);
  const shape = SHAPES.find(([open]) => rest.startsWith(open));
  if (!shape) return { id, end };
  const [open, close, name] = shape;
  let inner = end + open.length;
  let content;
  if (text[inner] === '"') {
    const quote = text.indexOf('"', inner + 1);
    if (quote < 0) throw new DiagramError(line, `"${text}": the text of the node "${id}" has no closing quote`);
    content = text.slice(inner + 1, quote);
    inner = quote + 1;
    if (!text.startsWith(close, inner)) throw new DiagramError(line, `"${text}": the node "${id}" does not close with ${close} after its text`);
  } else {
    const closing = text.indexOf(close, inner);
    if (closing < 0) throw new DiagramError(line, `"${text}": the node "${id}" does not close with ${close}`);
    content = text.slice(inner, closing);
    if (/["[\](){}|]/.test(content)) throw new DiagramError(line, `"${text}": the text of the node "${id}" holds a bracket or a quote; put it in quotes`);
    inner = closing;
  }
  end = inner + close.length;
  return { id, end, shape: name, text: label(content.trim(), line) };
}

// A link at `at`, with its label when |text| follows it.
function readLink(text, at, line) {
  const found = LINKS.find(([token]) => text.startsWith(token, at));
  if (!found) return null;
  const [token, stroke, startHead, endHead] = found;
  let end = at + token.length;
  let words = '';
  const next = skipSpace(text, end);
  if (text[next] === '|') {
    const close = text.indexOf('|', next + 1);
    if (close < 0) throw new DiagramError(line, `"${text}": the label of a link has no closing |`);
    words = text.slice(next + 1, close).trim();
    const quoted = /^"([^"]*)"$/.exec(words);
    if (quoted) words = quoted[1];
    else if (words.includes('"')) throw new DiagramError(line, `"${text}": the label of a link is in quotes or has none`);
    end = close + 1;
  }
  return { end, stroke, startHead, endHead, label: label(words, line) };
}

// A node named on a line: added when new, its text and shape set where it
// is given, and placed in the group whose lines name it.
function addNode(graph, ref, line, group) {
  let node = graph.nodes.get(ref.id);
  if (!node) {
    node = { id: ref.id, text: ref.id, shape: 'box', group: null, line };
    graph.nodes.set(ref.id, node);
  }
  if (ref.shape) {
    if (node.given && (node.text !== ref.text || node.shape !== ref.shape)) throw new DiagramError(line, `the node "${ref.id}" is given a second text or shape`);
    Object.assign(node, { text: ref.text, shape: ref.shape, given: true });
  }
  if (group && node.group !== group.id) {
    if (node.group) throw new DiagramError(line, `the node "${ref.id}" is named in two subgraphs, "${node.group}" and "${group.id}"`);
    node.group = group.id;
    group.nodes.push(node.id);
  }
  return node;
}
