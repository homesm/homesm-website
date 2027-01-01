// Reads, lays out and draws a Mermaid sequence diagram.
//
//   sequenceDiagram
//   participant a as Text         (or participant a): the parties, in order;
//                                 one named first in a message joins after
//   a->>b: text                   a message: ->> a line with a head, -->> a
//                                 dashed one, -> and --> without a head,
//                                 -x and --x with a cross, -) and --) with an
//                                 open head; a->>a: text to itself, a loop
//   Note right of a: text         a note: right of, left of, over a, over a,b
//   alt text / else text / end    a block: alt (with else), opt, loop, par
//                                 (with and), critical (with option), break,
//                                 rect (a band, its colour not drawn)
//
// Anything else (activations, autonumber, actors, boxes, titles, links) is
// refused with the line.

import { DiagramError, ID, label, statements } from './source.mjs';
import { head, polyline, RADIUS, shortened, textBlock } from './draw.mjs';
import { blockSize, LABEL, wrap } from './text.mjs';
import { f, rect } from '../../../site/components/art/svg.mjs';

const ARROWS = {
  '->>': { stroke: 'solid', head: 'filled' },
  '-->>': { stroke: 'dotted', head: 'filled' },
  '->': { stroke: 'solid', head: null },
  '-->': { stroke: 'dotted', head: null },
  '-x': { stroke: 'solid', head: 'cross' },
  '--x': { stroke: 'dotted', head: 'cross' },
  '-)': { stroke: 'solid', head: 'open' },
  '--)': { stroke: 'dotted', head: 'open' },
};
const MESSAGE = new RegExp(`^(${ID})\\s*(-->>|->>|-->|->|--x|-x|--\\)|-\\))\\s*([+-]?)\\s*(${ID})\\s*:(.*)$`);
const PARTICIPANT = new RegExp(`^participant\\s+(${ID})(?:\\s+as\\s+(.+))?$`);
const NOTE = new RegExp(`^note\\s+(right of|left of|over)\\s+(${ID})(?:\\s*,\\s*(${ID}))?\\s*:(.*)$`, 'i');
const OPENS = ['alt', 'opt', 'loop', 'par', 'critical', 'break', 'rect'];
const DIVIDES = { else: 'alt', and: 'par', option: 'critical' };

// Room, in the drawing's units; and the most characters in a line of a
// participant's name (where they fit), of a message (at most, and at least
// where its room is small) and of a note.
const ROOM = { party: 16, label: 16, row: 14, above: 6, self: 28, selfDrop: 20, note: 10, notePad: 8, block: 12, nest: 8, tall: 360 };
const WRAP = { party: 16, message: 28, least: 18, note: 24 };

