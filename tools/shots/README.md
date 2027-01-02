# Screenshot tools

Scripts with their own `package.json`, apart from the site's build:
Playwright (1.65.0, which uses Chromium revision 1254) and sharp. They are not
part of `node tools/build.mjs` or the check. `stage-plan.mjs` and
`stage-home.mjs` need neither: the one only talks to a running HomeSM, the
other only writes files.

Install once, without downloading a browser when Chromium 1254 is already in
the Playwright folder:

```sh
cd tools/shots
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --no-audit --no-fund
```

Without that browser, leave the variable out and npm downloads it.

The checks in a browser, `tools/check-browser.mjs`, use this Playwright:
`sh tools/check.sh` runs them when it is installed here.

## page.mjs: a picture of any page

```sh
node tools/shots/page.mjs --url http://127.0.0.1:18471/ --out shot.png
node tools/shots/page.mjs --url http://127.0.0.1:18471/download/ --out dl.png --scheme dark --full
node tools/shots/page.mjs --url http://127.0.0.1:18471/ --out phone.png --mobile --theme dark
```

| Option | Does |
|---|---|
| `--url`, `--out` | the page, and the PNG file to write (its folder is made) |
| `--width`, `--height` | the window, 1440 x 900 (390 x 844 with `--mobile`) |
| `--scheme light\|dark` | the browser's light or dark setting |
| `--theme light\|dark` | writes `theme` into the page's localStorage before it loads |
| `--full` | the whole page, not only the window |
| `--scale 1\|2` | the pixel density, 1 (2 with `--mobile`) |
| `--mobile` | a phone: touch and a mobile window |
| `--wait <selector>` | waits until it is visible |
| `--style <css>` | adds a style rule before the picture |
| `--settle <ms>` | the pause before the picture, 400 |
| `--timeout <ms>` | the longest wait, 30000 |

It waits for the network to be quiet, the fonts and the page's pictures, takes
the focus off any control, then pauses. Motion is reduced, so nothing is caught
half way. It exits with 1 and a line that says why when the page does not
answer, answers with an error, or the selector does not appear.

From another worktree, run the copy of the checkout where the tools are
installed, with its own `node_modules`:

```sh
node <that checkout>/tools/shots/page.mjs --url ... --out ...
```

Node looks for `playwright` beside the script, so the working folder does not
matter.

## app.mjs: the app's pictures for the site

```sh
# a copy of the release, in a folder of its own, with a new empty data folder
./homesm.exe --demo --data <empty folder> --listen 127.0.0.1:18470
node tools/shots/app.mjs --base http://127.0.0.1:18470
```

It reads `tools/shots/shots.json`, opens each route in a desktop (1440 x 900),
phone (390 x 844) or tablet (1280 x 800, landscape, touch) window at double
density, once light and once dark, and writes WebP files into
`site/assets/img/shots/`:

- desktop: `<id>-<scheme>-1440.webp` and `<id>-<scheme>-2880.webp`
- phone: `<id>-<scheme>-390.webp` and `<id>-<scheme>-780.webp`
- tablet: `<id>-<scheme>-1280.webp` and `<id>-<scheme>-2560.webp`

Then it writes `site/data/shots.json` for the pages. An entry there whose id
is not in `tools/shots/shots.json`, a picture taken elsewhere that says so in
its `from`, stays as it is and in its place. It prints each file's
size; the quality starts at 82 and steps down to 74 when a file is over its
aim (110 kB for 1440 and 1280, 260 kB for 2880 and 2560).

The runs of a rule (`runs`) need runs, and the demo refuses every command: the
rule runs when the simulated motion sensor of the hall sees someone, a few
times an hour. For more, stop HomeSM and give that sensor
`values: { occupancy.occupied: { motion: { per_hour: 20 } } }` in
`<data>/modules/sim/home.yaml`.

The demo's banner and its panel "Look around" are hidden by the style rule in the list, and the data file
says so (`"banner": "banner hidden"`). The check refuses a picture with
another banner on it, a part still loading, or a script error. A device's
answer is shown in a real device's words ("The device reported on"), not the
demo's ("The simulated device reported on").

Options: `--only id,id` takes those shots and keeps the others in the data
file; `--scheme light|dark` takes one; `--list <file>` reads another list;
`--keep-png <folder>` keeps the full-size PNGs; `--auth <file>` signs each
window in with the user name and password in that file (as `stage-plan.mjs`
writes it), for a HomeSM that is not a demo; `--now <local time>` sets the
browser's clock (London time), for a HomeSM whose own clock stands elsewhere;
`--maps openfreemap` draws the app's maps with real streets (below).

### The list

```json
{ "id": "rule-flow", "kind": "desktop", "route": "/automation/rules/demo_hall_light_on",
  "steps": [{ "click": "role=radio[name=\"Flow\"]" }, { "waitMs": 1000 }],
  "wait": "text=How to add steps", "note": "what the picture shows" }
```

