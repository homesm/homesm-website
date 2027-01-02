// The controls a script makes work: the Simple / Technical switch and a
// command with its copy button. Each is written so that a page without
// JavaScript has no dead control (the parts the script needs start hidden,
// and site.js shows them). Classes are in site/assets/css/components.css.

import { html } from '../../tools/lib/html.mjs';
import { icon } from './icon.mjs';

// The Simple / Technical switch: a visible label ("Show:") and a small
// segmented control that opens or closes every hood of the page. A page has
// one; the label names the group. Shown by site.js.
export function depthSwitch(ctx) {
  return html`<div class="depth-switch" data-depth-switch hidden>
<span class="depth-label" id="depth-label">${ctx.t('common.depth.show')}</span>
<div class="depth-options" role="group" aria-labelledby="depth-label">
<button type="button" data-depth-value="simple" aria-pressed="true">${ctx.t('common.depth.simple')}</button>
<button type="button" data-depth-value="technical" aria-pressed="false">${ctx.t('common.depth.technical')}</button>
</div>
</div>`;
}

// A command or a piece of code with a copy button (shown by site.js where
// the browser can copy; it says data-copied, or data-failed when the browser
// refuses). The code is written left to right on every page; it scrolls in
// its own box, fading at the end that has more, and the button stands beside
// it, or above it where the line is too narrow for both.
export function codeBox(ctx, code, { label = '' } = {}) {
  return html`<div class="code-box"${label ? html` role="group" aria-label="${label}"` : ''}>
<pre tabindex="0" dir="ltr"><code translate="no">${code}</code></pre>
<button type="button" class="copy-button" data-copy data-copied="${ctx.t('common.copy.copied')}" data-failed="${ctx.t('common.copy.failed')}" hidden>${icon('copy')}<span class="copy-label" aria-live="polite">${ctx.t('common.copy.copy')}</span></button>
</div>`;
}