export function readSequence(source) {
  const lines = statements(source);
  const first = lines[0];
  if (first?.text !== 'sequenceDiagram') throw new DiagramError(first?.line ?? 1, `"${first?.text ?? ''}": a sequence diagram starts with sequenceDiagram`);
  const parties = new Map();
  const party = (id, line, text) => {
    if (!parties.has(id)) parties.set(id, { id, text: id, line });
    if (text !== undefined) parties.get(id).text = label(text.trim(), line);
    return parties.get(id);
  };
  const events = [];
  const open = [];
  for (const { text, line } of lines.slice(1)) {
    const participant = PARTICIPANT.exec(text);
    const message = MESSAGE.exec(text);
    const note = NOTE.exec(text);
    const word = text.split(/\s/)[0];
    if (participant) {
      if (parties.has(participant[1]) && events.some((event) => event.from === participant[1] || event.to === participant[1])) throw new DiagramError(line, `the participant "${participant[1]}" is declared after a message names it`);
      party(participant[1], line, participant[2]);
    } else if (message) {
      if (message[3]) throw new DiagramError(line, `"${text}": activation (${message[3]}) is not drawn by this site`);
      party(message[1], line);
      party(message[4], line);
      events.push({ type: 'message', from: message[1], to: message[4], ...ARROWS[message[2]], text: label(message[5].trim(), line), line });
    } else if (note) {
      const [a, b] = [party(note[2], line).id, note[3] ? party(note[3], line).id : null];
      const side = note[1].toLowerCase();
      if (b && side !== 'over') throw new DiagramError(line, `"${text}": a note of two participants is over them`);
      events.push({ type: 'note', side, a, b, text: label(note[4].trim(), line), line });
    } else if (OPENS.includes(word)) {
      const rest = text.slice(word.length).trim();
      open.push({ kind: word, line });
      events.push({ type: 'open', kind: word, text: word === 'rect' ? '' : label(rest, line), line });
    } else if (word in DIVIDES) {
      if (open.at(-1)?.kind !== DIVIDES[word]) throw new DiagramError(line, `"${word}" stands only inside ${DIVIDES[word]}`);
      events.push({ type: 'divide', kind: word, text: label(text.slice(word.length).trim(), line), line });
    } else if (text === 'end') {
      if (!open.pop()) throw new DiagramError(line, '"end" closes no block');
      events.push({ type: 'close', line });
    } else throw new DiagramError(line, `"${text}" cannot be read: this site draws participants, messages (->>, -->>, ->, -->, -x, --x, -), --)), notes and the blocks ${OPENS.join(', ')}`);
  }
  if (open.length) throw new DiagramError(open.at(-1).line, `the block "${open.at(-1).kind}" has no "end"`);
  if (!events.some((event) => event.type === 'message')) throw new DiagramError(first.line, 'the sequence diagram has no message');
  return { kind: 'sequence', parties: [...parties.values()], events };
}

// ---- Layout and drawing ---------------------------------------------------------

// A sequence diagram drawn: the SVG body, its bounds, how many messages and
// participants it has. The participants' boxes stand at the top, and again
// at the bottom when the diagram is tall. Their lines are set as far apart
// as their messages, loops and notes ask, but no further than the diagram
// fits `width`; a message's words are then broken to the room it has, and
// where they are still wider they stand on a ground over the lines they
// cross.
export function drawSequence(diagram, { width = Infinity } = {}) {
  const parties = boxes(diagram.parties, width);
  const index = new Map(parties.map((one, i) => [one.id, i]));
  const boxHeight = Math.max(...parties.map((one) => blockSize(one.lines).height)) + 18;
  const x = columns(parties, diagram.events.map((event) => sized(event, WRAP.message)), index, width);
  const span = [x[0] - parties[0].w / 2, x.at(-1) + parties.at(-1).w / 2];
  const events = diagram.events.map((event) => fitted(event, x, index, span));
  const { out, blocks, bottom } = placeEvents(events, x, index, boxHeight + ROOM.row + 8, span);
  const tall = bottom - boxHeight > ROOM.tall;
  const lifeEnd = tall ? bottom + 8 : bottom;
  const body = [
    ...blocks.map(drawBlock),
    ...parties.map((one, i) => `<path class="dg-life" d="M${f(x[i])} ${f(boxHeight)}V${f(lifeEnd)}"/>`),
    ...out,
    ...parties.map((one, i) => partyBox(one, x[i], 0, boxHeight) + (tall ? partyBox(one, x[i], lifeEnd, boxHeight) : '')),
  ];
  const edges = [...span, ...blocks.flatMap((block) => [block.x1, block.x2]), ...events.flatMap((event) => event.reach ?? [])];
  return {
    body: body.join(''),
    bounds: { x1: Math.min(...edges), y1: 0, x2: Math.max(...edges), y2: tall ? lifeEnd + boxHeight : lifeEnd },
    count: events.filter((event) => event.type === 'message').length,
    parties: parties.length,
  };
}

// The participants' boxes, their names broken into lines as long as lets
// the boxes, side by side, fit `width` (of WRAP.party characters, else
// fewer, down to a word a line).
function boxes(parties, width) {
  let sized;
  for (const chars of [WRAP.party, 12, 10, 8, 1]) {
    sized = parties.map((one) => {
      const lines = wrap(one.text, chars);
      return { ...one, lines, w: Math.max(blockSize(lines).width + 24, 64) };
    });
    const room = sized.reduce((sum, one) => sum + one.w + ROOM.party, -ROOM.party);
    if (room <= width) break;
  }
  return sized;
}

