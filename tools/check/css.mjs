// The style sheets: logical places only, and the contrast of the colours.

import { readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { root } from '../build.mjs';
import { fail, step, walk, proves } from './common.mjs';

// The declarations of a style sheet, each with the preludes of the blocks it
// stands in (selectors, @media, @keyframes name), outermost first, and the
// line it starts on. Comments are taken out first. A declaration stands
// before a ';' or a '}', and, in a nested rule, before the selector that
// follows it inside the same block.
export const declarationsOf = (css) => {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const lineAt = (at) => text.slice(0, at).split('\n').length;
  const out = [];
  const stack = [];
  let start = 0;
  const declaration = (end) => {
    const m = /^\s*(-?[a-z][a-z0-9-]*)\s*:\s*([\s\S]+?)\s*$/i.exec(text.slice(start, end));
    if (m && !m[1].startsWith('--')) out.push({ property: m[1].toLowerCase(), value: m[2].replace(/\s*!important$/i, ''), preludes: [...stack], line: lineAt(start + m[0].search(/\S/)) });
  };
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') {
      stack.push(text.slice(start, i).trim());
      start = i + 1;
    } else if (text[i] === ';' || text[i] === '}') {
      declaration(i);
      if (text[i] === '}') stack.pop();
      start = i + 1;
    }
  }
  declaration(text.length);
  return out;
};

// A value's parts at its top level: calc(a b) and var(--x, y) stay whole.
const partsOf = (value) => {
  const out = [];
  let depth = 0;
  let word = '';
  for (const c of value) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (/\s/.test(c) && depth === 0) {
      if (word) out.push(word);
      word = '';
    } else word += c;
  }
  if (word) out.push(word);
  return out;
};
const isZero = (value) => /^[-+]?0*\.?0*(?:[a-z]+|%)?$/i.test(value.trim()) && !/[1-9]/.test(value);
const classesOf = (preludes) => new Set([...preludes.join(' ').matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]));
// The shorthands of four sides (top, right, bottom, left) that place
// something on the line's start or end when the second and the fourth differ.
const SIDES = ['margin', 'padding', 'inset', 'scroll-margin', 'scroll-padding', 'border-width', 'border-style', 'border-color'];
// The corners of border-radius (top-left, top-right, bottom-right, bottom-left)
// from its one to four values; physical unless each side's two match.
const cornersOf = (parts) => [parts[0], parts[1] ?? parts[0], parts[2] ?? parts[0], parts[3] ?? parts[1] ?? parts[0]];
// A move along the line: translateX(), translate() and translate3d() with an
// x that is not 0, and the translate property whose first value is not 0.
const movesAlongLine = (property, value) =>
  (property === 'translate' && !/^none$/i.test(value) && !isZero(partsOf(value)[0] ?? '0')) ||
  [...value.matchAll(/\btranslate(X|3d)?\(\s*([^,)]+)/gi)].some((m) => !isZero(m[2]));

