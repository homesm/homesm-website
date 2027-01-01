// node --test tests/publish.test.mjs: the uploads of tools/publish.mjs, held
// against what the AWS command line does with them (its filters: the last one
// that fits a path decides).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { plan } from '../tools/publish.mjs';

const { cache: rules } = JSON.parse(readFileSync(new URL('../headers.json', import.meta.url), 'utf8'));
const files = ['404.html', 'assets/pictures/a.webp', 'assets/site.1a2b.css', 'de/index.html', 'index.html', 'robots.txt', 'signed-in/assets/page.3c4d.js', 'signed-in/index.html', 'sitemap.xml'];
const given = { files, rules, site: 'dist', bucket: 'the-bucket', distribution: 'E1' };

/** What a command's filters leave of the files. */
function taken(command) {
  const fits = (pattern, file) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`).test(file);
  return files.filter((file) => {
    let in_ = true;
    command.forEach((word, i) => {
      if ((word === '--include' || word === '--exclude') && fits(command[i + 1], file)) in_ = word === '--include';
    });
    return in_;
  });
}
const after = (command, word) => command[command.indexOf(word) + 1];

test('every file goes up once, with its type and its cache rule, the assets before the pages', () => {
  const copies = plan(given).filter((c) => c[1] === 'cp');
  const order = copies.flatMap(taken);
  assert.deepEqual([...order].sort(), files.filter((f) => f !== 'robots.txt'));
  assert.ok(order.findLastIndex((f) => f.includes('assets/')) < order.findIndex((f) => !f.includes('assets/')));
  for (const copy of copies) {
    for (const file of taken(copy)) {
      const rule = rules.find((r) => `/${file}`.startsWith(r.prefix));
      assert.equal(after(copy, '--cache-control'), rule['Cache-Control'], file);
      if (file.endsWith('.html')) assert.equal(after(copy, '--content-type'), 'text/html; charset=utf-8');
    }
  }
});

test('old pages go, old assets and robots.txt stay, and the CDN is asked last', () => {
  const commands = plan(given);
  const sync = commands.at(-2);
  assert.equal(sync[1], 'sync');
  assert.ok(sync.includes('--delete'));
  assert.deepEqual(taken(sync).filter((f) => f.includes('assets/') || f === 'robots.txt'), []);
  assert.ok(taken(sync).includes('de/index.html'));
  assert.deepEqual(commands.at(-1).slice(0, 4), ['cloudfront', 'create-invalidation', '--distribution-id', 'E1']);
});

test('a build that is not whole, an unknown ending and a rule out of shape are refused before anything is uploaded', () => {
  assert.throws(() => plan({ ...given, files: ['a.html'] }), /no index\.html/);
  assert.throws(() => plan({ ...given, files: [...files, 'a.exe'] }), /not known: a\.exe/);
  assert.throws(() => plan({ ...given, rules: rules.slice(0, 2) }), /last cache rule/);
  assert.throws(() => plan({ ...given, rules: [{ prefix: 'assets*', 'Cache-Control': 'x' }, rules.at(-1)] }), /cannot be followed/);
});