// The events from the top down: messages and notes drawn as they come, the
// blocks noted with where they begin, divide and end, and how far across
// what they hold reaches. Returns the drawn parts, the blocks and the bottom.
function placeEvents(events, x, index, top, span) {
  const out = [];
  const stack = [];
  const blocks = [];
  let y = top;
  for (const event of events) {
    if (event.type === 'message') y = drawMessage(event, x, index, y, out, stack, span);
    else if (event.type === 'note') y = drawNote(event, x, index, y, out, stack);
    else if (event.type === 'open') {
      const block = { ...event, top: y, divides: [], low: Infinity, high: -Infinity, depth: 0 };
      stack.push(block);
      blocks.push(block);
      y += Math.max(18, event.size.height) + 10;
    } else if (event.type === 'divide') {
      stack.at(-1).divides.push({ ...event, y });
      y += event.size.height + 14;
    } else {
      closeBlock(stack.pop(), stack.at(-1), y, x);
      y += ROOM.row;
    }
  }
  return { out, blocks, bottom: y + 4 };
}

// A block ends at y; the block around it, if any, reaches as far and is one
// level deeper. A block that holds nothing reaches the first line.
function closeBlock(block, outer, y, x) {
  block.bottom = y;
  if (block.low === Infinity) [block.low, block.high] = [x[0], x[0]];
  if (!outer) return;
  outer.low = Math.min(outer.low, block.low);
  outer.high = Math.max(outer.high, block.high);
  outer.depth = Math.max(outer.depth, block.depth + 1);
}

// The lines and size of an event's words, a message's broken at `chars`.
function sized(event, chars) {
  if (event.type === 'message' || event.type === 'note') {
    const lines = event.text ? wrap(event.text, event.type === 'note' ? WRAP.note : chars) : [];
    return { ...event, lines, size: blockSize(lines) };
  }
  if (event.type === 'open' || event.type === 'divide') {
    const lines = event.text ? [`[${event.text}]`] : [];
    return { ...event, lines, size: blockSize(lines, { size: LABEL.size + 1, line: LABEL.line }) };
  }
  return event;
}

// An event made to fit the places of the lines: a message's words broken as
// long as fits between its two lines; where even WRAP.least characters do
// not, as long as fits out to the middle of the gaps beside them, over its
// own lines. A loop goes on the side of its line with more room.
function fitted(event, x, index, span) {
  if (event.type !== 'message') return sized(event, WRAP.message);
  const [a, b] = [index.get(event.from), index.get(event.to)];
  const [low, high] = [Math.min(a, b), Math.max(a, b)];
  const beside = (x[low] - (x[low - 1] ?? span[0]) + ((x[high + 1] ?? span[1]) - x[high])) / 2;
  let side = 1;
  let rooms = [Math.abs(x[a] - x[b]) - ROOM.label];
  rooms.push(rooms[0] + beside);
  if (a === b) {
    const right = (x[a + 1] ?? span[1]) - x[a];
    const left = x[a] - (x[a - 1] ?? span[0]);
    side = right >= left ? 1 : -1;
    rooms = [Math.max(right, left) - ROOM.self - 16];
  }
  const tries = [WRAP.message, 24, 20, WRAP.least].map((chars) => sized(event, chars));
  for (const room of rooms) {
    const one = tries.find((each) => each.size.width <= room);
    if (one) return { ...one, side };
  }
  return { ...tries.at(-1), side };
}

