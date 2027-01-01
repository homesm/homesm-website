// Lays out a graph of boxes and links in layers, as a flowchart or a state
// diagram is drawn: the boxes in ranks along the diagram's direction (top
// to bottom or start to end), the links between them as lines of straight
// pieces that turn at right angles, and the groups as frames around their
// boxes.
//
// The steps, each a function below:
//   1. ranks: the longest path from the sources, two ranks a link, so that
//      a link always has a rank between its ends for its label; a cycle is
//      broken by turning the links that close it, which keep their heads;
//   2. a point in every rank a link crosses (its label is one of them);
//   3. the order within each rank: a few sweeps that sort each rank by the
//      mean place of its neighbours, a group's points kept together and the
//      groups in one order in every rank, the order with fewest crossings
//      kept;
//   4. the places along the ranks, then across them: each rank solved
//      exactly (pool-adjacent-violators) for the places its neighbours pull
//      it to, a group as one block, again and again; then the lines that
//      are nearly straight made straight;
//   5. the lines: from a box down through the points of its link, turning
//      in the gap between two ranks on a track of its own where lines of
//      different boxes would overlap.
//
// Everything is worked out along (the direction of the ranks) and across
// (within a rank) and turned into x and y at the end: top to bottom, along
// is y; start to end, along is x.

import { blockSize, LABEL, TITLE, wrap } from './text.mjs';
import { DiagramError } from './source.mjs';

// Room, in the drawing's units: between ranks, between boxes in a rank,
// between a label and what is beside it, between the points of lines.
const ROOM = {
  TB: { rank: 22, node: 28, label: 16, point: 10 },
  LR: { rank: 26, node: 20, label: 12, point: 10 },
};
// A group's frame: from its boxes, from what is outside it, above its title.
const FRAME = { pad: 16, outside: 18, title: 8 };
// Tracks in a gap: from the rank before, between tracks, before the rank after.
const TRACK = { before: 11, step: 8, after: 12 };
// The loop of a link from a box to itself.
const LOOP = { reach: 22, half: 7, gap: 6 };
// A box: the room around its words and its least width.
const BOX = { padX: 14, padY: 9, min: 48 };

// The layout of a graph; `wrap` is the most characters in a line of a box's
// or a label's words (a label start to end has at most 22).
export function layoutGraph(graph, { wrap: chars = 28 } = {}) {
  const room = ROOM[graph.direction];
  const tb = graph.direction === 'TB';
  const nodes = [...graph.nodes.values()];
  const labelChars = tb ? chars : Math.min(chars, 22);
  const box = new Map(nodes.map((node) => [node.id, sizeBox(node, chars)]));
  const loops = selfLoops(graph, box, tb, labelChars);
  const items = new Map(nodes.map((node) => [node.id, nodeItem(node, box.get(node.id), loops.get(node.id), tb)]));
  const edges = graph.edges.filter((edge) => edge.from !== edge.to);
  const ranks = rankNodes(nodes, edges);
  for (const node of nodes) items.get(node.id).rank = ranks.rank.get(node.id);
  const groups = graph.groups.map((group) => groupOf(group, items, tb));
  const labels = labelRanks(edges, ranks, tb, labelChars);
  const chains = edges.map((edge, i) => chainOf(edge, i, ranks.reversed.has(edge), items, labels.get(edge), tb));
  const layers = layersOf([...items.values(), ...chains.flatMap((chain) => chain.points)], groups);
  orderLayers(layers, groups);
  spreadEnds(items, tb);
  const along = placeAlong(layers, groups, room, tb, new Map());
  if (!tb) for (const group of groups) fitTitle(group, along);
  placeAcross(layers, groups, room);
  const tracks = trackGaps(chains);
  const final = placeAlong(layers, groups, room, tb, tracks);
  return drawingOf({ items, chains, groups, loops, along: final, tracks, tb });
}

// ---- Sizes ------------------------------------------------------------------

// A box's lines and size, by its shape.
function sizeBox(node, chars) {
  if (node.shape === 'start') return { lines: [], w: 14, h: 14 };
  if (node.shape === 'end') return { lines: [], w: 20, h: 20 };
  const lines = wrap(node.text, chars);
  const text = blockSize(lines);
  const w = Math.max(text.width + 2 * BOX.padX, BOX.min);
  const h = text.height + 2 * BOX.padY;
  switch (node.shape) {
    case 'stadium':
      return { lines, w: w + h / 2, h };
    case 'cylinder':
      return { lines, w, h: h + 12 };
    case 'circle': {
      const d = Math.max(Math.hypot(text.width, text.height) + 12, 40);
      return { lines, w: d, h: d };
    }
    case 'diamond': {
      const half = text.width / 2 + text.height / 2 + 14;
      return { lines, w: 2 * half, h: Math.max(half, text.height + 24) };
    }
    default:
      return { lines, w, h };
  }
}

// A label's lines and size: monospace, on a small ground of its own.
const sizeLabel = (text, chars) => {
  if (!text) return null;
  const lines = wrap(text, chars);
  const size = blockSize(lines, { mono: true, size: LABEL.size, line: LABEL.line });
  return { lines, w: size.width + 10, h: size.height + 6 };
};

