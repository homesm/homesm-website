// Integrations and the marketplace (requirements 4.4): what an integration
// is and what the marketplace is, side by side; the integrations built into
// HomeSM, the standards by name and the rest by kind; the kinds of things the
// marketplace holds; how an item gets from one home to every
// home; and the ways to add something of one's own.
//
// The page counts neither integrations nor items: it says how they work.
// It names standards (Bluetooth, Matter), never a maker or a brand.
//
// The marketplace's status is site/data/status.json's "marketplace": while
// it is not available, the sections about it carry its chip. The programs
// from others (apps) carry the chip of their own row, "community-modules".

import { button, card, hero, hood, html, icon, nt, raw, section } from '../components/index.mjs';
import { appWord, chip, statusOf } from '../components/parts.mjs';
import { netIcon } from '../components/art/index.mjs';
import { DEVICE } from '../components/art/icons.mjs';

export const path = '/marketplace/';
export const namespaces = ['marketplace'];
export const localized = true;

// The standards HomeSM speaks, by their id in networks.json and
// integrations.json, and the kinds of things the other built-in integrations
// connect: each kind with the integrations that cover it.
const STANDARDS = ['zigbee', 'zwave', 'matter', 'thread', 'bluetooth', 'mqtt'];
const KINDS = {
  home: {
    lights: ['wled', 'hue', 'tplink'],
    plugs: ['shelly', 'tasmota', 'tplink'],
    sensors: ['esphome', 'shelly', 'tasmota'],
    cameras: ['camera'],
    infrared: ['hub', 'broadlink'],
  },
  media: { speakers: ['upnp', 'cast'], tvs: ['tv', 'cast'], music: ['upnp'] },
  energy: { solar: ['solar'], batteries: ['solar'], meters: ['p1'], chargers: ['charging'] },
  network: { routers: ['fritz', 'unifi', 'upnp'], servers: ['servers'], printers: ['printer'], vpn: ['tailscale', 'wireguard'], presence: ['phones'] },
  services: { calendars: ['calsync'], weather: ['online'], prices: ['online'], messages: ['messages'], radio: ['online'] },
};
// A glyph for each group's heading.
const speaker = html`<svg class="icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${raw(DEVICE.speaker)}"/></svg>`;
const GROUP_GLYPHS = {
  standards: () => icon('radio'),
  home: () => icon('lamp'),
  media: () => speaker,
  energy: () => icon('bolt'),
  network: () => icon('server'),
  services: () => icon('globe'),
};

// A section's lead with the marketplace's chip before it, while the
// marketplace is not open.
const isOpen = (ctx) => ['available', 'public'].includes(statusOf(ctx, 'marketplace'));
const withChip = (ctx, text) => (isOpen(ctx) ? text : html`${chip(ctx, statusOf(ctx, 'marketplace'))} ${text}`);

// The app's own words, kept on one line.
const ui = (ctx, ...labels) => html`<strong>${labels.map((label, i) => html`${i ? ' › ' : ''}${appWord(ctx, label)}`)}</strong>`;

// The hero's drawing: HomeSM with its integrations inside, and what the
// marketplace adds beside it. Its words are the page's own headings, so a
// screen reader passes it by.
const NETS = ['zigbee', 'zwave', 'matter', 'thread', 'bluetooth', 'wifi'];
const ADDED = ['contract', 'rule', 'puzzle'];
const picture = (ctx) => html`<div class="mk-map" aria-hidden="true">
<div class="mk-map-home"><p>${nt('HomeSM')}</p>
<ul>${NETS.map((id) => html`<li>${netIcon(id)}</li>`)}</ul>
<p class="mk-map-label">${ctx.t('marketplace.builtin.eyebrow')}</p></div>
<span class="mk-map-join">${icon('arrow')}</span>
<div class="mk-map-market">
<ul>${ADDED.map((name) => html`<li>${icon(name)}</li>`)}</ul>
<p class="mk-map-label">${ctx.t('marketplace.hero.eyebrow')}</p></div>
</div>`;

// The two parts side by side: the same five questions, answered for each.
const QUESTIONS = ['what', 'who', 'run', 'get', 'update'];
function parts(ctx) {
  const { t } = ctx;
  const words = { get: { parts: { path: ui(ctx, 'Settings', 'Marketplace'), install: ui(ctx, 'Install') } } };
  const part = (key, glyph) => html`<article class="card mk-part">
<h3 class="card-title"><span class="card-icon" aria-hidden="true">${icon(glyph)}</span>${t(`marketplace.parts.${key}.title`)}</h3>
<dl>
${QUESTIONS.map((question) => html`<div><dt>${t(`marketplace.parts.questions.${question}`)}</dt><dd>${key === 'market' && words[question] ? t.html(`marketplace.parts.${key}.${question}`, words[question]) : t(`marketplace.parts.${key}.${question}`)}</dd></div>
`)}</dl>
</article>`;
  return section({
    id: 'parts',
    eyebrow: t('marketplace.parts.eyebrow'),
    title: t('marketplace.parts.title'),
    body: html`<div class="grid grid-2">
${part('builtin', 'puzzle')}
${part('market', 'package')}
</div>`,
  });
}

