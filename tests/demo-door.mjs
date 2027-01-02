#!/usr/bin/env node
// A stand-in for the door of a demo, for the browser's check and to try the
// launch area by hand. It answers the two addresses a website asks, as the
// contract has them (the homesm repository, docs/contracts/api.md, "The
// door"): a challenge, and this week's password for its work.
//
//   node tests/demo-door.mjs <port> [password|open|busy|silent] [site origin]
//
//   password  answers the password (unless given)
//   open      a demo without a password
//   busy      too many questions: wait 30 seconds
//   silent    the demo is being made: 503 to everything

import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DOOR = '/api/v1/demo/door';
export const PASSWORD = 'maple-lantern-27';

// Gives answer({ method, path, origin, body }), which says { status,
// headers, body }. `stale` is how many solved challenges it takes for too
// old before one is good.
export function door({ mode = 'password', site, zeroBits = 17, numbers = 8, word = PASSWORD, stale = 0 }) {
  const given = new Set();
  const refuse = (status, code, more = {}) => [status, { error: { code, message: code, ...more } }];
  const say = ({ method, path, origin, body }) => {
    if (mode === 'silent') return refuse(503, 'service_unavailable', { retry_after_s: 2 });
    if (path === DOOR && method === 'GET') {
      const challenge = randomBytes(48).toString('base64url');
      given.add(challenge);
      return [200, { open: false, password: mode !== 'open', challenge, zero_bits: zeroBits, numbers, valid_s: 300 }];
    }
    if (path !== `${DOOR}/password` || method !== 'POST') return refuse(403, 'demo_door');
    if (origin !== site) return refuse(403, 'demo_site');
    if (mode === 'open') return refuse(409, 'no_password');
    const work = JSON.parse(body);
    const good =
      given.delete(work.challenge) &&
      work.numbers.length === numbers &&
      work.numbers.every((n, i) => (i === 0 || n > work.numbers[i - 1]) && createHash('sha256').update(work.challenge + n.toString(16).padStart(8, '0')).digest().readUInt32BE() >>> (32 - zeroBits) === 0);
    if (!good || stale-- > 0) return refuse(403, 'demo_door');
    if (mode === 'busy') return refuse(429, 'too_many_attempts', { retry_after_s: 30 });
    return [200, { password: word, until: '2027-01-04T00:00:00.000Z' }];
  };
  return (request) => {
    const cross = request.origin === site ? { 'Access-Control-Allow-Origin': site, Vary: 'Origin' } : {};
    if (request.method === 'OPTIONS') return { status: 204, headers: { ...cross, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '600' }, body: '' };
    const [status, body] = say(request);
    return { status, headers: { ...cross, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) };
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [port, mode = 'password', site = 'http://127.0.0.1:18270'] = process.argv.slice(2);
  const answer = door({ mode, site });
  createServer((request, response) => {
    let body = '';
    request.on('data', (piece) => (body += piece));
    request.on('end', () => {
      const { status, headers, body: said } = answer({ method: request.method, path: request.url, origin: request.headers.origin, body });
      response.writeHead(status, headers).end(said);
    });
  }).listen(Number(port), '127.0.0.1', () => console.log(`A demo's door, ${mode}, at http://127.0.0.1:${port}, for ${site}`));
}
