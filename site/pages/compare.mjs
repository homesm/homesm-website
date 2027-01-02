// How HomeSM compares: what it has built in, beside a typical proprietary
// system and a typical open-source system, which the page does not name.
// The hero holds the short version, a matrix of marks whose rows lead to the
// full ones; under it a row of links to the groups (sticky under the header
// on a wide screen), then a table for each group with what stands behind
// each mark, and last what is counted and what is not.
//
// The rows, their marks and their figures are site/data/compare.json, the
// words of each cell compare.rows.<id>.{what,ours,closed,open}; a cell
// without words shows its mark alone. HomeSM's mark of a row with a "status"
// follows that status (docs/content.md): a thing for testing says so, and a
// thing that is not there yet fails the build, for it has no place here.
//
// On a narrow window each row is a block of its own, and compare.js folds a
// group's rows away under their number until they are asked for.
// The page's own styles are in site/assets/css/pages/compare.css.

import { hero, html, icon, mark, nt, raw, section } from '../components/index.mjs';
import { archName, card, chip, closing, field, measure, memoryParts, row, startButtons } from '../components/parts.mjs';

export const path = '/compare/';
export const namespaces = ['compare'];
export const localized = true;
export const scripts = ['spy.js', 'compare.js'];

const COLUMNS = ['ours', 'closed', 'open'];

// The marks: a filled disc with a check, a half-filled ring, a ring with a
// cross, and for a thing in testing a broken ring with a check. Their shapes
// differ as much as their colours.
const SHAPES = {
  yes: '<circle class="cp-disc" cx="10" cy="10" r="10"/><path d="m5.7 10.4 2.9 2.9 5.7-6.2"/>',
  part: '<circle cx="10" cy="10" r="8.75"/><path class="cp-disc" d="M10 4.5a5.5 5.5 0 0 1 0 11z"/>',
  no: '<circle cx="10" cy="10" r="8.75"/><path d="m7.2 7.2 5.6 5.6M12.8 7.2l-5.6 5.6"/>',
  test: '<circle cx="10" cy="10" r="8.75" stroke-dasharray="3.1 2.4"/><path d="m6.2 10.3 2.6 2.6 5-5.4"/>',
};
const glyph = (name, label = '') =>
  html`<svg class="cp-mark cp-${name}" viewBox="0 0 20 20" width="20" height="20"${label ? html` role="img" aria-label="${label}"` : raw(' aria-hidden="true"')}>${raw(SHAPES[name])}</svg>`;

// The rows of compare.json with HomeSM's mark as its status gives it, each
// with its group. An unknown mark, a row that is there twice and a highlight
// without a row fail the build.
function readRows(ctx) {
  const { compare } = ctx.data;
  const rows = new Map();
  for (const group of compare.groups) {
    for (const entry of group.rows) {
      if (rows.has(entry.id)) throw new Error(`site/data/compare.json has the row "${entry.id}" twice`);
      for (const column of COLUMNS) if (!['yes', 'part', 'no'].includes(entry[column])) throw new Error(`site/data/compare.json: the row "${entry.id}" has the mark "${entry[column]}" in ${column}; the marks are yes, part and no`);
      rows.set(entry.id, { ...entry, ours: oursOf(ctx, entry) });
    }
  }
  for (const highlight of compare.highlights) for (const id of highlight.rows ?? [highlight]) if (!rows.has(id)) throw new Error(`site/data/compare.json has no row "${id}", which its highlights name`);
  return rows;
}

// The mark several rows have together: the one they share; "test" while one
// of them is in testing, else "partly".
const together = (marks) => (new Set(marks).size === 1 ? marks[0] : marks.includes('test') ? 'test' : 'part');

// HomeSM's mark: the row's own, or "test" while the thing is for testing.
function oursOf(ctx, entry) {
  if (!entry.status) return entry.ours;
  const [file, id] = entry.status.split('/');
  const status = field(ctx, file, row(ctx, file, id), 'status');
  if (['available', 'public'].includes(status)) return entry.ours;
  if (status === 'testing') return 'test';
  throw new Error(`site/data/compare.json: the row "${entry.id}" shows a thing that is "${status}" (site/data/${file}.json, "${id}"); only what is there has a row`);
}

