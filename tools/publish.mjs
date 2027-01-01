#!/usr/bin/env node
// Uploads the built site to the environment's host and has the CDN fetch it
// again: the last step of .github/workflows/deploy.yml.
//
//   node tools/publish.mjs --site <dist> --headers <headers.json> --bucket <name> --distribution <id> [--dry-run]
//
// It does what homesm-infra's tools/deploy/website.sh does from a PC:
//
//   1. Each file goes up with the Cache-Control that headers.json gives its
//      path and with the content type of its ending: the files under the
//      prefixes of the rules before "/" (the assets) first, the pages after
//      them, so that no page names a file that is not there yet.
//   2. Pages that are no longer in the build are removed. A file of an assets
//      folder stays: a page that is still held in a cache names it.
//   3. The CDN is asked to fetch every path again.
//
// robots.txt is left out: the bucket keeps its own, with the same text. A
// file whose ending is not known stops the run before anything is uploaded.
//
// It uses Node's built-ins and the AWS command line, with the sign-in it finds
// in its environment. docs/deploy.md
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const TYPES = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json',
  map: 'application/json',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  webmanifest: 'application/manifest+json',
};
const OWN = 'robots.txt';

/** Every file under a folder, as the paths the host serves, without the leading slash. */
export const filesOf = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();

/** The commands of the AWS command line, in their order. */
export function plan({ files, rules, site, bucket, distribution }) {
  if (!files.includes('index.html')) throw new Error('the build has no index.html');
  if (!Array.isArray(rules) || rules.at(-1)?.prefix !== '/') throw new Error('the last cache rule of headers.json is not the one for "/"');
  for (const { prefix, 'Cache-Control': cache } of rules) {
    if (!/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(prefix ?? '') || !cache) throw new Error(`headers.json has a cache rule that cannot be followed: ${JSON.stringify(prefix)}`);
  }
  const endingOf = (file) => /\.([a-z0-9]+)$/.exec(file)?.[1];
  const unknown = files.filter((file) => !TYPES[endingOf(file)]);
  if (unknown.length > 0) throw new Error(`the content type of these files is not known: ${unknown.slice(0, 5).join(', ')}`);

  const target = `s3://${bucket}/`;
  const assets = rules.slice(0, -1).map((rule) => rule.prefix.slice(1));
  const commands = rules.flatMap((rule, i) => {
    const under = rule.prefix.slice(1);
    const before = assets.slice(0, i);
    const endings = new Set(files.filter((f) => f !== OWN && f.startsWith(under) && !before.some((b) => f.startsWith(b))).map(endingOf));
    return [...endings].sort().map((ending) => [
      's3', 'cp', site, target, '--recursive', '--exclude', '*', '--include', `${under}*.${ending}`,
      ...before.flatMap((b) => ['--exclude', `${b}*`]), '--exclude', OWN,
      '--content-type', TYPES[ending], '--cache-control', rule['Cache-Control'], '--only-show-errors',
    ]);
  });
  // Every file of the build is up by now and has its size, so this only removes.
  commands.push(['s3', 'sync', site, target, '--delete', '--size-only', ...assets.flatMap((a) => ['--exclude', `${a}*`]), '--exclude', OWN, '--only-show-errors']);
  commands.push(['cloudfront', 'create-invalidation', '--distribution-id', distribution, '--paths', '/*', '--query', 'Invalidation.Id', '--output', 'text']);
  return commands;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({
      options: { site: { type: 'string' }, headers: { type: 'string' }, bucket: { type: 'string' }, distribution: { type: 'string' }, 'dry-run': { type: 'boolean' } },
    });
    for (const name of ['site', 'headers', 'bucket', 'distribution']) if (!values[name]) throw new Error(`--${name} is missing`);
    const files = filesOf(values.site);
    const commands = plan({ ...values, files, rules: JSON.parse(readFileSync(values.headers, 'utf8')).cache });
    console.log(`${files.length} files, ${commands.length} commands`);
    for (const command of commands) {
      if (values['dry-run']) console.log(`would run: aws ${command.join(' ')}`);
      else execFileSync('aws', command, { stdio: 'inherit' });
    }
  } catch (error) {
    console.error(`publish.mjs: ${error.message}`);
    process.exit(1);
  }
}
