// A switch over one stage: a small segmented control whose tabs choose
// what one stage shows, such as the app and the wall, or day and night.
//
// stageSwitch({ id, label, states: [{ key, tab, caption, picture }], className })
//
// Each state is a tab, a caption and a picture. The stage holds every
// picture in one place; the captions are the panels of the tabs of site.js
// (data-tabs), which marks the chosen tab (aria-selected) and hides the
// other captions, and components.css shows the chosen picture by the tab
// that is chosen (:has), at most three states. A block styles the change
// from one picture to the next through its className. Without script, or
// without :has, the stage shows each state, its caption above its picture,
// one under the other; with reduced motion only the chosen one, at once.
//
// id names the panels: the caption of a state is id-key (wall-app), so an
// address that names one chooses its tab. label names the switch.

import { html } from '../../tools/lib/html.mjs';

const KEY = /^[a-z][a-z0-9-]*$/;

export function stageSwitch({ id, label, states, className = '' }) {
  if (!KEY.test(id ?? '')) throw new Error(`A stage switch needs an id of lower-case letters, digits and hyphens, not "${id}"`);
  if (typeof label !== 'string' || !label) throw new Error(`The stage switch "${id}" needs a label`);
  if (!Array.isArray(states) || states.length < 2 || states.length > 3) throw new Error(`The stage switch "${id}" has two or three states`);
  for (const state of states) if (!KEY.test(state.key ?? '')) throw new Error(`A state of the stage switch "${id}" needs a key of lower-case letters, digits and hyphens, not "${state.key}"`);
  return html`<div class="${['stage-show', className].filter(Boolean).join(' ')}" data-tabs>
<ul class="stage-switch" data-tab-list aria-label="${label}">
${states.map((state, i) => html`<li><a class="stage-tab" href="#${id}-${state.key}" data-tab data-stage="${i + 1}">${state.tab}</a></li>\n`)}</ul>
<div class="stage">
${states.map((state, i) => html`<p class="stage-caption" id="${id}-${state.key}" data-tab-panel>${state.caption}</p>
<div class="stage-pic stage-pic-${state.key}" data-stage-pic="${i + 1}">${state.picture}</div>
`)}</div>
</div>`;
}
