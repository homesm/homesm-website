// Reads a Mermaid state diagram into a graph that layered.mjs lays out as it
// lays out a flowchart.
//
//   stateDiagram-v2              (or stateDiagram)
//   direction LR                 (or TB): top to bottom unless it says so
//   [*] --> a                    the start; a --> [*] the end
//   a --> b                      a transition; a --> b : text gives it a label
//   state "text" as a            a state's text; a : text says the same
//
// The start is one dot and the end one ring, however many transitions lead
// from and to them. Anything else (a state inside a state, notes, forks,
// choices, concurrency, classes) is refused with the line.

import { DiagramError, ID, label, statements } from './source.mjs';

const START = '[*] start';
const END = '[*] end';
const POINT = `\\[\\*\\]|${ID}`;
const TRANSITION = new RegExp(`^(${POINT})\\s*-->\\s*(${POINT})\\s*(?::\\s*(.*))?$`);
const NAMED = new RegExp(`^state\\s+"([^"]*)"\\s+as\\s+(${ID})$`);
const DESCRIBED = new RegExp(`^(${ID})\\s*:\\s*(.+)$`);

export function readState(source) {
  const lines = statements(source);
  const head = lines[0];
  if (!/^stateDiagram(-v2)?$/.test(head?.text ?? '')) throw new DiagramError(head?.line ?? 1, `"${head?.text ?? ''}": a state diagram starts with stateDiagram-v2`);
  const graph = { kind: 'state', direction: 'TB', nodes: new Map(), edges: [], groups: [] };
  const state = (id, line) => {
    if (!graph.nodes.has(id)) graph.nodes.set(id, { id, text: id, shape: id === START ? 'start' : id === END ? 'end' : 'state', group: null, line });
    return graph.nodes.get(id);
  };
  for (const { text, line } of lines.slice(1)) {
    const direction = /^direction\s+(TB|TD|LR)$/.exec(text)?.[1];
    const transition = TRANSITION.exec(text);
    const named = NAMED.exec(text);
    const described = DESCRIBED.exec(text);
    if (direction) graph.direction = direction === 'LR' ? 'LR' : 'TB';
    else if (transition) {
      const from = state(transition[1] === '[*]' ? START : transition[1], line);
      const to = state(transition[2] === '[*]' ? END : transition[2], line);
      graph.edges.push({ from: from.id, to: to.id, label: label((transition[3] ?? '').trim(), line), stroke: 'solid', startHead: false, endHead: true, line });
    } else if (named) state(named[2], line).text = label(named[1], line);
    else if (described) state(described[1], line).text = label(described[2].trim(), line);
    else throw new DiagramError(line, `"${text}" cannot be read: this site draws states, [*] for the start and the end, transitions a --> b with ": text" after one, state "text" as a, and direction`);
  }
  if (!graph.edges.length) throw new DiagramError(head.line, 'the state diagram has no transition');
  return graph;
}