// The links from a box to itself: one a box at most, drawn as a loop on the
// side across the ranks (beside the box top to bottom, under it start to
// end), with its label beyond the loop.
function selfLoops(graph, box, tb, chars) {
  const loops = new Map();
  for (const edge of graph.edges) {
    if (edge.from !== edge.to) continue;
    if (loops.has(edge.from)) throw new DiagramError(edge.line, `the node "${edge.from}" has a second link to itself, which this site does not draw`);
    const label = sizeLabel(edge.label, chars);
    const { w, h } = box.get(edge.from);
    // How far the loop and its label reach beyond the box, across and along.
    const across = LOOP.reach + (label ? LOOP.gap + (tb ? label.w : label.h) : 4);
    const along = Math.max(tb ? h : w, label ? (tb ? label.h : label.w) : 0);
    loops.set(edge.from, { edge, label, across, along });
  }
  return loops;
}

// The point of the layout a box is: its size along and across (with the room
// of its loop), and where the box is across within that room.
const nodeItem = (node, size, loop, tb) => {
  const along = tb ? size.h : size.w;
  const across = tb ? size.w : size.h;
  return {
    key: `n:${node.id}`,
    kind: 'node',
    node,
    box: size,
    boxAlong: along,
    along: Math.max(along, loop?.along ?? 0),
    across: across + (loop?.across ?? 0),
    offset: -(loop?.across ?? 0) / 2,
    group: node.group,
    rank: 0,
    pos: 0,
    in: [],
    out: [],
  };
};

// ---- 1. Ranks -----------------------------------------------------------------

// The rank of every box: links that close a cycle (found by a walk from the
// boxes in the order the diagram names them) are turned; then each box is
// two ranks after the furthest box that links to it.
function rankNodes(nodes, edges) {
  const out = new Map(nodes.map((node) => [node.id, []]));
  for (const edge of edges) out.get(edge.from).push(edge);
  const reversed = new Set();
  const seen = new Map();
  const visit = (id) => {
    seen.set(id, 'open');
    for (const edge of out.get(id)) {
      const state = seen.get(edge.to);
      if (state === 'open') reversed.add(edge);
      else if (!state) visit(edge.to);
    }
    seen.set(id, 'done');
  };
  for (const node of nodes) if (!seen.has(node.id)) visit(node.id);
  const ends = (edge) => (reversed.has(edge) ? [edge.to, edge.from] : [edge.from, edge.to]);
  const preds = new Map(nodes.map((node) => [node.id, []]));
  for (const edge of edges) {
    const [from, to] = ends(edge);
    preds.get(to).push(from);
  }
  const rank = new Map();
  const rankOf = (id) => {
    if (!rank.has(id)) {
      rank.set(id, 0);
      rank.set(id, Math.max(0, ...preds.get(id).map((pred) => rankOf(pred) + 2)));
    }
    return rank.get(id);
  };
  for (const node of nodes) rankOf(node.id);
  return { rank, reversed };
}

// ---- 2. Points of the links ---------------------------------------------------

// A group: its boxes, the ranks it spans, the room of its title.
function groupOf(group, items, tb) {
  const members = group.nodes.map((id) => items.get(id));
  const ranks = members.map((item) => item.rank);
  const lines = wrap(group.title, 40);
  return {
    id: group.id,
    title: lines,
    titleSize: blockSize(lines, { mono: true, size: TITLE.size, line: TITLE.line }),
    first: Math.min(...ranks),
    last: Math.max(...ranks),
    tb,
    x: 0,
    w: 0,
    holes: [],
  };
}

// The rank of each link's label: of the ranks between its ends that are
// only for points (every other one), the one whose labels take least room
// so far, the links that span fewest ranks first. Returns, for each link
// with a label, { rank, label }.
function labelRanks(edges, ranks, tb, chars) {
  const room = new Map();
  const out = new Map();
  const ends = (edge) => [edge.from, edge.to].map((id) => ranks.rank.get(id)).sort((x, y) => x - y);
  const spans = edges.filter((edge) => edge.label).sort((x, y) => ends(x)[1] - ends(x)[0] - (ends(y)[1] - ends(y)[0]));
  for (const edge of spans) {
    const label = sizeLabel(edge.label, chars);
    const [low, high] = ends(edge);
    let best = low + 1;
    for (let rank = low + 3; rank < high; rank += 2) if ((room.get(rank) ?? 0) < (room.get(best) ?? 0)) best = rank;
    room.set(best, (room.get(best) ?? 0) + (tb ? label.w : label.h));
    out.set(edge, { rank: best, label });
  }
  return out;
}

// A link as the points it passes, from the end in the lower rank to the end
// in the higher: its two boxes and a point in every rank between them, one
// of which carries its label (labelRanks). A point between two boxes of one
// group is in that group.
function chainOf(edge, index, reversed, items, placed, tb) {
  const [a, b] = reversed ? [items.get(edge.to), items.get(edge.from)] : [items.get(edge.from), items.get(edge.to)];
  const group = a.group && a.group === b.group ? a.group : null;
  const label = placed?.label;
  const points = [];
  for (let rank = a.rank + 1; rank < b.rank; rank++) {
    const carries = label && rank === placed.rank;
    points.push({
      key: `e${index}:${rank}`,
      kind: carries ? 'label' : 'point',
      label: carries ? label : null,
      along: carries ? (tb ? label.h : label.w) : 0,
      across: carries ? (tb ? label.w : label.h) : 0,
      offset: 0,
      group,
      rank,
      pos: 0,
      in: [],
      out: [],
    });
  }
  const chain = { edge, index, reversed, items: [a, ...points, b], points, a, b, shiftA: 0, shiftB: 0 };
  for (let i = 0; i + 1 < chain.items.length; i++) {
    const [from, to] = [chain.items[i], chain.items[i + 1]];
    from.out.push({ item: to, chain });
    to.in.push({ item: from, chain });
  }
  return chain;
}

