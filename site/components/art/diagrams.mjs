// The diagrams: many homes, and how HomeSM is built.
//
//   homesDiagram(ctx, { label }) one app, two homes and a building; in the first
//                              home two Zigbee networks and a Z-Wave network;
//                              label: its name for a screen reader, when a
//                              page needs one in plainer words
//   architectureDiagram(ctx)   the core, the clients above it, the modules
//                              below it, one of them restarting
//
// The drawings are SVG; their words are HTML beside them, in rows whose
// columns line up with the drawing's (so a label wraps instead of running
// out of its place, and a right-to-left page mirrors the drawing and its
// rows together). The architecture is mostly words, so it is HTML boxes
// joined by lines that art.css draws, with the site's glyphs.

import { html, nt, raw } from '../../../tools/lib/html.mjs';
import { featureIcon, netIcon } from './icons.mjs';
import { circle, f, rect } from './svg.mjs';

// The root of a drawing inside a diagram: no name of its own, the figure
// around it has one.
const part = (className, viewBox, body) =>
  html`<svg class="art-part ${className} art-ns" viewBox="${viewBox}" aria-hidden="true">${raw(body)}</svg>`;
const p = (d, cls = '') => (cls ? `<path class="${cls}" d="${d}"/>` : `<path d="${d}"/>`);

// A line from a to b that stops ra before a and rb before b.
const link = ([x1, y1], ra, [x2, y2], rb) => {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  return `M${f(x1 + ux * ra)} ${f(y1 + uy * ra)}L${f(x2 - ux * rb)} ${f(y2 - uy * rb)}`;
};

// The app's mark in line: a rounded square with the house, size s, at x, y.
const mark = (x, y, s, cls) =>
  `<g class="${cls}" transform="translate(${f(x)} ${f(y)}) scale(${f(s / 32)})"><rect width="32" height="32" rx="9"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z"/></g>`;

// ---- Many homes ------------------------------------------------------------

// A small radio network: devices joined to each other and to a radio.
// devices are [dx, dy] around the cluster's centre x; edges name devices
// by index and the radio as 'r'.
const DEVICE_R = 5.5;
const RADIO_R = 12;
const cluster = (cx, devices, edges) => {
  const at = devices.map(([dx, dy]) => [cx + dx, dy]);
  const radio = [cx, 193];
  const point = (i) => (i === 'r' ? radio : at[i]);
  const reach = (i) => (i === 'r' ? RADIO_R : DEVICE_R + 2);
  const links = edges.map(([a, b]) => link(point(a), reach(a), point(b), reach(b))).join('');
  const devicesPath = at.map(([x, y]) => circle(x, y, DEVICE_R)).join('');
  const radioPath = rect(cx - 12, 184, 24, 18, 4) + `M${cx + 6} 184v-8`;
  return p(links, 'a-2') + p(devicesPath) + p(radioPath, 'a-acc') + p(circle(cx - 5, 193, 1.6), 'a-fg');
};

let homesBody;
const drawHomes = () => {
  // The top: the app on a phone, and a line to each home.
  const top =
    p(rect(338, 4, 44, 78, 9) + 'M354 11h12') +
    mark(347, 30, 26, 'a-acc') +
    p([180, 450, 630].map((x) => `M360 88C360 110 ${x} 108 ${x} 128`).join(''), 'a-2') +
    p(circle(360, 88, 2.6), 'a-fa') +
    p([180, 450, 630].map((x) => circle(x, 128, 2.6)).join(''), 'a-fa');
  // The bottom: the first home with its three networks, a second home, a building.
  const home1 = p('M16 84 180 10l164 74M32 77v147h296V77') + p('M8 224h344', 'a-2');
  const nets =
    cluster(80, [[-28, 122], [2, 108], [30, 128], [-14, 152], [18, 156]], [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [3, 4], [3, 'r'], [4, 'r']]) +
    cluster(180, [[-24, 112], [24, 114], [0, 136], [-30, 156], [30, 158]], [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [2, 'r'], [3, 'r'], [4, 'r']]) +
    cluster(280, [[-26, 116], [26, 116], [-30, 154], [30, 154]], [[0, 2], [1, 3], [0, 1], [2, 'r'], [3, 'r']]);
  const home2 =
    p('M392 128 450 80l58 48M404 120v104h92V120M438 224v-34h24v34' + rect(414, 144, 18, 18, 2)) +
    p(rect(468, 144, 18, 18, 2), 'a-warm') +
    p(rect(471, 147, 12, 12), 'a-fw a-soft') +
    p('M384 224h132', 'a-2');
  const windows = [];
  const lit = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 596 + col * 26;
      const y = 66 + row * 26;
      if (row === 4 && col === 1) continue;
      ((row === 1 && col === 2) || (row === 3 && col === 0) ? lit : windows).push(rect(x, y, 16, 14, 1.5));
    }
  }
  const building =
    p('M584 224V52h92v172M578 52h104M620 224v-24h20v24') +
    p(windows.join(''), 'a-2') +
    p(lit.join(''), 'a-warm') +
    p('M566 224h128', 'a-2');
  return { top, bottom: home1 + nets + home2 + building };
};

