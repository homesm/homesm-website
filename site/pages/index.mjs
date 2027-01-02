// The first page (requirements 4.1): the sections of the story of
// requirements 1.1, in its order, every fact from site/data and every word
// from site/i18n/<tag>/home.json, facts.json or common.json. One function
// per section; render() puts them in order.
//
// Each section has two versions, swapped by the hero's switch (byDepth):
// Simple, the default and the version without scripts, for someone who has
// never set up a smart home (life at home, things as people know them, no
// figures, no jargon, no hoods), and Technical, with the facts and figures
// of site/data and the hoods open.

import { button, card, depthSwitch, figure, figures, frame, hero, hood, byDepth, html, icon, join, mark as logoMark, nt, raw, section, stageSwitch, tabs } from '../components/index.mjs';
import { appWord, archName, chip, chipLine, closing, field, figureValue, freshNote, measure, measureText, memoryParts, readyLine, row, stageChip, startButtons, statusOf } from '../components/parts.mjs';
import { board, deviceIcon, featureIcon, homesDiagram, architectureDiagram, memoryBar, memoryCompare, netIcon, platformIcon, signalGraph } from '../components/art/index.mjs';

export const path = '/';
export const namespaces = ['home'];
export const localized = true;
// The hero's house drawn in lines.
export const scripts = ['house.js'];

// The footnotes of the page, numbered in the order the page names them.
const NOTES = { prices: 1, context: 2, memory: 3, timing: 4 };

const day = (ctx, iso) => ctx.date(iso, { day: 'numeric', month: 'long', year: 'numeric' });
const sourceOf = (ctx, id) => {
  const found = ctx.data.footprint.sources.find((entry) => entry.id === id);
  if (!found) throw new Error(`site/data/footprint.json has no source "${id}", which ${ctx.page.path} cites`);
  return found;
};
const mark = (ctx, n) => html`<sup class="figure-note"><a href="#note-${n}" aria-label="${ctx.t('common.figure.note', { mark: ctx.number(n) })}">${ctx.number(n)}</a></sup>`;
const product = nt('HomeSM');
// Where every release of HomeSM and its files are.
const RELEASES = 'https://github.com/homesm/homesm/releases';

// What the memory footnote names: the machine, the board's memory, the
// devices of the home measured, the version and the day.
const measured = (ctx) => {
  const fp = ctx.data.footprint;
  return { machine: nt(fp.measuredOn), board: measure(ctx, fp.boardMb, 'megabyte'), devices: ctx.number(fp.homeDevices), product, version: nt(fp.version), date: day(ctx, fp.asOf), ...memoryParts(ctx) };
};

// 1. Hero. Behind the text a house drawn in lines tells an evening at home
// (site/scripts/house.js): it reaches under the text from the end of the
// line, where the hero keeps a room for it and the button that pauses it.
// The words of its tags are in the hidden list, so they are translated with
// the page; without the script the hero keeps its still drawing of signals.
const HOUSE_TAGS = ['hub', 'car', 'garage', 'porch', 'post', 'you', 'door', 'hall', 'evening', 'blinds', 'heating', 'vacuum', 'livingRoom', 'kitchen', 'hallRoom', 'bedroom', 'bathroom', 'garageRoom'];
function houseRoom(ctx) {
  const { t } = ctx;
  const warm = measureText(ctx, 21, 'celsius'), cool = measureText(ctx, 19, 'celsius');
  return html`<div class="hero-house-room">
<ul class="house-tags" hidden>${HOUSE_TAGS.map((key) => html`<li data-house-tag="${key}">${t(`home.hero.tags.${key}`, { warm, cool })}</li>`)}</ul>
<button class="hero-motion" type="button" data-house-motion aria-label="${t('home.hero.pause')}" aria-pressed="false" hidden><svg class="when-playing" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg><svg class="when-paused" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg></button>
</div>`;
}

function top(ctx) {
  const { t } = ctx;
  const memory = measure(ctx, ctx.data.footprint.totalMb, 'megabyte');
  return hero({
    eyebrow: byDepth(t('home.hero.eyebrow'), t('home.hero.eyebrowTech')),
    title: byDepth(t.html('home.hero.title', { parts: { product } }), t.html('home.hero.titleTech', { parts: { memory } })),
    lead: byDepth(t.html('home.hero.lead', { parts: { product } }), t.html('home.hero.leadTech', { parts: { product } })),
    note: t.html('common.site.meaning', { parts: { product, name: html`<strong>${nt('Home Smart Manager')}</strong>` } }),
    actions: startButtons(ctx),
    aside: depthSwitch(ctx),
    visual: houseRoom(ctx),
    backdrop: signalGraph(ctx, { className: 'art-cover' }),
    className: 'home-hero',
  });
}

// The film, under the hero: in Simple the family film, in Technical the
// film for technical people (site/data/film.json; the films are made in
// homesm-social and brought in with its export-web.mjs, docs/design.md
// "The films"). Nothing of a film loads with the page: each shows a still,
// lazily, the upright one where the window is narrower than 48rem, and a
// Play button that site.js shows; the first press fetches film-player.js
// (data-player), which fetches the film's script and sheet (data-js,
// data-css), the script of its words in the page's language (data-words)
// and its pictures (data-pics), and plays it in a shadow root of the film's
// box, in the page's language and direction. A still shows the film's words,
// so each language has its own. The words of its time bar are the page's:
// the Play button's own, data-pause, data-replay, data-time.
// Under both, what each film shows, part by part. The whole section is the
// film's block (data-film), which the check of the weight counts apart from
// the page.
function film(ctx) {
  const { t } = ctx;
  const { films } = ctx.data.film;
  const memory = measureText(ctx, ctx.data.footprint.totalMb, 'megabyte');
  const play = t('home.film.controls.play');
  const box = (name, alt) => {
    // (a pseudo-language shows the film in English)
    const entry = films[name], tag = entry.words[ctx.locale.tag] ? ctx.locale.tag : 'en', stills = entry.stills[tag];
    const pics = entry.pictures.map((file) => ctx.asset(file)).join(' ');
    return html`<div class="film" data-name="${name}" data-js="${ctx.asset(entry.script)}" data-words="${ctx.asset(entry.words[tag])}" data-lang="${tag}" data-css="${ctx.asset(entry.sheet)}"${pics ? html` data-pics="${pics}"` : ''}><picture class="film-still"><source media="(max-width: 47.99rem)" srcset="${ctx.asset(stills.tall)} 1080w" sizes="22rem" width="1080" height="1920"><img src="${ctx.asset(stills.wide)}" width="1920" height="1080" alt="${alt}" loading="lazy"></picture><button class="film-play" type="button" hidden><span class="film-play-mark"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg></span><span>${play}</span></button></div>`;
  };
  const story = (name, cls) => html`<ol class="${cls}">${t.list(`home.film.${name}`, { memory }).map((line) => html`<li>${line}</li>`)}</ol>`;
  return html`<section class="section home-film" aria-labelledby="film" data-film data-player="${ctx.laterScript('film-player.js')}" data-pause="${t('home.film.controls.pause')}" data-replay="${t('home.film.controls.replay')}" data-time="${t('home.film.controls.time')}">
<div class="wrap">
<div class="section-head">
<p class="eyebrow">${t('home.film.eyebrow')}</p><h2 class="headline" id="film">${byDepth(t.html('home.film.title', { parts: { product } }), t.html('home.film.titleTech', { parts: { product } }))}</h2>
<p class="lead">${byDepth(t('home.film.lead'), t('home.film.leadTech'))}</p>
</div>
${byDepth(box('family', t('home.film.alt')), box('tech', t('home.film.altTech', { memory })), { block: true })}
<details class="film-story"><summary>${t('home.film.story')}</summary>${story('family', 'for-simple')}${story('tech', 'for-technical')}</details>
</div>
</section>`;
}

