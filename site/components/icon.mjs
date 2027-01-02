// The site's own line icons: a 24-unit grid, a 1.5 stroke, round ends, in
// the colour of the text around them. icon(name) is decorative (aria-hidden);
// icon(name, { label }) names itself for a screen reader. An icon a page
// shows more than once is written each time: there is no sprite.

import { html, raw } from '../../tools/lib/html.mjs';

const PATHS = {
  // The controls of the site.
  github:
    '<path d="M9 19.5c-3.6 1.1-3.6-1.9-5-2.3"/><path d="M15 21.5v-3.2c0-.9-.3-1.6-.8-2.1 2.7-.3 5.5-1.3 5.5-6a4.7 4.7 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.7 11.7 0 0 0-6 0C6.5 3.4 5.5 3.7 5.5 3.7a4.4 4.4 0 0 0-.1 3.2A4.7 4.7 0 0 0 4.1 10.2c0 4.7 2.8 5.7 5.5 6-.5.5-.8 1.2-.8 2.1v3.2"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9 5 3-5 3z"/>',
  facebook: '<path d="M13.5 21v-7h2.6l.6-3.3h-3.2V8.6c0-1 .5-1.6 1.6-1.6h1.7V4a14 14 0 0 0-2.4-.2c-2.5 0-4.1 1.5-4.1 4.2v2.7H7.5V14h2.8v7z"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.7"/><path d="M16.5 7.5h.01"/>',
  x: '<path d="M4 4.5h4.2L20 19.5h-4.2z"/><path d="m4.5 19.5 6.2-6.8M13.2 11l5.9-6.5"/>',
  telegram: '<path d="M20.5 4.5 3.5 11.2l5.2 1.9 2 6.2 3-3.5 4.3 3.2z"/><path d="m8.7 13.1 7.3-5-4.4 6"/>',
  whatsapp:
    '<path d="m3.8 20.2 1.3-4.5a8.3 8.3 0 1 1 3.3 3.3z"/><path d="M9.2 8c-.7.5-.9 1.3-.6 2.2.8 2.5 2.6 4.3 5.1 5.1.9.3 1.7.1 2.2-.6l-1.9-1.6-1.2.7a5.6 5.6 0 0 1-2.6-2.6l.7-1.2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 19.5h14"/>',
  external: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13"/><path d="M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V8a1.5 1.5 0 0 1 1.5-1.5h4"/>',
  // Things a page speaks of: hardware, the home, the way it runs.
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  building: '<rect x="5" y="3.5" width="14" height="17" rx="1"/><path d="M9 7.5h1.5M13.5 7.5H15M9 11h1.5M13.5 11H15M9 14.5h1.5M13.5 14.5H15M10.5 20.5v-3h3v3"/>',
  chip: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><rect x="10" y="10" width="4" height="4" rx=".5"/><path d="M10 7V4M14 7V4M10 20v-3M14 20v-3M7 10H4M7 14H4M20 10h-3M20 14h-3"/>',
  laptop: '<rect x="4.5" y="5" width="15" height="10.5" rx="1.5"/><path d="M2.5 19h19"/>',
  server: '<rect x="3.5" y="4" width="17" height="7" rx="1.5"/><rect x="3.5" y="13" width="17" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  radio: '<circle cx="12" cy="12" r="1.5"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  lamp: '<path d="M9.5 17.5h5M10.5 20.5h3"/><path d="M12 3.5a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2v1.2h5.2v-1.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5z"/>',
  offline: '<path d="M7.5 18.5h9.5a4 4 0 0 0 1.4-7.7A6 6 0 0 0 7.2 8.6a5 5 0 0 0 .3 9.9z"/><path d="m3.5 3.5 17 17"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2a6.5 6.5 0 0 1 3 5.8"/>',
  spark: '<path d="M11 3.5c.6 4 2.5 5.9 6.5 6.5-4 .6-5.9 2.5-6.5 6.5-.6-4-2.5-5.9-6.5-6.5 4-.6 5.9-2.5 6.5-6.5z"/><path d="M18 14.5c.3 1.6 1.1 2.4 2.7 2.7-1.6.3-2.4 1.1-2.7 2.7-.3-1.6-1.1-2.4-2.7-2.7 1.6-.3 2.4-1.1 2.7-2.7z"/>',
  chat: '<path d="M4.5 5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H10l-4.5 3.5v-3.5h-1a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M8 9.5h8M8 12.5h5"/>',
  rule: '<rect x="3.5" y="4" width="7" height="5" rx="1.2"/><rect x="13.5" y="15" width="7" height="5" rx="1.2"/><path d="M7 9v6.5a2 2 0 0 0 2 2h4.5"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
  package: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  contract: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/><path d="m9 14 2 2 4-4"/>',
  code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>',
  puzzle:
    '<path d="M10 4.5a2 2 0 0 1 4 0V6h3.5A1.5 1.5 0 0 1 19 7.5V11h-1.5a2 2 0 0 0 0 4H19v3.5a1.5 1.5 0 0 1-1.5 1.5H14v-1.5a2 2 0 0 0-4 0V20H6.5A1.5 1.5 0 0 1 5 18.5V15h1.5a2 2 0 0 0 0-4H5V7.5A1.5 1.5 0 0 1 6.5 6H10z"/>',
};
// Icons that point along the line of text, mirrored in a right-to-left page.
const DIRECTIONAL = new Set(['arrow', 'external']);

export const ICONS = Object.keys(PATHS);

// The stroke (none filled, currentColor, 1.5, round ends and corners) is the
// style sheet's, set once for every svg.icon and svg.art (art.css), so the
// markup of an icon is its shape alone.
export function icon(name, { label = '', className = '' } = {}) {
  if (!PATHS[name]) throw new Error(`No icon named ${name}: the icons are ${ICONS.join(', ')}`);
  const classes = ['icon', `icon-${name}`, DIRECTIONAL.has(name) ? 'icon-directional' : '', className].filter(Boolean).join(' ');
  const naming = label ? html` role="img" aria-label="${label}"` : raw(' aria-hidden="true"');
  return html`<svg class="${classes}" viewBox="0 0 24 24" width="24" height="24"${naming}>${raw(PATHS[name])}</svg>`;
}