The demo gives its devices new ids at every start, so a route names them:
`{device:Living room climate}`, `{place:Living room}`, `{person:Mark}`. Steps:
`click`, `wait` (a selector), `waitMs`, `scrollTo` (a selector), `scrollBy`
(pixels), `drag` (a selector, `at` a point of it in fractions of its box, `by`
pixels: `{ "drag": "svg.plan-svg", "at": [0.5, 0.12], "by": [-94, -15] }`).
`passMs` lets the browser's clock run on by so much at once (with `--now`). A
step with `"scheme": "light"` or `"dark"` is done in that one only, and a
`click` with `"ifThere": true` is left out when the button does not show within
four seconds, so that a list can be taken again.
Selectors are Playwright's; `text="Kitchen"` in quotes matches the whole text,
not a device's tooltip that starts with it. `"as": "Mia"` looks as that person
of the demo's family. `"quality": 68` starts the pictures at that quality, for
one that a page loads at once (at most 150 kB). A shot that is not taken in the
demo says where it comes from (`from`), and the data file keeps it.

## stage-home.mjs: a home screen for the pictures

The pictures of the home screen, of the living room, of the wall panel and of
its editor come from the demo's family home with a home screen that shows what
one can be: a photo behind it, the plan, the map, the cameras, a photo with
controls on it, Mia's own look, and photos on the wall panel. Their list is
`tools/shots/home.json`.

```sh
node tools/shots/stage-home.mjs --demo <homesm>/demo --out <new folder> --scene day
HOMESM_DEMO_NOW=2027-06-12T15:30 ./homesm core --demo --demo-story <that folder> --demo-open --updates "" --data <empty folder> --listen 127.0.0.1:18497
node tools/shots/app.mjs --list tools/shots/home.json --base http://127.0.0.1:18497 --scheme light --now 2027-06-12T15:30 --maps openfreemap
```

It copies the demo's story and adds one moment to it, in which the
administrator arranges the screens; nothing in HomeSM's own checkout changes.
The light pictures are of `--scene day` at 15:30, the dark ones of
`--scene evening` at 21:50, from a second HomeSM with that clock; `panel` and
`panel-idle` are of the day in both, since the panel is dimmed between sunset
and sunrise. `HOMESM_DEMO_NOW` works in a development build only, and the clock
runs on from there: give `--now` the time it shows when you take the pictures.

A demo fetches no map tiles. `--maps openfreemap` fetches them for the pictures
from OpenFreeMap, which needs no key; the map names it and OpenStreetMap, as it
does in the app.

The pictures in `tools/shots/home/` were made for the demo by an image
generator: no real place and no real person is in them.

## stage-plan.mjs: a house for the pictures of the plan

The demo has no plan, and refuses every change. The plan's pictures
(`plan-day`, `phone-plan-day`, `plan-night`, `phone-plan`) come from a house
staged in a HomeSM of its own, through the app's own API:

```sh
# the same copy of the release, a new empty data folder, not --demo
./homesm.exe --data <empty folder> --listen 127.0.0.1:18490
node tools/shots/stage-plan.mjs --base http://127.0.0.1:18490 --data <that folder> --auth <file outside the repository> --scene day
node tools/shots/app.mjs --base http://127.0.0.1:18490 --auth <that file> --only plan-day,phone-plan-day
node tools/shots/stage-plan.mjs --base http://127.0.0.1:18490 --data <that folder> --auth <that file> --scene night
node tools/shots/app.mjs --base http://127.0.0.1:18490 --auth <that file> --only plan-night,phone-plan
```

The first run does the first visit (a home, its time zone, and an
administrator whose password it makes up and writes only into the `--auth`
file), adds the two floors and their rooms, writes the simulated module's
device file (`<data>/modules/sim/home.yaml`: 29 devices, lamps, sensors,
shutters, locks and more, no car and no charger) and turns the module on,
and saves each floor's plan: walls, doors and windows that follow their
devices, furniture (the car in the detached garage is furniture, and the
letterbox by the street carries a contact sensor), and the devices placed.

`--scene day` moves the home's location to a city where the sun stands
about 25 degrees high at that moment and turns the plan's north so that the
sun comes in through the garden side; lamps off, shutters open, the terrace
door open, the garage door part open, the letterbox open. `--scene night`
moves it to a city where it is night, keeps the north, and turns the lamps
on in their colours, with the shutters down, the kitchen window open and
the letterbox shut. Take the day first: the north is set then. The script
prints the city, the sun and the north; the list's notes say which were used
for the pictures in the site. `--place <lat>,<lon>` and `--north <degrees>`
choose them yourself.

Every run also turns on More options for the administrator and saves the
rule "Evening at home" (at sunset, if anyone is home: dim the living room
lamps, wait 10 minutes, then close the shutters and tell everyone at home),
for the pictures of the editors on the first page:

```sh
node tools/shots/app.mjs --base http://127.0.0.1:18490 --auth <that file> --only editor-home,editor-rule,editor-plan
```

They open Add a card on the home screen, the rule in the Flow view with its
palette, and Edit the plan with the furniture tool.
