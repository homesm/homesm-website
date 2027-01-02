// What the site keeps that no page uses: an icon of ICONS, a text of
// common.json. The check builds the site in the states that change what a
// page shows (a public release, the demo open, the source public, with
// several languages live), and every icon and every shared text must be used
// in one of them; one that is not is code or a text to translate for nothing.

import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ICONS } from '../../site/components/icon.mjs';
import { root } from '../build.mjs';
import { fail, step, proves, readJsonFile } from './common.mjs';
import { flatTexts } from './languages.mjs';

// The states a build aside is made in, beside those of the other steps
// (as built, with the pseudo-languages, with index open, with every language
// live): each switch of site.json that changes which texts and icons a page
// shows, on and off; and every integration of integrations.json shown, as
// each will be once it is public.
export const STATES = [
  { release: { published: true }, demo: { status: 'available' }, source: { public: true } },
  { release: { published: false }, demo: { status: 'available' } },
  { release: { published: true }, demo: { status: 'soon' } },
  { release: { published: false }, demo: { status: 'soon' } },
];

// The icons no page of the builds shows (each icon is drawn with the class
// icon-<name>), and the texts of `namespace` no page of them reads.
export const unusedProblems = ({ pages, read, english, icons = ICONS, namespace = 'common' }) => {
  const drawn = new Set();
  for (const html of pages) for (const m of html.matchAll(/\bicon-([a-z0-9-]+)\b/g)) drawn.add(m[1]);
  return [
    ...icons.filter((name) => !drawn.has(name)).map((name) => `site/components/icon.mjs: the icon ${name} is on no page`),
    ...[...english.keys()].filter((key) => key.startsWith(`${namespace}.`) && !read.has(key)).map((key) => `site/i18n/en/${namespace}.json: "${key.slice(namespace.length + 1)}" is read by no page in any state the check builds`),
  ];
};

export const used = step(`used: every icon of icon.mjs is drawn and every text of common.json is read, in the builds of the check, ${STATES.length} more states of site.json's switches and one with every integration shown`, ({ site, read, built, builtWith, scratch }) => {
  STATES.forEach((settings, i) => builtWith(`state-${i}`, { settings, pseudo: true }));
  const data = join(scratch, 'data-all-public');
  cpSync(join(root, 'site', 'data'), data, { recursive: true });
  writeFileSync(join(data, 'integrations.json'), JSON.stringify(readJsonFile(join(data, 'integrations.json')).map((row) => ({ ...row, public: true }))));
  builtWith('all-public', { data });
  const pages = [site, ...built].flatMap((one) => [...one.pages.values()]);
  const english = flatTexts(join(root, 'site', 'i18n', 'en'));
  for (const problem of unusedProblems({ pages, read, english })) fail(problem);
  const all = new Set(english.keys());
  const cases = proves(
    (input) => unusedProblems({ english, ...input }),
    'what no page uses',
    [
      [{ pages: ['<svg class="icon icon-home"></svg>'], read: all, icons: ['home', 'globe'] }, 'the icon globe is on no page'],
      [{ pages: [], read: new Set([...all].filter((key) => key !== 'common.nav.close')), icons: [] }, '"nav.close" is read by no page'],
    ],
    [[{ pages: ['<svg class="icon icon-home icon-directional"></svg>'], read: all, icons: ['home'] }, 'an icon drawn and every text read']],
  );
  const commons = [...english.keys()].filter((key) => key.startsWith('common.')).length;
  return `${ICONS.length} icons, ${commons} texts of common.json, ${built.length} builds aside; ${cases} test cases`;
});
