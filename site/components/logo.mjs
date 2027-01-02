// The app's mark (ui/src/kit/logo.tsx in HomeSM): a rounded square in the
// brand green with a white house, and the name set as "Home" + "SM".

import { html } from '../../tools/lib/html.mjs';

export const BRAND_GREEN = '#19764a';

export const mark = ({ size = 32 } = {}) =>
  html`<svg class="logo-mark" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><rect width="32" height="32" rx="9" fill="${BRAND_GREEN}"/><path d="M8 16.5 16 9.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z" fill="#ffffff"/></svg>`;

// The mark and the name as one link to the language's first page.
export const brand = (ctx) =>
  html`<a class="brand" href="${ctx.href('/')}"${ctx.page.path === '/' ? html` aria-current="page"` : ''}>${mark()}<span class="brand-name" translate="no">Home<span class="brand-sm">SM</span></span></a>`;
