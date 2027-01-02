// Download (requirements 4.3): the release, a tile for each platform that
// can be set up, which opens its panel (the file, the steps, what is
// different there), the platforms that come later, Docker, the machines and
// what a radio needs, what is in the box, how to check a download and what
// HomeSM needs. While site.json's release.published is false no file is
// linked: each download button reads Coming soon, the hero says that the
// first public release is being prepared, and a line says what Ready means.
//
// Every fact is a row of site/data: a platform's tile, its guide
// (installAnchor), its port and address in platforms.json; the radios in
// networks.json (radio); the names of architectures in architectures.json.

import { button, card, codeBox, figures, hero, html, icon, nt, section } from '../components/index.mjs';
import { archName, chip, field, figureValue, freshNote, measure, memoryParts, readyLine, row, statusOf } from '../components/parts.mjs';
import { board, netIcon, platformIcon } from '../components/art/index.mjs';
import { code, marked, megabytes, releaseFile, releaseFiles } from '../components/download/index.mjs';

export const path = '/download/';
export const namespaces = ['download'];
export const localized = true;

const BOX = [['core', 'chip'], ['app', 'laptop'], ['radios', 'radio'], ['account', 'users'], ['cloud', 'offline'], ['updates', 'refresh']];
const RELEASES = 'https://github.com/homesm/homesm/releases';
const SUMS = 'sha512sum --check --ignore-missing SHA512SUMS';

// platforms.json's "detect" is the visitor's system as site.js names it.
const platformAttr = (entry) => (entry.detect ? html` data-platform="${entry.detect}"` : '');
const arrow = () => icon('arrow', { className: 'icon-directional' });

// The download button: a link to the file once the release is public, with
// the kind of machine where a platform has two; a file the release does not
// have leads to the releases on GitHub. Before the first release it is
// "Download from GitHub", whose address is a placeholder (#, marked
// data-placeholder).
function getButton(ctx, file) {
  const published = ctx.site.release.published === true;
  if (published && file.url) {
    const label = ctx.t('download.platforms.download');
    return button({ href: file.url, label: file.kind ? html`${label} · ${nt(file.kind)}` : label, icon: 'download', external: true });
  }
  return button({
    href: published ? RELEASES : '#',
    label: ctx.t.html('download.platforms.github', { parts: { github: nt('GitHub') } }),
    icon: 'download',
    variant: 'quiet',
    ...(published ? { external: true } : { data: { placeholder: '' } }),
  });
}

function tile(ctx, entry) {
  const { t } = ctx;
  return html`<li${platformAttr(entry)}><a class="dl-tile" href="#${entry.id}" data-tab>
<span class="card-icon">${platformIcon(entry.os)}</span>
<b>${t(`facts.platforms.${entry.id}.name`)}</b>
<span>${marked(t(`facts.platforms.${entry.id}.note`))}</span>
<span class="dl-tag">${chip(ctx, entry.status)}<span class="dl-yours" data-yours-label hidden>${t('download.platforms.yours')}</span></span>
</a></li>
`;
}

function panel(ctx, entry) {
  const { t } = ctx;
  const facts = `facts.platforms.${entry.id}`;
  const files = releaseFiles(ctx, entry);
  const guide = field(ctx, 'platforms', entry, 'installAnchor');
  const get = files.length
    ? html`${files.map((file) => html`<dl>
<dt>${t('download.platforms.file')}</dt><dd>${code(file.name)}</dd>
${file.size ? html`<dt>${t('download.platforms.size')}</dt><dd>${megabytes(ctx, file.size)}</dd>\n` : ''}</dl>
${getButton(ctx, file)}
`)}`
    : entry.os === 'docker'
      ? html`<p>${t('download.platforms.image')}</p>
<p><a class="dl-more" href="#docker">${t('download.platforms.imageLink')}${arrow()}</a></p>`
      : entry.os === 'browser'
        ? html`<p>${t('download.platforms.nothing')}</p>`
        : '';
  return html`<section class="tab-panel dl-panel" id="${entry.id}" data-tab-panel aria-label="${t(`${facts}.name`)}">
<h3 class="dl-name">${platformIcon(entry.os)}${t(`${facts}.name`)}</h3>
<div class="dl-get">
<h4>${t('download.platforms.get')}</h4>
${get}
</div>
<div>
<h4>${t('download.platforms.steps')}</h4>
<ol class="dl-steps">
${t.list(`${facts}.steps`, { address: entry.address ?? '' }).map((step) => html`<li>${marked(step)}</li>\n`)}</ol>
<h4>${t('download.platforms.different')}</h4>
<p>${t.html(`${facts}.different`, { parts: { port: String(entry.port ?? ''), command: code('.\\homesm.exe --tray --listen 0.0.0.0:8080') } })}</p>
<p><a class="dl-more" href="${ctx.href(guide)}">${t(guide.startsWith('/install/') ? 'download.platforms.guide' : 'download.platforms.docs')}${arrow()}</a></p>
</div>
</section>
`;
}