// The ranks, each a list of its points; a group has a hole in a rank it
// spans but has nothing in, so that what is outside the group keeps out of
// its frame there too.
function layersOf(all, groups) {
  const top = Math.max(...all.map((item) => item.rank));
  const layers = Array.from({ length: top + 1 }, () => []);
  for (const item of all) layers[item.rank].push(item);
  for (const group of groups) {
    for (let rank = group.first; rank <= group.last; rank++) {
      if (layers[rank].some((item) => item.group === group.id)) continue;
      const hole = { key: `h:${group.id}:${rank}`, kind: 'hole', along: 0, across: 0, offset: 0, group: group.id, rank, pos: 0, in: [], out: [] };
      group.holes.push(hole);
      layers[rank].push(hole);
    }
  }
  return layers;
}

// ---- 3. Order -----------------------------------------------------------------

// The order within every rank: first that in which a walk from the boxes no
// link leads to meets each point, then sweeps down and up, each rank sorted
// by the one before it; the order with fewest crossings is kept.
function orderLayers(layers, groups) {
  const seen = new Map();
  const walk = (item) => {
    if (seen.has(item.key)) return;
    seen.set(item.key, seen.size);
    for (const { item: next } of item.out) walk(next);
  };
  for (const layer of layers) for (const item of layer) if (item.kind === 'node' && !item.in.length) walk(item);
  for (const layer of layers) for (const item of layer) walk(item);
  for (const layer of layers) layer.sort((a, b) => seen.get(a.key) - seen.get(b.key));
  keepGroups(layers);
  let best = layers.map((layer) => [...layer]);
  let fewest = crossings(layers);
  for (let sweep = 0; sweep < 16 && fewest > 0; sweep++) {
    const down = sweep % 2 === 0;
    for (let k = 1; k < layers.length; k++) {
      const r = down ? k : layers.length - 1 - k;
      sortLayer(layers, r, down ? r - 1 : r + 1, groups);
    }
    keepGroups(layers);
    const count = crossings(layers);
    if (count < fewest) {
      fewest = count;
      best = layers.map((layer) => [...layer]);
    }
  }
  best.forEach((layer, r) => (layers[r] = layer));
  layers.forEach((layer) => layer.forEach((item, i) => (item.order = i)));
}

// A place from 0 to 1 within its rank.
const placeIn = (layer, item) => (layer.length > 1 ? layer.indexOf(item) / (layer.length - 1) : 0.5);

// Sorts rank r by the mean place of each point's neighbours in rank `by`; a
// point without one keeps its place. The points of a group move as one, by
// their mean, and are sorted among themselves; where a group has only a hole
// in the rank, it goes where its boxes are in rank `by`.
function sortLayer(layers, r, by, groups) {
  const layer = layers[r];
  const ref = layers[by];
  const mean = new Map();
  for (const item of layer) {
    const near = (by < r ? item.in : item.out).map(({ item: other }) => other).filter((other) => other.rank === by);
    mean.set(item, near.length ? near.reduce((sum, other) => sum + placeIn(ref, other), 0) / near.length : placeIn(layer, item));
  }
  for (const group of groups) {
    const inside = layer.filter((item) => item.group === group.id);
    const boxes = inside.filter((item) => item.kind !== 'hole');
    const there = ref.filter((item) => item.group === group.id && item.kind !== 'hole');
    let value = boxes.reduce((sum, item) => sum + mean.get(item), 0) / boxes.length;
    if (!boxes.length) value = there.length ? there.reduce((sum, item) => sum + placeIn(ref, item), 0) / there.length : mean.get(inside[0]);
    for (const item of inside) mean.set(item, value + mean.get(item) * 1e-3);
  }
  const before = new Map(layer.map((item, i) => [item, i]));
  layer.sort((a, b) => mean.get(a) - mean.get(b) || before.get(a) - before.get(b));
}

// Keeps each group's points together in every rank, and the groups in the
// same order in every rank: by their mean place over the ranks they span.
function keepGroups(layers) {
  const groupIds = [...new Set(layers.flat().map((item) => item.group).filter(Boolean))];
  const where = new Map(groupIds.map((id) => [id, []]));
  for (const layer of layers) layer.forEach((item, i) => item.group && where.get(item.group).push(layer.length > 1 ? i / (layer.length - 1) : 0.5));
  const mean = (id) => where.get(id).reduce((a, b) => a + b, 0) / where.get(id).length;
  const order = [...groupIds].sort((a, b) => mean(a) - mean(b));
  for (const [r, layer] of layers.entries()) {
    // The group of each slot, by the first point of the group in the rank.
    const units = [];
    for (const item of layer) {
      if (!item.group) units.push([item]);
      else if (!units.some((unit) => unit.group === item.group)) units.push(Object.assign([], { group: item.group }));
      if (item.group) units.find((unit) => unit.group === item.group).push(item);
    }
    const slots = units.filter((unit) => unit.group);
    const sorted = [...slots].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
    let next = 0;
    layers[r] = units.map((unit) => (unit.group ? sorted[next++] : unit)).flat();
  }
}

