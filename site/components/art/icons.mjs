// The site's glyphs: line icons on the 24-unit grid of the app's own icons
// (ui/src/kit/icons.tsx in HomeSM), with the site's 1.5 stroke and round
// ends, in the colour of the text around them.
//
//   netIcon(id)        a network of site/data/networks.json
//   platformIcon(os)   a platform of site/data/platforms.json, by its "os"
//   featureIcon(name)  a feature group or card
//   DEVICE             the device glyphs the signal graph draws in its nodes
//
// Every glyph is our own abstract drawing. None is the logo of a protocol, a
// maker or an operating system: the name beside it says what it is. Each is
// decorative unless it is given { label }.

import { html, raw } from '../../../tools/lib/html.mjs';
import { circle as c, dot, mesh, naming, rect } from './svg.mjs';

// The devices around the hub of the signal graph.
export const DEVICE = {
  lamp: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
  plug: 'M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5',
  motion: 'M7 16a5 5 0 0 1 10 0M5 16h14v2.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5zM9 8.5a4 4 0 0 1 6 0M6.5 5.5a8 8 0 0 1 11 0',
  lock: rect(5, 11, 14, 10, 2) + 'M8 11V7.5a4 4 0 0 1 8 0V11M12 15v2',
  thermostat: c(12, 12, 9) + 'M7.8 16.2a6 6 0 1 1 8.4 0M12 12l2.8-2.8',
  blind: 'M4 4h16M5 4v12h14V4M5 8h14M5 12h14M12 16v4',
  camera: rect(3, 7, 13, 10, 2.5) + 'M16 10.5l5-2.5v8l-5-2.5' + c(9.5, 12, 2),
  speaker: rect(6, 3, 12, 18, 2.5) + c(12, 14.5, 3) + dot(12, 7.5),
};

const zigbee = mesh(
  [[12, 12], [5, 6.5], [17.5, 5], [19.5, 16.5], [7.5, 19]],
  [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [1, 4]],
  2,
  0.6,
);
const thread = mesh([[6, 5.5], [18, 5.5], [12, 11]], [[0, 1], [0, 2], [1, 2]], 2, 0.6);
const mqttNodes = [[5, 5], [19, 5], [5, 19], [19, 19]];

// The networks of networks.json, by id.
const NETWORKS = {
  // A mesh of devices that pass messages on.
  zigbee: zigbee.rings + zigbee.links,
  // Two devices and a slow wave between them: a radio below 1 GHz.
  zwave: c(4, 12, 2) + c(20, 12, 2) + 'M6.5 12c1.8-5 3.7-5 5.5 0s3.7 5 5.5 0',
  // A piece that fits: one standard between makers.
  matter: 'M3.8 7.3h4.5a2.5 2.5 0 0 1 5 0h4.5v3a2.5 2.5 0 0 1 0 5v4H3.8v-4a2.5 2.5 0 0 0 0-5z',
  // A small mesh above the border router that joins it to the home network.
  thread: thread.rings + thread.links + 'M12 13.6V16' + rect(8, 16, 8, 5, 1.5),
  // A tag that broadcasts over a short distance.
  bluetooth: rect(3.5, 7, 10, 10, 3) + dot(8.5, 12) + 'M17 9.2a4 4 0 0 1 0 5.6M19.6 6.6a7.6 7.6 0 0 1 0 10.8',
  // Radio waves from one point.
  wifi: 'M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0' + dot(12, 19.5),
  // A network plug.
  ethernet: 'M4 5h16v11h-4v3H8v-3H4zM8 9v3M10.5 9v3M13.5 9v3M16 9v3',
  // A broker in the middle, everything meeting there.
  mqtt: rect(9, 9, 6, 6, 1.5) + mqttNodes.map(([x, y]) => c(x, y, 1.8)).join('') + 'M9 9 6.4 6.4M15 9l2.6-2.6M9 15l-2.6 2.6M15 15l2.6 2.6',
  // A remote control and its beam.
  infrared: rect(8, 9, 8, 13, 2) + dot(12, 13) + dot(12, 17) + 'M12 2.5v3M7.7 4l1.6 2.3M16.3 4l-1.6 2.3',
};