// The tiles are the platforms that can be set up, each with its guide
// (installAnchor); the rest come later.
function platforms(ctx) {
  const { t } = ctx;
  const rows = ctx.data.platforms;
  const ready = rows.filter((entry) => entry.installAnchor);
  const later = rows.filter((entry) => !ready.includes(entry));
  const release = ctx.data.release;
  return section({
    id: 'platforms',
    eyebrow: t('download.platforms.eyebrow'),
    title: t('download.platforms.title'),
    lead: t('download.platforms.lead'),
    body: html`${readyLine(ctx)}
<p class="dl-text">${t.html('download.platforms.elsewhere', { parts: { ready: chip(ctx, 'available') } })}</p>
<div class="dl-tabs" data-tabs>
<ul class="dl-tiles" data-tab-list data-platform-order aria-label="${t('download.platforms.label')}">
${ready.map((entry) => tile(ctx, entry))}</ul>
${ready.map((entry) => panel(ctx, entry))}</div>
${release?.made && !ctx.site.release.published ? html`<p class="aside">${t('download.platforms.sizes', { date: ctx.date(release.made) })}</p>\n` : ''}<h3 class="dl-later-title">${t('download.platforms.later')}</h3>
<ul class="dl-list dl-later" data-platform-order>
${later.map(
  (entry) => html`<li${platformAttr(entry)}><span class="card-icon">${platformIcon(entry.os)}</span><div><b>${t(`facts.platforms.${entry.id}.name`)}</b>
<p>${marked(t(`facts.platforms.${entry.id}.note`))}</p>
<span class="dl-tag">${chip(ctx, entry.status)}<span class="dl-yours" data-yours-label hidden>${t('download.platforms.yours')}</span></span>${entry.status === 'available' ? releaseFiles(ctx, entry).map((file) => getButton(ctx, file)) : ''}</div></li>
`,
)}</ul>`,
  });
}

function docker(ctx) {
  const { t } = ctx;
  const entry = row(ctx, 'platforms', 'docker-x86-64');
  const port = field(ctx, 'platforms', entry, 'port');
  const image = field(ctx, 'platforms', entry, 'image');
  return section({
    id: 'docker',
    band: true,
    eyebrow: t('download.docker.eyebrow'),
    title: t('download.docker.title'),
    lead: t('download.docker.lead'),
    body: html`<p class="soon-line">${chip(ctx, entry.status)}<span class="dl-text">${t('download.docker.registry')}</span></p>
${codeBox(ctx, ctx.running('In Docker', 1, 'docker run').replace('<image>', image), { label: t('download.docker.label') })}
<p class="dl-text">${t.html('download.docker.image', { parts: { image: code(image), volume: code('homesm-data') } })}</p>
<p class="dl-text">${t.html('download.docker.network', { parts: { host: code('--network host'), port: code(`-p ${port}:${port}`) } })}</p>
<p><a class="dl-more" href="${ctx.href(field(ctx, 'platforms', entry, 'installAnchor'))}">${t('download.docker.more')}${arrow()}</a></p>`,
  });
}