// The crossings of the links between every two ranks next to each other,
// and a link that runs through a group's frame (from one side of it to the
// other) as four.
function crossings(layers) {
  let count = 0;
  for (let r = 0; r + 1 < layers.length; r++) {
    const at = new Map(layers[r + 1].map((item, i) => [item, i]));
    const pairs = layers[r].flatMap((item, i) => item.out.filter(({ item: to }) => at.has(to)).map(({ item: to }) => [i, at.get(to)]));
    for (let p = 0; p < pairs.length; p++) {
      for (let q = p + 1; q < pairs.length; q++) if ((pairs[p][0] - pairs[q][0]) * (pairs[p][1] - pairs[q][1]) < 0) count++;
    }
    for (const id of new Set(layers[r].map((item) => item.group).filter(Boolean))) {
      const [here, next] = [sides(layers[r], id), sides(layers[r + 1], id)];
      if (!next) continue;
      for (const [i, j] of pairs) if (here(i) * next(j) < 0) count += 4;
    }
  }
  return count;
}

// Which side of a group's block a place in a rank is on: -1 before it, 1
// after it, 0 in it; null when the group is not in the rank.
const sides = (layer, id) => {
  const first = layer.findIndex((item) => item.group === id);
  if (first < 0) return null;
  const last = layer.findLastIndex((item) => item.group === id);
  return (i) => (i < first ? -1 : i > last ? 1 : 0);
};

// A box whose links on one side both arrive (a head at the box) and leave
// (no head there) meets each of them at a point of its own along that side,
// in the order of the points they lead to, so that no head is drawn on a
// line that leaves; the box grows across to have room for them.
const PORT_STEP = 14;
function spreadEnds(items, tb) {
  for (const item of items.values()) {
    for (const side of [item.out, item.in]) {
      const ends = side.map(({ item: other, chain }) => ({ other, chain, head: headAt(chain, item) }));
      if (ends.length < 2 || ends.every((end) => end.head) || !ends.some((end) => end.head)) continue;
      ends.sort((p, q) => p.other.order - q.other.order);
      widen(item, (ends.length - 1) * PORT_STEP + 2 * BOX.padX, tb);
      ends.forEach((end, i) => {
        const shift = (i - (ends.length - 1) / 2) * PORT_STEP;
        if (item === end.chain.a) end.chain.shiftA = shift;
        else end.chain.shiftB = shift;
      });
    }
  }
}

// Whether a link is drawn with a head at one of its boxes.
const headAt = (chain, item) => {
  const { edge } = chain;
  const [first, last] = chain.reversed ? [edge.endHead, edge.startHead] : [edge.startHead, edge.endHead];
  return item === chain.a ? first : last;
};

// A box made at least `size` across.
const widen = (item, size, tb) => {
  const grow = size - (tb ? item.box.w : item.box.h);
  if (grow <= 0) return;
  if (tb) item.box.w += grow;
  else item.box.h += grow;
  item.across += grow;
};

// ---- 4. Places ----------------------------------------------------------------

// The place of every rank along: each as deep as its deepest point, and the
// gaps between them as large as their tracks and the frames that begin and
// end there need. Returns { start, end, centre } of each rank.
function placeAlong(layers, groups, room, tb, tracks) {
  const size = layers.map((layer) => Math.max(0, ...layer.map((item) => item.along)));
  const start = [];
  let at = 0;
  for (let r = 0; r < layers.length; r++) {
    if (r > 0) at += gapBefore(r, groups, room, tb, tracks.get(r - 1)?.count ?? 0);
    start.push(at);
    at += size[r];
  }
  const along = layers.map((_, r) => ({ start: start[r], end: start[r] + size[r], centre: start[r] + size[r] / 2 }));
  for (const layer of layers) for (const item of layer) item.at = along[item.rank].centre;
  along.gap = (r) => ({ start: along[r].end + frameAfter(r, groups), end: along[r + 1].start - frameBefore(r + 1, groups, tb) });
  return along;
}

const frameAfter = (r, groups) => (groups.some((group) => group.last === r) ? FRAME.pad + FRAME.outside : 0);
const frameBefore = (r, groups, tb) => (groups.some((group) => group.first === r) ? FRAME.pad + FRAME.outside + (tb ? Math.max(...groups.filter((group) => group.first === r).map(titleRoom)) : 0) : 0);
// The room a title takes above a group's boxes, top to bottom.
const titleRoom = (group) => group.titleSize.height + FRAME.title;

// The gap before rank r: the room of a rank, or that of its tracks, and the
// frames that end before it and begin at it.
const gapBefore = (r, groups, room, tb, count) => {
  const needed = count ? TRACK.before + (count - 1) * TRACK.step + TRACK.after : 0;
  return Math.max(room.rank, needed) + frameAfter(r - 1, groups) + frameBefore(r, groups, tb);
};

// Start to end, a group's title stands above its boxes and is broken to the
// width of its frame.
function fitTitle(group, along) {
  const width = along[group.last].end - along[group.first].start + 2 * FRAME.pad;
  const chars = Math.max(8, Math.floor((width - 2 * FRAME.pad) / (0.61 * TITLE.size)));
  group.title = wrap(group.title.join(' '), chars);
  group.titleSize = blockSize(group.title, { mono: true, size: TITLE.size, line: TITLE.line });
}