export function homesDiagram(ctx, { label } = {}) {
  const { t } = ctx;
  homesBody ??= drawHomes();
  return html`<figure class="art art-homes" role="img" aria-label="${label ?? t('common.art.homes.label')}">
<p class="hd-app">${t('common.art.homes.app')}</p>
${part('hd-top', '0 0 720 132', homesBody.top)}
<p class="hd-names"><span>${t('common.art.homes.home')}</span><span>${t('common.art.homes.second')}</span><span>${t('common.art.homes.building')}</span></p>
${part('hd-bottom', '0 0 720 232', homesBody.bottom)}
<p class="hd-nets"><span></span><span>${nt('Zigbee')} ${ctx.number(1)}</span><span>${nt('Zigbee')} ${ctx.number(2)}</span><span>${nt('Z-Wave')}</span><span></span></p>
</figure>`;
}

// ---- How HomeSM is built -------------------------------------------------------

const MODULES = [
  { name: 'facts.networks.zigbee.name', icon: () => netIcon('zigbee') },
  { name: 'facts.networks.zwave.name', icon: () => netIcon('zwave'), restarting: true },
  { name: 'facts.networks.matter.name', icon: () => netIcon('matter') },
  { name: 'facts.networks.thread.name', icon: () => netIcon('thread') },
  { name: 'facts.networks.wifi.name', icon: () => netIcon('wifi') },
  { name: 'facts.remote-access.tailscale.title', icon: () => featureIcon('remote') },
];

// Three dots: and more.
const MORE =
  '<svg class="icon art-icon ad-dots" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>';

export function architectureDiagram(ctx) {
  const { t } = ctx;
  const box = (glyph, name, note = '', className = '') =>
    html`<li class="ad-box${className ? ` ${className}` : ''}">${glyph}<span class="ad-text"><span class="ad-name">${name}</span>${note ? html`<span class="ad-note">${note}</span>` : ''}</span></li>`;
  return html`<figure class="art art-arch" aria-label="${t('common.art.arch.label')}">
<ul class="ad-clients">
${box(featureIcon('see'), t('common.art.arch.ui'), t('common.art.arch.uiNote'))}
${box(featureIcon('build'), t('common.art.arch.api'), html`<span translate="no">REST + WebSocket · OpenAPI</span>`)}
${box(featureIcon('connect'), nt('Webhooks'), t('common.art.arch.webhooks'))}
</ul>
<div class="ad-core">
<p class="ad-core-name">${featureIcon('chip')}<span>${t('common.art.arch.core')}</span></p>
<ul class="ad-core-parts"><li>${t('common.art.arch.model')}</li><li>${t('common.art.arch.rules')}</li><li>${t('common.art.arch.permissions')}</li></ul>
</div>
<p class="ad-contract"><span>${t('common.art.arch.contract')}</span></p>
<ul class="ad-modules">
${MODULES.map((module) =>
  module.restarting
    ? box(module.icon(), t(module.name), html`${featureIcon('restart', { className: 'ad-restart' })}${t('common.art.arch.restarting')}`, 'ad-restarting')
    : box(module.icon(), t(module.name)),
)}
${box(raw(MORE), t('common.art.arch.more'), '', 'ad-more')}
</ul>
<figcaption class="ad-caption">${featureIcon('restart')}<span>${t('common.art.arch.restart')}</span></figcaption>
</figure>`;
}