// 2. Numbers: a strip of four figures and its one footnote.
function numbers(ctx) {
  const { t } = ctx;
  const fp = ctx.data.footprint;
  // Simple: how easy it is to live with, for everyone at home; Technical:
  // how little it needs, measured.
  const benefit = (key, glyph) => html`<li class="figure benefit"><span class="benefit-icon">${featureIcon(glyph)}</span>
<strong class="benefit-title">${t(`home.numbers.simple.${key}.title`)}</strong>
<span class="figure-caption">${t(`home.numbers.simple.${key}.text`)}</span></li>\n`;
  const simple = html`<ul class="figures benefits">
${benefit('oneApp', 'connect')}${benefit('noCode', 'automate')}${benefit('anyScreen', 'see')}${benefit('offline', 'offline')}</ul>`;
  const technical = html`${figures(ctx, [
    { value: figureValue(ctx, fp.totalMb, 'MB', { words: 'common.figure.under' }), caption: t('home.numbers.memory') },
    { value: figureValue(ctx, fp.downloadMb, 'MB', { words: 'common.figure.about' }), caption: t('home.numbers.download') },
    { value: figureValue(ctx, fp.reportToCommandBelowMs, 'ms', { words: 'common.figure.under' }), caption: t('home.numbers.latency') },
    { value: figureValue(ctx, fp.startBelowSeconds, 's', { words: 'common.figure.under' }), caption: t('home.numbers.start') },
  ])}
<p class="home-note">${t.html('home.numbers.note', { parts: measured(ctx) })}${freshNote(ctx)}</p>`;
  return html`<section class="section home-numbers" aria-labelledby="numbers">
<div class="wrap">
<h2 class="visually-hidden" id="numbers">${byDepth(t('home.numbers.simple.title'), t('home.numbers.title'))}</h2>
${byDepth(simple, technical, { block: true })}
</div>
</section>`;
}

// The builds of a row of platforms.json, by the names HomeSM's release gives
// them (its channel file's platforms, the image's machines, an app's apk).
const buildCodes = (entry) => join(entry.builds.map((name) => html`<code>${name}</code>`), ' ');

// Under the hardware, in both views: the fastest way to start, as two cards
// in one place: the computer you already have, and an SMHUB. Two tabs choose
// (data-tabs), and while the block is in the middle of the window site.js
// lets them turn by themselves (data-tabs-motion is the button that pauses
// it), so both are seen. Each card: its machines (rows of boards.json, the
// first one large), HomeSM as a line of what the visitor meets there (the
// program to start, the hub's own Apps page; drawn, not a picture), two
// steps, what it has for radios, and that in detail. Without scripts the two
// cards stand one under the other.
const START_WAYS = { pc: ['pc', 'laptop', 'macbook'], smhub: ['smhub-essentials', 'smhub-nano', 'smhub-nanomr'] };
function fastest(ctx) {
  const { t } = ctx;
  const s = (key, parts) => (parts ? t.html(`home.hardware.start.${key}`, { parts }) : t(`home.hardware.start.${key}`));
  const machine = (id) => {
    const entry = row(ctx, 'boards', id);
    return html`<li>${board(ctx, entry.illustration)}${entry.name ? html`<span translate="no">${entry.name.replace(' /', '\u00a0/')}</span>` : html`<span>${t(`facts.boards.${id}.name`)}</span>`}</li>\n`;
  };
  const way = (key, { line, press, steps, link }) => html`<div class="start-card" id="start-${key}" data-tab-panel>
<div class="start-picture">
<ul class="start-hubs">
${START_WAYS[key].map(machine)}</ul>
<div class="start-app" aria-hidden="true">${logoMark()}<span><b translate="no">HomeSM</b><small>${line}</small></span><span class="start-install">${press}</span></div>
</div>
<div class="start-text">
<h4>${s(`${key}.title`)}</h4>
<ol class="start-steps">
${steps.map((step) => html`<li><span>${step}</span></li>\n`)}</ol>
<p>${s(`${key}.radios`)}</p>
<p class="start-note">${s(`${key}.note`)}</p>
<p>${link}</p>
</div>
</div>`;
  return html`<div class="home-start" id="start" data-tabs>
<h3>${s('title')}</h3>
<div class="start-choice">
<ul class="tab-list" data-tab-list aria-label="${s('title')}">
${Object.keys(START_WAYS).map((key) => html`<li><a class="tab" href="#start-${key}" data-tab>${key === 'pc' ? s('pc.tab') : nt('SMHUB')}</a></li>\n`)}</ul>
<button class="start-motion" type="button" data-tabs-motion aria-label="${s('pause')}" aria-pressed="false" hidden><svg class="when-playing" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg><svg class="when-paused" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg></button>
</div>
<div class="start-cards">
${way('pc', {
    line: nt(`localhost:${row(ctx, 'platforms', 'windows-x64').port}`),
    press: s('word.start'),
    steps: [s('pc.get', { product }), s('pc.run')],
    link: html`<a href="${ctx.href('/download/')}">${t('home.platforms.more')}</a>`,
  })}
${way('smhub', {
    line: s('kind'),
    press: s('word.install'),
    steps: [s('on'), s('install', { product, apps: html`<b>${s('word.apps')}</b>` })],
    link: html`<a href="${row(ctx, 'boards', 'smhub-nano').link}" rel="external noopener noreferrer">${s('smhub.models')}</a>`,
  })}
</div>
</div>`;
}

