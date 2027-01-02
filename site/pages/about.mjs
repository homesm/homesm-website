// About (requirements 4.6): the story behind HomeSM, how anyone can help, what
// it stands for (the six reasons of the story, 1.1, in its order), open source,
// the association being set up, then what HomeSM Remote Link is with its privacy
// and its terms, and what this website does with a visitor's data: the site has
// no other page for either.
//
// site.json's source.public says whether the repositories are open yet; its
// association holds the name and the web address of the association; its
// company holds the name, the postal address and the country of the company
// that provides Remote Link. No page gives an e-mail address. The hubs beside
// the hero are rows of boards.json.

import { button, card, hero, html, icon, nt, section } from '../components/index.mjs';
import { chip, measure, row, statusOf } from '../components/parts.mjs';
import { board, featureIcon } from '../components/art/index.mjs';

export const path = '/about/';
export const namespaces = ['about'];
export const localized = true;

const PRODUCT = nt('HomeSM');
// The hubs beside the hero: rows of boards.json, drawn by their illustration.
const HUBS = ['smhub-essentials', 'smhub-nano'];

// The story, in chapters along a line, up to today.
const CHAPTERS = [['hub', 'first', 'second'], ['appetite', 'first', 'second'], ['whole', 'first']];
function story(ctx) {
  const { t } = ctx;
  return html`<ol class="story">
${CHAPTERS.map(([id, ...texts]) => html`<li><h3>${t(`about.story.${id}.title`)}</h3><div>${texts.map((name) => html`<p>${t.html(`about.story.${id}.${name}`, { parts: { product: PRODUCT } })}</p>\n`)}</div></li>\n`)}</ol>`;
}

// The association being set up, and where the money of Remote Link goes: two
// sentences, without an eyebrow or a card. Its address is words and no link, as
// no website answers there yet.
function association(ctx) {
  const { t } = ctx;
  const { name, address } = ctx.site.association;
  return html`<p>${t.html('about.association.first', { parts: { product: PRODUCT, association: html`<bdi>${nt(name)}</bdi>`, site: html`<bdi>${nt(address)}</bdi>` } })}</p>
<p>${t('about.association.second')}</p>`;
}

// How anyone can help today: four ways, and the project on GitHub.
function join(ctx) {
  const { t } = ctx;
  const ways = [['build', 'code'], ['shape', 'spark'], ['try', 'home'], ['share', 'chat']];
  return html`<div class="grid-4">
${ways.map(([id, glyph]) => card({ title: t(`about.join.${id}.title`), icon: glyph, body: html`<p>${t.html(`about.join.${id}.body`, { parts: { product: PRODUCT } })}</p>` }))}
</div>
<p class="about-state">${t('about.join.state')}</p>
<div class="actions">${button({ href: ctx.site.source.url, label: t('common.nav.github'), icon: 'github', arrow: true, external: true })}</div>`;
}

function values(ctx) {
  const { t } = ctx;
  const items = [
    ['lean', featureIcon('chip'), { memory: measure(ctx, ctx.data.footprint.totalMb, 'megabyte') }],
    ['own', icon('laptop'), { docker: nt('Docker'), smhub: nt('SMHUB') }],
    ['friendly', featureIcon('together'), {}],
    ['more', featureIcon('homes'), { zigbee: nt('Zigbee'), zwave: nt('Z-Wave'), thread: nt('Thread') }],
    ['ai', featureIcon('language'), {}],
    ['itself', featureIcon('restart'), {}],
  ];
  return html`<div class="grid-3">
${items.map(([id, glyph, parts]) => card({ title: t(`about.values.${id}.title`), icon: glyph, body: html`<p>${t.html(`about.values.${id}.body`, { parts })}</p>` }))}
</div>`;
}

function source(ctx) {
  const { t } = ctx;
  const { source: code, marketplace } = ctx.site;
  return html`<div class="grid-2">
${card({ title: t('about.source.code.title'), icon: 'code', chip: chip(ctx, code.public ? 'public' : 'soon'), body: html`<p>${t(code.public ? 'about.source.code.public' : 'about.source.code.soon')}</p>` })}
${card({
  title: t('about.source.market.title'),
  icon: 'puzzle',
  chip: chip(ctx, statusOf(ctx, 'marketplace-repo')),
  body: html`<p>${t.html('about.source.market.body', { parts: { product: PRODUCT } })}</p>
${button({ href: marketplace.repoUrl, label: t('about.source.market.link'), variant: 'quiet', small: true, icon: 'github', external: true })}`,
})}
</div>
<div class="actions">${button({ href: code.url, label: t('common.nav.github'), variant: 'quiet', icon: 'github', arrow: true, external: true })}</div>`;
}

// The country's name in the page's language (accented in a pseudo-language,
// as ctx.list does).
const country = (ctx, code) => {
  let name = code;
  try {
    name = new Intl.DisplayNames([ctx.locale.intl], { type: 'region' }).of(code) ?? code;
  } catch {
    name = code;
  }
  return ctx.list([name]);
};

// The parts of a text folded away, in their order: a title and a sentence or
// two each.
const PRIVACY = ['home', 'keep', 'relay', 'helpers', 'cookies', 'public', 'long', 'rights', 'who'];
const TERMS = ['what', 'account', 'price', 'cancel', 'withdraw', 'failed', 'fair', 'promise', 'changes', 'law', 'who'];

