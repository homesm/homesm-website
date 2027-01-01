#!/bin/sh
# Builds the site and checks it:  sh tools/check.sh
#
# It looks for the old names and the wrong forms of the project's names
# (below), installs the pinned Markdown renderer, builds dist/ and runs
# tools/check.mjs, which says what it proves; then the checks in a browser,
# tools/check-browser.mjs, where Playwright is installed in tools/shots. It
# needs Node.js 24 with npm; where they are not installed, or when
# HOMESM_WEBSITE_DOCKER is set, the same steps but the browser's run in Docker
# (the image node:24-alpine). npm runs no package's install scripts (.npmrc,
# and --ignore-scripts here).
#
#   HOMESM_DOCS               the main project's docs folder (default ../homesm/docs,
#                             else the public stand-in tests/fixture/docs)
#   HOMESM_VERSION            the version of HomeSM that must have its release
#                             notes (default: the one the Cargo.toml beside the
#                             docs folder names)
#   HOMESM_SOURCE_URL         see tools/build.mjs
#   HOMESM_WEBSITE_OFFLINE    1: the build reads the catalogue and the release
#                             from the copies in site/data (as the workflow does)
#   HOMESM_WEBSITE_PORTS      the ports the preview server may take for the
#                             check, as first-last (default 19310-19319)
#   HOMESM_WEBSITE_DOCKER     set to run in Docker even when Node.js is here
#   HOMESM_WEBSITE_CONTAINER  the container's name (default homesm-website-check)
set -eu
cd "$(dirname "$0")/.."

# First, two guards over every file git lists (tracked, and new files it does
# not ignore) but *.pem files; without git, every file but node_modules/ and
# dist/. Both patterns are written in pieces, so that this file passes them.
# - The old names of the project, in any case.
# - The wrong forms: the brand as a domain that is not ours, the brand domain
#   with the old ending or a placeholder ending, the placeholders with the
#   brand in them, and the paid service under its old word.
old='s[m]home|h[o]meao|k[o]tanahome'
wrong='(my)?homesm[.](com|si)([^a-z0-9]|$)|home-sm[.](si|example|test)([^a-z0-9]|$)|homesm[.](example|test)([^a-z0-9]|$)|homesm-homes[.](example|test)|homesm-c[l]oud'
names=$(mktemp)
if ! git ls-files -co --exclude-standard -z >"$names" 2>/dev/null; then
  find . \( -path ./.git -o -name node_modules -o -path ./dist \) -prune -o -type f -print0 |
    sed -z 's|^\./||' >"$names"
fi
tr '\0' '\n' <"$names" | grep -v -E '\.pem$' | tr '\n' '\0' >"$names.read" || true
found=$(xargs -0 -r grep -H -I -n -i -E -- "$old" <"$names.read" 2>/dev/null | sed 's/^/old name: /'
  xargs -0 -r grep -H -I -n -i -E -- "$wrong" <"$names.read" 2>/dev/null | sed 's/^/wrong form: /')
count=$(tr -cd '\0' <"$names.read" | wc -c | tr -d " ")
rm -f "$names" "$names.read"
if [ -n "$found" ]; then
  printf '%s\n' "$found" >&2
  echo "the names: an old name or a wrong form in the files above" >&2
  exit 1
fi
echo "the names: no old name and no wrong form in $count files"

steps='npm ci --ignore-scripts --no-audit --no-fund && node --test tests/publish.test.mjs && node tools/build.mjs && node tools/check.mjs'
# The checks in a browser need Playwright, which tools/shots installs
# (tools/shots/README.md); without it they are left out, and a line says so.
browser='if [ -d tools/shots/node_modules/playwright ]; then node tools/check-browser.mjs; else echo "the browser: left out, Playwright is not installed in tools/shots (README.md)"; fi'

node_is_here() {
  command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 &&
    [ "$(node -p 'Number(process.versions.node.split(".")[0]) >= 24')" = true ]
}

if [ -z "${HOMESM_WEBSITE_DOCKER:-}" ] && node_is_here; then
  sh -c "$steps"
  sh -c "$browser"
else
  # Git Bash gives Docker the Windows form of a path with "pwd -W".
  here=$(pwd -W 2>/dev/null || pwd)
  # Only the docs folder goes into the container, so the version of HomeSM
  # whose release notes the check looks for is read here. Without the
  # documents (HOMESM_DOCS not set and no ../homesm/docs) nothing is
  # mounted, and the build takes the public stand-in of tests/fixture/docs.
  docs_given=${HOMESM_DOCS:-}
  if [ -z "$docs_given" ] && [ -d ../homesm/docs ]; then docs_given=../homesm/docs; fi
  if [ -n "$docs_given" ]; then
    docs=$(cd "$docs_given" && (pwd -W 2>/dev/null || pwd))
    version=${HOMESM_VERSION:-$(sed -n 's/^version = "\(.*\)"/\1/p' "$docs/../Cargo.toml" 2>/dev/null | head -n 1)}
    set -- -v "$docs:/docs:ro" -e HOMESM_DOCS=/docs
  else
    version=${HOMESM_VERSION:-}
    set --
  fi
  MSYS_NO_PATHCONV=1 docker run --rm \
    --name "${HOMESM_WEBSITE_CONTAINER:-homesm-website-check}" \
    -v "$here:/site" "$@" -w /site \
    -e HOMESM_VERSION="$version" -e HOMESM_SOURCE_URL="${HOMESM_SOURCE_URL:-}" \
    -e HOMESM_WEBSITE_PORTS="${HOMESM_WEBSITE_PORTS:-}" -e HOMESM_WEBSITE_OFFLINE="${HOMESM_WEBSITE_OFFLINE:-}" \
    node:24-alpine sh -c "$steps"
  echo "the browser: left out in Docker"
fi
