// The small shared pieces of a page. Each takes the page's ctx where it needs
// a text, and returns an html result. Classes are in
// site/assets/css/components.css; docs/design.md lists them.

import { html, isHtml, nt, raw, safeHref } from '../../tools/lib/html.mjs';
import { icon } from './icon.mjs';

// The statuses of docs/content.md, in the order a list shows them.
export const STATUSES = ['available', 'public', 'testing', 'soon', 'planned'];

// The stages of a part of HomeSM (site/data/networks.json and product.json,
// "stage"): how far it is, whatever its status.
export const STAGES = ['production', 'candidate', 'dev'];

// The status chip. available reads Ready while no release is public
// (site.json's release.published) and Available once one is; public is a
// thing out in the open today, such as the marketplace's repository, and
// reads Available whatever the release; testing is a thing that is there to
// be tested and not for everyday use yet; then Coming soon, Planned.
export function chip(ctx, status) {
  if (!STATUSES.includes(status)) throw new Error(`No status "${status}": the statuses are ${STATUSES.join(', ')}`);
  const published = ctx.site?.release?.published === true;
  const look = status === 'public' ? 'available' : status;
  const word = status === 'public' || (status === 'available' && published) ? 'available' : status === 'available' ? 'ready' : status;
  return html`<span class="chip chip-${look}">${ctx.t(`common.status.${word}`)}</span>`;
}

// The chip of a stage: Production, Release candidate, Dev build.
export function stageChip(ctx, stage) {
  if (!STAGES.includes(stage)) throw new Error(`No stage "${stage}": the stages are ${STAGES.join(', ')}`);
  return html`<span class="chip chip-${stage}">${ctx.t(`common.stage.${stage}`)}</span>`;
}

// A label of the app, or a name in the demo's story, as the app writes it in
// the page's language (site/data/app-words.json), in English where the app
// does not speak it.
export function appWord(ctx, label) {
  const { keys, names, words } = ctx.data['app-words'];
  if (!keys[label] && !names.includes(label)) throw new Error(`site/data/app-words.json: no label "${label}"`);
  return nt(words[ctx.locale.tag]?.[label] ?? label);
}

// A chip and a line beside it.
export const chipLine = (ctx, status, text) => html`<p class="soon-line">${chip(ctx, status)}<span>${text}</span></p>`;

// The line that says what Ready means, while no release is public; nothing
// once one is.
export const readyLine = (ctx) => (ctx.site?.release?.published === true ? '' : chipLine(ctx, 'available', ctx.t('common.release.ready')));

// A row of a data file by its id: row(ctx, 'platforms', 'smhub'). The build
// fails with the file and the id when there is none.
export function row(ctx, file, id) {
  const rows = ctx.data[file];
  if (!Array.isArray(rows)) throw new Error(`site/data/${file}.json is not there or is not a list of rows, and ${ctx.page.path} reads it`);
  const found = rows.find((entry) => entry.id === id);
  if (!found) throw new Error(`site/data/${file}.json has no row "${id}", which ${ctx.page.path} shows`);
  return found;
}

// A field of a row that a page needs: the build fails with the file, the row
// and the field when it is missing.
export function field(ctx, file, entry, name) {
  const value = entry?.[name];
  if (value === undefined || value === null || value === '') throw new Error(`site/data/${file}.json: the row "${entry?.id}" has no ${name}, which ${ctx.page.path} needs`);
  return value;
}

// The status of a thing that is not a platform, a board, a way in or a
// network: its row in site/data/status.json.
export const statusOf = (ctx, id) => {
  const status = row(ctx, 'status', id).status;
  if (!STATUSES.includes(status)) throw new Error(`site/data/status.json: the row "${id}" has the status "${status}"; the statuses are ${STATUSES.join(', ')}`);
  return status;
};

// A processor architecture as a page writes it (site/data/architectures.json),
// with non-breaking hyphens, so "x86-64" never breaks at its hyphen.
export function archName(ctx, arch) {
  const name = ctx.data.architectures?.[arch];
  if (typeof name !== 'string') throw new Error(`site/data/architectures.json has no name for the architecture "${arch}", which ${ctx.page.path} shows`);
  return name.replaceAll('-', '‑');
}

// A measure in the page's language, the number and its unit kept together
// and never translated: measure(ctx, 512, 'megabyte') is "512 MB".
export const measureText = (ctx, value, unit, options = {}) => ctx.number(value, { style: 'unit', unit, ...options }).replace(/ /g, ' ');
export const measure = (ctx, value, unit, options = {}) => html`<bdi translate="no">${measureText(ctx, value, unit, options)}</bdi>`;

// The measured memory of a home with Zigbee (the core, the phones program and
// the Zigbee program: every one not marked "added"), of a home with every
// radio program on (every one not marked "outside"), and of what the program
// for a way in from outside adds, in whole megabytes: the blanks {zigbee},
// {all} and {outside} of the texts about the figure.
export function memoryParts(ctx) {
  const { programs } = ctx.data.footprint;
  const sum = (rows) => measure(ctx, Math.round(rows.reduce((mb, row) => mb + row.measuredMb, 0)), 'megabyte');
  return { zigbee: sum(programs.filter((row) => !row.added)), all: sum(programs.filter((row) => !row.outside)), outside: sum(programs.filter((row) => row.outside)) };
}