// 3. Hardware. Simple: the small hub and the computer you already have, a
// drawing and two lines each. Technical: a small card per machine of
// boards.json that the rail shows (no "on", or "rail" in it; in the file's
// order, a row with "railAfter" right after the row it names), its drawing,
// status (a family of boards takes its platform's, "platform"), name (its
// short name where it has one; a link to its maker's page only where its
// row has "link"), a line of examples where it
// has them (names that are never translated) and processor, in a row that
// turns by itself (site.js; the chip and memory are on Download), and the
// builds in the hood.
function hardware(ctx) {
  const { t, data } = ctx;
  const plainCard = (key, drawing, id) => html`<li class="board-card">${board(ctx, drawing)}<div>
${chip(ctx, row(ctx, 'boards', id).status)}
<h3>${t(`home.hardware.simple.${key}.title`)}</h3>
<p>${t(`home.hardware.simple.${key}.text`)}</p></div></li>`;
  const simple = html`<ul class="boards boards-simple">
${plainCard('hub', 'smhub', 'smhub-essentials')}
${plainCard('pc', 'mini-pc', 'pc')}
</ul>`;
  const boardCard = (entry) => {
    const name = entry.name ? nt(entry.short ?? entry.name) : t(`facts.boards.${entry.id}.name`);
    const [first, second] = entry.examples ?? [];
    return html`<li class="board-card">${board(ctx, entry.illustration)}<div>
${chip(ctx, entry.platform ? row(ctx, 'platforms', entry.platform).status : entry.status)}
<h3>${entry.link ? html`<a href="${entry.link}" rel="external noopener noreferrer">${name}</a>` : name}</h3>
${first ? html`<p class="board-examples">${t.html('home.hardware.examples', { parts: { first: nt(first), second: nt(second) } })}</p>
` : ''}<p class="board-spec" translate="no"><bdi>${archName(ctx, entry.arch)}</bdi></p></div></li>`;
  };
  // The rail's order is the file's, but a row that names another
  // ("railAfter") stands right after that one, so the rail can differ from
  // Download's table, which keeps the file's order.
  const shown = data.boards.filter((entry) => !entry.on || entry.on.includes('rail'));
  const rail = shown.filter((entry) => !entry.railAfter);
  for (const entry of shown.filter((other) => other.railAfter)) {
    const at = rail.findIndex((other) => other.id === entry.railAfter);
    if (at < 0) throw new Error(`site/data/boards.json: "${entry.id}" stands after "${entry.railAfter}", which is not a card of the rail before it`);
    rail.splice(at + 1, 0, entry);
  }
  const technical = html`<div class="rail" data-rail>
<ul class="boards boards-rail">
${rail.map(boardCard)}</ul>
<button class="rail-motion" type="button" data-rail-motion aria-label="${t('home.hardware.pause')}" aria-pressed="false" hidden><svg class="when-playing" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg><svg class="when-paused" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg></button>
</div>
${hood(
  ctx,
  html`<p>${t.html('home.hardware.built', { parts: { product } })}</p>
<ul class="home-builds">${data.platforms
    .filter((entry) => entry.builds)
    .map((entry) => html`<li>${buildCodes(entry)}<span>${t(`facts.platforms.${entry.id}.name`)}</span>${chip(ctx, entry.status)}</li>`)}</ul>`,
)}`;
  return section({
    id: 'hardware',
    eyebrow: t('home.hardware.eyebrow'),
    title: byDepth(t('home.hardware.simple.title'), t('home.hardware.title')),
    lead: byDepth(t('home.hardware.simple.lead'), t.rich('home.hardware.lead', { links: { download: ctx.href('/download/#hardware') } })),
    body: html`${byDepth(simple, technical, { block: true })}
${fastest(ctx)}`,
  });
}