// What the built-in integrations connect: the standards by name, each a link
// to its page in the docs, and everything else by its kind, without a
// maker's name; the docs name the makers and models. A kind is listed only
// while a public row of integrations.json covers it.
function builtIn(ctx) {
  const { t } = ctx;
  const all = ctx.data.integrations ?? [];
  const open = new Map(all.filter((entry) => entry.public === true).map((entry) => [entry.id, entry]));
  const kinds = (group) => Object.entries(KINDS[group]).filter(([, ids]) => ids.some((id) => open.has(id)));
  const standard = (id) => html`<li><a href="${ctx.href(open.get(id).docs)}">${netIcon(id)}${t(`facts.networks.${id}.name`)}</a></li>
`;
  const group = (id, items) => html`<div class="mk-group">
<h3>${GROUP_GLYPHS[id]()}${t(`marketplace.builtin.groups.${id}`)}</h3>
<ul class="mk-names" role="list">
${items}</ul>
</div>
`;
  return section({
    id: 'builtin',
    band: true,
    eyebrow: t('marketplace.builtin.eyebrow'),
    title: t('marketplace.builtin.title'),
    lead: t.html('marketplace.builtin.lead', { parts: { zwave: nt('Z-Wave') } }),
    body: html`<div class="mk-groups">
${group('standards', STANDARDS.filter((id) => open.has(id)).map(standard))}${Object.keys(KINDS).map((id) => {
      const shown = kinds(id);
      return shown.length ? group(id, shown.map(([key]) => html`<li><span>${t(`marketplace.builtin.kinds.${key}`)}</span></li>\n`)) : '';
    })}</div>
<p class="aside">${open.size < all.length ? html`${t('marketplace.builtin.later')} ` : ''}${t.html('marketplace.builtin.more', { links: { docs: ctx.href('/docs/') } })}</p>`,
  });
}

// What the marketplace holds: a card for each kind, with an example for
// a description and a recipe, and the chip of apps. An example names no maker.
function kinds(ctx) {
  const { t } = ctx;
  const example = (kind) => html`\n<p class="mk-example">${t(`marketplace.market.${kind}.example`)}</p>`;
  const kind = (key, glyph, text, more = '', status = '') =>
    card({ title: t(`marketplace.market.${key}.title`), icon: glyph, chip: status ? chip(ctx, status) : '', body: html`<p>${text}</p>${more}` });
  return section({
    id: 'market',
    eyebrow: t('marketplace.market.eyebrow'),
    title: t('marketplace.market.title'),
    lead: withChip(ctx, t('marketplace.market.lead')),
    body: html`<div class="grid grid-3 mk-kinds">
${kind('descriptions', 'contract', t('marketplace.market.descriptions.text'), example('descriptions'))}
${kind('recipes', 'rule', t('marketplace.market.recipes.text'), example('recipes'))}
${kind('code', 'puzzle', t('marketplace.market.code.text'), '', statusOf(ctx, 'community-modules'))}
</div>`,
  });
}

// From one home to every home: the five steps of an item, then what the
// home does before it installs one, for whoever wants to know.
const STEPS = ['make', 'share', 'review', 'publish', 'install'];
function how(ctx) {
  const { t } = ctx;
  const words = { share: { parts: { share: ui(ctx, 'Share') } } };
  return section({
    id: 'how',
    band: true,
    eyebrow: t('marketplace.how.eyebrow'),
    title: t('marketplace.how.title'),
    lead: withChip(ctx, t('marketplace.how.lead')),
    body: html`<ol class="mk-steps" role="list">
${STEPS.map((step) => html`<li><h3>${t(`marketplace.how.${step}.title`)}</h3>
<p>${words[step] ? t.html(`marketplace.how.${step}.text`, words[step]) : t(`marketplace.how.${step}.text`)}</p></li>
`)}</ol>
<p class="mk-repo">${button({ href: ctx.site.marketplace.repoUrl, label: t('marketplace.how.repo'), variant: 'quiet', icon: 'github', external: true })}</p>
${hood(ctx, html`<p>${t('marketplace.how.hood')}</p>
<p>${t.html('marketplace.how.formats', { links: { marketplace: ctx.href('/docs/contracts/marketplace/'), descriptions: ctx.href('/docs/contracts/device-descriptions/') } })}</p>`)}`,
  });
}

// The ways to add something of one's own, from no code to a program.
const WAYS = [
  ['describe', 'contract'],
  ['program', 'code'],
  ['module', 'puzzle'],
  ['api', 'server'],
];
function own(ctx) {
  const { t } = ctx;
  return section({
    id: 'own',
    eyebrow: t('marketplace.own.eyebrow'),
    title: t('marketplace.own.title'),
    lead: t('marketplace.own.lead'),
    body: html`<div class="grid grid-4">
${WAYS.map(([key, glyph]) => html`${card({ title: t(`marketplace.own.${key}.title`), icon: glyph, body: html`<p>${t(`marketplace.own.${key}.text`)}</p>` })}
`)}</div>
<p class="mk-repo">${button({ href: ctx.href('/docs/adding-your-own/'), label: t('marketplace.own.guide'), arrow: true })}</p>`,
  });
}

export function render(ctx) {
  const { t } = ctx;
  return {
    title: ctx.pageTitle(t('marketplace.meta.title')),
    description: t('marketplace.meta.description'),
    bodyClass: 'page-marketplace',
    body: html`${hero({
      eyebrow: t('marketplace.hero.eyebrow'),
      title: t('marketplace.hero.title'),
      lead: t('marketplace.hero.lead'),
      visual: picture(ctx),
    })}
${parts(ctx)}
${builtIn(ctx)}
${kinds(ctx)}
${how(ctx)}
${own(ctx)}`,
  };
}
