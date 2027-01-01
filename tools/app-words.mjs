// The labels of the app that the site quotes, and the names in the demo's
// story, in every language of the site that the app speaks as well:
//
//   node tools/app-words.mjs <homesm checkout>
//
// site/data/app-words.json lists the labels (keys: the English label, with
// its place in brackets where the app has two of one name, and the key of its
// text in the app); this reads the app's own files
// (ui/src/text/locales/<tag>.json) and writes the words. It lists the names of
// the demo's story as well (names), whose words are in demo/texts/<tag>.json.
// A page puts a word in with appWord() (site/components/parts.mjs); the other
// labels stand in the texts of site/i18n, and a translator takes them from
// that list. This names each word that changed, since a text may hold it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const [app] = process.argv.slice(2);
const folder = app && join(app, 'ui', 'src', 'text');
if (!folder || !existsSync(join(folder, 'locales'))) {
  console.error('usage: node tools/app-words.mjs <homesm checkout>');
  process.exit(2);
}

const file = join(root, 'site', 'data', 'app-words.json');
const data = read(file);
const english = readFileSync(join(folder, 'en.ts'), 'utf8');
const problems = [];
for (const [label, key] of Object.entries(data.keys)) {
  const said = new RegExp(`^\\s*'${key.replaceAll('.', '\\.')}':\\s*(['"])(.*?)\\1`, 'm').exec(english)?.[2];
  if (said !== label.replace(/ \(.*\)$/, '')) problems.push(`${key} is ${said === undefined ? 'not in the app' : `"${said}" in the app`}, not "${label}"`);
}
const words = {};
for (const { tag } of read(join(root, 'site', 'i18n', 'locales.json'))) {
  const texts = join(folder, 'locales', `${tag}.json`);
  if (!existsSync(texts)) continue;
  const its = read(texts);
  const told = read(join(app, 'demo', 'texts', `${tag}.json`)).texts;
  words[tag] = {};
  for (const [label, word] of [...Object.entries(data.keys).map(([label, key]) => [label, its[key]]), ...data.names.map((name) => [name, told[name]])]) {
    if (typeof word !== 'string') { problems.push(`${tag} has no word for "${label}"`); continue; }
    words[tag][label] = word;
    const before = data.words?.[tag]?.[label];
    if (before && before !== word) console.log(`${tag}: ${label} was "${before}" and is "${word}": the texts of site/i18n/${tag} may name it`);
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
writeFileSync(file, `${JSON.stringify({ ...data, words }, null, 2)}\n`);
console.log(`${Object.keys(data.keys).length} labels and ${data.names.length} names in ${Object.keys(words).length} languages`);