// Physical properties and values in the style sheet's parts: a page in a
// right-to-left language mirrors by itself only when every place is written
// as a logical one (margin-inline-start, inset-inline-end, text-align: start).
// No left or right in a property or a value (float and clear included); no
// shorthand of four sides whose end and start differ (margin: 0 2rem 0 0),
// no border-radius whose corners differ on a side; and no move along the
// line (translateX, translate: 2px 0) but in a :dir() rule, or in a rule
// that a :dir(rtl) rule of the same sheet mirrors (it names one of the
// rule's classes), or in @keyframes that only such rules run.
export const physicalProblems = (css, name) => {
  const found = [];
  const declarations = declarationsOf(css);
  const mirrored = new Set(declarations.filter((d) => d.preludes.join(' ').includes(':dir(rtl)')).flatMap((d) => [...classesOf(d.preludes)]));
  const isMirrored = (preludes) => preludes.join(' ').includes(':dir(') || [...classesOf(preludes)].some((c) => mirrored.has(c));
  // Which rules run each @keyframes.
  const runners = new Map();
  for (const d of declarations) {
    if (d.property !== 'animation' && d.property !== 'animation-name') continue;
    for (const word of partsOf(d.value.replace(/,/g, ' '))) runners.set(word, [...(runners.get(word) ?? []), d.preludes]);
  }
  for (const { property, value, preludes, line } of declarations) {
    const where = `${name}:${line}`;
    const parts = partsOf(value.toLowerCase());
    if (/(^|-)(left|right)(-|$)/.test(property)) found.push(`${where}: the physical property ${property}`);
    else if (/(^|[\s,(])(left|right)([\s,)]|$)/.test(value.toLowerCase())) found.push(`${where}: the physical value ${property}: ${value}`);
    else if (SIDES.includes(property) && parts.length === 4 && parts[1] !== parts[3]) found.push(`${where}: the physical value ${property}: ${value}, whose end and start differ`);
    else if (property === 'border-radius' && value.split('/').some((side) => {
      const [tl, tr, br, bl] = cornersOf(partsOf(side.trim()));
      return tl !== tr || br !== bl;
    })) found.push(`${where}: the physical value border-radius: ${value}, whose corners differ on a side`);
    else if (movesAlongLine(property, value)) {
      const keyframes = preludes.find((prelude) => /^@(-webkit-)?keyframes\s/i.test(prelude))?.split(/\s+/)[1];
      const ok = keyframes ? (runners.get(keyframes) ?? []).length > 0 && runners.get(keyframes).every(isMirrored) : isMirrored(preludes);
      if (!ok) found.push(`${where}: the move along the line ${property}: ${value}, which no :dir(rtl) rule mirrors`);
    }
  }
  return found;
};

// Nothing moves for ever: animation-iteration-count: infinite, or infinite
// in animation, only in the rule of the wall panel's clock (.wall-idle on
// the first page), which shows while nobody touches the panel.
export const FOR_EVER = ['wall-idle'];
export const motionProblems = (css, name) =>
  declarationsOf(css)
    .filter(({ property, value }) => (property === 'animation-iteration-count' || property === 'animation') && /\binfinite\b/i.test(value))
    .filter(({ preludes }) => ![...classesOf(preludes)].some((c) => FOR_EVER.includes(c)))
    .map(({ property, value, line }) => `${name}:${line}: ${property}: ${value} moves for ever; only the wall panel's clock (.${FOR_EVER.join(', .')}) does`);

// Contrast of the colours, light and dark, from the tokens as tokens.css
// writes them: --name: light-dark(#light, #dark).
export const TEXT_TOKENS = ['ink', 'ink-2', 'ink-3', 'accent-text', 'warm-text', 'info-text'];
export const TEXT_BACKGROUNDS = ['bg', 'surface', 'surface-2', 'sunken'];
export const contrastProblems = (css) => {
  const found = [];
  const tokens = [...css.matchAll(/--([a-z0-9-]+):\s*light-dark\(\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)/g)];
  const light = Object.fromEntries(tokens.map((m) => [m[1], m[2]]));
  const dark = Object.fromEntries(tokens.map((m) => [m[1], m[3]]));
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const pairs = [...TEXT_TOKENS.flatMap((fg) => TEXT_BACKGROUNDS.map((bg) => [fg, bg, 4.5])), ['accent-ink', 'accent', 4.5], ['line-strong', 'bg', 3]];
  let lowest = Infinity;
  for (const [name, theme] of [['light', light], ['dark', dark]]) {
    for (const [fg, bg, least] of pairs) {
      if (!theme[fg] || !theme[bg]) {
        found.push(`tokens.css: the ${name} colours lack --${fg} or --${bg}, each written as light-dark(#light, #dark)`);
        continue;
      }
      const r = ratio(theme[fg], theme[bg]);
      if (least === 4.5) lowest = Math.min(lowest, r);
      if (r < least) found.push(`tokens.css, ${name}: --${fg} on --${bg} is ${r.toFixed(2)}:1, under ${least}:1`);
    }
  }
  return { found, lowest };
};