// 4. Footprint. Simple: what people feel of it, with no figures: it keeps
// working, the home's data stays at home, no account, quick answers.
// Technical: the memory bar, the comparison, their notes, and the table of
// each program's memory, as rounded and as measured, the installed size and
// the download. The board's own memory stands in the notes alone, as a fact
// of the machine measured: HomeSM does not ask for that much.
function footprint(ctx) {
  const { t } = ctx;
  const fp = ctx.data.footprint;
  const prices = sourceOf(ctx, 'prices');
  const context = sourceOf(ctx, 'context');
  const n = (name) => mark(ctx, NOTES[name]);
  const gb = measure(ctx, fp.contextMinimumMb / 1024, 'gigabyte');
  const measuredMb = (mb) => measure(ctx, mb, 'megabyte', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const programRow = (program) => [t(`facts.footprint.${program.id}.label`), measuredMb(program.measuredMb)];
  const rows = [
    ...fp.programs.filter((program) => !program.outside).map(programRow),
    [t('facts.footprint.all.label'), measuredMb(fp.totalMeasuredMb)],
    ...fp.programs.filter((program) => program.outside).map(programRow),
    [t('home.footprint.installed'), t('home.footprint.installedValue', { mb: ctx.number(fp.installedMb) })],
    [t('home.footprint.download'), t('home.footprint.downloadValue', { mb: ctx.number(fp.downloadMb) })],
    [t('home.footprint.start'), t('home.footprint.startValue', { seconds: fp.startSeconds })],
    [t('home.footprint.cpu'), t('home.footprint.cpuValue', { percent: fp.cpuPercent })],
  ];
  const note = (name, body) => html`<li id="note-${NOTES[name]}">${body}</li>`;
  const plainCard = (key, glyph) => card({ icon: featureIcon(glyph), title: t(`home.footprint.simple.${key}.title`), body: html`<p>${t(`home.footprint.simple.${key}.text`)}</p>` });
  const simple = html`<div class="grid-2 home-cards">
${plainCard('offline', 'offline')}
${plainCard('private', 'trust')}
${plainCard('account', 'shield')}
${plainCard('quick', 'automate')}
</div>`;
  return section({
    id: 'footprint',
    eyebrow: byDepth(t('home.footprint.simple.eyebrow'), t('home.footprint.eyebrow')),
    title: byDepth(t('home.footprint.simple.title'), t.html('home.footprint.title', { parts: { product } })),
    lead: byDepth(
      t('home.footprint.simple.lead'),
      t.html('home.footprint.lead', {
        parts: { year: ctx.date(prices.asOf, { year: 'numeric' }), gb, memory: measure(ctx, fp.totalMb, 'megabyte'), product, n1: n('prices'), n2: n('context'), n3: n('memory') },
      }),
    ),
    band: true,
    body: byDepth(simple, html`<div class="home-panel">
${memoryBar(ctx)}
${memoryCompare(ctx)}
</div>
<ol class="home-notes">
${note('prices', t.html('home.footprint.prices', { parts: { source: html`<a href="${prices.url}" rel="external noopener noreferrer">${nt('TrendForce')}</a>`, date: day(ctx, prices.asOf) } }))}
${note('context', t.html('facts.footnotes.context', { parts: { gb, date: day(ctx, context.asOf) } }))}
${note('memory', html`${t.html('facts.footnotes.memory', { parts: measured(ctx) })}${freshNote(ctx)}`)}
${note('timing', t.html('home.footprint.timing', { parts: { first: html`<bdi>${t('home.footprint.startValue', { seconds: fp.firstStartSeconds })}</bdi>`, minutes: ctx.number(fp.cpuMinutes), devices: ctx.number(fp.cpuDevices), product, version: nt(fp.version), date: day(ctx, fp.timingAsOf) } }))}
</ol>
${hood(
  ctx,
  html`<table class="home-table">
<caption>${t.html('home.footprint.caption', { parts: { machine: nt(fp.measuredOn), n4: n('timing') } })}</caption>
<tbody>${rows.map(([what, value]) => html`<tr><th scope="row">${what}</th><td>${value}</td></tr>`)}</tbody>
</table>`,
)}`, { block: true }),
  });
}

// 5. Platforms. Simple: where you use it: your phone, a tablet on the wall,
// any computer at home, and moving to a hub later. Technical: a tile per
// row of platforms.json with its processor and its build, whose name leads
// to the releases on GitHub; site.js marks the visitor's own.
function platforms(ctx) {
  const { t, data } = ctx;
  const tile = (entry) => {
    const system = entry.detect;
    const arch = entry.arch ? nt(archName(ctx, entry.arch)) : '';
    return html`<li${system ? html` data-platform="${system}"` : ''}>${platformIcon(entry.os)}${system ? html`<span class="platform-yours" data-yours-label hidden>${t('home.platforms.yours')}</span>` : ''}
<h3>${t(`facts.platforms.${entry.id}.name`)}</h3>
<p>${t(`facts.platforms.${entry.id}.note`)}</p>
${arch ? html`<p class="platform-arch">${entry.builds ? t.html('home.platforms.arch', { parts: { arch, build: html`<a href="${RELEASES}" rel="external noopener noreferrer">${buildCodes(entry)}</a>` } }) : t.html('home.platforms.noBuild', { parts: { arch } })}</p>\n` : ''}<p class="platform-foot">${chip(ctx, entry.status)}</p></li>`;
  };
  const plainTile = (key, glyph) => html`<li>${glyph}
<h3>${t(`home.platforms.simple.${key}.title`)}</h3>
<p>${t(`home.platforms.simple.${key}.text`)}</p></li>`;
  const simple = html`<ul class="platforms platforms-simple">
${plainTile('phone', platformIcon('android'))}
${plainTile('wall', platformIcon('browser'))}
${plainTile('browser', platformIcon('macos'))}
${plainTile('move', featureIcon('backup'))}
</ul>`;
  return section({
    id: 'platforms',
    eyebrow: t('home.platforms.eyebrow'),
    title: byDepth(t('home.platforms.simple.title'), t('home.platforms.title')),
    lead: byDepth(t('home.platforms.simple.lead'), t('home.platforms.lead')),
    body: html`${readyLine(ctx)}
${byDepth(simple, html`<ul class="platforms">
${data.platforms.map(tile)}</ul>`, { block: true })}
<p class="actions">${button({ href: ctx.href('/download/#platforms'), label: t('home.platforms.more'), variant: 'quiet', arrow: true })}
${button({ href: RELEASES, label: t('home.platforms.releases'), variant: 'quiet', icon: 'github', external: true })}</p>`,
  });
}

// 6. Screens: the tour of real shots, three points beside it, the plan and
// the wall panel.
function screens(ctx) {
  const { t } = ctx;
  const screen = (key, shotId, kind = 'browser') => ({
    id: `screen-${key}`,
    label: t(`home.screens.tabs.${key}.tab`),
    body: html`<figure class="screen">${frame(ctx, shotId, kind, t(`home.screens.tabs.${key}.alt`), { size: 'wide', phone: { home: 'phone-home', 'home-look': 'phone-look', device: 'phone-device' }[shotId] })}<figcaption><strong>${t(`home.screens.tabs.${key}.title`)}</strong> ${t(`home.screens.tabs.${key}.text`)}</figcaption></figure>`,
  });
  // the points beside the tour: for everyday use in Simple, how it works in
  // Technical
  const point = (key) => html`<li><h3>${byDepth(t(`home.screens.points.${key}.title`), t(`home.screens.pointsTech.${key}.title`))}</h3><p>${byDepth(t(`home.screens.points.${key}.text`), t(`home.screens.pointsTech.${key}.text`))}</p></li>`;
  return section({
    id: 'screens',
    eyebrow: t('home.screens.eyebrow'),
    title: t('home.screens.title'),
    lead: t('home.screens.lead'),
    body: html`<div class="grid-12 home-screens">
<div class="span-8">${tabs({
  label: t('home.screens.label'),
  items: [screen('home', 'home'), screen('garden', 'home-garden'), screen('look', 'home-look'), screen('rule', 'rule'), screen('flow', 'rule-flow'), screen('history', 'device'), screen('phone', 'phone-room', 'phone')],
})}</div>
<ol class="span-4 points">
${point('builds')}
${point('rules')}
${point('people')}
</ol>
</div>
${plan(ctx)}
${wall(ctx)}`,
  });
}

// A block of the screens: its chip, its title and lead, then its body.
const block = (ctx, { id, status, key, body }) => html`<div class="home-block" id="${id}">
<div class="home-block-head">${chip(ctx, status)}<h3>${ctx.t(`home.screens.${key}.title`)}</h3>
<p>${ctx.t(`home.screens.${key}.lead`)}</p></div>
${body}
</div>`;

// A state of a block's stage switch (stage.mjs): its tab and its caption
// from the block's texts, and its picture.
const stageState = (ctx, key, state, picture) => ({ key: state, tab: ctx.t(`home.screens.${key}.${state}.tab`), caption: ctx.t(`home.screens.${key}.${state}.text`), picture });

// The plan: a switch between day and night over one stage, the night
// fading in over the day so that the lamps light up as the daylight goes
// (home.css); on a phone the plan on a phone. Three points beside it, the
// hood under them. The pictures are of a house staged by
// tools/shots/stage-plan.mjs.
function plan(ctx) {
  const { t } = ctx;
  const picture = (state) => frame(ctx, `plan-${state}`, 'browser', t(`home.screens.plan.${state}.alt`), { phone: state === 'day' ? 'phone-plan-day' : 'phone-plan' });
  const point = (key) => html`<li><h4>${t(`home.screens.plan.points.${key}.title`)}</h4><p>${t(`home.screens.plan.points.${key}.text`)}</p></li>`;
  return block(ctx, {
    id: 'plan',
    status: statusOf(ctx, 'plan'),
    key: 'plan',
    body: html`<div class="grid-12 home-block-body">
<div class="span-8">${stageSwitch({
  id: 'plan',
  label: t('home.screens.plan.label'),
  className: 'plan-show',
  states: [stageState(ctx, 'plan', 'day', picture('day')), stageState(ctx, 'plan', 'night', picture('night'))],
})}</div>
<ol class="span-4 points plan-points">
${point('tap')}
${point('state')}
${point('sun')}
</ol>
</div>
${hood(
  ctx,
  html`<p>${t('home.screens.plan.hood.rooms')}</p>
<p>${t('home.screens.plan.hood.drawn')}</p>
<p>${t('home.screens.plan.hood.place')}</p>
<p>${t.html('home.screens.plan.hood.network', { parts: { zigbee: nt('Zigbee'), zwave: nt('Z-Wave'), thread: nt('Thread'), bluetooth: nt('Bluetooth'), wifi: nt('Wi-Fi') } })}</p>
<p>${t('home.screens.plan.hood.floors')}</p>`,
)}`,
  });
}

// The wall panel: a switch between the app and the wall over one stage
// (stage.mjs), where the browser frame shrinks into the tablet (home.css),
// how to use it, and the hood.
function wall(ctx) {
  const { t } = ctx;
  const panel = row(ctx, 'platforms', 'wall-panel');
  const port = String(panel.port ?? row(ctx, 'platforms', 'linux-x86-64').port);
  const w = (key, parts) => t.html(`home.screens.wall.${key}`, { parts });
  // The app's own labels, as it writes them in the page's language.
  const label = (text) => html`<strong>${appWord(ctx, text)}</strong>`;
  return block(ctx, {
    id: 'wall-panel',
    status: panel.status,
    key: 'wall',
    body: html`<div class="grid-12 home-block-body">
<div class="span-8">${stageSwitch({
  id: 'wall',
  label: t('home.screens.wall.label'),
  className: 'wall-show',
  states: [
    stageState(ctx, 'wall', 'app', frame(ctx, 'home', 'browser', t('home.screens.wall.app.alt'))),
    stageState(ctx, 'wall', 'wall', html`<div class="wall-main">${frame(ctx, 'panel', 'tablet', t('home.screens.wall.wall.alt'))}</div><figure class="wall-idle">${frame(ctx, 'panel-idle', 'tablet', t('home.screens.wall.idle.alt'))}<figcaption>${t('home.screens.wall.idle.caption')}</figcaption></figure>`),
  ],
})}</div>
<div class="span-4 wall-how">
<h4>${t('home.screens.wall.how')}</h4>
<ol class="wall-steps">
<li><p>${byDepth(
    w('steps.startSimple', { settings: label('Settings'), browser: label('This browser'), panel: label('Wall panel'), home: label('The home screen'), make: label('Make this a wall panel') }),
    w('steps.start', { settings: label('Settings'), browser: label('This browser'), panel: label('Wall panel'), home: label('The home screen'), make: label('Make this a wall panel'), code: html`<code>?panel</code>` }),
  )}</p></li>
<li><p>${w('steps.use')}</p></li>
<li><p>${w('steps.leave')}</p></li>
</ol>
</div>
</div>
${hood(
  ctx,
  html`<p>${w('hood.address', { home: html`<code>${t('home.screens.wall.hood.home', { port })}</code>`, page: html`<code>${t('home.screens.wall.hood.page', { port })}</code>` })}</p>
<p>${t('home.screens.wall.hood.known')}</p>
<p>${w('hood.layouts', { phone: appWord(ctx, 'Phone'), wide: appWord(ctx, 'Wide screen'), panel: appWord(ctx, 'Wall panel') })}</p>
<p>${t('home.screens.wall.hood.app')}</p>`,
)}`,
  });
}

// 6b. Editors: a switch over one stage between the editor of the home
// screen, the rule editor and the plan editor, each with what it adds open;
// beside each picture its chip, one figure counted from the app's source
// (site/data/editors.json), three points and where the figure comes from.
// The home screen's picture is of the home staged by tools/shots/stage-home.mjs,
// the other two of the house staged by tools/shots/stage-plan.mjs.
function editors(ctx) {
  const { t } = ctx;
  // The app's own labels, as it writes them in the page's language.
  const label = (text) => html`<strong>${appWord(ctx, text)}</strong>`;
  const captions = {
    home: { add: label('Add a card') },
    rules: { flow: label('Flow') },
    plan: { edit: label('Edit the plan') },
  };
  const points = { home: ['cards', 'pages', 'own'], rules: ['views', 'blocks', 'checked'], plan: ['draw', 'follow', 'drag'] };
  const parts = { views: { simple: appWord(ctx, 'Simple'), advanced: appWord(ctx, 'Advanced'), text: appWord(ctx, 'Text'), flow: appWord(ctx, 'Flow') } };
  // A point with an everyday version for Simple (its key + 'Simple'); the
  // counted figure and where it comes from are Technical's.
  const plainPoints = ['views', 'draw', 'follow'];
  const pane = (key) => {
    const counted = row(ctx, 'editors', key);
    const e = (path) => `home.editors.${key}.${path}`;
    const point = (name) => html`<h3>${t(e(`points.${name}.title`))}</h3><p>${t.html(e(`points.${name}.text`), { parts: parts[name] ?? {} })}</p>`;
    return html`<div class="grid-12 editors-pane">
<div class="span-8">${frame(ctx, `editor-${key === 'rules' ? 'rule' : key}`, 'browser', t(e('alt')))}</div>
<div class="span-4 editors-side">
${chip(ctx, statusOf(ctx, `editor-${key}`))}
${byDepth('', figure(ctx, { value: figureValue(ctx, counted.count, '', { words: counted.plus ? 'common.figure.plus' : undefined }), caption: t(e('figure')) }), { block: true })}
<ol class="points">
${points[key].map((name) => html`<li>${plainPoints.includes(name) ? byDepth(point(`${name}Simple`), point(name), { block: true }) : point(name)}</li>\n`)}</ol>
${byDepth('', html`<p class="home-note">${t.html(e('note'), { parts: { product, date: day(ctx, counted.asOf), ...(key === 'home' ? { more: appWord(ctx, 'More options') } : {}) } })}</p>`, { block: true })}
</div>
</div>`;
  };
  return section({
    id: 'editors',
    eyebrow: t('home.editors.eyebrow'),
    title: t('home.editors.title'),
    lead: t('home.editors.lead'),
    body: stageSwitch({
      id: 'editors',
      label: t('home.editors.label'),
      className: 'editors-show',
      states: ['home', 'rules', 'plan'].map((key) => {
        const caption = t.html(`home.editors.${key}.text`, { parts: captions[key] });
        return { key, tab: t(`home.editors.${key}.tab`), caption: key === 'rules' ? byDepth(t('home.editors.rules.textSimple'), caption) : caption, picture: pane(key) };
      }),
    }),
  });
}

// The family's day: the calendar, the Kids view, chat and the shopping
// list, as real shots of a staged family home (each with its phone's
// picture on a phone), and four points beside them: everyday words in
// Simple, how it works in Technical.
function family(ctx) {
  const { t } = ctx;
  const screen = (key, shotId, phoneId) => ({
    id: `family-${key}`,
    label: t(`home.family.tabs.${key}.tab`),
    body: html`<figure class="screen">${frame(ctx, shotId, 'browser', t(`home.family.tabs.${key}.alt`), { size: 'wide', phone: phoneId })}<figcaption>${t(`home.family.tabs.${key}.text`)}</figcaption></figure>`,
  });
  const point = (key) => html`<li><h3>${byDepth(t(`home.family.points.${key}.title`), t(`home.family.pointsTech.${key}.title`))}</h3><p>${byDepth(t(`home.family.points.${key}.text`), t(`home.family.pointsTech.${key}.text`))}</p></li>`;
  return section({
    id: 'family',
    eyebrow: t('home.family.eyebrow'),
    title: t('home.family.title'),
    lead: byDepth(t('home.family.lead'), t('home.family.leadTech')),
    body: html`<div class="grid-12 home-screens">
<div class="span-8">${tabs({
  label: t('home.family.label'),
  items: [screen('calendar', 'calendar', 'phone-calendar'), screen('kids', 'kids', 'phone-kids'), screen('chat', 'chat', 'phone-chat'), screen('lists', 'lists', 'phone-lists')],
})}</div>
<ol class="span-4 points points-four">
${point('calendar')}
${point('kids')}
${point('chat')}
${point('alarm')}
</ol>
</div>`,
  });
}

// Energy: the Energy page of a home with sun and a battery, as a real
// shot (no sum of money in it), and four points beside it: what people see
// in Simple, what HomeSM reads and works out in Technical.
function energy(ctx) {
  const { t } = ctx;
  const point = (key) => html`<li><h3>${byDepth(t(`home.energy.points.${key}.title`), t(`home.energy.pointsTech.${key}.title`))}</h3><p>${byDepth(t(`home.energy.points.${key}.text`), t(`home.energy.pointsTech.${key}.text`))}</p></li>`;
  return section({
    id: 'energy',
    eyebrow: t('home.energy.eyebrow'),
    title: t('home.energy.title'),
    lead: byDepth(t('home.energy.lead'), t('home.energy.leadTech')),
    band: true,
    body: html`<div class="grid-12 home-screens">
<div class="span-8"><figure class="screen">${frame(ctx, 'energy', 'browser', t('home.energy.alt'), { size: 'wide', phone: 'phone-energy' })}</figure></div>
<ol class="span-4 points points-four">
${point('where')}
${point('most')}
${point('sun')}
${point('hours')}
</ol>
</div>`,
  });
}

// The stage of the animation of many homes, in both views: the homes
// diagram, which stays without scripts, and what site/scripts/many-homes.js
// needs once site.js has fetched it as the stage comes near the screen
// (data-load-script): its pause button, and every word it draws, the
// page's own (data-homes-tag). The drawing's building has 24 flats.
const FLATS = 24;
const HOMES_WORDS = ['hub', 'title', 'home', 'cabin', 'parents', 'office', 'building', 'evening', 'lightsOn', 'lightsOff'];
function homesStage(ctx) {
  const { t } = ctx;
  const flats = { count: ctx.number(FLATS) };
  const words = {
    ...Object.fromEntries(HOMES_WORDS.map((key) => [key, t(`home.unique.drawing.${key}`)])),
    buildingTag: t.n('home.unique.drawing.buildingTag', FLATS, flats),
    flats: t.n('home.unique.drawing.flats', FLATS, flats),
    cold: measureText(ctx, 12, 'celsius'),
    warm: measureText(ctx, 22, 'celsius'),
    heating: t('home.unique.drawing.heating', { temp: measureText(ctx, 20, 'celsius') }),
    // the count of homes over the phone's list, as it grows
    ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`n${n}`, ctx.number(n)])),
  };
  return html`<div class="homes-stage home-panel" data-load-script="${ctx.laterScript('many-homes.js')}">
${homesDiagram(ctx, { label: t('home.unique.diagram') })}
<ul class="homes-words" hidden>${Object.entries(words).map(([key, word]) => html`<li data-homes-tag="${key}">${word}</li>`)}</ul>
<button class="homes-motion" type="button" data-homes-motion aria-label="${t('home.unique.pause')}" aria-pressed="false" hidden><svg class="when-playing" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg><svg class="when-paused" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg></button>
</div>`;
}

