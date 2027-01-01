// The demo the site leads to. site.json names the public one (demo.url) and
// says whether it is open (demo.status). HOMESM_WEBSITE_DEMO names another
// that is open, for the staging site or to try the site with a demo on this
// machine: the site is then built with that demo open, and the response
// policy lets the browser ask that one in place of the public one.

import { join } from 'node:path';
import { readJson, root } from './files.mjs';

const originOf = (address) => {
  if (!/^(https:\/\/[a-z0-9.-]+|http:\/\/127\.0\.0\.1:\d{1,5})\/?$/.test(address)) throw new Error(`HOMESM_WEBSITE_DEMO is "${address}": the address of a demo is https://<host>, or http://127.0.0.1:<port> on this machine`);
  return new URL(address).origin;
};

// The switches of site.json that change with it, as build's settings.
export const demoSettings = (env) => (env.HOMESM_WEBSITE_DEMO ? { demo: { status: 'available', url: originOf(env.HOMESM_WEBSITE_DEMO) } } : {});

// The headers of headers.json, with that demo in the response policy.
export const headersFor = (headers, env) => {
  if (!env.HOMESM_WEBSITE_DEMO) return headers;
  const open = new URL(readJson(join(root, 'site', 'data', 'site.json')).demo.url).origin;
  const name = 'Content-Security-Policy';
  return { ...headers, [name]: headers[name].replace(`connect-src ${open};`, `connect-src ${originOf(env.HOMESM_WEBSITE_DEMO)};`) };
};
