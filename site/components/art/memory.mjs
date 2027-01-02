// The memory bar (requirements 5.3 and 6.4), the most important picture of
// the site: the memory of the programs of a home with Zigbee side by side,
// each as wide as its share, with all of it as the whole bar; under it, apart,
// the programs a home loads only when it turns them on ("added" in
// footprint.json), with what each adds. And memoryCompare: HomeSM's
// total beside what many home automation servers recommend
// (contextMinimumMb), on one scale.
//
//   memoryBar(ctx, { n })      n: a number for this bar on its page (1, 2 ...),
//                              which keeps the id of its gradient unique
//   memoryCompare(ctx)
//
// Every width is computed from the data and written as an SVG x and width,
// never as a style. The names of the slices stand in a legend under the
// bar, from facts.json. The bar's numbers are said in one sentence (its
// aria-label); a shimmer across it, once, when the bar comes into view
// (site.js marks it data-seen), is its only motion.

import { html, nt } from '../../../tools/lib/html.mjs';
import { f } from './svg.mjs';

const BAR_HEIGHT = 40;

// The scale under a bar: 0, a quarter, a half, three quarters and the whole,
// in whole megabytes, the last with its unit. Each mark is a span in the page's
// own direction, placed from the start of the line, so on a page written
// right to left 0 stands at the right, where the bar begins; the number
// inside it is an isolate (bdi), which keeps "60 MB" in its own order.
const scale = (ctx, max) =>
  html`<div class="mb-scale" aria-hidden="true">${[0, 1, 2, 3, 4].map(
    (q) => html`<span class="mb-q${q}"><bdi>${q === 4 ? ctx.t('common.art.memory.mb', { mb: ctx.number(max) }) : ctx.number(Math.round((max * q) / 4))}</bdi></span>`,
  )}</div>`;

export function memoryBar(ctx, { n = 1 } = {}) {
  const { t } = ctx;
  const footprint = ctx.data.footprint;
  if (!footprint) throw new Error('memoryBar needs site/data/footprint.json');
  let x = 0;
  // Six steps of colour (art.css, .mb-1 to .mb-6), every other one, so that
  // neighbours differ.
  const added = footprint.programs.filter((program) => program.added);
  const slices = footprint.programs.filter((program) => !program.added).map((program, i) => {
    const slice = { id: program.id, mb: program.memoryMb, x, cls: `mb-${Math.min(2 * i + 1, 6)}` };
    x += program.memoryMb;
    return slice;
  });
  const total = x;
  const shine = `memory-bar-${n}-shine`;
  const label = t('common.art.memory.label', { total: ctx.number(total) });
  const cuts = slices.slice(1).map((slice) => `M${f(slice.x)} 0V${BAR_HEIGHT}`).join('');

  return html`<figure class="art art-memory" data-in-view>
<div class="mb-chart" role="img" aria-label="${label}">
<p class="mb-head"><span class="mb-head-name">${nt('HomeSM')} ${t('common.art.memory.running')}</span> <bdi class="mb-head-value">${t('facts.footprint.values.memory', { mb: ctx.number(total) })}</bdi></p>
<div class="mb-bar">
<svg class="mb-svg art-ns" viewBox="0 0 ${total} ${BAR_HEIGHT}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${shine}"><stop class="mb-shine-edge" offset="0"/><stop class="mb-shine-mid" offset=".5"/><stop class="mb-shine-edge" offset="1"/></linearGradient></defs>${slices.map(
    (slice) => html`<rect class="${slice.cls}" x="${f(slice.x)}" width="${f(slice.mb)}" height="${BAR_HEIGHT}"/>`,
  )}<path class="mb-cut" d="${cuts}"/><svg width="${f(total)}" height="${BAR_HEIGHT}"><rect class="mb-shine" x="${f(-total / 2)}" width="${f(total / 2)}" height="${BAR_HEIGHT}" fill="url(#${shine})"/></svg></svg>
</div>
${scale(ctx, total)}
</div>
<ul class="mb-legend">${slices.map(
    (slice) => html`<li><span class="mb-swatch ${slice.cls}"></span><span class="mb-key-name">${t(`facts.footprint.${slice.id}.label`)}</span> <bdi class="mb-key-value">${t('facts.footprint.values.memory', { mb: ctx.number(slice.mb) })}</bdi></li>`,
  )}</ul>
${added.length ? html`<p class="mb-added">${t('common.art.memory.added')}</p>
<ul class="mb-legend mb-legend-added">${added.map(
    (program) => html`<li><span class="mb-key-name">${t(`facts.footprint.${program.id}.label`)}</span> <bdi class="mb-key-value">+${ctx.number(program.memoryMb)} ${nt('MB')}</bdi></li>`,
  )}</ul>` : ''}
</figure>`;
}

export function memoryCompare(ctx) {
  const { t } = ctx;
  const footprint = ctx.data.footprint;
  if (!footprint) throw new Error('memoryCompare needs site/data/footprint.json');
  const ours = footprint.programs.filter((program) => !program.added).reduce((sum, program) => sum + program.memoryMb, 0);
  const theirs = footprint.contextMinimumMb;
  const gb = theirs / 1024;
  const label = t('common.art.compare.label', { ours: ctx.number(ours), gb: ctx.number(gb) });
  const bar = (width, cls) =>
    html`<svg class="mc-bar" viewBox="0 0 ${theirs} 10" preserveAspectRatio="none" aria-hidden="true"><rect class="mc-track" width="${theirs}" height="10"/><rect class="${cls}" width="${f(width)}" height="10"/></svg>`;
  return html`<figure class="art art-compare">
<div class="mc-chart" role="img" aria-label="${label}">
<div class="mc-row mc-row-ours">
<p class="mc-label"><span class="mc-name">${nt('HomeSM')} ${t('common.art.memory.running')}</span> <bdi class="mc-value">${t('facts.footprint.values.memory', { mb: ctx.number(ours) })}</bdi></p>
${bar(ours, 'mc-ours')}
</div>
<div class="mc-row mc-row-theirs">
<p class="mc-label"><span class="mc-name">${t('common.art.compare.theirs')}</span> <bdi class="mc-value">${t('common.art.compare.theirsValue', { gb: ctx.number(gb) })}</bdi></p>
${bar(theirs, 'mc-theirs')}
</div>
${scale(ctx, theirs)}
</div>
</figure>`;
}
