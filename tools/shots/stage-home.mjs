// A story for the pictures of the home screen: the demo's own family and home,
// with a home screen that shows what one can look like.
//
//   node tools/shots/stage-home.mjs --demo <homesm>/demo --out <a new folder> [--scene day|evening]
//
// It copies the demo's story and changes what the home screen holds: a picture
// behind it, a map, a picture with the garden's controls on it, looks of the
// people's own, and photos for the wall panels. HomeSM then makes the home from
// that folder (`homesm core --demo --demo-story <the new folder>`). Nothing in
// HomeSM's own repository changes. README.md says how the pictures are taken.

import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const fail = (text) => {
  console.error(`stage-home.mjs: ${text}`);
  process.exit(1);
};

const args = { scene: 'day' };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) {
  if (!['--demo', '--out', '--scene'].includes(argv[i]) || argv[i + 1] === undefined) {
    fail('usage: node tools/shots/stage-home.mjs --demo <homesm>/demo --out <a new folder> [--scene day|evening]');
  }
  args[argv[i].slice(2)] = argv[i + 1];
}
if (!args.demo || !args.out) fail('--demo and --out are both needed');
if (!['day', 'evening'].includes(args.scene)) fail('--scene must be day or evening');
const out = resolve(args.out);
if ((await readdir(out).catch(() => [])).length) fail(`${out} holds files already: give a new folder`);

await mkdir(out, { recursive: true });
await cp(resolve(args.demo), out, { recursive: true });
await cp(join(here, 'home'), join(out, 'pictures', 'home'), { recursive: true });

const file = join(out, 'screens.json');
const moments = JSON.parse(await readFile(file, 'utf8'));

// The last screen the family saved for the whole house, and Eva's own.
const asked = (path) => {
  const found = moments.filter((m) => !m.home).flatMap((m) => m.do.filter((d) => d.path === path).map((d) => d.body));
  if (!found.length) fail(`the demo's story has no ${path} any more: see what it is now and change this script`);
  return structuredClone(found.at(-1));
};
const house = asked('/system/screen');

// The cards, by what the story's own screen already shows.
const named = (type, device) => {
  const card = house.favourites.find((c) => c.type === type && (!device || c.device === device));
  if (!card) fail(`the demo's home screen has no card ${type} ${device ?? ''} any more`);
  return card;
};
const first = [
  named('plan'),
  { id: 'c_shotmap', type: 'map', size: 'large', name: 'Where everyone is' },
  named('device', 'sim:living_thermostat'),
  named('device', 'sim:living_ceiling'),
  named('camera', 'sim:garden_camera'),
  named('camera', 'sim:front_camera'),
  named('gauge', 'sim:home_battery'),
  named('forecast', 'sim:weather'),
  named('media', 'sim:living_speaker'),
  named('gauge', 'sim:car'),
];
house.favourites = [...first, ...house.favourites.filter((c) => !first.includes(c))];

// The garden, seen from its camera, with its controls where they are.
const garden = {
  id: 'c_shotgarden',
  type: 'picture',
  size: 'full',
  options: {
    picture: '{shot_garden.picture}',
    items: [
      { x: 31, y: 34, device: 'sim:awning', part: 'main' },
      { x: 42, y: 49, device: 'sim:terrace_lamp', part: 'main' },
      { x: 23, y: 53, device: 'sim:living_ceiling', part: 'main', name: 'Living room' },
      { x: 33, y: 17, device: 'sim:kids_lamp', part: 'main' },
      { x: 12, y: 67, device: 'sim:terrace_speaker', part: 'main' },
      { x: 72, y: 82, device: 'sim:irrigation', part: 'main', name: 'Watering' },
      { x: 88, y: 12, device: 'sim:garden_climate', part: 'main', capability: 'temperature_measurement', value: 'temperature', name: 'Outside' },
      { x: 92, y: 88, name: 'Evening', icon: 'moon', tap: { action: 'run', scene: 'evening' } },
    ],
  },
};
// A screen is at most 64 KiB, and the story's own is close to it: the page for
// guests shows only while there are any, and there are none.
// By day the picture shows almost as it is; after sunset more of the dark page covers it.
const background = { picture: '{shot_lake.picture}', dim: args.scene === 'day' ? 15 : 35 };
for (const layer of [house, ...Object.values(house.screens ?? {})]) {
  layer.background = background;
  layer.pages = layer.pages?.filter((p) => p.id !== 'guests');
  const page = (id) => layer.pages?.find((p) => p.id === id);
  if (page('garden')) page('garden').add = [garden, ...page('garden').add];
  if (page('evening')) page('evening').background = { picture: '{shot_stove.picture}', dim: 25 };
}
if (!house.pages.some((p) => p.id === 'garden')) fail('the demo has no page "garden" any more');
const phone = house.screens.phone;
phone.badges = ['people', 'alerts'];
const takes = (type, device) => phone.favourites.find((c) => c.type === type && (!device || c.device === device));
const top = [takes('camera'), takes('device', 'sim:living_ceiling'), takes('device', 'sim:front_door_lock'), takes('media'), takes('forecast')].filter(Boolean);
phone.favourites = [...top, ...phone.favourites.filter((c) => !top.includes(c))];

const panel = house.screens.panel;
const hangs = (type, device) => panel.favourites.find((c) => c.type === type && (!device || c.device === device));
panel.favourites = [
  hangs('clock'),
  hangs('forecast'),
  hangs('device', 'sim:kitchen_lamp'),
  { ...named('plan'), id: 'c_shotplan' },
  hangs('agenda'),
  hangs('device', 'sim:living_ceiling'),
  hangs('button'),
  hangs('media'),
  hangs('today'),
].filter(Boolean);

const picture = (name, keep) => ({ method: 'POST', path: '/screen/pictures', file: `pictures/home/${name}.webp`, keep });
const photo = (path) => ({ method: 'POST', path: '/panels/photos', file: `pictures/${path}` });
moments.push({
  at: '-2d 20:10',
  do: [
    picture('lake-sunset', 'shot_lake'),
    picture('cabin-stove', 'shot_stove'),
    { ...picture('', 'shot_drawing'), file: 'pictures/chat/dinosaur_drawing.webp' },
    picture(`garden-${args.scene}`, 'shot_garden'),
    { method: 'PUT', path: '/system/screen', body: house },
    photo('home/cabin-boat.webp'),
    { as: 'mia', method: 'PUT', path: '/people/{mia}/screen', body: { format: 2, look: { theme: 'violet' }, background: { picture: '{shot_drawing.picture}', dim: 20 } } },
  ],
});
await writeFile(file, `${JSON.stringify(moments, null, 2)}\n`);
console.log(`${out}: the demo's story with the pictures' home screen (${args.scene})`);