// 7. Unique: the animation of many homes (homesStage), four cards, then the
// way to the comparison.
// Simple: your homes in one app, room for every device, a rule tried on
// yesterday, asking why. Technical: several networks of each kind with
// their limits (networks.json), the homes of an installation and its links
// (product.json); linked homes over your own network or VPN, and through
// the relay, by their status in site/data/status.json.
function unique(ctx) {
  const { t, data } = ctx;
  const zigbee = row(ctx, 'networks', 'zigbee').limits ?? {};
  const thread = row(ctx, 'networks', 'thread').limits ?? {};
  const uniqueCard = (key, glyph, vars) => card({ icon: featureIcon(glyph), title: t(`home.unique.${key}.title`), body: html`<p>${t(`home.unique.${key}.text`, vars)}</p>` });
  const plainCard = (key, glyph) => card({ icon: featureIcon(glyph), title: t(`home.unique.simple.${key}.title`), body: html`<p>${t(`home.unique.simple.${key}.text`)}</p>` });
  return section({
    id: 'unique',
    eyebrow: t('home.unique.eyebrow'),
    title: byDepth(t('home.unique.simple.title'), t('home.unique.title')),
    body: html`${homesStage(ctx)}
<div class="grid-4 home-cards">
${byDepth(
  html`${plainCard('homes', 'homes')}
${plainCard('devices', 'connect')}
${plainCard('replay', 'remember')}
${plainCard('explain', 'language')}`,
  html`${uniqueCard('networks', 'connect', { networks: ctx.number(zigbee.networks), devices: ctx.number(zigbee.devices), thread: ctx.number(thread.networks) })}
${uniqueCard('homes', 'homes', { homes: ctx.number(data.product.homesPerInstallation), links: ctx.number(data.product.linkedHomes) })}
${uniqueCard('replay', 'remember')}
${uniqueCard('explain', 'language')}`,
  { contents: true },
)}
</div>
<p class="home-more"><a href="${ctx.href('/compare/')}">${t('common.cta.compare')}${icon('arrow', { className: 'icon-directional' })}</a></p>
${hood(ctx, html`<p>${t('home.unique.linked')}</p>
${chipLine(ctx, statusOf(ctx, 'linked-homes'), t('home.unique.lan'))}
${chipLine(ctx, statusOf(ctx, 'linked-homes-relay'), t('home.unique.relay'))}`)}`,
  });
}