function hardware(ctx) {
  const { t } = ctx;
  const none = html`<small>–<span class="visually-hidden">${t('download.hardware.none')}</span></small>`;
  const name = (entry) => {
    if (!entry.name) return t(`facts.boards.${entry.id}.name`);
    return entry.makerUrl ? html`<a href="${entry.makerUrl}" rel="external noopener noreferrer">${nt(entry.name)}</a>` : nt(entry.name);
  };
  const memory = (mb) => megabytes(ctx, mb * 1e6, 0);
  const radios = ctx.data.networks.filter((entry) => entry.radio === true);
  return section({
    id: 'hardware',
    eyebrow: t('download.hardware.eyebrow'),
    title: t('download.hardware.title'),
    lead: t('download.hardware.lead'),
    body: html`<div class="table-wrap dl-table" role="group" aria-labelledby="hardware" tabindex="0">
<table>
<caption class="visually-hidden">${t('download.hardware.caption')}</caption>
<thead><tr><th scope="col">${t('download.hardware.machine')}</th><th scope="col">${t('download.hardware.chip')}</th><th scope="col">${t('download.hardware.memory')}</th></tr></thead>
<tbody>
${ctx.data.boards.filter((entry) => !entry.on || entry.on.includes('download')).map(
  (entry) => html`<tr><th scope="row">${name(entry)} ${chip(ctx, entry.status)}<small>${t(`facts.boards.${entry.id}.note`)}</small></th><td>${entry.soc ? html`${nt(entry.soc)}<small>${nt(archName(ctx, entry.arch))}</small>` : nt(archName(ctx, entry.arch))}</td><td>${entry.memoryMb ? memory(entry.memoryMb) : none}</td></tr>
`,
)}</tbody>
</table>
</div>
<h3 class="dl-later-title">${t('download.hardware.radios')}</h3>
<p class="dl-text">${t('download.hardware.radiosLead')}</p>
<ul class="dl-list">
${radios.map((entry) => html`<li><span class="card-icon">${netIcon(entry.id)}</span><div><b>${t(`facts.networks.${entry.id}.name`)}</b>
<p>${t(`facts.networks.${entry.id}.needs`)}</p></div></li>
`)}</ul>
<p class="aside">${t('download.hardware.linux')}</p>`,
  });
}

function box(ctx) {
  const { t } = ctx;
  // A card whose thing has a status of its own carries its chip.
  const status = { updates: statusOf(ctx, 'updates') };
  return section({
    id: 'box',
    band: true,
    eyebrow: t('download.box.eyebrow'),
    title: t('download.box.title'),
    lead: t('download.box.lead'),
    body: html`<div class="grid-3">
${BOX.map(([key, glyph]) => card({ title: t(`download.box.${key}.title`), icon: glyph, chip: status[key] ? chip(ctx, status[key]) : '', body: html`<p>${t(`download.box.${key}.text`)}</p>` }))}
</div>`,
  });
}

function verify(ctx) {
  const { t } = ctx;
  const windows = ctx.data.platforms.find((entry) => entry.os === 'windows');
  const zip = windows && releaseFile(ctx, windows);
  const linux = releaseFile(ctx, row(ctx, 'platforms', 'linux-x86-64'));
  return section({
    id: 'verify',
    eyebrow: t('download.verify.eyebrow'),
    title: t('download.verify.title'),
    lead: t.html('download.verify.lead', { parts: { sums: code('SHA512SUMS') } }),
    body: html`${codeBox(ctx, SUMS, { label: t('download.verify.label') })}
<p class="dl-text">${t.html('download.verify.ok', { parts: { ok: code('OK') } })}</p>
${zip
  ? html`<p class="dl-text">${t.html('download.verify.windows', { parts: { sums: code('SHA512SUMS') } })}</p>
${codeBox(ctx, `Get-FileHash ${zip.name} -Algorithm SHA512`, { label: t('download.verify.windowsLabel') })}`
  : ''}
<p class="dl-text">${t('download.verify.origin')}</p>
${codeBox(ctx, `gh attestation verify ${linux.name} --repo homesm/homesm`, { label: t('download.verify.originLabel') })}
<p class="soon-line">${chip(ctx, statusOf(ctx, 'updates'))}<span class="dl-text">${t('download.verify.updates')}</span></p>`,
  });
}

