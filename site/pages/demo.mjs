// The live demo (requirements 4.5): the product itself, running a simulated
// home that every visitor may click through.
//
// site.json's demo switches it. While demo.status is not "available" the
// launch control over the frame is the status chip with one sentence, and
// the page is a tour of real screenshots. When it is: a button that shows
// this week's password of the demo, with a button to copy it and the link
// to the demo, which asks for it (demo.js). The page is built without the
// password: the visitor's browser asks the demo for it after the press.
// demo.password says whether the demo asks for one (the text under the
// button); whether it does is for the demo to answer.

import { button, frame, hero, html, icon, nt, section, shot } from '../components/index.mjs';
import { appWord, chip, dataAttributes } from '../components/parts.mjs';

export const path = '/demo/';
export const namespaces = ['demo'];
export const localized = true;
export const scripts = ['demo.js'];

// The address of a demo's door on its host (the homesm repository,
// docs/contracts/api.md, "The door"); the password's is under it.
const DOOR = '/api/v1/demo/door';

// The numbers of the demo's homes are in site/data/demo.json, with their
// source.

// Things to try: the screen each starts on and the names its text gives, as
// the demo writes them: in the visitor's language where the app speaks it
// (site/data/app-words.json), in English in every other.
// A task asks to switch only what the demo lets a visitor switch (homesm's
// docs/contracts/api.md, "A demo"): lights and scenes, not locks or rules.
const LOOK = 'Look around';
const TRY = [
  { id: 'room', shot: 'demo-room', starts: 'Rooms', names: { room: 'Living room', mood: 'Sunset' } },
  { id: 'energy', shot: 'demo-energy', phone: true, starts: 'Energy', names: { year: 'This year', now: 'Now' } },
  { id: 'plan', shot: 'demo-plan', starts: 'Plan', names: {} },
  { id: 'kids', shot: 'demo-kids', phone: true, starts: 'Calendar', names: { kids: 'Kids', read: 'Read to me' } },
  { id: 'mia', shot: 'demo-mia', starts: 'Home', names: { look: LOOK, mia: 'Mia', as: 'See it as' } },
  { id: 'chat', shot: 'demo-chat', phone: true, starts: 'Chat', names: { family: 'Family', ask: 'Ask the home' } },
  { id: 'flow', shot: 'demo-flow', starts: 'Automation', names: { rule: 'Good morning', flow: 'Flow' } },
  { id: 'why', shot: 'demo-why', starts: 'Automation', names: { rule: 'Hall light when the door opens' } },
  { id: 'homes', shot: 'demo-homes', starts: 'Homes', names: { flat: "Grandma's flat" } },
];

const names = (ctx, list) => Object.fromEntries(Object.entries(list).map(([key, value]) => [key, html`<b>${appWord(ctx, value)}</b>`]));

// What the launch area holds once the demo is open, in three parts of which
// one shows (demo.js): the button; this week's password, for which the
// address of the demo's door is on the area; and why there is none just now.
// The button is hidden until the script that makes it work shows it.
function password(ctx) {
  const { t } = ctx;
  return html`<div class="demo-ask" data-demo-ask>
<button type="button" class="button primary" data-demo-open hidden><span>${t('demo.launch.open')}</span>${icon('arrow', { className: 'button-arrow' })}</button>
<noscript><p class="demo-needs">${t('demo.launch.script')}</p></noscript>
${ctx.site.demo.password ? html`<p>${t('demo.launch.why')}</p>\n` : ''}</div>
<div class="demo-step" data-demo-step tabindex="-1" hidden>
<p class="demo-step-title" role="status" data-demo-title data-demo-wait="${t('demo.password.wait')}" data-demo-ready="${t('demo.password.title')}"></p>
<div class="demo-word"><progress data-demo-meter max="1" value="0" aria-hidden="true"></progress>
<output id="demo-password" dir="ltr" translate="no" data-nosnippet data-demo-password></output>
<button type="button" class="copy-button" data-copy="demo-password" data-copied="${t('common.copy.copied')}" data-failed="${t('common.copy.failed')}" hidden>${icon('copy')}<span class="copy-label" aria-live="polite">${t('common.copy.copy')}</span></button>
</div>
<p class="demo-then">${t('demo.password.use')}</p>
<p class="demo-then">${button({ href: ctx.site.demo.url, label: t('demo.password.go'), icon: 'external', external: true, newTab: true, data: { demoGo: true } })}</p>
</div>
<div class="demo-failed" data-demo-failed hidden>
<p role="alert" data-demo-why data-demo-silent="${t('demo.password.silent')}" data-demo-busy="${t('demo.password.busy')}"></p>
<button type="button" class="button quiet" data-demo-again>${t('demo.password.again')}</button>
</div>`;
}