// The place of every participant's line: far enough apart for the boxes,
// and for every message, loop and note between them, a need over several
// gaps shared out among them, the shortest needs first; then, where that is
// wider than `width`, what the boxes do not need is shrunk to fit.
function columns(parties, events, index, width) {
  const base = parties.slice(1).map((one, i) => (parties[i].w + one.w) / 2 + ROOM.party);
  const gaps = [...base];
  const last = parties.length - 1;
  const needs = [];
  for (const event of events) {
    if (event.type === 'message') {
      const [a, b] = [index.get(event.from), index.get(event.to)];
      const loop = ROOM.self + 16 + event.size.width;
      if (a !== b) needs.push([Math.min(a, b), Math.max(a, b), event.size.width + ROOM.label]);
      else if (a < last) needs.push([a, a + 1, loop]);
      else if (a > 0) needs.push([a - 1, a, loop]);
    } else if (event.type === 'note' && !event.b) {
      const i = index.get(event.a);
      const room = event.size.width + 2 * ROOM.notePad + 2 * ROOM.note;
      if (event.side === 'right of' && i < last) needs.push([i, i + 1, room]);
      if (event.side === 'left of' && i > 0) needs.push([i - 1, i, room]);
    }
  }
  needs.sort((p, q) => p[1] - p[0] - (q[1] - q[0]));
  for (const [a, b, need] of needs) {
    const have = gaps.slice(a, b).reduce((sum, gap) => sum + gap, 0);
    if (have < need) for (let i = a; i < b; i++) gaps[i] += (need - have) / (b - a);
  }
  const sum = (list) => list.reduce((total, gap) => total + gap, 0);
  const ends = (parties[0].w + parties[last].w) / 2;
  const extra = sum(gaps) - sum(base);
  const free = width - ends - sum(base);
  if (sum(gaps) + ends > width && extra > 0) gaps.forEach((gap, i) => (gaps[i] = base[i] + (gap - base[i]) * Math.max(0, free / extra)));
  const x = [parties[0].w / 2];
  gaps.forEach((gap, i) => x.push(x[i] + gap));
  return x;
}

// A block's reach across: what its messages and notes take.
const touch = (stack, low, high) => {
  for (const block of stack) {
    block.low = Math.min(block.low, low);
    block.high = Math.max(block.high, high);
  }
};

// Words on a ground of the frame's surface, so that a line they cross
// passes under them; anchored at x by their middle, start or end.
const grounded = (lines, size, x, y, className, anchor = 'middle') => {
  const left = anchor === 'start' ? x : anchor === 'end' ? x - size.width : x - size.width / 2;
  const ground = `<path class="dg-ground" d="${rect(left - 3, y - size.height / 2 - 1, size.width + 6, size.height + 2, RADIUS.ground)}"/>`;
  const text = textBlock(lines, x, y, { className: `${className}${anchor === 'end' ? ' dg-from-end' : ''}`, start: anchor === 'start' });
  return { markup: ground + text, low: left - 3, high: left + size.width + 3 };
};

function drawMessage(event, x, index, y, out, stack, span) {
  const [a, b] = [index.get(event.from), index.get(event.to)];
  const dotted = event.stroke === 'dotted' ? ' dg-dotted' : '';
  if (a === b) return drawLoop(event, x[a], y, out, stack, dotted);
  const lineY = y + event.size.height + ROOM.above;
  const tip = [x[b] + (b > a ? -1 : 1), lineY];
  const points = [[x[a], lineY], tip];
  out.push(`<path class="dg-line${dotted}" d="${polyline(shortened(points, false, Boolean(event.head)))}"/>`);
  if (event.head) out.push(head(tip, points[0], event.head));
  let [low, high] = [Math.min(x[a], x[b]), Math.max(x[a], x[b])];
  if (event.lines.length) {
    const half = event.size.width / 2;
    const middle = Math.min(Math.max((x[a] + x[b]) / 2, span[0] + half + 3), span[1] - half - 3);
    const words = grounded(event.lines, event.size, middle, y + event.size.height / 2, 'dg-message');
    out.push(words.markup);
    [low, high] = [Math.min(low, words.low), Math.max(high, words.high)];
    event.reach = [words.low, words.high];
  }
  touch(stack, low, high);
  return lineY + ROOM.row + 4;
}