// The platforms of platforms.json, by os.
const PLATFORMS = {
  // A hub: a box with its antenna and light ring.
  smhub: rect(3, 9, 18, 11, 3) + 'M16.5 9V3.5' + c(8, 14.5, 1.8) + 'M12.5 14.5h4.5',
  // A terminal and its prompt.
  linux: rect(3, 4.5, 18, 15, 2) + 'M7 9.5l3 2.5-3 2.5M12.5 15H17',
  // A desktop window.
  windows: rect(3, 5, 18, 14, 2) + 'M3 9h18' + dot(6, 7) + dot(8.5, 7),
  // A shipping container.
  docker: rect(3, 7, 18, 12, 1.5) + 'M7.5 10v6M12 10v6M16.5 10v6',
  // A laptop.
  macos: 'M5 15.5V7a1.5 1.5 0 0 1 1.5-1.5h11A1.5 1.5 0 0 1 19 7v8.5M2.5 15.5h19l-.8 2.4a1.5 1.5 0 0 1-1.4 1.1H4.7a1.5 1.5 0 0 1-1.4-1.1z',
  // A phone.
  android: rect(7, 2.5, 10, 19, 2.5) + 'M11 18.5h2',
  // A tablet in landscape: the browser on the wall.
  browser: rect(2.5, 5, 19, 14, 2.5) + 'M6 8.5h10.5v7H6z' + dot(19, 12),
};

// The feature groups and cards.
const FEATURES = {
  see: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z' + c(12, 12, 3),
  automate: c(6, 6, 2.5) + 'M8.5 6H14a3 3 0 0 1 3 3v6M14.5 12.5 17 15l2.5-2.5' + rect(12, 15, 10, 6, 1.5) + 'M6 8.5V18h4',
  remember: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  together: c(9, 8, 3.5) + 'M2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M18 13.5a6 6 0 0 1 4 5.5',
  connect: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  homes: 'M9 11.5l6-5 6 5V20H9zM13.5 20v-3.5h3V20M3 12.5l4-3.5 2.5 2.2M4 11.6V20h5',
  remote: rect(3, 8, 9, 13, 2) + dot(7.5, 17.5) + 'M14.5 6.5a5 5 0 0 1 3 3M15 2.5a9 9 0 0 1 6.5 6.5',
  trust: c(12, 12, 9) + 'M8 12.3l2.8 2.8L16.2 9.6',
  build: 'M8 7.5 3.5 12 8 16.5M16 7.5l4.5 4.5-4.5 4.5M13.5 5l-3 14',
  offline: 'M6.5 18H17a3.5 3.5 0 0 0 .3-7 5.5 5.5 0 0 0-10.6 1.2A3 3 0 0 0 6.5 18zM3 3l18 18',
  backup: 'M4.5 6c0-1.7 3.4-3 7.5-3s7.5 1.3 7.5 3-3.4 3-7.5 3-7.5-1.3-7.5-3zM4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z' + c(12, 10.5, 1.8) + 'M12 12.3v3.2',
  restart: 'M19.5 12a7.5 7.5 0 1 1-1.8-4.8M17.7 2.8v4.4h-4.4',
  // The family's day: a calendar page with three days marked.
  family: rect(3, 5, 18, 16, 2) + 'M3 10h18M8 3v4M16 3v4' + dot(8, 14) + dot(12, 14) + dot(16, 14) + dot(8, 17.5),
  // Energy: a bolt.
  energy: 'M13.5 2.5 5 13.5h6.5l-1 8 8.5-11h-6.5z',
  // A lock with two rings in its shackle: two kinds of protection at once.
  lock: rect(4.5, 10.5, 15, 10.5, 2) + 'M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3M10 7.5a2 2 0 0 1 4 0v3' + c(12, 15.5, 1.5),
  chip: rect(6, 6, 12, 12, 2) + rect(9.5, 9.5, 5, 5, 0.8) + 'M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3',
  language:
    'M3 5.5A1.5 1.5 0 0 1 4.5 4h8A1.5 1.5 0 0 1 14 5.5v5a1.5 1.5 0 0 1-1.5 1.5H8l-3 2.5V12h-.5A1.5 1.5 0 0 1 3 10.5zM16.5 8h3A1.5 1.5 0 0 1 21 9.5v5a1.5 1.5 0 0 1-1.5 1.5H19v2.5L16 16h-4.5a1.5 1.5 0 0 1-1.5-1.5V14',
};

export const NET_ICONS = Object.keys(NETWORKS);
export const PLATFORM_ICONS = Object.keys(PLATFORMS);
export const FEATURE_ICONS = Object.keys(FEATURES);

const glyph = (set, kind, id, { label = '', className = '' } = {}) => {
  const d = set[id];
  if (!d) throw new Error(`No ${kind} icon "${id}": they are ${Object.keys(set).join(', ')}`);
  return html`<svg class="icon art-icon art-${kind}-${id}${className ? ` ${className}` : ''}" viewBox="0 0 24 24" width="24" height="24"${naming(label)}><path d="${raw(d)}"/></svg>`;
};

export const netIcon = (id, options) => glyph(NETWORKS, 'net', id, options);
export const platformIcon = (os, options) => glyph(PLATFORMS, 'platform', os, options);
export const featureIcon = (name, options) => glyph(FEATURES, 'feature', name, options);
// A kind of device, as people know it (DEVICE): a lamp, a lock, a blind.
export const deviceIcon = (name, options) => glyph(DEVICE, 'device', name, options);