// The room between two points next to each other in a rank.
const between = (a, b, room) => {
  if (a.kind === 'hole' || b.kind === 'hole') return 0;
  if (a.kind === 'point' && b.kind === 'point') return sameEnd(a, b) ? 0 : room.point;
  if (a.kind === 'node' && b.kind === 'node') return room.node;
  return a.kind === 'label' || b.kind === 'label' ? room.label : room.point;
};
// Two points of links that lead to the same box, or come from the same one,
// may lie on one line: the links join there.
const sameEnd = (a, b) => {
  const ends = (item) => [item.in[0]?.chain.a.key, item.out[0]?.chain.b.key];
  const [a1, a2] = ends(a);
  const [b1, b2] = ends(b);
  return a1 === b1 || a2 === b2;
};

// The places across: again and again, every rank solved for where its
// neighbours pull its points. A group is one block, as wide as its widest
// rank packed (or its title), in which its boxes are solved; the block moves
// as its boxes are pulled by what lies before or after the ranks it spans.
// Then the whole is moved to start at 0.
function placeAcross(layers, groups, room) {
  const byId = new Map(groups.map((group) => [group.id, group]));
  for (const layer of layers) {
    let at = 0;
    layer.forEach((item, i) => {
      if (i > 0) at += (layer[i - 1].across + item.across) / 2 + between(layer[i - 1], item, room);
      item.pos = at;
    });
  }
  for (const group of groups) sizeGroup(layers, group, room);
  placeGroups(layers, groups, byId, room);
  for (let round = 0; round < 48; round++) {
    const down = round % 2 === 0;
    for (let k = 0; k < layers.length; k++) {
      const layer = layers[down ? k : layers.length - 1 - k];
      const want = new Map(layer.map((item) => [item, wanted(item)]));
      solveTop(layer, byId, want, room);
      for (const group of groups) solveInside(layer, group, want, room);
    }
    placeGroups(layers, groups, byId, room);
    for (const layer of layers) solveTop(layer, byId, new Map(layer.map((item) => [item, { pos: item.pos, weight: 1 }])), room);
  }
  straightenLinks(layers, byId, room);
  const least = Math.min(...layers.flat().map((item) => (item.group ? byId.get(item.group).x : item.pos - item.across / 2)));
  for (const item of layers.flat()) item.pos -= least;
  for (const group of groups) group.x -= least;
}

// A line that would turn by less than SNAP runs straight where it can; two
// places closer than SAME are one, and a line between them is straight.
const SNAP = 32;
const SAME = 0.01;

// Straightens the links that are nearly straight, and lays two lines that
// run side by side to one box on one line: the points on one side of a
// small turn (or the second line), as far as they run straight one after
// another, move together by its width, when the room in each rank allows
// it and fewer small turns are left.
function straightenLinks(layers, byId, room) {
  const links = layers.flat().flatMap((item) => item.out.map(({ item: to, chain }) => [item, to, chain]));
  const pairs = layers.flatMap((layer) => layer.slice(1).map((item, i) => [layer[i], item, null]).filter(([a, b]) => a.kind === 'point' && b.kind === 'point' && !between(a, b, room)));
  const turns = () => [...links, ...pairs].filter(([a, b, chain]) => isTurn(a, b, chain)).length;
  const fits = (item, x) => {
    const layer = layers[item.rank];
    const [low, high] = roomOf(layer, layer.indexOf(item), byId, room);
    return x >= low - 0.01 && x <= high + 0.01;
  };
  const moves = (a, b, chain) => {
    const shift = portOf(b, chain) - portOf(a, chain);
    if (a.rank === b.rank) return [[[...runFrom(b, 'in'), ...runFrom(b, 'out').slice(1)], -shift]];
    return [[runFrom(a, 'in'), shift], [runFrom(b, 'out'), -shift]];
  };
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const [a, b, chain] of [...links, ...pairs]) {
      if (!isTurn(a, b, chain)) continue;
      for (const [run, shift] of moves(a, b, chain)) {
        const before = turns();
        if (!run.every((item) => fits(item, item.pos + shift))) continue;
        for (const item of run) item.pos += shift;
        if (turns() < before) {
          changed = true;
          break;
        }
        for (const item of run) item.pos -= shift;
      }
    }
    if (!changed) break;
  }
}

const isTurn = (a, b, chain) => {
  const width = Math.abs(portOf(a, chain) - portOf(b, chain));
  return width >= SAME && width < SNAP;
};

// The points that move with `item`: those it links to straight in one way
// ('in' or 'out'), one after another, while each has one link that way.
function runFrom(item, way) {
  const run = [item];
  let at = item;
  while (at[way].length === 1) {
    const { item: next, chain } = at[way][0];
    if (Math.abs(portOf(at, chain) - portOf(next, chain)) >= SAME) break;
    run.push(next);
    at = next;
  }
  return run;
}