// 8. The style sheet mirrors by itself.
export const physical = step('the style sheets\' parts: no physical property or value (left, right, four sides or corners unlike at the start and the end, a move along the line no :dir(rtl) rule mirrors), and nothing moves for ever but the wall panel\'s clock', () => {
  const cssDir = join(root, 'site', 'assets', 'css');
  const parts = walk(cssDir).filter((file) => file.endsWith('.css'));
  for (const file of parts) {
    const css = readFileSync(file, 'utf8');
    const where = relative(root, file).split(sep).join('/');
    for (const problem of [...physicalProblems(css, where), ...motionProblems(css, where)]) fail(problem);
  }
  const cases = proves(
    (css) => physicalProblems(css, 'test.css'),
    'a physical property',
    [
      ['.a { margin-left: 1rem; }', 'the physical property margin-left'],
      ['.a{padding-right:0}', 'the physical property padding-right'],
      ['.a { border-left: 1px solid; }', 'the physical property border-left'],
      ['.a { border-right-width: 1px }', 'the physical property border-right-width'],
      ['.a { border-top-left-radius: 4px }', 'the physical property border-top-left-radius'],
      ['.a { position: absolute; left: 0 }', 'the physical property left'],
      ['@media (min-width: 40rem) { .a { right: 1rem } }', 'the physical property right'],
      ['.a { text-align: left }', 'the physical value text-align: left'],
      ['.a { float: right; }', 'the physical value float: right'],
      ['.a { clear: left }', 'the physical value clear: left'],
      ['.a { background-position: right top }', 'the physical value background-position: right top'],
      ['.a { color: red; &:hover { margin-right: 2px } }', 'the physical property margin-right'],
      ['.a { transform-origin: left center }', 'the physical value transform-origin'],
      ['.a { float: left }', 'the physical value float: left'],
      ['.a { clear: right }', 'the physical value clear: right'],
      ['.home-note { margin: 0 2rem 0 0; }', 'the physical value margin: 0 2rem 0 0, whose end and start differ'],
      ['.a { padding: 1rem 0 1rem var(--space-4) }', 'the physical value padding'],
      ['.a { inset: 0 auto 0 0 }', 'the physical value inset: 0 auto 0 0'],
      ['.a { scroll-margin: 0 1rem 0 0 }', 'the physical value scroll-margin'],
      ['.a { border-width: 0 1px 0 0 }', 'the physical value border-width'],
      ['.a { border-radius: 4px 0 0 4px }', 'the physical value border-radius: 4px 0 0 4px, whose corners differ on a side'],
      ['.a { border-radius: 8px 0 }', 'the physical value border-radius: 8px 0'],
      ['.a { border-radius: 4px / 4px 0 }', 'the physical value border-radius'],
      ['.home-note { transform: translateX(1rem) }', 'the move along the line transform: translateX(1rem), which no :dir(rtl) rule mirrors'],
      ['.a { transform: rotate(2deg) translate(10px, 0) }', 'the move along the line transform'],
      ['.a { transform: translate3d(-1rem, 0, 0) }', 'the move along the line transform'],
      ['.a { translate: 2px 0 }', 'the move along the line translate: 2px 0'],
      ['.a { translate: -50% }', 'the move along the line translate: -50%'],
      [':dir(rtl) .b { translate: -2px 0 } .a { translate: 2px 0 }', 'the move along the line translate: 2px 0'],
      ['@keyframes slide { from { transform: translateX(-100%) } } .menu { animation: slide 1s }', 'the move along the line transform: translateX(-100%)'],
      ['@keyframes slide { from { transform: translateX(-100%) } }', 'the move along the line'],
    ],
    [
      ['/* left and right in a comment */ .align-right, .left { margin-inline-start: 1rem; inset-inline-end: 0; text-align: start; float: inline-start; border-start-end-radius: 4px; }', 'logical properties'],
      ['@media (min-width: 900px) { .a:hover { color: var(--ink); } } .b { --left-gap: 1rem; }', 'a media query, a pseudo-class and a custom property'],
      ['.a { margin: 0 auto; padding: 1rem 2rem 3rem; inset: 12% 0 auto; margin: 1rem var(--x) 0 var(--x) !important; scroll-padding: 0 1rem 0 1rem }', 'shorthands alike at the start and the end'],
      ['.a { border-radius: 4px; border-radius: 4px 4px 0 0; border-radius: 50% / 10% }', 'corners alike on each side'],
      ['.a { translate: 0 24px; transform: translateY(2px) translateX(0) translate(0, 4px); translate: none }', 'moves across the line'],
      ['.b:hover .b-arrow { translate: 2px 0 } :dir(rtl) .b:hover .b-arrow { translate: -2px 0 } .c:dir(rtl) { transform: translateX(1px) }', 'a move and its mirror'],
      ['.bar[data-seen] .bar-svg .shine { animation: shine 2s 1 both } @keyframes shine { to { transform: translateX(300%) } } :dir(rtl) .bar-svg { scale: -1 1 }', 'keyframes that only a mirrored drawing runs'],
    ],
  );
  const motion = proves(
    (css) => motionProblems(css, 'test.css'),
    'a motion for ever',
    [
      ['.a { animation: pulse 2s infinite }', 'animation: pulse 2s infinite moves for ever'],
      ['.a { animation-iteration-count: infinite }', 'animation-iteration-count: infinite moves for ever'],
      ['@media (prefers-reduced-motion: no-preference) { .wall .clock { animation: tick 1s linear infinite } }', 'moves for ever'],
    ],
    [['.wall-show:has([aria-selected="true"]) .wall-idle { animation: wall-idle 12s ease-in-out infinite } .a { animation: pulse 2s 3 } .b { animation-iteration-count: 1 !important }', 'the wall panel\'s clock, and motions that end']],
  );
  return `${parts.length} parts; ${cases + motion} test cases`;
});

