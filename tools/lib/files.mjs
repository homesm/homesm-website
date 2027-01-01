// Small helpers on files that every part of the build uses.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const contentHash = (content) => createHash('sha256').update(content).digest('hex').slice(0, 10);
export const toPosix = (path) => path.split(sep).join('/');
export const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
        .sort()
    : [];
export const write = (file, content) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};
export const readText = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
export const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
};
export const squeeze = (s) => s.replace(/\s+/g, ' ').trim();