// 8. AI first: an example conversation drawn in HTML, four cards, the hood.
// Simple: ask your home in your own words, it does only what you may and
// asks before it opens anything; the conversation without the tools it used
// (home.css). Technical: the local MCP server, its tools, rights,
// confirmations and drafts. The server is in testing (status.json), and the
// section says so and that it is not open to the internet.
function ai(ctx) {
  const { t, data } = ctx;
  const mcp = data.engineering.mcp;
  const example = mcp.example ?? {};
  // A tool the conversation names is one of the contract's.
  const tools = (names = []) => {
    for (const name of names) if (!mcp.tools.includes(name)) throw new Error(`site/data/engineering.json: the example names the tool "${name}", which is not among mcp.tools`);
    return names;
  };
  const said = (who, text, extra = '') => html`<li class="chat-${who}"><span class="chat-who">${t(`home.ai.chat.${who}`)}</span><p>${text}</p>${extra}</li>`;
  const used = (names) => html`<li class="chat-tools"><span>${t('home.ai.chat.tools')}</span>${names.map((name) => html` <code>${name}</code>`)}</li>`;
  const aiCard = (key, id, words = `home.ai.${key}`) => card({ chip: chip(ctx, statusOf(ctx, id)), title: t(`${words}.title`), body: html`<p>${t(`${words}.text`)}</p>` });
  const cards = [['words', 'mcp'], ['ask', 'ai-confirm'], ['drafts', 'ai-drafts'], ['step', 'ai-step']];
  return section({
    id: 'ai',
    eyebrow: t('home.ai.eyebrow'),
    title: byDepth(t('home.ai.simple.title'), t('home.ai.title')),
    lead: byDepth(t('home.ai.simple.lead'), t.html('home.ai.lead', { parts: { product, count: ctx.number(mcp.tools.length) } })),
    band: true,
    body: html`<div class="grid-12 home-split">
<figure class="span-6 home-chat" aria-label="${t('home.ai.chat.label')}">
<p class="chat-head">${t('home.ai.chat.head')}</p>
<ol>
${said('you', t('home.ai.chat.q1'))}
${used(tools(example.first))}
${said('assistant', t('home.ai.chat.a1'))}
${said('you', t('home.ai.chat.q2'))}
${used(tools(example.second))}
${said('assistant', t('home.ai.chat.a2'), html`<div class="chat-confirm"><strong>${t('home.ai.chat.confirm')}</strong><span class="chat-yes">${t('home.ai.chat.yes')}</span><span>${t('home.ai.chat.no')}</span></div>`)}
</ol>
</figure>
<div class="span-6">
<div class="grid-2 home-cards">
${byDepth(html`${cards.map(([key, id]) => aiCard(key, id, `home.ai.simple.${key}`))}`, html`${cards.map(([key, id]) => aiCard(key, id))}`, { contents: true })}
</div>
</div>
</div>
${hood(ctx, html`<p>${t.html('home.ai.protocol', { parts: { product, claude: nt('Claude'), transport: nt(mcp.transport), endpoint: html`<code>${mcp.endpoint}</code>` } })}</p>
<p>${t.n('home.ai.tools', mcp.tools.length)}</p>
<p class="tool-list">${mcp.tools.map((name) => html`<code>${name}</code> `)}</p>
<p>${t('home.ai.typed')}</p>
<p>${t.html('home.ai.contracts', { links: { api: ctx.href('/docs/contracts/api/'), mcp: ctx.href('/docs/contracts/mcp/') } })}</p>`)}`,
  });
}