// What fills the blanks of a row's texts: its own figures, and those the
// site's other data holds.
function partsOf(ctx, entry) {
  const own = Object.fromEntries(Object.entries(entry.figures ?? {}).map(([name, { value, unit }]) => [name, unit ? amount(ctx, value, unit) : ctx.number(value)]));
  const { footprint, product } = ctx.data;
  const more = {
    memory: () => ({ memory: html`${measure(ctx, footprint.totalMb, 'megabyte')}${noteMark(ctx, 'memory')}`, asks: amount(ctx, footprint.contextMinimumMb, 'megabyte') }),
    homes: () => ({ homes: ctx.number(product.homesPerInstallation) }),
    networks: () => ({ networks: ctx.number(row(ctx, 'networks', 'zigbee').limits.networks) }),
  };
  return { ...own, ...(more[entry.id]?.() ?? {}) };
}
// Memory of a gigabyte or more in gigabytes.
const amount = (ctx, value, unit) => (unit === 'megabyte' && value >= 1024 ? measure(ctx, value / 1024, 'gigabyte') : measure(ctx, value, unit));

// The page's footnote, one of the first page's: HomeSM's memory as it was
// measured.
const NOTES = ['memory'];
const noteMark = (ctx, id) => {
  const n = ctx.number(NOTES.indexOf(id) + 1);
  return html`<sup class="figure-note"><a href="#note-${id}" aria-label="${ctx.t('common.figure.note', { mark: n })}">${n}</a></sup>`;
};

// A text of a row. The name Z-Wave is never cut in two at its hyphen: the
// columns are narrow.
const said = (ctx, entry, name, parts) =>
  ctx.t.html(`compare.rows.${entry.id}.${name}`, { parts, wrap: (run) => run.split(/(Z-Wave)/).map((piece) => (piece === 'Z-Wave' ? html`<span class="cp-name">${piece}</span>` : piece)) });

// The words of a cell. The processors are names (architectures.json).
const OTHERS_ARCHS = ['x86_64', 'aarch64'];
function words(ctx, entry, column, parts) {
  if (entry.id === 'processors') return html`<bdi translate="no">${ctx.list((column === 'ours' ? Object.keys(ctx.data.architectures) : OTHERS_ARCHS).map((arch) => archName(ctx, arch)))}</bdi>`;
  return ctx.t.has(`compare.rows.${entry.id}.${column}`) ? said(ctx, entry, column, parts) : '';
}

// The heads of the three columns, whole or short.
const head = (ctx, column, short = false) => (column === 'ours' ? nt('HomeSM') : ctx.t(`compare.cols.${column}${short ? 'Short' : ''}`));
const columnHeads = (ctx, short) => html`${COLUMNS.map((column) => html`<th scope="col"${column === 'ours' ? raw(' class="cp-ours"') : ''}>${column === 'ours' ? mark({ size: 20 }) : ''}<span>${head(ctx, column, short)}</span></th>`)}`;

// A mark with its name; a thing in testing has the site's chip for it.
const shown = (ctx, name) => (name === 'test' ? html`${glyph('test')}${chip(ctx, 'testing')}` : glyph(name, ctx.t(`compare.marks.${name}`)));

// The short version: the highlights with their marks alone. A highlight is a
// row, or several under one name (compare.short.<id>); each is a link
// to the full one; under them what the marks mean, and the way to the rest.
function short(ctx, rows) {
  const { t } = ctx;
  return html`<div class="cp-short">
<table>
<caption class="visually-hidden">${t('compare.short.label')}</caption>
<thead><tr><th scope="col"><span class="visually-hidden">${t('compare.cols.what')}</span></th>${columnHeads(ctx, true)}</tr></thead>
<tbody>${ctx.data.compare.highlights.map((highlight) => {
    const entries = (highlight.rows ?? [highlight]).map((id) => rows.get(id));
    const name = highlight.rows ? t(`compare.short.${highlight.id}`) : said(ctx, entries[0], 'what', partsOf(ctx, entries[0]));
    return html`<tr><th scope="row"><a href="#row-${entries[0].id}">${name}</a></th>${COLUMNS.map((column) => html`<td${column === 'ours' ? raw(' class="cp-ours"') : ''}>${shown(ctx, together(entries.map((entry) => entry[column])))}</td>`)}</tr>\n`;
  })}</tbody>
</table>
<p class="cp-legend">${['yes', 'part', 'no'].map((name) => html`<span>${glyph(name)}${t(`compare.marks.${name}`)}</span>`)}</p>
<p class="cp-all"><a href="#${ctx.data.compare.groups[0].id}">${t.n('compare.short.all', rows.size)}${icon('chevron')}</a></p>
</div>`;
}