// A text folded away behind its title (details.fold); an address that names
// it opens it (site.js).
function fold(ctx, { id, key, items, parts = {}, links = {}, lead = '', foot = '' }) {
  const { t } = ctx;
  return html`<details class="fold" id="${id}">
<summary><h3>${t(`${key}.title`)}</h3>${icon('chevron', { className: 'fold-chevron' })}</summary>
<div class="fold-body">
${lead ? html`<p class="fold-lead">${lead}</p>\n` : ''}<dl>
${items.map((name) => html`<div><dt>${t.html(`${key}.${name}.title`, { parts })}</dt><dd>${t.html(`${key}.${name}.text`, { parts, links })}</dd></div>\n`)}</dl>
${foot ? html`<p class="fold-foot">${foot}</p>\n` : ''}</div>
</details>\n`;
}

// HomeSM Remote Link: what it is, its privacy and its terms. The account
// pages and Stripe's pages link to the two texts by their ids; the price is
// on /remote-link/ alone.
const REMOTE_DATE = '2026-12-30';
function remoteLink(ctx) {
  const { t } = ctx;
  const { company } = ctx.site;
  const [name, ...lines] = company.address;
  const parts = {
    product: PRODUCT,
    company: html`<bdi>${nt(name)}</bdi>`,
    address: html`<bdi>${nt(lines.join(', '))}</bdi>, ${country(ctx, company.country)}`,
    aws: nt('Amazon Web Services'),
    hetzner: nt('Hetzner'),
    stripe: nt('Stripe'),
    letsencrypt: nt("Let's Encrypt"),
  };
  const foot = t('about.remote.date', { date: ctx.date(REMOTE_DATE, { day: 'numeric', month: 'long', year: 'numeric' }) });
  return html`<div class="about-remote">
<p>${t('about.remote.first')}</p>
<p>${t('about.remote.second')}</p>
</div>
<div class="actions">${button({ href: ctx.href('/remote-link/'), label: t('about.remote.more'), variant: 'quiet', arrow: true })}</div>
<div class="folds">
${fold(ctx, { id: 'remote-link-privacy', key: 'about.remote.privacy', items: PRIVACY, parts, lead: t('about.remote.privacy.lead'), foot })}${fold(ctx, { id: 'remote-link-terms', key: 'about.remote.terms', items: TERMS, parts, links: { price: ctx.href('/remote-link/#prices') }, lead: t.html('about.remote.terms.lead', { parts: { product: PRODUCT } }), foot })}</div>`;
}

// This website: what happens on a visit, and its terms of use.
function website(ctx) {
  const parts = { product: PRODUCT, aws: nt('Amazon Web Services'), github: nt('GitHub') };
  return html`<div class="folds">
${fold(ctx, { id: 'website-privacy', key: 'about.website.visit', items: ['choices', 'language', 'host', ...(ctx.site.demo.status === 'available' ? ['demo', 'city'] : []), 'app'], parts })}${fold(ctx, { id: 'website-terms', key: 'about.website.terms', items: ['use', 'care', 'others'], parts })}</div>`;
}

export function render(ctx) {
  const { t, site } = ctx;
  return {
    title: ctx.pageTitle(t('about.meta.title')),
    description: t('about.meta.description'),
    bodyClass: 'page-about',
    body: html`${hero({
      eyebrow: t('about.hero.eyebrow'),
      title: t('about.hero.title'),
      lead: t.html('about.hero.lead', { parts: { product: PRODUCT, name: nt('Home Smart Manager') } }),
      visual: html`<div class="about-hubs">${HUBS.map((id) => {
        const hub = row(ctx, 'boards', id);
        return html`<figure>${board(ctx, hub.illustration)}<figcaption>${nt(hub.name)}</figcaption></figure>`;
      })}</div>`,
    })}
${section({ id: 'story', eyebrow: t('about.story.eyebrow'), title: t.html('about.story.title', { parts: { product: PRODUCT } }), body: story(ctx) })}
${section({ id: 'join', eyebrow: t('about.join.eyebrow'), title: t('about.join.title'), lead: t.html('about.join.lead', { parts: { product: PRODUCT } }), body: join(ctx) })}
${section({ id: 'values', eyebrow: t('about.values.eyebrow'), title: t('about.values.title'), lead: t.html('about.values.lead', { parts: { product: PRODUCT } }), body: values(ctx) })}
${section({ id: 'open-source', band: true, eyebrow: t('about.source.eyebrow'), title: t('about.source.title'), lead: t.html(site.source.public ? 'about.source.leadPublic' : 'about.source.lead', { parts: { product: PRODUCT, licence: nt('Apache-2.0') } }), body: source(ctx) })}
${section({ id: 'association', className: 'about-association', title: t('about.association.title'), body: association(ctx) })}
${section({ id: 'remote-link', eyebrow: t('about.remote.eyebrow'), title: t.html('about.remote.title', { parts: { link: nt('HomeSM Remote Link') } }), lead: t.html('about.remote.lead', { parts: { product: PRODUCT } }), body: remoteLink(ctx) })}
${section({ id: 'website', eyebrow: t('about.website.eyebrow'), title: t('about.website.title'), lead: t('about.website.lead'), body: website(ctx) })}`,
  };
}