// 9. Runs itself: six cards (the rule check is the screens' point, so
// post-quantum takes its place in Technical), the engineering figures, the
// architecture.
function runs(ctx) {
  const { t, data, site } = ctx;
  const eng = data.engineering;
  const runCard = (key, glyph, status) => card({ icon: featureIcon(glyph), chip: status ? chip(ctx, status) : '', title: t(`home.runs.${key}.title`), body: html`<p>${t(`home.runs.${key}.text`)}</p>` });
  const tests = eng.figures.find((entry) => entry.id === 'tests');
  const plainCard = (key, glyph, status) => card({ icon: featureIcon(glyph), chip: status ? chip(ctx, status) : '', title: t(`home.runs.simple.${key}.title`), body: html`<p>${t(`home.runs.simple.${key}.text`)}</p>` });
  const simple = html`<div class="grid-2">
${plainCard('restart', 'restart')}
${plainCard('checked', 'trust')}
${plainCard('backup', 'backup')}
${plainCard('updates', 'shield', statusOf(ctx, 'updates'))}
</div>`;
  const technical = html`<div class="grid-3">
${runCard('restart', 'restart')}
${runCard('offline', 'offline')}
${runCard('backup', 'backup')}
${runCard('updates', 'shield', statusOf(ctx, 'updates'))}
${runCard('pq', 'lock', statusOf(ctx, 'post-quantum'))}
${runCard('aidev', 'language')}
</div>
<div class="home-engineering">
${figures(
  ctx,
  eng.figures.map((entry) => ({ value: figureValue(ctx, entry.value, '', { words: entry.about ? 'common.figure.about' : undefined }), caption: t(`home.runs.figures.${entry.id}`) })),
)}
<p class="home-band">${t('home.runs.band')}</p>
<p class="home-note">${t.html('home.runs.note', { parts: { date: day(ctx, eng.asOf), tests: ctx.number(tests.counted), product } })}</p>
</div>
<div class="home-architecture">${architectureDiagram(ctx)}
<p>${t.html(site.source.public ? 'home.runs.openPublic' : 'home.runs.open', { parts: { licence: nt('Apache-2.0') } })}</p>
<p>${t.html('home.runs.doc', { links: { architecture: ctx.href('/docs/architecture/') } })}</p></div>`;
  return section({
    id: 'runs-itself',
    eyebrow: byDepth(t('home.runs.simple.eyebrow'), t('home.runs.eyebrow')),
    title: byDepth(t('home.runs.simple.title'), t('home.runs.title')),
    lead: byDepth(t('home.runs.simple.lead'), t('home.runs.lead')),
    body: byDepth(simple, technical, { block: true }),
  });
}