// A group: its heading and its table. In a narrow window every cell names
// its column, for the head of the table does not show there.
function group(ctx, rows, { id, rows: entries }) {
  const { t } = ctx;
  const cell = (entry, column, parts) => {
    const text = words(ctx, entry, column, parts);
    return html`<td${column === 'ours' ? raw(' class="cp-ours"') : ''}><div class="cp-cell">${glyphOf(ctx, entry[column])}<p><span class="cp-who">${head(ctx, column, true)}</span>${text ? html`<span class="cp-words">${text}</span>` : ''}${entry[column] === 'test' ? chip(ctx, 'testing') : ''}</p></div></td>`;
  };
  return html`<section class="section cp-group" aria-labelledby="${id}">
<div class="wrap">
<div class="section-head">
<p class="eyebrow">${t(`compare.groups.${id}.name`)}</p>
<h2 class="headline" id="${id}">${t(`compare.groups.${id}.title`)}</h2>
</div>
<details class="cp-fold" open>
<summary>${t.n('compare.fold', entries.length)}${icon('chevron')}</summary>
<table class="cp-table">
<caption class="visually-hidden">${t(`compare.groups.${id}.name`)}</caption>
<thead><tr><th scope="col">${t('compare.cols.what')}</th>${columnHeads(ctx)}</tr></thead>
<tbody>${entries.map(({ id: rowId }) => {
    const entry = rows.get(rowId);
    const parts = partsOf(ctx, entry);
    return html`<tr id="row-${rowId}"><th scope="row">${said(ctx, entry, 'what', parts)}</th>${COLUMNS.map((column) => cell(entry, column, parts))}</tr>\n`;
  })}</tbody>
</table>
</details>
</div>
</section>`;
}
// In a table the chip stands under the words, so the mark is silent there.
const glyphOf = (ctx, name) => (name === 'test' ? glyph('test') : glyph(name, ctx.t(`compare.marks.${name}`)));

export function render(ctx) {
  const { t, data, site } = ctx;
  const { compare, footprint } = data;
  const rows = readRows(ctx);
  const product = nt('HomeSM');
  const day = (iso) => ctx.date(iso, { day: 'numeric', month: 'long', year: 'numeric' });

  const nav = html`<nav class="part-nav" aria-label="${t('compare.nav.label')}" data-spy>
<div class="wrap"><ul>
${compare.groups.map(({ id }) => html`<li><a href="#${id}">${t(`compare.groups.${id}.name`)}</a></li>\n`)}</ul></div>
</nav>`;

  // What is counted, and the footnote.
  const how = section({
    id: 'how',
    eyebrow: t('compare.how.eyebrow'),
    title: t('compare.how.title'),
    band: true,
    className: 'cp-how',
    body: html`<div class="grid-4">
${['one', 'addons', 'doubt', 'off'].map((id) => card({ title: t(`compare.how.${id}.title`), body: html`<p>${t.html(`compare.how.${id}.text`, { parts: { date: day(compare.asOf), product } })}</p>` }))}
</div>
<p class="cp-wrong">${t.html('compare.how.wrong', { links: { github: site.source.url } })}</p>
<ol class="cp-notes">
<li id="note-memory">${t.html('facts.footnotes.memory', { parts: { machine: nt(footprint.measuredOn), board: measure(ctx, footprint.boardMb, 'megabyte'), devices: ctx.number(footprint.homeDevices), product, version: nt(footprint.version), date: day(footprint.asOf), ...memoryParts(ctx) } })}</li>
</ol>`,
  });

  return {
    title: ctx.pageTitle(t('compare.meta.title')),
    description: t('compare.meta.description'),
    bodyClass: 'page-compare',
    body: html`${hero({
      eyebrow: t('compare.hero.eyebrow'),
      title: t.html('compare.hero.title', { parts: { product } }),
      lead: t.html('compare.hero.lead', { parts: { product } }),
      actions: startButtons(ctx),
      aside: html`<p class="cp-aside">${t.html('compare.hero.note', { links: { how: '#how' } })}</p>`,
      visual: short(ctx, rows),
    })}
${nav}
${compare.groups.map((entry) => html`${group(ctx, rows, entry)}\n`)}${how}
${closing(ctx)}`,
  };
}
