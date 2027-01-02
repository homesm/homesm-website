# Deploying the site

The site is first published from the PC that makes the platform's first
deployment, by a script of the `homesm-infra` repository, run there. After
that a job on GitHub does it by itself ([below](#the-deploy-on-github)).

```sh
sh tools/deploy/website.sh
```

`--dry-run` says what it would do and changes nothing. It publishes what git
holds: the commit at the head of this repository, with the documents of the
commit at the head of the `homesm` tree beside `homesm-infra`, never a file
that git does not hold. It does three things:

1. **Build and check.** In Docker, with Node.js 24 and `HOMESM_DOCS` set to
   the `docs` folder of that `homesm` commit, it runs the steps of
   `sh tools/check.sh`: `npm ci --ignore-scripts` (the repository's
   `.npmrc` says `ignore-scripts=true` as well, so no package's install script
   runs, whoever forgets the flag), `node tools/build.mjs` and
   `node tools/check.mjs`. `HOMESM_DOCS` must be set: without it, and without
   a `homesm` tree beside this one, the build renders the public stand-in
   `tests/fixture/docs` and says so. When the check fails,
   nothing is uploaded and the site stays as it was. The check reads the
   version of HomeSM from that commit's `Cargo.toml`, beside the `docs`
   folder, so the site is not published while that version has no release
   notes.
2. **Upload.** It copies `dist/` to the `www` bucket, the files
   under `assets/` and `signed-in/assets/` before the pages, each with the
   `Cache-Control` that `headers.json` gives its path and the content type of
   its ending; a file whose ending the script does not know stops the run
   before anything is uploaded. The style sheets are such files: the shared
   one, `assets/site.<hash>.css`, and the sheet of each page that has one,
   `assets/<page>.<hash>.css`, both ordinary hashed files under `assets/`.
   It removes the pages that are no longer in `dist/`. It removes no file
   under one of the two assets folders: a page still held in a cache names
   its style sheets by their old hashes, and would show without styles if
   such a file were gone, so such a file may go only once the pages' cache
   time has passed since the upload that replaced it.
   It leaves `robots.txt` alone: the bucket keeps one of its own, with the
   same text.
3. **Refresh the CDN.** It asks the CDN, in one invalidation, to fetch every
   path again (`/*`).

It reaches the cloud with the AWS sign-in made on that PC, and stops before
it changes anything when that sign-in is not the account the values name. This
repository holds no key and no cloud code. Where the website comes in the
whole deployment, and the smoke test that follows each upload, is in
`homesm-infra`'s `docs/deploy-from-pc.md`, step 13.

## The workflows on GitHub

### The check

`.github/workflows/check.yml` runs `sh tools/check.sh` on every pull request
and every push to `main`: Node.js 24 from `actions/setup-node`, the
repository from `actions/checkout`, both pinned to a full commit (Dependabot
proposes their updates), `permissions: contents: read`, no secret, the
public stand-in of the documents and the copies of the catalogue and the
release (`HOMESM_WEBSITE_OFFLINE=1`). It checks a contributor's change; it
publishes nothing, and the checks in a browser are not part of it.

### The deploy on GitHub

`.github/workflows/deploy.yml` does the same three steps without a PC. It
runs

- after every merge to `main` whose check has passed,
- once a day, because the documents of `homesm` change without a merge here,
- for every release of HomeSM: `.github/workflows/new-release.yml` compares
  the list of stable releases with the Download page twice an hour, and starts
  `deploy` when the page does not link to the newest release's files,
- and by hand, with "Run workflow".

So a release is on the site about half an hour after it is out, with its
version, date, files, sizes, checksums and links, and nobody edits a page for
it. No key leads from one repository to the other: the site looks, the release
does not push.

It always publishes the tip of `main`, after the full check on the real
documents, so a run that ends late brings nothing older back. The job that
builds runs the packages of npm and can read, nothing more; the job that
uploads installs no package, runs `tools/publish.mjs`, reaches the cloud with
a token that lasts for that job alone, and at the end reads the site as a
visitor does. An open pull request publishes nothing.

It is off until somebody switches it on. Once, after the first deployment
from the PC:

1. Name the website's repository in the values of `homesm-infra`, so that the
   role `<name prefix>-github-website` is made (`homesm-infra`,
   `docs/first-run.md`, section 6). Only a workflow on this repository's
   `main` can take that role, and it can write to the website's bucket and
   refresh its CDN, nothing else. The repository keeps GitHub's default form
   of the token's subject.
2. Set the repository's variables (Settings, Secrets and variables, Actions,
   Variables). None of them is a secret:

   | Variable | What |
   |---|---|
   | `DEPLOY_ROLE` | the ARN of that role |
   | `DEPLOY_REGION` | the region of the bucket |
   | `DEPLOY_BUCKET` | the website's bucket |
   | `DEPLOY_DISTRIBUTION` | the id of the website's CDN distribution |
   | `DEPLOY_ADDRESS` | the address of the site, `https://home-sm.com` |

3. Set `DEPLOY_ON` to `true`, start `deploy` by hand, and see it end green.

To stop it, set `DEPLOY_ON` to anything else. To take a bad change back,
revert it on `main`: the merge publishes the pages as they were.

## What the host must do

Two files say what a host that serves the site does, and the infrastructure
reads them: [`headers.json`](../headers.json) for what every response
carries, [`edge.json`](../edge.json) for the preview gate.
`node tools/serve.mjs` sends the same headers on a developer's machine; it
has no gate.

### Headers

- Every file that is served carries the headers under `headers` in
  `headers.json`, a flat list of header name to value. A host may leave them
  off the page of a missing file (`404`), as CloudFront's Free plan does;
  that page says in its own `<meta name="robots">` that it is not for search
  engines. The file as a whole is not that list: it also holds the
  cache rules. A host that is set up with a flat list of headers, as the
  `www_headers` value of `homesm-infra` is, takes the object under
  `headers`, not the file.
- There is no `X-Robots-Tag` while `site.json`'s `index` is `open`: the pages
  say it themselves (below, "Search engines"). With `index` `closed` the file
  must hold it, as `noindex, nofollow, noarchive, nosnippet, noimageindex`,
  the value every other public host of the project sends.
- The `Content-Security-Policy` is exactly `default-src 'none'; script-src
  'self'; style-src 'self'; img-src 'self'; connect-src
  https://demo.home-sm.com; worker-src 'self'; base-uri 'none'; form-action
  'none'; frame-ancestors 'none'`: the site's own style sheets, pictures and
  script files, and nothing else. No script or style text in a page, nothing
  loaded from another host, and one connection a script may make: the demo
  page asks the demo for this week's password when the visitor presses the
  button (`demo.js`, with the worker `demo-work.js`). The policy names the
  demo whether it is open or not. The scripts are files
  of the site's own: `theme.js` and `site.js` on every page behind the
  preview gate, `language.js` on those in several languages, `demo.js` on the demo
  page, `spy.js` on the features and the comparison page, `compare.js` on the
  comparison page, and the script of the page `/signed-in/`, which loads no other. One switch of `site.json` adds an address, and the check
  fails unless the policy holds exactly that one:

  | Switch | Addition | What else must be true first |
  |---|---|---|
  | `marketplace.liveRefresh` is `true` | the catalogue's own address (`marketplace.catalogueUrl`) in `connect-src`, not its host, which serves everybody's files | the privacy policy says that the browser asks GitHub for the list |

- `Referrer-Policy` is `no-referrer`, exactly: the address of `/signed-in/`
  holds a code, and no request the browser makes from the page names it.
- `Cross-Origin-Opener-Policy` is `same-origin`: a page of another site that
  this one opens, or that opens it, shares no window with it. The site opens
  links to other hosts in the same tab or with `noopener` anyway; the header
  holds it for every page.
- `Cache-Control` comes from the first rule under `cache` whose prefix starts
  the request path: a year for a file under `/assets/` or
  `/signed-in/assets/`, five minutes for a page. A response with no file
  behind it takes `cacheWithoutFile`.

### Addresses

- An address that ends with a slash serves the `index.html` of that folder.
  The same address without the slash reaches the same page: the preview
  redirects to it and keeps the query, and serving the page there works too,
  because every link on the site starts from the root. The host does this
  only for an address whose last part holds no dot; one that holds a dot is
  a file. So a version's release notes are at `/releases/0.1.0/`, with the
  slash, and the releases name them so; `/releases/0.1.0` finds no page on
  the host, though the preview redirects it.
- An address with no file serves `404.html` with the status 404.
- `/signed-in/` is opened with a query, such as `/signed-in/?code=…&state=…`.
  The host serves the same page whatever the query is, and the query reaches
  the browser as it was sent: no redirect drops or rewrites it. What the page
  is for is in [signed-in.md](signed-in.md).

### Logs

The host's access log keeps no query. The query of `/signed-in/` holds a
code from a device maker, which is a credential for as long as it lasts, and
no other page of the site takes a query, so nothing is lost. Where a log's
fields cannot be chosen one by one, the host leaves the query out at least
for every path that starts with `/signed-in/`.

### Search engines

`site.json`'s `index` is `open`: search engines, AI bots and the link
previews of social networks may read the site. The build writes the robots
tag `index, follow` and the canonical address on every page but `/404.html`
and `/signed-in/`, which keep the five noindex words; `sitemap.xml`, which
lists every indexable page of every live language with its other languages;
and this `robots.txt`:

```
User-agent: *
Allow: /

Sitemap: https://home-sm.com/sitemap.xml
```

It also writes `llms.txt`, a guide for AI assistants, and the structured data of
the first pages. The structured data stands in a `<script>` of the type
`application/ld+json`, which a browser reads as data and never runs, so the
response policy needs no change for it.

The infrastructure has the same switch, `website_search_engines` of
`homesm-infra`, for the website's host only. While it is `true` the edge
sends no `X-Robots-Tag` and refuses only the tools that read sites for SEO
figures and archives (`website-crawlers.txt`), and the bucket holds the
`robots.txt` above. The bucket keeps that file as its own: the upload leaves
it alone and its role cannot write it. The smoke test reads the site as
Google, Bing, an AI bot and Facebook's link preview.

**Closing it again** takes both: `index` `closed` with the `X-Robots-Tag` of
the five words back in `headers.json`, and `website_search_engines = false`.
Then `/robots.txt` is `site/robots.txt`, which forbids everything, on this
host as on every other one of the project, and the edge refuses every crawler
of `homesm`'s `contracts/crawlers.txt`. `GET /robots.txt` is answered with the
status 200, to everyone, in both modes. The check builds and proves both on
every run.

### The preview gate

The edge in front of the site can ask every visitor for one
shared name and password. The gate is a setting of `homesm-infra`,
`preview_gate`, and is off; the site holds no name and no password and asks for nothing
itself.

`previewGate.outside` in `edge.json` lists what the gate never asks for:

| Entry | What it covers | Why it is outside |
|---|---|---|
| `{ "path": "/robots.txt" }` | exactly that path | every crawler must be able to read whether it is let in |
| `{ "prefix": "/signed-in/" }` | every path that starts with it: the page and the three files under `/signed-in/assets/` that it loads | a device maker's cloud sends a person's browser there, and that person has no password |

While the gate is on, every other path of the site is behind it. A page
outside the gate loads only files outside the gate: the build puts the style
sheet (the shared one; the page has none of its own), the icon and the
script of `/signed-in/` under `/signed-in/assets/`, not under `/assets/`,
and the check fails when the page loads anything from behind the gate. The links on the page lead to pages behind the gate, which
ask for the password as they do for everyone.

### Opening the live demo

`demo.status` `available` in `site.json` opens it: every button leads to
`/demo/#open`, which shows this week's password and the link to the demo.
Before that:

- the demo runs with a password (`--demo-password`) and names this site
  (`--demo-site https://home-sm.com`, letter for letter the origin the pages
  have): its server answers a page of another origin with nothing the page
  can read;
- the demo is not behind the preview gate, which would ask for a name and
  password of its own: the browser's question from this site carries neither;
- the pages are built and `sh tools/check.sh` passes with the switch on.

When the demo is to be open to everyone without a password, `demo.password`
`false` takes the sentence about it from under the button; the demo itself
says that it has none, and the button then leads straight to it.

To try the site with a demo on this machine, build it with
`HOMESM_WEBSITE_DEMO=http://127.0.0.1:<port>`; the preview server's response
policy then names that one in place of `demo.home-sm.com`.

`edge.json` speaks for this site only. Whether the live demo stands behind the
same gate, with `/robots.txt` outside it, is set where the demo is set up;
while it does, `demo.status` stays `soon`.