// The footnote's second half: what a new home without devices takes, and that
// a program runs only once it is turned on. Nothing until it is measured.
export function freshNote(ctx) {
  const { newHomeMb } = ctx.data.footprint;
  return newHomeMb ? html` ${ctx.t.html('facts.footnotes.fresh', { parts: { fresh: measure(ctx, newHomeMb, 'megabyte') } })}` : '';
}

// The value of a figure: the number and its unit in the figure's smaller
// type, as one piece (figure-amount), and with `words` a text around it whose
// blank {value} holds them, such as common.figure.about, "about {value}"; its
// words are set as a figure's word, which goes onto a line of its own where
// the column is too narrow for both.
export function figureValue(ctx, value, unit = '', { words } = {}) {
  const amount = html`<span class="figure-amount">${typeof value === 'number' ? ctx.number(value) : value}${unit ? html`<span class="figure-unit">${nt(unit)}</span>` : ''}</span>`;
  if (!words) return amount;
  return ctx.t.html(words, { parts: { value: amount }, wrap: (text) => (text.trim() ? html`<span class="figure-word${/^\s/.test(text) ? ' figure-word-after' : ''}">${text.trim()}</span>` : '') });
}

// The names of languages by their tags, in the page's language (English in a
// pseudo-language, which ctx.list accents), joined as a list.
export function languageNames(ctx, tags) {
  let names;
  try {
    names = new Intl.DisplayNames([ctx.locale.intl], { type: 'language' });
  } catch {
    names = undefined;
  }
  return ctx.list(
    tags.map((tag) => {
      try {
        return names?.of(tag) ?? tag;
      } catch {
        return tag;
      }
    }),
  );
}

// The two buttons a visitor starts with, on the first page and on Features:
// the tour of the demo page while the live demo is not open; once it is, the
// demo page's launch area, which shows this week's password and leads to the
// demo; and Download, at "Pick your platform".
export function startButtons(ctx) {
  const open = ctx.site?.demo?.status === 'available';
  return html`${button({ href: ctx.href(open ? '/demo/#open' : '/demo/'), label: ctx.t(open ? 'common.cta.demo' : 'common.cta.tour'), arrow: true })}
${button({ href: ctx.href('/download/#platforms'), label: ctx.t('common.cta.download'), variant: 'quiet' })}`;
}

// The band that closes the first page and Features: the headline, a lead
// that says what a visitor can do now (the live demo open or not, a release
// public or not), the two buttons, the docs, and GitHub once the source is
// public.
export function closing(ctx, { id = 'close', className = '' } = {}) {
  const { t, site } = ctx;
  const open = site?.demo?.status === 'available';
  const published = site?.release?.published === true;
  const lead = open ? (published ? 'both' : 'demo') : published ? 'release' : 'soon';
  return section({
    id,
    eyebrow: t('common.close.eyebrow'),
    title: t('common.close.title'),
    lead: t(`common.close.lead.${lead}`),
    band: true,
    center: true,
    className: ['close-band', className].filter(Boolean).join(' '),
    body: html`<p class="actions">
${startButtons(ctx)}
${button({ href: ctx.href('/docs/'), label: t('common.cta.docs'), variant: 'quiet' })}
${site?.source?.public ? button({ href: site.source.url, label: nt('GitHub'), icon: 'github', variant: 'quiet', external: true }) : ''}</p>
<p class="close-more">${ctx.page.path === '/compare/' ? '' : html`<a href="${ctx.href('/compare/')}">${t('common.cta.compare')}</a>\n`}<a href="${ctx.href('/about/#story')}">${t('common.close.story')}</a></p>`,
  });
}

// data-* attributes from an object: { demoLaunch: 'tab' } is data-demo-launch="tab".
export const dataAttributes = (data = {}) =>
  Object.entries(data).map(([name, value]) => html` data-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${value === true ? '' : value}"`);

// A link that looks like a button. variant: 'primary' or 'quiet'; icon: an
// icon before the label; arrow: an arrow after it that moves on hover;
// external: a link to another host; newTab opens the link in a new tab, and
// always with rel="noopener noreferrer".
export function button({ href, label, variant = 'primary', small = false, icon: iconName, arrow = false, external = false, newTab = false, data, className = '' }) {
  if (!['primary', 'quiet'].includes(variant)) throw new Error(`The button "${label}": variant is 'primary' or 'quiet', not "${variant}"`);
  const classes = ['button', variant, small ? 'small' : '', className].filter(Boolean).join(' ');
  const rel = external ? 'external noopener noreferrer' : newTab ? 'noopener noreferrer' : '';
  return html`<a class="${classes}" href="${safeHref(href, `The button "${label}"`)}"${rel ? html` rel="${rel}"` : ''}${newTab ? raw(' target="_blank"') : ''}${dataAttributes(data)}>${iconName ? icon(iconName) : ''}<span>${label}</span>${arrow ? icon('arrow', { className: 'button-arrow' }) : ''}</a>`;
}

