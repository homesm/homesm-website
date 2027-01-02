// The site's own drawings, as code: every picture of the site that is not a
// screenshot is an inline SVG made here. Each function returns an html
// result; their classes and colours are in site/assets/css/art.css,
// their words under "art" in site/i18n/<tag>/common.json.
//
//   import { board, memoryBar, netIcon } from '../components/art/index.mjs';
//
//   board(ctx, id, { label, className })  a board of boards.json by its "illustration" id
//   signalGraph(ctx, { className })   the hero's background
//   memoryBar(ctx, { n })        the 512 MB bar, drawn to scale, with its legend
//   memoryCompare(ctx)           HomeSM's total beside 2 GB, on one scale
//   homesDiagram(ctx)            one app, two homes, a building, three networks
//   architectureDiagram(ctx)     the core, its clients, its modules
//   netIcon(id, { label })       a network of networks.json
//   platformIcon(os, { label })  a platform of platforms.json, by os
//   featureIcon(name, { label }) a feature group or card
//   deviceIcon(name, { label })  a kind of device: lamp, plug, motion, lock, thermostat, blind, camera, speaker

export { board, BOARDS } from './boards.mjs';
export { signalGraph, SIGNAL_DEVICES } from './signal.mjs';
export { memoryBar, memoryCompare } from './memory.mjs';
export { homesDiagram, architectureDiagram } from './diagrams.mjs';
export { netIcon, platformIcon, featureIcon, deviceIcon, NET_ICONS, PLATFORM_ICONS, FEATURE_ICONS } from './icons.mjs';