// Where a point may stand in its rank without coming closer to its
// neighbours than they need, and within its group's block or outside the
// blocks of others.
function roomOf(layer, i, byId, room) {
  const item = layer[i];
  const group = item.group && byId.get(item.group);
  let low = group ? group.x + group.padStart + item.across / 2 : -Infinity;
  let high = group ? group.x + group.padStart + group.w - item.across / 2 : Infinity;
  const before = layer.slice(0, i).reverse().find((other) => other.kind !== 'hole' || other.group !== item.group);
  const after = layer.slice(i + 1).find((other) => other.kind !== 'hole' || other.group !== item.group);
  if (before) {
    if (before.group === item.group) low = Math.max(low, before.pos + (before.across + item.across) / 2 + between(before, item, room));
    else if (before.group && !item.group) low = Math.max(low, byId.get(before.group).x + groupSize(byId.get(before.group)) + FRAME.outside + item.across / 2);
  }
  if (after) {
    if (after.group === item.group) high = Math.min(high, after.pos - (after.across + item.across) / 2 - between(item, after, room));
    else if (after.group && !item.group) high = Math.min(high, byId.get(after.group).x - FRAME.outside - item.across / 2);
  }
  return [low, high];
}

// Where a point's neighbours pull it, and how hard: the mean of their places.
// A point of a link follows the end of its link that has no other links, so
// that links of one box part where they leave it and join where they reach
// it. `only` keeps the neighbours it accepts.
function wanted(item, only = () => true) {
  const near = [...item.in, ...item.out].filter(({ item: other }) => only(other));
  if (!near.length) return { pos: item.pos, weight: 0.01 };
  let sum = 0;
  let weight = 0;
  for (const { item: other, chain } of near) {
    const w = pull(item, other, chain);
    sum += w * (portOf(other, chain) - portOf(item, chain) + item.pos);
    weight += w;
  }
  return { pos: sum / weight, weight };
}

// How hard a neighbour pulls a point (wanted).
const pull = (item, other, chain) => {
  if (item.kind === 'node' || other.kind !== 'node') return 1;
  const shared = other === chain.a ? other.out.length > 1 : other.in.length > 1;
  return shared ? 0.15 : 1;
};

// The points of a rank outside every group, between the groups' blocks:
// solved within the room each run of them has.
function solveTop(layer, byId, want, room) {
  let run = [];
  let low = -Infinity;
  const flush = (high) => {
    if (run.length) solveRun(run, want, room, low, high);
    run = [];
  };
  for (let i = 0; i < layer.length; i++) {
    const item = layer[i];
    if (!item.group) {
      run.push(item);
      continue;
    }
    const group = byId.get(item.group);
    if (layer[i - 1]?.group === item.group) continue;
    flush(group.x - FRAME.outside);
    low = group.x + groupSize(group) + FRAME.outside;
  }
  flush(Infinity);
}

// A group's boxes in one rank, solved within its block.
function solveInside(layer, group, want, room) {
  const inside = layer.filter((item) => item.group === group.id && item.kind !== 'hole');
  if (!inside.length) return;
  const base = group.x + group.padStart;
  solveRun(inside, want, room, base, base + group.w);
}

const groupSize = (group) => group.padStart + group.w + FRAME.pad;
const membersOf = (layers, group) => layers.slice(group.first, group.last + 1).flat().filter((item) => item.group === group.id && item.kind !== 'hole');

// A group's block: the room of its title, and its width, that of its widest
// rank packed or its title's; its boxes placed in it, each rank centred.
function sizeGroup(layers, group, room) {
  group.padStart = FRAME.pad + (group.tb ? 0 : titleRoom(group));
  const widths = [];
  for (let r = group.first; r <= group.last; r++) {
    const inside = layers[r].filter((item) => item.group === group.id && item.kind !== 'hole');
    widths.push([inside, inside.reduce((sum, item, i) => sum + item.across + (i ? between(inside[i - 1], item, room) : 0), 0)]);
  }
  group.w = Math.max(group.tb ? group.titleSize.width : 0, ...widths.map(([, width]) => width));
  for (const [inside, width] of widths) {
    let at = group.x + group.padStart + (group.w - width) / 2;
    inside.forEach((item, i) => {
      if (i) at += between(inside[i - 1], item, room);
      item.pos = at + item.across / 2;
      at += item.across;
    });
  }
  for (const hole of group.holes) hole.pos = group.x + groupSize(group) / 2;
}

// The groups' blocks, in their order: each moved as far as its boxes are
// pulled by points in ranks it does not span (half of it each time), but
// never closer to the group before it in a rank than the points between
// them need.
function placeGroups(layers, groups, byId, room) {
  for (const group of groupOrder(layers, groups)) {
    const outside = (other) => other.rank < group.first || other.rank > group.last;
    let sum = 0;
    let weight = 0;
    for (const item of membersOf(layers, group)) {
      const want = wanted(item, outside);
      if (want.weight < 0.1) continue;
      sum += want.weight * (want.pos - item.pos);
      weight += want.weight;
    }
    let x = group.x + (weight ? sum / weight / 2 : 0);
    for (let r = group.first; r <= group.last; r++) {
      const layer = layers[r];
      const first = layer.findIndex((item) => item.group === group.id);
      const run = [];
      for (let i = first - 1; i >= 0 && !layer[i].group; i--) run.unshift(layer[i]);
      const before = layer[first - run.length - 1];
      if (before) x = Math.max(x, byId.get(before.group).x + groupSize(byId.get(before.group)) + runRoom(run, room));
    }
    const shift = x - group.x;
    group.x = x;
    for (const item of membersOf(layers, group)) item.pos += shift;
    for (const hole of group.holes) hole.pos += shift;
  }
}