// 10. Networks. Simple: the kinds of device people know, from many makers,
// without the networks' names. Technical: each network of networks.json,
// its stage where it has one, and whether it runs several side by side.
function networks(ctx) {
  const { t, data } = ctx;
  const kinds = [['lights', deviceIcon('lamp')], ['heating', deviceIcon('thermostat')], ['blinds', deviceIcon('blind')], ['locks', deviceIcon('lock')], ['sensors', deviceIcon('motion')], ['buttons', deviceIcon('plug')], ['remotes', netIcon('infrared')], ['media', deviceIcon('speaker')]];
  const simple = html`<ul class="nets kinds">
${kinds.map(([key, glyph]) => html`<li>${glyph}<span>${t(`home.networks.simple.kinds.${key}`)}</span></li>\n`)}</ul>`;
  const technical = html`<ul class="nets">
${data.networks.map((entry) => html`<li>${netIcon(entry.id)}<span>${t(`facts.networks.${entry.id}.name`)}</span>${entry.stage ? stageChip(ctx, entry.stage) : ''}${entry.severalNetworks ? html`<small>${t('home.networks.several')}</small>` : ''}</li>\n`)}</ul>`;
  return section({
    id: 'networks',
    eyebrow: t('home.networks.eyebrow'),
    title: byDepth(t('home.networks.simple.title'), t('home.networks.title')),
    lead: byDepth(t('home.networks.simple.lead'), ''),
    body: html`${byDepth(simple, technical, { block: true })}
<p class="home-more"><a href="${ctx.href('/marketplace/')}">${byDepth(t('home.networks.simple.count'), t('home.networks.count'))}${icon('arrow', { className: 'icon-directional' })}</a></p>`,
  });
}

// 11. Remote access; no prices. Simple: a private connection you set up
// once, and Remote Link, each with its status. Technical: a card for each
// way in of remote-access.json with what it is and how it works (Tailscale
// with its memory), and a line for each that is a line (your own VPN).
function remote(ctx) {
  const { t, data } = ctx;
  const ways = data.remoteAccess;
  const title = (entry) => t(`facts.remote-access.${entry.id}.title`);
  const mb = (value) => measure(ctx, value, 'megabyte');
  const how = (entry) => (entry.memory ? t.html(`facts.remote-access.${entry.id}.how`, { parts: { own: mb(entry.memory.ownMb), app: mb(entry.memory.appMb), note: '' } }) : t(`facts.remote-access.${entry.id}.how`));
  const plainCard = (key, id, href = '') => card({ chip: chip(ctx, row(ctx, 'remote-access', id).status), title: t(`home.remote.simple.${key}.title`), body: html`<p>${t(`home.remote.simple.${key}.text`)}</p>`, href });
  const simple = html`<div class="grid-2 home-ways">
${plainCard('own', 'tailscale')}
${plainCard('link', 'remote-link', ctx.href('/remote-link/'))}
</div>`;
  const technical = html`<div class="grid-4 home-ways">
${ways
  .filter((entry) => !entry.line)
  .map((entry) => card({ chip: chip(ctx, entry.status), title: title(entry), body: html`<p>${t(`facts.remote-access.${entry.id}.what`)}</p><p class="card-how">${how(entry)}</p>`, href: entry.id === 'remote-link' ? ctx.href('/remote-link/') : '' }))}
</div>
${ways.filter((entry) => entry.line).map((entry) => chipLine(ctx, entry.status, t(`facts.remote-access.${entry.id}.what`)))}`;
  return section({
    id: 'remote',
    eyebrow: t('home.remote.eyebrow'),
    title: byDepth(t('home.remote.simple.title'), t('home.remote.title')),
    lead: byDepth(t('home.remote.simple.lead'), ''),
    body: byDepth(simple, technical, { block: true }),
  });
}

export function render(ctx) {
  const { t } = ctx;
  const memory = measureText(ctx, ctx.data.footprint.totalMb, 'megabyte');
  return {
    title: t('home.meta.title', { product: 'HomeSM', memory }),
    description: t('home.meta.description', { product: 'HomeSM', memory }),
    bodyClass: 'page-home',
    body: html`${top(ctx)}
${film(ctx)}
${numbers(ctx)}
${hardware(ctx)}
${footprint(ctx)}
${platforms(ctx)}
${screens(ctx)}
${family(ctx)}
${energy(ctx)}
${editors(ctx)}
${unique(ctx)}
${ai(ctx)}
${runs(ctx)}
${networks(ctx)}
${remote(ctx)}
${closing(ctx, { className: 'home-close' })}`,
  };
}