// The launch area, #open: a browser frame with the home screen and, over it,
// the one control. Every button of the site that leads to the demo, and the
// demo's own page that asks for the password, lead to it.
function launch(ctx) {
  const { t } = ctx;
  const { demo } = ctx.site;
  const area =
    demo.status === 'available'
      ? html`<div class="demo-launch" id="open"${dataAttributes({ demoDoor: `${new URL(demo.url).origin}${DOOR}`, demoWork: ctx.laterScript('demo-work.js') })}>${password(ctx)}</div>`
      : html`<div class="demo-launch" id="open">${chip(ctx, demo.status)}
<p>${t.html('demo.launch.soon', { links: { try: '#try' } })}</p></div>`;
  return html`<div class="frame-browser demo-stage"><div class="frame-bar" aria-hidden="true"><span class="frame-dots"><span></span><span></span><span></span></span><span class="frame-address"></span></div>
<div class="frame-screen demo-screen">${shot(ctx, 'demo-home', t('demo.launch.alt'), { size: 'wide', priority: true })}
${area}
</div>
</div>`;
}

function tryCard(ctx, item) {
  const { t } = ctx;
  const key = `demo.try.${item.id}`;
  return html`<li class="card demo-try">
<div class="demo-shot">${frame(ctx, item.shot, item.phone ? 'phone' : 'browser', t(`${key}.alt`))}</div>
<p class="demo-starts">${t.html('demo.try.startsOn', { parts: { screen: appWord(ctx, item.starts) } })}</p>
<h3 class="card-title">${t(`${key}.title`)}</h3>
<p>${t.html(`${key}.body`, { parts: names(ctx, item.names) })}</p>
</li>`;
}

function aboutDemo(ctx) {
  const { t } = ctx;
  const product = { product: nt('HomeSM') };
  const fact = (id, glyph) => html`<li><span class="card-icon" aria-hidden="true">${icon(glyph)}</span><div>
<h3 class="card-title">${t(`demo.about.${id}.title`)}</h3>
<p>${t.html(`demo.about.${id}.body`, { parts: product })}</p>
</div></li>`;
  const out = ['maps', 'market', 'radios', 'homes'];
  return html`<div class="grid-12 demo-about">
<ul class="span-7 demo-facts">
${fact('build', 'package')}
${fact('alive', 'refresh')}
${fact('eyes', 'users')}
${fact('switch', 'lamp')}
${fact('made', 'spark')}
</ul>
<div class="card span-5 demo-out">
<h3 class="card-title">${t('demo.about.out.title')}</h3>
<ul>
${out.map((id) => html`<li>${t(`demo.about.out.${id}`)}</li>\n`)}</ul>
<p>${t.html('demo.about.out.home', { parts: product })}</p>
${button({ href: ctx.href('/download/#platforms'), label: t('demo.about.out.download'), variant: 'quiet', icon: 'download', arrow: true })}
</div>
</div>`;
}

export function render(ctx) {
  const { t } = ctx;
  const open = ctx.site.demo.status === 'available';
  const { homes, rooms, devices } = ctx.data.demo;
  return {
    title: ctx.pageTitle(t('demo.meta.title')),
    description: t(open ? 'demo.meta.description' : 'demo.meta.descriptionSoon'),
    bodyClass: 'page-demo',
    body: html`${hero({
      eyebrow: t('demo.hero.eyebrow'),
      title: t('demo.hero.title'),
      lead: t(open ? 'demo.hero.lead' : 'demo.hero.leadSoon', { homes, rooms, devices }),
      visual: launch(ctx),
      className: 'demo-hero',
    })}
${section({
  id: 'try',
  band: true,
  eyebrow: t('demo.try.eyebrow'),
  title: t('demo.try.title'),
  lead: open ? t.html('demo.try.leadOpen', { parts: names(ctx, { look: LOOK }) }) : t('demo.try.leadSoon'),
  body: html`<ol class="grid-3 demo-tries">
${TRY.map((item) => tryCard(ctx, item))}</ol>`,
})}
${section({ id: 'about-demo', eyebrow: t('demo.about.eyebrow'), title: t('demo.about.title'), lead: t('demo.about.lead'), body: aboutDemo(ctx) })}`,
  };
}