// The least room between two frames with a run of points between them.
const runRoom = (run, room) =>
  run.length ? 2 * FRAME.outside + run.reduce((sum, item, i) => sum + item.across + (i ? between(run[i - 1], item, room) : 0), 0) : FRAME.outside;

// The groups in the order they stand in every rank (keepGroups made it one
// order): each after every group that stands before it in a rank.
function groupOrder(layers, groups) {
  const after = new Map(groups.map((group) => [group.id, new Set()]));
  for (const layer of layers) {
    const ids = [...new Set(layer.map((item) => item.group).filter(Boolean))];
    ids.forEach((id, i) => ids.slice(0, i).forEach((before) => after.get(id).add(before)));
  }
  const placed = [];
  const left = [...groups];
  while (left.length) {
    const next = left.findIndex((group) => [...after.get(group.id)].every((id) => placed.some((one) => one.id === id)));
    placed.push(...left.splice(Math.max(next, 0), 1));
  }
  return placed;
}

// The pool-adjacent-violators solution: the places of a run of points in
// their order, each as near where it is wanted as the room between them
// allows, the first no lower than `low` and the last no higher than `high`
// (edges of the points, not centres).
function solveRun(run, want, room, low, high) {
  const offsets = [0];
  for (let i = 1; i < run.length; i++) offsets.push(offsets[i - 1] + (run[i - 1].across + run[i].across) / 2 + between(run[i - 1], run[i], room));
  const blocks = [];
  run.forEach((item, i) => {
    const { pos, weight } = want.get(item) ?? { pos: item.pos, weight: 0.01 };
    let block = { sum: weight * (pos - offsets[i]), weight, count: 1 };
    while (blocks.length && blocks.at(-1).sum / blocks.at(-1).weight >= block.sum / block.weight) {
      const last = blocks.pop();
      block = { sum: last.sum + block.sum, weight: last.weight + block.weight, count: last.count + block.count };
    }
    blocks.push(block);
  });
  const lower = low + run[0].across / 2;
  const upper = high - run.at(-1).across / 2 - offsets.at(-1);
  let i = 0;
  for (const block of blocks) {
    const value = Math.min(Math.max(block.sum / block.weight, lower), Math.max(lower, upper));
    for (let k = 0; k < block.count; k++, i++) run[i].pos = value + offsets[i];
  }
}

// ---- 5. Lines -----------------------------------------------------------------

// The turns of the links in each gap, each on a track: the turns that leave
// one box, or reach one box, share a track; others that overlap take tracks
// of their own, in the order that crosses least. Returns, for each gap r
// (between rank r and r + 1), { count, of: turn key -> track }.
function trackGaps(chains) {
  const gaps = new Map();
  for (const chain of chains) {
    for (let i = 0; i + 1 < chain.items.length; i++) {
      const [a, b] = [chain.items[i], chain.items[i + 1]];
      const [x1, x2] = [portOf(a, chain), portOf(b, chain)];
      if (Math.abs(x1 - x2) < SAME) continue;
      const key = turnKey(chain, i);
      if (!gaps.has(a.rank)) gaps.set(a.rank, new Map());
      const turns = gaps.get(a.rank);
      if (!turns.has(key)) turns.set(key, { key, ups: new Set(), downs: new Set(), low: Infinity, high: -Infinity });
      const turn = turns.get(key);
      turn.ups.add(x1);
      turn.downs.add(x2);
      turn.low = Math.min(turn.low, x1, x2);
      turn.high = Math.max(turn.high, x1, x2);
    }
  }
  const tracks = new Map();
  for (const [r, turns] of gaps) {
    const list = sortTurns([...turns.values()]);
    const of = new Map();
    let count = 0;
    list.forEach((turn, i) => {
      let track = 0;
      for (let k = 0; k < i; k++) if (overlap(list[k], turn)) track = Math.max(track, of.get(list[k].key) + 1);
      of.set(turn.key, track);
      count = Math.max(count, track + 1);
    });
    tracks.set(r, { count, of });
  }
  return tracks;
}

const overlap = (a, b) => Math.min(a.high, b.high) - Math.max(a.low, b.low) > 1;
// The crossings when turn a runs above turn b: b's lines up through a's
// stretch, and a's lines down through b's.
const strictlyIn = (x, turn) => x > turn.low + 0.5 && x < turn.high - 0.5;
const crossCost = (a, b) => [...b.ups].filter((x) => strictlyIn(x, a)).length + [...a.downs].filter((x) => strictlyIn(x, b)).length;
// The turns of a gap in the order of their tracks: by where they start, two
// that overlap swapped when that crosses less.
function sortTurns(list) {
  const sorted = [...list].sort((a, b) => a.low - b.low);
  for (let pass = 0; pass < sorted.length; pass++) {
    for (let i = 0; i + 1 < sorted.length; i++) {
      const [a, b] = [sorted[i], sorted[i + 1]];
      if (overlap(a, b) && crossCost(b, a) < crossCost(a, b)) [sorted[i], sorted[i + 1]] = [b, a];
    }
  }
  return sorted;
}