// What HomeSM needs: three figures, each "about", with their notes: the
// memory measured, the sizes of the files, and the other system's minimum.
function needs(ctx) {
  const { t } = ctx;
  const fp = ctx.data.footprint;
  const context = fp.sources.find((entry) => entry.id === 'context');
  const day = (iso) => ctx.date(iso, { day: 'numeric', month: 'long', year: 'numeric' });
  const gb = measure(ctx, fp.contextMinimumMb / 1024, 'gigabyte');
  const NOTES = { memory: 1, sizes: 2, context: 3 };
  const mark = (n) => html`<sup class="figure-note"><a href="#needs-note-${n}" aria-label="${t('common.figure.note', { mark: ctx.number(n) })}">${ctx.number(n)}</a></sup>`;
  const noted = (name) => ({ note: ctx.number(NOTES[name]), noteHref: `#needs-note-${NOTES[name]}` });
  const about = (mb) => figureValue(ctx, mb, 'MB', { words: 'common.figure.about' });
  const note = (name, body) => html`<p class="dl-note" id="needs-note-${NOTES[name]}"><sup>${ctx.number(NOTES[name])}</sup> ${body}</p>`;
  return section({
    id: 'needs',
    eyebrow: t('download.needs.eyebrow'),
    title: t('download.needs.title'),
    lead: t.html('download.needs.lead', { parts: { memory: measure(ctx, fp.totalMb, 'megabyte'), gb, note: mark(NOTES.context) } }),
    body: html`${figures(ctx, [
      { value: figureValue(ctx, fp.totalMb, 'MB', { words: 'common.figure.under' }), caption: t('download.needs.memory'), ...noted('memory') },
      { value: about(fp.installedMb), caption: t('download.needs.disk'), ...noted('sizes') },
      { value: about(fp.downloadMb), caption: t('download.needs.download'), ...noted('sizes') },
    ], { className: 'dl-figs' })}
${note('memory', html`${t.html('facts.footnotes.memory', { parts: { machine: nt(fp.measuredOn), board: measure(ctx, fp.boardMb, 'megabyte'), devices: ctx.number(fp.homeDevices), product: nt('HomeSM'), version: nt(fp.version), date: day(fp.asOf), ...memoryParts(ctx) } })}${freshNote(ctx)}`)}
${note('sizes', t('facts.footnotes.sizes'))}
${note('context', t.html('facts.footnotes.context', { parts: { gb, date: day(context.asOf) } }))}`,
  });
}

export function render(ctx) {
  const { t } = ctx;
  const release = ctx.data.release;
  const published = ctx.site.release.published === true;
  const line = release
    ? html`<p class="dl-release"><span>${t.html('download.hero.version', { parts: { version: nt(release.version) } })}</span>${published && release.released ? html`<span>${t('download.hero.released', { date: ctx.date(release.released) })}</span>` : ''}${published ? '' : chip(ctx, 'soon')}${release.notes ? html`<a href="${release.notes}" rel="external noopener noreferrer">${t('download.hero.notes')}</a>` : ''}</p>`
    : '';
  const notice = published ? '' : html`<p class="notice">${t.html('download.hero.notYet', { links: { install: ctx.href('/install/') } })}</p>`;
  return {
    title: ctx.pageTitle(t('download.meta.title')),
    description: t('download.meta.description'),
    bodyClass: 'page-download',
    body: html`${hero({
      eyebrow: t('download.hero.eyebrow'),
      title: t('download.hero.title'),
      lead: t('download.hero.lead'),
      aside: html`${line}${notice}`,
      visual: html`<div class="dl-art" aria-hidden="true">${board(ctx, 'mini-pc')}${board(ctx, 'smhub')}</div>`,
    })}
${platforms(ctx)}
${docker(ctx)}
${hardware(ctx)}
${box(ctx)}
${verify(ctx)}
${needs(ctx)}`,
  };
}