// The icon slot of a card: an icon's name, or a drawing (an html result).
const iconSlot = (value) => (value ? html`<span class="card-icon" aria-hidden="true">${isHtml(value) ? value : icon(value)}</span>\n` : '');

// A card: an optional icon, an optional chip, a heading and a body. With
// href the whole card is the link.
export function card({ title, body = '', chip: status = '', icon: iconValue = '', href = '', level = 3, className = '', id = '' }) {
  if (![2, 3, 4, 5, 6].includes(level)) throw new Error(`The card "${title}": level is a heading level from 2 to 6, not ${level}`);
  const heading = href ? html`<a href="${safeHref(href, `The card "${title}"`)}">${title}</a>` : title;
  return html`<div class="${['card', href ? 'card-link' : '', className].filter(Boolean).join(' ')}"${id ? html` id="${id}"` : ''}>
${iconSlot(iconValue)}${status}<h${raw(level)} class="card-title">${heading}</h${raw(level)}>
${body}
</div>`;
}

// A large figure: the number, an optional unit, its caption and an optional
// footnote mark that links to the note. The value and its unit are one
// isolate (bdi), so a page written right to left keeps "~50 MB" in one piece
// and in its order.
export function figure(ctx, { value, unit = '', caption, note = '', noteHref = '' }) {
  const mark = note
    ? html`<sup class="figure-note">${noteHref ? html`<a href="${safeHref(noteHref, `The figure "${value}"`)}" aria-label="${ctx.t('common.figure.note', { mark: note })}">${note}</a>` : note}</sup>`
    : '';
  return html`<p class="figure"><span class="figure-value"><bdi>${value}${unit ? html`<span class="figure-unit">${unit}</span>` : ''}</bdi>${mark}</span><span class="figure-caption">${caption}</span></p>`;
}

// A strip of figures in a row, parted by hairlines; two by two on a phone.
export function figures(ctx, items, { className = '' } = {}) {
  return html`<div class="${['figures', className].filter(Boolean).join(' ')}">
${items.map((item) => html`${figure(ctx, item)}\n`)}</div>`;
}

// The technical layer of a section: a details element with a monospace
// label and a chevron. The Simple / Technical switch opens or closes all of
// them.
// A text in two versions, for the Simple / Technical switch: the simple one
// is shown by default and without script, the technical one while the
// visitor chose Technical (data-depth on <html>). One element, so a headline
// stays one h1. block: two div elements, for whole parts of a page;
// contents: a run of items in a grid (cards), whose wrappers give no box.
export function byDepth(simple, technical, { block = false, contents = false } = {}) {
  if (contents) return html`<div class="for-simple depth-contents">${simple}</div><div class="for-technical depth-contents">${technical}</div>`;
  if (block) return html`<div class="for-simple">${simple}</div><div class="for-technical">${technical}</div>`;
  return html`<span class="for-simple">${simple}</span><span class="for-technical">${technical}</span>`;
}

export function hood(ctx, body, { label } = {}) {
  return html`<details class="hood">
<summary><span class="hood-label">${label ?? ctx.t('common.hood.label')}</span>${icon('chevron', { className: 'hood-chevron' })}</summary>
<div class="hood-body">
${body}
</div>
</details>`;
}

// The Simple / Technical switch and the code box with its copy button are
// in controls.mjs.

// Tabs: a segmented control over panels. Without JavaScript the tabs are
// links to the panels, which stand one under the other; site.js makes them
// tabs. items: [{ id, label, body }].
export function tabs({ label, items, className = '' }) {
  return html`<div class="${['tabs', className].filter(Boolean).join(' ')}" data-tabs>
<ul class="tab-list" data-tab-list aria-label="${label}">
${items.map((item) => html`<li><a class="tab" href="#${item.id}" data-tab>${item.label}</a></li>\n`)}</ul>
${items.map((item) => html`<section class="tab-panel" id="${item.id}" data-tab-panel aria-label="${item.label}">
${item.body}
</section>
`)}</div>`;
}

// A section of a page: an optional eyebrow, the headline, an optional lead,
// then the body, inside the page's width. band: on a full-width band of the
// sunken colour; center: the heading centred.
export function section({ id, eyebrow = '', title, lead = '', body = '', band = false, center = false, className = '' }) {
  const classes = ['section', band ? 'section-band' : '', center ? 'section-center' : '', className].filter(Boolean).join(' ');
  return html`<section class="${classes}" aria-labelledby="${id}">
<div class="wrap">
<div class="section-head">
${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>\n` : ''}<h2 class="headline" id="${id}">${title}</h2>
${lead ? html`<p class="lead">${lead}</p>\n` : ''}</div>
${body}
</div>
</section>`;
}