// The centre of a box across, or a point's place.
const port = (item) => item.pos + item.offset;
// Where a link meets a point across: a box's centre, moved along its side
// where its links part (spreadEnds); a point's place.
const portOf = (item, chain) => port(item) + (item === chain?.a ? chain.shiftA : item === chain?.b ? chain.shiftB : 0);
// The turns that share a track: those from one place of a box, or to one.
const turnKey = (chain, i) => {
  const [a, b] = [chain.items[i], chain.items[i + 1]];
  if (a.kind === 'node') return `from ${a.key}@${chain.shiftA}`;
  if (b.kind === 'node') return `to ${b.key}@${chain.shiftB}`;
  return `${chain.index}:${i}`;
};

// The layout in x and y.
function drawingOf({ items, chains, groups, loops, along, tracks, tb }) {
  const xy = (a, c) => (tb ? [c, a] : [a, c]);
  const nodes = [...items.values()].map((item) => {
    const [x, y] = xy(item.at, port(item));
    return { id: item.node.id, shape: item.node.shape, lines: item.box.lines, x, y, w: item.box.w, h: item.box.h };
  });
  const lines = chains.map((chain) => lineOf(chain, along, tracks, xy));
  for (const [id, loop] of loops) lines.push(loopOf(nodes.find((node) => node.id === id), loop, tb));
  const frames = groups.map((group) => {
    const a1 = along[group.first].start - FRAME.pad - (tb ? titleRoom(group) : 0);
    const a2 = along[group.last].end + FRAME.pad;
    const [x1, y1] = xy(a1, group.x);
    const [x2, y2] = xy(a2, group.x + groupSize(group));
    return { id: group.id, title: group.title, titleSize: group.titleSize, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  });
  return { nodes, lines, frames };
}

// A link's line: from the side of its first box, through each point of its
// rank, turning on its track in each gap, to the side of its last box; its
// heads where the diagram gives them, its label on its first point.
function lineOf(chain, along, tracks, xy) {
  const { items } = chain;
  const points = [];
  const add = (a, c) => points.push(xy(a, c));
  const first = items[0];
  add(first.at + first.boxAlong / 2, portOf(first, chain));
  for (let i = 0; i + 1 < items.length; i++) {
    const [a, b] = [items[i], items[i + 1]];
    const [x1, x2] = [portOf(a, chain), portOf(b, chain)];
    if (Math.abs(x1 - x2) >= SAME) {
      const gap = along.gap(a.rank);
      const track = tracks.get(a.rank);
      const key = turnKey(chain, i);
      const used = (track.count - 1) * TRACK.step;
      const top = gap.start + Math.max(TRACK.before, (gap.end - gap.start - used) / 2);
      const at = top + track.of.get(key) * TRACK.step;
      add(at, x1);
      add(at, x2);
    }
    if (b.kind !== 'node') {
      add(along[b.rank].start, port(b));
      add(along[b.rank].end, port(b));
    }
  }
  const last = items.at(-1);
  add(last.at - last.boxAlong / 2, portOf(last, chain));
  const { edge } = chain;
  const labelled = chain.points.find((point) => point.label);
  const label = labelled && { lines: labelled.label.lines, w: labelled.label.w, h: labelled.label.h, ...centre(labelled, xy) };
  return { points: straighten(points), ends: [chain.a.node.id, chain.b.node.id], stroke: edge.stroke, startHead: headAt(chain, chain.a), endHead: headAt(chain, chain.b), label };
}

const centre = (item, xy) => {
  const [x, y] = xy(item.at, port(item));
  return { x, y };
};

// Without the points that lie on a straight line between their neighbours.
function straighten(points) {
  const out = [];
  for (const point of points) {
    const last = out.at(-1);
    if (last && Math.abs(last[0] - point[0]) < 0.01 && Math.abs(last[1] - point[1]) < 0.01) continue;
    const before = out.at(-2);
    if (before && last && collinear(before, last, point)) out.pop();
    out.push(point);
  }
  return out;
}
const collinear = (a, b, c) => (Math.abs(a[0] - b[0]) < 0.01 && Math.abs(b[0] - c[0]) < 0.01) || (Math.abs(a[1] - b[1]) < 0.01 && Math.abs(b[1] - c[1]) < 0.01);

// The loop of a link from a box to itself, beside the box (top to bottom) or
// under it (start to end), its head back on the box, its label beyond it.
function loopOf(node, loop, tb) {
  const { edge, label } = loop;
  let points;
  let place;
  if (tb) {
    const x = node.x + node.w / 2;
    points = [[x, node.y - LOOP.half], [x + LOOP.reach, node.y - LOOP.half], [x + LOOP.reach, node.y + LOOP.half], [x, node.y + LOOP.half]];
    place = label && { x: x + LOOP.reach + LOOP.gap + label.w / 2, y: node.y };
  } else {
    const y = node.y + node.h / 2;
    points = [[node.x - LOOP.half, y], [node.x - LOOP.half, y + LOOP.reach], [node.x + LOOP.half, y + LOOP.reach], [node.x + LOOP.half, y]];
    place = label && { x: node.x, y: y + LOOP.reach + LOOP.gap + label.h / 2 };
  }
  return { points, ends: [node.id, node.id], loop: true, stroke: edge.stroke, startHead: false, endHead: true, label: label && { lines: label.lines, w: label.w, h: label.h, ...place } };
}

