// The first section of a page: the eyebrow, the page's one h1 in the
// display size, the lead, a quiet line, the actions, a line under them, and
// a visual beside the text from 1024 px (under it on a narrower screen).
//
//   hero({ id, eyebrow, title, lead, note, actions, aside, visual, backdrop, className })
//
// note: one sentence under the lead, such as what the name stands for;
// actions: the buttons (an html result), set in a row; aside: anything under
// them, such as the Simple / Technical switch; visual: a frame or a drawing;
// backdrop: a drawing that stands behind the whole hero, faded at its edges
// and hidden from screen readers. A faint dot grid and a soft glow lie behind
// everything; they are the style sheet's.

import { html } from '../../tools/lib/html.mjs';

export function hero({ id = 'top', eyebrow = '', title, lead = '', note = '', actions = '', aside = '', visual = '', backdrop = '', className = '' }) {
  const classes = ['hero', visual ? 'hero-split' : '', className].filter(Boolean).join(' ');
  return html`<section class="${classes}" aria-labelledby="${id}">
${backdrop ? html`<div class="hero-backdrop" aria-hidden="true">${backdrop}</div>\n` : ''}<div class="wrap hero-grid">
<div class="hero-text">
${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>\n` : ''}<h1 class="display" id="${id}">${title}</h1>
${lead ? html`<p class="lead">${lead}</p>\n` : ''}${note ? html`<p class="hero-note">${note}</p>\n` : ''}${actions ? html`<div class="actions">${actions}</div>\n` : ''}${aside ? html`<div class="hero-aside">${aside}</div>\n` : ''}</div>
${visual ? html`<div class="hero-visual">${visual}</div>\n` : ''}</div>
</section>`;
}
