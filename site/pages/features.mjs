// What HomeSM does, by what a person wants (requirements 4.2): the hero, a
// row of links to the groups (sticky under the header on a wide screen),
// twelve groups in the order of the story, where things stand, and the band
// that closes the first page too.
//
// A group is a section of its own: an eyebrow with its glyph, a headline, a
// paragraph, three to five compact cards (a name and one plain sentence,
// a chip where a thing has a status of its own), sometimes a screenshot or
// a drawing beside them, and one hood that holds the technical sentence of
// each card, so the Simple / Technical switch opens all of them.
// The page's own styles are in site/assets/css/pages/features.css.

import { button, card, depthSwitch, frame, hero, hood, html, icon, nt, section, tabs } from '../components/index.mjs';
import { chip, chipLine, closing, measure, row, stageChip, STAGES, startButtons, statusOf, STATUSES } from '../components/parts.mjs';
import { featureIcon, homesDiagram, netIcon } from '../components/art/index.mjs';

export const path = '/features/';
export const namespaces = ['features'];
export const localized = true;
export const scripts = ['spy.js'];

// The limits of homes (in one installation, and linked homes) are in
// site/data/product.json, with their sources.

const code = (text) => html`<code>${text}</code>`;

// The technical layer of a group: each card's name and its technical
// sentence, then anything else the group adds.
const tech = (ctx, rows, after = '') =>
  hood(ctx, html`<dl class="fx-tech">
${rows.map(([name, text]) => html`<dt>${name}</dt><dd>${text}</dd>\n`)}</dl>
${after}`);

// A compact card. status: its chip.
const item = ({ title, text, status, ctx, href, extra = '' }) =>
  card({ title, body: html`${text ? html`<p>${text}</p>` : ''}${extra}`, chip: status ? chip(ctx, status) : '', href, className: 'fx-card' });

// A group of features. visual: a frame or a drawing beside the cards, at
// the end of the line, or at its start with flip. leadParts: the parts of
// the lead's blanks.
function group(ctx, { id, glyph, cards, top = '', visual = '', narrow = false, flip = false, band = false, after = '', hoodBody, leadParts = {} }) {
  const { t } = ctx;
  const classes = ['section', 'fx-group', visual ? 'fx-split' : 'fx-full', narrow ? 'fx-narrow' : '', flip ? 'fx-flip' : '', band ? 'section-band' : ''].filter(Boolean).join(' ');
  return html`<section class="${classes}" aria-labelledby="${id}">
<div class="wrap fx-grid">
<div class="section-head fx-head">
<p class="eyebrow fx-eyebrow">${glyph}<span>${t(`features.${id}.name`)}</span></p>
<h2 class="headline" id="${id}">${t(`features.${id}.title`)}</h2>
<p class="lead">${t.html(`features.${id}.lead`, { parts: leadParts })}</p>
</div>
${visual ? html`<div class="fx-visual">${visual}</div>\n` : ''}${top}<div class="fx-cards">
${cards}
</div>
${after ? html`<div class="fx-after">${after}</div>\n` : ''}${hoodBody}
</div>
</section>`;
}

// The cards and the technical rows of a group whose items are all in its
// texts: features.<group>.items.<id>.{name,text,tech}. status: a card's
// chip; parts, links and techVars: the blanks and links of a technical
// sentence; vars: the blanks of a card's sentence; hrefs: a card that leads
// to where the thing is shown, its title the link with an arrow.
function plain(ctx, id, ids, { status = {}, parts = {}, links = {}, vars = {}, techVars = {}, hrefs = {} } = {}) {
  const { t } = ctx;
  const key = (itemId, field) => `features.${id}.items.${itemId}.${field}`;
  const title = (itemId) => (hrefs[itemId] ? html`${t(key(itemId, 'name'))} ${icon('arrow', { className: 'icon-directional' })}` : t(key(itemId, 'name')));
  return {
    cards: ids.map((itemId) => item({ ctx, title: title(itemId), text: t(key(itemId, 'text'), vars[itemId]), status: status[itemId], href: hrefs[itemId] })),
    rows: ids.map((itemId) => [t(key(itemId, 'name')), t.html(key(itemId, 'tech'), { parts: parts[itemId], links: links[itemId], vars: techVars[itemId] })]),
  };
}