// A message to oneself: a loop on the side of the line with more room, its
// words beyond the loop.
function drawLoop(event, at, y, out, stack, dotted) {
  const height = Math.max(event.size.height, ROOM.selfDrop);
  const top = y + (height - ROOM.selfDrop) / 2;
  const reach = at + event.side * ROOM.self;
  const points = [[at, top], [reach, top], [reach, top + ROOM.selfDrop], [at + event.side, top + ROOM.selfDrop]];
  out.push(`<path class="dg-line${dotted}" d="${polyline(shortened(points, false, Boolean(event.head)))}"/>`);
  if (event.head) out.push(head(points.at(-1), points.at(-2), event.head));
  const words = grounded(event.lines, event.size, reach + event.side * 8, y + height / 2, 'dg-message', event.side > 0 ? 'start' : 'end');
  out.push(words.markup);
  event.reach = [Math.min(at, words.low), Math.max(at, words.high)];
  touch(stack, ...event.reach);
  return y + height + ROOM.row;
}

function drawNote(event, x, index, y, out, stack) {
  const i = index.get(event.a);
  const w = event.size.width + 2 * ROOM.notePad;
  const h = event.size.height + 2 * ROOM.notePad - 4;
  let left;
  let width = w;
  if (event.b) {
    const [p, q] = [Math.min(i, index.get(event.b)), Math.max(i, index.get(event.b))];
    width = Math.max(w, x[q] - x[p] + 2 * ROOM.block);
    left = (x[p] + x[q]) / 2 - width / 2;
  } else if (event.side === 'right of') left = x[i] + ROOM.note;
  else if (event.side === 'left of') left = x[i] - ROOM.note - w;
  else left = x[i] - w / 2;
  out.push(`<path class="dg-note" d="${rect(left, y, width, h, RADIUS.ground)}"/>`);
  out.push(textBlock(event.lines, left + width / 2, y + h / 2, { className: 'dg-note-text' }));
  event.reach = [left, left + width];
  touch(stack, left, left + width);
  return y + h + ROOM.row;
}

// A block's frame, its kind in a tab at the top, its text beside the tab, a
// dashed line before each else; a rect is a band without a tab.
function drawBlock(block) {
  const inset = ROOM.block + ROOM.nest * block.depth;
  const tabText = block.kind;
  const tabWidth = tabText.length * 0.61 * LABEL.size + 14;
  block.x1 = block.low - inset;
  block.x2 = Math.max(block.high + inset, block.x1 + tabWidth + 8 + block.size.width + 12);
  const width = block.x2 - block.x1;
  const height = block.bottom - block.top;
  if (block.kind === 'rect') return `<path class="dg-band" d="${rect(block.x1, block.top, width, height, RADIUS.ground)}"/>`;
  let out = `<path class="dg-block" d="${rect(block.x1, block.top, width, height, RADIUS.ground)}"/>`;
  out += `<path class="dg-tab" d="M${f(block.x1)} ${f(block.top)}H${f(block.x1 + tabWidth)}V${f(block.top + 12)}L${f(block.x1 + tabWidth - 6)} ${f(block.top + 18)}H${f(block.x1)}z"/>`;
  out += textBlock([tabText], block.x1 + 7, block.top + 9, { className: 'dg-kind', size: LABEL.size, line: LABEL.line, start: true });
  if (block.lines.length) out += textBlock(block.lines, block.x1 + tabWidth + 8, block.top + 9, { className: 'dg-cond', size: LABEL.size + 1, line: LABEL.line, start: true });
  for (const divide of block.divides) {
    out += `<path class="dg-divide" d="M${f(block.x1)} ${f(divide.y)}H${f(block.x2)}"/>`;
    if (divide.lines.length) out += textBlock(divide.lines, block.x1 + 8, divide.y + 4 + divide.size.height / 2, { className: 'dg-cond', size: LABEL.size + 1, line: LABEL.line, start: true });
  }
  return out;
}

const partyBox = (one, x, y, h) => `<path class="dg-box" d="${rect(x - one.w / 2, y, one.w, h, RADIUS.box)}"/>${textBlock(one.lines, x, y + h / 2)}`;