// 12. Contrast of the colours, light and dark (WCAG 2: 4.5 for text, 3 for
// the border of a control).
export const contrast = step('contrast of the colours, light and dark: every text token on --bg, --surface, --surface-2 and --sunken, --accent-ink on --accent, --line-strong on --bg', () => {
  const css = readFileSync(join(root, 'site', 'assets', 'css', 'tokens.css'), 'utf8');
  const { found, lowest } = contrastProblems(css);
  for (const problem of found) fail(problem);
  const cases = proves(
    (text) => contrastProblems(text).found,
    'the contrast',
    [
      [css.replace(/--ink-3:\s*light-dark\([^)]*\)/, '--ink-3: light-dark(#9aa59f, #8c9b93)'), 'tokens.css, light: --ink-3 on --bg'],
      [css.replace(/--info-text:\s*light-dark\([^)]*\)/, '--info-text: light-dark(#1d55ad, #1d55ad)'), 'tokens.css, dark: --info-text on --sunken'],
      [css.replace(/--accent-ink:\s*light-dark\([^)]*\)/, '--accent-ink: light-dark(#4cc38a, #04140b)'), 'tokens.css, light: --accent-ink on --accent'],
      [css.replace(/--line-strong:\s*light-dark\([^)]*\)/, '--line-strong: light-dark(#c3cec8, #32403a)'), 'tokens.css, light: --line-strong on --bg'],
      [css.replace(/--sunken:\s*light-dark\([^)]*\)/, '--sunken: #e9efec'), 'lack --ink or --sunken'],
    ],
  );
  return `lowest for text ${lowest.toFixed(2)}:1; ${cases} test cases`;
});