export function render(ctx) {
  const { t, data, site } = ctx;
  const groupIds = ['see', 'automate', 'ai', 'family', 'energy', 'remember', 'together', 'connect', 'homes', 'remote', 'trust', 'build'];

  const nav = html`<nav class="part-nav" aria-label="${t('features.nav.label')}" data-spy>
<div class="wrap"><ul>
${groupIds.map((id) => html`<li><a href="#${id}">${t(`features.${id}.name`)}</a></li>\n`)}</ul></div>
</nav>`;

  // See and control: the home screen on a phone. The home screen leads to
  // its editor on the first page, the floor plan to the plan, the tablet on
  // the wall to the wall panel.
  const see = plain(ctx, 'see', ['home', 'look', 'attention', 'rooms', 'plan', 'weather', 'panel', 'phone'], { parts: { panel: { code: code('?panel') } }, hrefs: { home: `${ctx.href('/')}#editors-home`, plan: `${ctx.href('/')}#plan`, panel: `${ctx.href('/')}#wall-panel` } });

  // Automate: one rule in the simple view and as a flow. Rules from cards
  // lead to the rule editor on the first page.
  const automate = plain(ctx, 'automate', ['cards', 'checked', 'replay', 'why', 'hunches', 'health', 'scenes', 'speak'], { hrefs: { cards: `${ctx.href('/')}#editors-rules` } });
  const ruleViews = tabs({
    label: t('features.automate.tabs.label'),
    items: [
      { id: 'rule-cards', label: t('features.automate.tabs.cards'), body: frame(ctx, 'rule', 'browser', t('features.automate.alt.cards')) },
      { id: 'rule-flow', label: t('features.automate.tabs.flow'), body: frame(ctx, 'rule-flow', 'browser', t('features.automate.alt.flow')) },
    ],
  });

  // With AI: the local MCP server and what keeps it safe, each with its
  // status, a rule's AI step, the types, and the project's own openness to
  // development with AI.
  const mcp = data.engineering.mcp;
  const ai = plain(ctx, 'ai', ['rights', 'confirm', 'drafts', 'step', 'typed', 'develop'], {
    status: { rights: statusOf(ctx, 'mcp'), confirm: statusOf(ctx, 'ai-confirm'), drafts: statusOf(ctx, 'ai-drafts'), step: statusOf(ctx, 'ai-step') },
    parts: { rights: { code: code(mcp.endpoint), transport: nt(mcp.transport) } },
    links: { rights: { mcp: ctx.href('/docs/contracts/mcp/') } },
  });

  // The family's day: the calendar, the Kids view, chat, lists and the
  // wake-up alarm. Google Calendar and Outlook are not named: their sign-in
  // waits for the project's registration with their makers.
  const family = plain(ctx, 'family', ['calendar', 'kids', 'chat', 'lists', 'alarm']);
  // Energy: the Energy page, prices, sun and battery, alerts and the family.
  const energy = plain(ctx, 'energy', ['flow', 'prices', 'solar', 'alerts', 'family']);
  const remember = plain(ctx, 'remember', ['history', 'undo']);
  const together = plain(ctx, 'together', ['people', 'presence', 'menu', 'notify']);

  // Connect: the networks of networks.json, then several networks, devices
  // described without code and the integrations built in.
  const networks = data.networks ?? [];
  const zigbee = row(ctx, 'networks', 'zigbee');
  const several = networks.filter((network) => network.severalNetworks && network.id !== 'zigbee');
  const netList = html`<ul class="fx-nets">
${networks.map((network) => html`<li class="fx-net">${netIcon(network.id)}<h3>${t(`facts.networks.${network.id}.name`)}${network.stage ? html` ${stageChip(ctx, network.stage)}` : ''}</h3><p>${t(`facts.networks.${network.id}.gets`)}</p></li>\n`)}</ul>`;
  const connectCards = [
    item({ ctx, title: t('features.connect.items.several.name'), text: t('facts.networks.zigbee.several', zigbee.limits) }),
    ...['bring', 'replace', 'guide', 'described'].map((id) => item({ ctx, title: t(`features.connect.items.${id}.name`), text: t(`features.connect.items.${id}.text`) })),
    item({ ctx, title: html`${t('features.connect.items.integrations.name')} ${icon('arrow')}`, text: t('features.connect.items.integrations.text'), href: ctx.href('/marketplace/') }),
  ];
  const connectRows = [
    ...networks.map((network) => [t(`facts.networks.${network.id}.name`), t(`facts.networks.${network.id}.needs`)]),
    // Each sentence on a line of its own: sentences are never joined with a
    // space in code.
    [t('features.connect.items.several.name'), html`${[...several.map((network) => t(`facts.networks.${network.id}.several`, network.limits ?? {})), t('features.connect.items.several.tech')].map((line, i) => (i ? html`<br>${line}` : line))}`],
    ...['bring', 'replace', 'guide', 'described'].map((id) => [t(`features.connect.items.${id}.name`), t(`features.connect.items.${id}.tech`)]),
    [t('features.connect.items.integrations.name'), t('features.connect.items.integrations.tech')],
  ];

  // Many homes: linked homes over a network, and through Remote Link, by
  // their status in site/data/status.json.
  const { product } = data;
  const homes = plain(ctx, 'homes', ['several', 'building', 'linked'], {
    vars: { several: { homes: product.homesPerInstallation } },
    techVars: { linked: { links: product.linkedHomes } },
  });
  homes.cards[2] = item({
    ctx,
    title: t('features.homes.items.linked.name'),
    text: t('features.homes.items.linked.text'),
    extra: html`<div class="fx-ways">${chipLine(ctx, statusOf(ctx, 'linked-homes'), t('features.homes.items.linked.lan'))}${chipLine(ctx, statusOf(ctx, 'linked-homes-relay'), t('features.homes.items.linked.relay'))}</div>`,
  });

  // From anywhere: the ways of remote-access.json, the available first.
  // Tailscale's technical sentence gives its memory, with a footnote.
  const ways = [...(data.remoteAccess ?? [])].sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status));
  const wayTitle = (entry) => t(`facts.remote-access.${entry.id}.title`);
  const remoteCards = ways.map((entry) => item({ ctx, title: wayTitle(entry), text: t(`facts.remote-access.${entry.id}.what`), status: entry.status }));
  const mb = (value) => measure(ctx, value, 'megabyte');
  const noteMark = html`<sup class="figure-note"><a href="#note-tailscale" aria-label="${t('common.figure.note', { mark: ctx.number(1) })}">${ctx.number(1)}</a></sup>`;
  const tailscale = row(ctx, 'remote-access', 'tailscale');
  const remoteRows = ways.map((entry) => [
    wayTitle(entry),
    entry.memory ? t.html(`facts.remote-access.${entry.id}.how`, { parts: { own: mb(entry.memory.ownMb), app: mb(entry.memory.appMb), note: noteMark } }) : t(`facts.remote-access.${entry.id}.how`),
  ]);
  const remoteNote = tailscale.memory
    ? html`<p class="fx-note" id="note-tailscale"><sup>${ctx.number(1)}</sup> ${t.html('facts.footnotes.tailscale', { parts: { machine: nt('SMHUB'), date: ctx.date(tailscale.memory.asOf, { day: 'numeric', month: 'long', year: 'numeric' }) } })}</p>`
    : '';

  const trust = plain(ctx, 'trust', ['offline', 'restart', 'backup', 'path', 'updates', 'pq'], { status: { updates: statusOf(ctx, 'updates'), pq: statusOf(ctx, 'post-quantum') } });
  const build = plain(ctx, 'build', ['api', 'kit', 'market'], {
    status: { kit: statusOf(ctx, 'module-kit'), market: statusOf(ctx, 'marketplace') },
    links: { api: { api: ctx.href('/docs/contracts/api/') }, kit: { modules: ctx.href('/docs/contracts/module-protocol/') } },
  });

  // Where things stand: the version of the release index and the stage of
  // each part, HomeSM itself first (product.json, networks.json), a network
  // with the app that speaks it ("app" in networks.json), then the
  // languages of the app itself (not those of this site).
  const version = String(data.release?.version ?? '');
  const partName = ({ id, app }) => {
    const name = t(`facts.networks.${id}.name`);
    return app ? t.html('features.status.part.via', { parts: { network: name, app: nt(app) } }) : name;
  };
  const parts = [[t('features.status.part.core'), data.product.stage], ...networks.filter((network) => network.stage).map((network) => [partName(network), network.stage])].sort((a, b) => STAGES.indexOf(a[1]) - STAGES.indexOf(b[1]));
  const stages = html`<div class="table-wrap fx-stages" role="group" aria-labelledby="status" tabindex="0"><table>
<caption class="visually-hidden">${t('features.status.part.label')}</caption>
<thead><tr><th scope="col">${t('features.status.part.name')}</th><th scope="col">${t('features.status.part.stage')}</th><th scope="col">${t('features.status.part.means')}</th></tr></thead>
<tbody>${parts.map(([name, stage]) => html`<tr><th scope="row">${name}</th><td>${stageChip(ctx, stage)}</td><td>${t(`features.status.means.${stage}`)}</td></tr>\n`)}</tbody>
</table></div>`;

  return {
    title: ctx.pageTitle(t('features.meta.title')),
    description: t('features.meta.description'),
    bodyClass: 'page-features',
    body: html`${pageHero(ctx)}
${nav}
${group(ctx, { id: 'see', glyph: featureIcon('see'), cards: see.cards, visual: frame(ctx, 'phone-home', 'phone', t('features.see.alt')), narrow: true, hoodBody: tech(ctx, see.rows) })}
${group(ctx, { id: 'automate', glyph: featureIcon('automate'), cards: automate.cards, visual: ruleViews, flip: true, hoodBody: tech(ctx, automate.rows) })}
${group(ctx, { id: 'ai', glyph: icon('spark'), cards: ai.cards, band: true, hoodBody: tech(ctx, ai.rows), leadParts: { claude: nt('Claude') } })}
${group(ctx, { id: 'family', glyph: featureIcon('family'), cards: family.cards, visual: frame(ctx, 'calendar', 'browser', t('features.family.alt'), { phone: 'phone-calendar' }), hoodBody: tech(ctx, family.rows) })}
${group(ctx, { id: 'energy', glyph: featureIcon('energy'), cards: energy.cards, visual: frame(ctx, 'energy', 'browser', t('features.energy.alt'), { phone: 'phone-energy' }), flip: true, band: true, hoodBody: tech(ctx, energy.rows) })}
${group(ctx, { id: 'remember', glyph: featureIcon('remember'), cards: remember.cards, visual: frame(ctx, 'device', 'browser', t('features.remember.alt'), { phone: 'phone-device' }), hoodBody: tech(ctx, remember.rows) })}
${group(ctx, { id: 'together', glyph: featureIcon('together'), cards: together.cards, visual: frame(ctx, 'person', 'browser', t('features.together.alt')), flip: true, hoodBody: tech(ctx, together.rows) })}
${group(ctx, { id: 'connect', glyph: featureIcon('connect'), top: netList, cards: connectCards, band: true, hoodBody: tech(ctx, connectRows) })}
${group(ctx, { id: 'homes', glyph: featureIcon('homes'), cards: homes.cards, visual: homesDiagram(ctx), hoodBody: tech(ctx, homes.rows) })}
${group(ctx, { id: 'remote', glyph: featureIcon('remote'), cards: remoteCards, after: button({ href: ctx.href('/remote-link/'), label: t('features.remote.more'), variant: 'quiet', arrow: true }), hoodBody: tech(ctx, remoteRows, remoteNote) })}
${group(ctx, { id: 'trust', glyph: featureIcon('trust'), cards: trust.cards, band: true, hoodBody: tech(ctx, trust.rows) })}
${group(ctx, { id: 'build', glyph: featureIcon('build'), cards: build.cards, hoodBody: tech(ctx, build.rows, html`<p>${t.html(`features.build.licence.${site.source?.public ? 'open' : 'closed'}`, { parts: { licence: nt('Apache-2.0') } })}</p>`) })}
${section({
  id: 'status',
  eyebrow: t('features.status.eyebrow'),
  title: t('features.status.title'),
  lead: t.html('features.status.lead', { parts: { version: nt(version) } }),
  center: true,
  className: 'fx-status',
  body: html`${stages}
${site.release?.published ? '' : html`<p>${t('features.status.unreleased')}</p>\n`}<p>${t('facts.appLanguages.line', { count: ctx.number(data.product.appLanguagesOver) })}</p>`,
})}
${closing(ctx, { className: 'fx-close' })}`,
  };
}

// The hero: the headline, the two buttons of the first page, the Simple /
// Technical switch, and a room of the demo home in a browser frame.
function pageHero(ctx) {
  const { t } = ctx;
  return hero({
    eyebrow: t('features.hero.eyebrow'),
    title: t('features.hero.title'),
    lead: t('features.hero.lead'),
    actions: startButtons(ctx),
    aside: depthSwitch(ctx),
    visual: frame(ctx, 'room', 'browser', t('features.hero.alt'), { tilt: true, phone: 'phone-room', priority: true }),
  });
}
