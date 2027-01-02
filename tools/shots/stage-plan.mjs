#!/usr/bin/env node
// Stages a family house in a running HomeSM, for the pictures of its plan:
//
//   node tools/shots/stage-plan.mjs --base http://127.0.0.1:18490
//        --data <the data folder HomeSM runs with> --auth <file outside the repository>
//        [--scene day|night] [--place <latitude>,<longitude>] [--north <degrees>]
//
// Everything goes through the app's own API, as a person would do it in the
// app. On a new HomeSM (its first visit not done yet) it:
//
//   1. does the first visit: a home, its time zone, and an administrator
//      with a user name and a password made up here, written only into the
//      --auth file (JSON), which app.mjs --auth reads to sign in;
//   2. adds two floors and their rooms;
//   3. writes the simulated module's device file (<data>/modules/sim/home.yaml,
//      docs/development/simulated-module.md) and turns the module on: the
//      devices go to the rooms their file suggests;
//   4. saves each floor's plan (PUT /places/{id}/plan): walls, doors and
//      windows with the devices they follow, furniture, the devices placed;
//   5. for the pictures of the editors: turns on More options for the
//      administrator (PUT /menu) and adds the rule "Evening at home" (at
//      sunset, if anyone is home: dim the living room's lamps, wait ten
//      minutes, then close every shutter and tell everyone at home, both
//      at once).
//
// On a HomeSM staged before it signs in with the --auth file and goes on.
// --scene then sets the moment of the pictures:
//
//   day    the home's location moved to a city where the sun stands about
//          25 degrees high at this moment, and the plan's north turned so that
//          the sun shines in through the garden side; lamps off, shutters and
//          curtains open, the terrace door open, the garage door part open,
//          the letterbox open
//   night  the home's location moved to a city where it is night now; lamps
//          on in their colours and warm whites, shutters and curtains down,
//          the terrace door shut, the kitchen window open, the garage shut
//
// --place takes a location of your own instead of the city, --north a north.
// It prints what it did, the place and the sun there. No car, no charger
// and no person but the administrator: the car in the garage is furniture.
// The letterbox's contact sensor is open by day (the post has come) and
// closed at night.
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');

function fail(message) {
  console.error(`stage-plan.mjs: ${message}`);
  process.exit(1);
}
const say = (line) => console.log(`stage-plan.mjs: ${line}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i];
    if (!k?.startsWith('--') || argv[i + 1] === undefined) fail('usage: node tools/shots/stage-plan.mjs --base <address> --data <folder> --auth <file> [--scene day|night] [--place <lat>,<lon>] [--north <degrees>]');
    args[k.slice(2)] = argv[i + 1];
  }
}
for (const k of Object.keys(args)) if (!['base', 'data', 'auth', 'scene', 'place', 'north'].includes(k)) fail(`unknown option --${k}`);
if (!args.base) fail('--base is missing: the address of a running HomeSM (not --demo)');
if (!args.data) fail('--data is missing: the data folder that HomeSM runs with');
if (!args.auth) fail('--auth is missing: the file the made-up sign-in is kept in');
if (args.scene && !['day', 'night'].includes(args.scene)) fail('--scene must be day or night');
const base = args.base.replace(/\/+$/, '');
const authFile = resolve(args.auth);
{
  const inside = relative(root, authFile);
  if (inside && !inside.startsWith('..') && !isAbsolute(inside)) fail(`--auth ${authFile} is inside the repository: keep the sign-in outside it`);
}
let place;
if (args.place) {
  const [lat, lon] = args.place.split(',').map(Number);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) fail('--place is <latitude>,<longitude>, such as 51.51,-0.13');
  place = { name: 'the place given', latitude: lat, longitude: lon };
}

// ---------------------------------------------------------------------------
// The API, with the session's cookie.

let cookie = '';
async function call(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET') headers['X-Requested-With'] = 'homesm';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const r = await fetch(`${base}/api/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const set = r.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(`${method} ${path} answered ${r.status}: ${text.slice(0, 300)}`);
  return data;
}

// ---------------------------------------------------------------------------
// The house. Lengths in centimetres, x to the right, y down; the garden and
// the terrace are at the top, the street at the bottom. The garage is a
// building of its own on the left, 3 m of open ground from the house, its
// roller door toward the street and the driveway in front of it; the
// letterbox stands by the front path, near the street. Each outer wall goes
// round clockwise, so the inside of every segment is on its left (+y as the
// page draws an opening): a window's shutter and curtains and a door that
// swings in take flip 2.

const FLOORS = [
  { key: 'ground', name: 'Ground floor', rooms: ['Living room', 'Kitchen', 'Hall', 'Guest bathroom', 'Office', 'Garage'] },
  { key: 'first', name: 'First floor', rooms: ['Bedroom', "Children's room", 'Landing', 'Bathroom'] },
];

// The simulated devices: id, type, label, room, and how each looks at night.
const DEVICES = [
  // Ground floor
  { id: 'living_ceiling', type: 'white_lamp', label: 'Living room ceiling lamp', room: 'Living room', night: { kelvin: 2700, level: 60 } },
  { id: 'living_strip', type: 'led_strip', label: 'TV LED strip', room: 'Living room', night: { rgb: '#8a4dff', level: 85 } },
  { id: 'reading_lamp', type: 'color_lamp', label: 'Reading lamp', room: 'Living room', night: { rgb: '#ff9640', level: 90 } },
  { id: 'living_climate', type: 'climate_sensor', label: 'Living room climate', room: 'Living room', values: { 'temperature_measurement.temperature': { daily: { min: 21, max: 22.5, peak_hour: 17 } } } },
  { id: 'living_speaker', type: 'speaker', label: 'Living room speaker', room: 'Living room' },
  { id: 'robot_vacuum', type: 'robot_vacuum', label: 'Robot vacuum', room: 'Living room' },
  { id: 'terrace_door', type: 'contact_sensor', label: 'Terrace door', room: 'Living room' },
  { id: 'living_shutter', type: 'shutter', label: 'Living room shutter', room: 'Living room', travel_s: 4 },
  { id: 'kitchen_lamp', type: 'white_lamp', label: 'Kitchen lamp', room: 'Kitchen', night: { kelvin: 3000, level: 85 } },
  { id: 'kitchen_window', type: 'contact_sensor', label: 'Kitchen window', room: 'Kitchen' },
  { id: 'kitchen_shutter', type: 'shutter', label: 'Kitchen shutter', room: 'Kitchen', travel_s: 4 },
  { id: 'hall_lamp', type: 'white_lamp', label: 'Hall lamp', room: 'Hall', night: { kelvin: 2700, level: 55 } },
  { id: 'hall_motion', type: 'motion_sensor', label: 'Hall motion sensor', room: 'Hall' },
  { id: 'hall_smoke', type: 'smoke_alarm', label: 'Hall smoke alarm', room: 'Hall' },
  { id: 'front_door', type: 'contact_sensor', label: 'Front door', room: 'Hall' },
  { id: 'front_door_lock', type: 'door_lock', label: 'Front door lock', room: 'Hall' },
  { id: 'desk_lamp', type: 'color_lamp', label: 'Desk lamp', room: 'Office', night: { rgb: '#3fd2c7', level: 80 } },
  { id: 'garage_lamp', type: 'white_lamp', label: 'Garage lamp', room: 'Garage', night: { kelvin: 4000, level: 100 } },
  { id: 'garage_door', type: 'garage_door', label: 'Garage door', room: 'Garage', travel_s: 4 },
  // The letterbox by the street: a contact sensor on its flap.
  { id: 'letterbox', type: 'contact_sensor', label: 'Letterbox', room: 'Hall' },
  // First floor
  { id: 'left_bedside', type: 'color_lamp', label: 'Left bedside lamp', room: 'Bedroom', night: { rgb: '#ff5e9c', level: 70 } },
  { id: 'right_bedside', type: 'color_lamp', label: 'Right bedside lamp', room: 'Bedroom', night: { rgb: '#ffb36b', level: 70 } },
  { id: 'bedroom_curtains', type: 'curtain', label: 'Bedroom curtains', room: 'Bedroom', travel_s: 4 },
  { id: 'bedroom_radiator', type: 'radiator_valve', label: 'Bedroom radiator', room: 'Bedroom' },
  { id: 'bedroom_air', type: 'air_quality_sensor', label: 'Bedroom air quality', room: 'Bedroom' },
  { id: 'night_light', type: 'color_lamp', label: 'Night light', room: "Children's room", night: { rgb: '#5b7cff', level: 60 } },
  { id: 'kids_shutter', type: 'shutter', label: "Children's room shutter", room: "Children's room", travel_s: 4 },
  { id: 'landing_lamp', type: 'white_lamp', label: 'Landing lamp', room: 'Landing', night: { kelvin: 2700, level: 35 } },
  { id: 'skylight_blind', type: 'blind', label: 'Skylight blind', room: 'Bathroom', travel_s: 4 },
];

// What each scene sets: covering positions (100 open) and contact sensors.
const SCENES = {
  day: {
    positions: { living_shutter: 100, kitchen_shutter: 100, kids_shutter: 100, bedroom_curtains: 100, skylight_blind: 100, garage_door: 45 },
    open: { terrace_door: true, kitchen_window: false, front_door: false, letterbox: true },
  },
  night: {
    positions: { living_shutter: 0, kitchen_shutter: 100, kids_shutter: 0, bedroom_curtains: 0, skylight_blind: 30, garage_door: 0 },
    open: { terrace_door: false, kitchen_window: true, front_door: false, letterbox: false },
  },
};

// Where an opening is: how far along its wall's segment the point (x, y) is.
function along(wall, seg, x, y) {
  const [a, b] = [wall.points[seg], wall.points[seg + 1]];
  const len2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  return Math.round((((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / len2) * 10000) / 10000;
}
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const piece = (id, kind, x, y, w, h, rot = 0, extra = {}) => ({ id, kind, x, y, w, h, rot, ...extra });

function plans(room, dev) {
  // The outer wall of the house, round clockwise from the top left; the
  // garage's, a building of its own, likewise; the inner walls.
  const house = { id: 'w_house', points: [[420, 0], [1800, 0], [1800, 920], [420, 920], [420, 0]], thick: 25 };
  const garage = { id: 'w_garage', points: [[-420, 260], [120, 260], [120, 920], [-420, 920], [-420, 260]], thick: 25 };
  const cross = { id: 'w_cross', points: [[420, 540], [1800, 540]], thick: 10 };
  const stub = { id: 'w_stub', points: [[900, 540], [900, 390]], thick: 10 };
  const bath = { id: 'w_bath', points: [[980, 540], [980, 920]], thick: 10 };
  const office = { id: 'w_office', points: [[1240, 540], [1240, 920]], thick: 10 };
  const top = (x) => ({ wall: 'w_house', seg: 0, at: along(house, 0, x, 0) });
  const right = (y) => ({ wall: 'w_house', seg: 1, at: along(house, 1, 1800, y) });
  const bottom = (x) => ({ wall: 'w_house', seg: 2, at: along(house, 2, x, 920) });
  const left = (y) => ({ wall: 'w_house', seg: 3, at: along(house, 3, 420, y) });
  const stairs = { id: 'v_stairs', points: box(433, 660, 533, 907) };

  const ground = {
    v: 1,
    rooms: [
      { place: room('Living room'), points: box(900, 0, 1800, 540) },
      { place: room('Kitchen'), points: box(420, 0, 900, 540) },
      { place: room('Hall'), points: box(420, 540, 980, 920) },
      { place: room('Guest bathroom'), points: box(980, 540, 1240, 920) },
      { place: room('Office'), points: box(1240, 540, 1800, 920) },
      { place: room('Garage'), points: box(-420, 260, 120, 920) },
    ],
    walls: [house, garage, cross, stub, bath, office],
    openings: [
      { id: 'o_terrace', kind: 'door', ...top(1150), width: 220, style: 'sliding', flip: 2, device: dev('terrace_door') },
      { id: 'o_living', kind: 'window', ...top(1580), width: 240, cover: 'shutter', flip: 2, motor: dev('living_shutter') },
      { id: 'o_living_side', kind: 'window', ...right(200), width: 140 },
      { id: 'o_kitchen', kind: 'window', ...top(650), width: 160, cover: 'shutter', flip: 2, device: dev('kitchen_window'), motor: dev('kitchen_shutter') },
      { id: 'o_kitchen_side', kind: 'window', ...left(100), width: 110 },
      { id: 'o_front', kind: 'door', ...bottom(780), width: 100, flip: 2, device: dev('front_door'), lock: dev('front_door_lock') },
      { id: 'o_garage', kind: 'door', wall: 'w_garage', seg: 2, at: along(garage, 2, -150, 920), width: 300, style: 'roller', motor: dev('garage_door') },
      { id: 'o_garage_side', kind: 'door', wall: 'w_garage', seg: 1, at: along(garage, 1, 120, 600), width: 90, flip: 2 },
      { id: 'o_garage_win', kind: 'window', wall: 'w_garage', seg: 3, at: along(garage, 3, -420, 560), width: 110 },
      { id: 'o_side', kind: 'door', ...left(600), width: 90, flip: 2 },
      { id: 'o_hall_living', kind: 'door', wall: 'w_cross', seg: 0, at: along(cross, 0, 790, 540), width: 170, style: 'passage' },
      { id: 'o_office', kind: 'door', wall: 'w_cross', seg: 0, at: along(cross, 0, 1730, 540), width: 80, flip: 3 },
      { id: 'o_bath', kind: 'door', wall: 'w_bath', seg: 0, at: along(bath, 0, 980, 620), width: 80, flip: 0 },
      { id: 'o_bath_win', kind: 'window', ...bottom(1110), width: 70 },
      { id: 'o_office_win', kind: 'window', ...bottom(1520), width: 160 },
      { id: 'o_office_side', kind: 'window', ...right(730), width: 120 },
    ],
    items: [
      { device: dev('living_ceiling'), x: 1350, y: 200, glow: 2000 },
      { device: dev('living_strip'), x: 1380, y: 500, glow: 150 },
      { device: dev('reading_lamp'), x: 1560, y: 300, glow: 150 },
      { device: dev('living_climate'), x: 1765, y: 470 },
      { device: dev('living_speaker'), x: 1250, y: 505 },
      { device: dev('robot_vacuum'), x: 945, y: 345 },
      { device: dev('kitchen_lamp'), x: 690, y: 250, glow: 300 },
      { device: dev('hall_lamp'), x: 730, y: 720, glow: 2000 },
      { device: dev('hall_motion'), x: 950, y: 570 },
      { device: dev('hall_smoke'), x: 610, y: 610 },
      { device: dev('desk_lamp'), x: 1470, y: 850, glow: 150 },
      { device: dev('garage_lamp'), x: -150, y: 420, glow: 2000 },
      { device: dev('letterbox'), x: 640, y: 1085 },
    ],
    furniture: [
      // The garage: the car, a motorbike beside it, a bicycle on the back wall.
      piece('f_car', 'car', -110, 610, 450, 185, 90),
      piece('f_motorbike', 'motorbike', -340, 660, 210, 80, 90),
      piece('f_bike', 'bicycle', -190, 308, 175, 60),
      // The kitchen and the dining table with six chairs.
      piece('f_kitchen', 'kitchen', 463, 240, 320, 60, 90),
      piece('f_table', 'table', 690, 250, 160, 90),
      piece('f_chair_1', 'chair', 650, 180, 45, 48, 0),
      piece('f_chair_2', 'chair', 730, 180, 45, 48, 0),
      piece('f_chair_3', 'chair', 650, 320, 45, 48, 180),
      piece('f_chair_4', 'chair', 730, 320, 45, 48, 180),
      piece('f_chair_5', 'chair', 585, 250, 45, 48, 270),
      piece('f_chair_6', 'chair', 795, 250, 45, 48, 90),
      piece('f_plant_k', 'plant', 860, 50, 45, 45),
      // The living room: a sofa and a smaller one, a low table, the TV, a floor lamp, plants.
      piece('f_sofa', 'sofa', 1380, 320, 230, 90, 0),
      piece('f_sofa_2', 'sofa', 1130, 420, 160, 85, 270),
      piece('f_low_table', 'table', 1380, 420, 110, 55),
      piece('f_tv', 'tv', 1380, 523, 150, 22),
      piece('f_floor_lamp', 'lamp', 1560, 300, 40, 40),
      piece('f_plant_l1', 'plant', 1755, 50, 50, 50),
      piece('f_plant_l2', 'plant', 950, 50, 45, 45),
      // The hall: a wardrobe, a plant; the letterbox by the front path, near the street.
      piece('f_hall_wardrobe', 'wardrobe', 900, 875, 120, 50),
      piece('f_plant_h', 'plant', 560, 590, 40, 40),
      piece('f_mailbox', 'mailbox', 700, 1085, 36, 26),
      // The guest bathroom.
      piece('f_shower', 'shower', 1188, 860, 90, 90),
      piece('f_toilet', 'toilet', 1060, 872, 40, 65, 180),
      piece('f_sink', 'sink', 1210, 600, 60, 45, 90),
      // The office: a desk, its chair, a laptop, the printer, the hub.
      piece('f_desk', 'table', 1520, 868, 150, 70),
      piece('f_desk_chair', 'chair', 1520, 800, 45, 48, 0),
      piece('f_laptop', 'laptop', 1530, 866, 34, 24, 180),
      piece('f_printer', 'printer', 1755, 598, 45, 40),
      piece('f_hub', 'hub', 1650, 885, 40, 24),
      piece('f_plant_o', 'plant', 1280, 880, 40, 40),
      // The terrace, outside.
      piece('f_t_table', 'table', 1400, -100, 90, 90),
      piece('f_t_chair_1', 'chair', 1335, -100, 45, 48, 270),
      piece('f_t_chair_2', 'chair', 1465, -100, 45, 48, 90),
      piece('f_t_plant_1', 'plant', 1000, -55, 50, 50),
      piece('f_t_plant_2', 'plant', 1740, -55, 50, 50),
    ],
    labels: [
      { id: 'l_terrace', text: 'Terrace', x: 1170, y: -60, size: 28, rot: 0 },
      { id: 'l_driveway', text: 'Driveway', x: -150, y: 1080, size: 28, rot: 0 },
      { id: 'l_street', text: 'Street', x: 1150, y: 1150, size: 28, rot: 0 },
    ],
    voids: [stairs],
  };

  const firstHouse = { ...house };
  const firstCross = { id: 'w_cross', points: [[420, 540], [1800, 540]], thick: 10 };
  const rooms2 = { id: 'w_rooms', points: [[1000, 0], [1000, 540]], thick: 10 };
  const bath2 = { id: 'w_bath', points: [[1240, 540], [1240, 920]], thick: 10 };
  const first = {
    v: 1,
    rooms: [
      { place: room('Bedroom'), points: box(1000, 0, 1800, 540) },
      { place: room("Children's room"), points: box(420, 0, 1000, 540) },
      { place: room('Landing'), points: box(420, 540, 1240, 920) },
      { place: room('Bathroom'), points: box(1240, 540, 1800, 920) },
    ],
    walls: [firstHouse, firstCross, rooms2, bath2],
    openings: [
      { id: 'o_bedroom', kind: 'window', ...top(1350), width: 220, cover: 'curtain', flip: 2, motor: dev('bedroom_curtains') },
      { id: 'o_bedroom_side', kind: 'window', ...right(470), width: 100 },
      { id: 'o_kids', kind: 'window', ...top(720), width: 150, cover: 'shutter', flip: 2, motor: dev('kids_shutter') },
      { id: 'o_kids_side', kind: 'window', ...left(330), width: 110 },
      { id: 'o_landing', kind: 'window', ...bottom(800), width: 120 },
      { id: 'o_bath2_win', kind: 'window', ...bottom(1650), width: 80 },
      { id: 'o_kids_door', kind: 'door', wall: 'w_cross', seg: 0, at: along(firstCross, 0, 900, 540), width: 80, flip: 1 },
      { id: 'o_bed_door', kind: 'door', wall: 'w_cross', seg: 0, at: along(firstCross, 0, 1110, 540), width: 80, flip: 0 },
      { id: 'o_bath2_door', kind: 'door', wall: 'w_bath', seg: 0, at: along(bath2, 0, 1240, 640), width: 80, flip: 0 },
    ],
    items: [
      { device: dev('left_bedside'), x: 1762, y: 155, glow: 150 },
      { device: dev('right_bedside'), x: 1762, y: 405, glow: 150 },
      { device: dev('bedroom_radiator'), x: 1350, y: 45 },
      { device: dev('bedroom_air'), x: 1470, y: 490 },
      { device: dev('night_light'), x: 560, y: 45, glow: 300 },
      { device: dev('landing_lamp'), x: 850, y: 730, glow: 2000 },
    ],
    furniture: [
      // The bedroom: a double bed against the right wall, its bedside cabinets, a wardrobe, a radiator.
      piece('f_bed', 'bed', 1685, 280, 160, 200, 90),
      piece('f_stand_1', 'nightstand', 1762, 155, 45, 40, 90),
      piece('f_stand_2', 'nightstand', 1762, 405, 45, 40, 90),
      piece('f_bed_wardrobe', 'wardrobe', 1040, 230, 200, 60, 90),
      piece('f_bed_heater', 'heater', 1350, 22, 120, 12),
      piece('f_plant_b', 'plant', 1050, 480, 45, 45),
      // The children's room: a bed, a bedside cabinet, a desk and its chair, a wardrobe.
      piece('f_kid_bed', 'bed', 482, 132, 90, 200),
      piece('f_kid_stand', 'nightstand', 560, 45, 45, 40),
      piece('f_kid_desk', 'table', 900, 470, 130, 60),
      piece('f_kid_chair', 'chair', 900, 405, 45, 48, 0),
      piece('f_kid_laptop', 'laptop', 900, 468, 34, 24, 180),
      piece('f_kid_wardrobe', 'wardrobe', 620, 512, 120, 45),
      // The landing: a plant.
      piece('f_plant_landing', 'plant', 1190, 590, 45, 45),
      // The bathroom: a bathtub, a toilet, a sink, the skylight over it.
      piece('f_bathtub', 'bathtub', 1695, 592, 170, 75),
      piece('f_toilet_2', 'toilet', 1300, 872, 40, 65, 180),
      piece('f_sink_2', 'sink', 1400, 882, 60, 45, 180),
      piece('f_skylight', 'skylight', 1700, 790, 80, 100, 0, { device: dev('skylight_blind') }),
    ],
    labels: [],
    voids: [stairs],
  };
  return { ground, first };
}

// ---------------------------------------------------------------------------
// The sun, as the app's plan works it out (ui/src/plan/sun.ts).

const rad = Math.PI / 180;
function sunAt(date, latitude, longitude) {
  const d = date.getTime() / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + longitude) * rad - ra;
  const lat = latitude * rad;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha));
  return { azimuth: (((az / rad) % 360) + 360) % 360, elevation: el / rad };
}

// Cities to move the home to for a picture: only their sun matters.
const CITIES = [
  ['London', 51.51, -0.13], ['Lisbon', 38.72, -9.14], ['Reykjavik', 64.15, -21.94], ['New York', 40.71, -74.01],
  ['Chicago', 41.88, -87.63], ['Denver', 39.74, -104.99], ['Los Angeles', 34.05, -118.24], ['Honolulu', 21.31, -157.86],
  ['Auckland', -36.85, 174.76], ['Sydney', -33.87, 151.21], ['Tokyo', 35.68, 139.69], ['Singapore', 1.35, 103.82],
  ['Delhi', 28.61, 77.21], ['Dubai', 25.2, 55.27], ['Nairobi', -1.29, 36.82], ['Cape Town', -33.92, 18.42],
  ['Sao Paulo', -23.55, -46.63], ['Lima', -12.05, -77.04],
].map(([name, latitude, longitude]) => ({ name, latitude, longitude }));

// The way the sun's light goes on the plan: from the top right towards the
// bottom left, as the app draws it (light.tsx: azimuth + 180 + north).
const LIGHT_TOWARDS = 207;

// ---------------------------------------------------------------------------

async function waitFor(what, test, seconds = 60) {
  for (let i = 0; i < seconds * 2; i++) {
    const v = await test();
    if (v) return v;
    await sleep(500);
  }
  fail(`${what} did not happen within ${seconds} s`);
}

function homeYaml() {
  const lines = ['format: 1', 'seed: 7', 'devices:'];
  for (const d of DEVICES) {
    lines.push(`  - id: ${d.id}`, `    type: ${d.type}`, `    label: "${d.label}"`, `    room: "${d.room}"`);
    if (d.travel_s) lines.push(`    travel_s: ${d.travel_s}`);
    if (d.values) {
      lines.push('    values:');
      for (const [k, v] of Object.entries(d.values)) lines.push(`      ${k}: ${JSON.stringify(v)}`);
    }
  }
  return lines.join('\n') + '\n';
}

async function firstVisit() {
  const user = 'alex';
  const password = randomBytes(18).toString('base64url');
  await call('POST', '/system/setup', {
    home_name: 'Our house',
    time_zone: 'Europe/London',
    location: { latitude: 51.5074, longitude: -0.1278 },
    language: 'en',
    person: { name: 'Alex', user, password },
  });
  await mkdir(dirname(authFile), { recursive: true });
  await writeFile(authFile, JSON.stringify({ user, password }) + '\n', { mode: 0o600 });
  say(`first visit done; the sign-in is in ${authFile}`);
}

async function signIn() {
  if (!existsSync(authFile)) fail(`HomeSM at ${base} was set up already, and ${authFile} does not exist: start it on a new empty data folder`);
  const { user, password } = JSON.parse(await readFile(authFile, 'utf8'));
  await call('POST', '/session/sign-in', { user, password, device_name: 'stage-plan.mjs' });
  say('signed in');
}

async function placesUp() {
  let places = await call('GET', '/places');
  const home = places.find((p) => p.type === 'home');
  if (!home) fail('HomeSM has no home place');
  for (const f of FLOORS) {
    let floor = places.find((p) => p.type === 'floor' && p.name === f.name);
    if (!floor) floor = await call('POST', '/places', { name: f.name, type: 'floor', parent: home.id });
    for (const name of f.rooms) {
      if (!places.some((p) => p.type === 'room' && p.name === name)) await call('POST', '/places', { name, type: 'room', parent: floor.id });
    }
    places = await call('GET', '/places');
  }
  return places;
}

async function devicesUp(places) {
  const simFile = join(resolve(args.data), 'modules', 'sim', 'home.yaml');
  const modules = await call('GET', '/modules');
  const sim = modules.find((m) => m.id === 'sim');
  if (!sim) fail('HomeSM has no simulated module (sim)');
  if (!existsSync(simFile)) {
    await mkdir(dirname(simFile), { recursive: true });
    await writeFile(simFile, homeYaml());
    say(`wrote ${simFile}`);
  }
  if (!sim.enabled) await call('PATCH', '/modules/sim', { enabled: true });
  const labels = new Set(DEVICES.map((d) => d.label));
  const devices = await waitFor('the simulated devices to appear', async () => {
    const all = await call('GET', '/devices');
    const ours = all.filter((d) => labels.has(d.name));
    return ours.length === DEVICES.length ? all : null;
  });
  // Each device in its room, should the core not have put it there.
  const roomId = (name) => places.find((p) => p.type === 'room' && p.name === name)?.id;
  for (const d of DEVICES) {
    const dev = devices.find((x) => x.name === d.label);
    const want = roomId(d.room);
    if (dev.place !== want) await call('PATCH', `/devices/${dev.id}`, { place: want });
  }
  say(`${DEVICES.length} simulated devices in their rooms`);
  return devices;
}

// The editors' pictures: More options on, and a rule of several steps.
const RULE_ID = 'evening_at_home';
async function editorsUp(places) {
  const menu = await call('GET', '/menu');
  if (!menu.more_options) await call('PUT', '/menu', { hidden: menu.hidden, folded: menu.folded, more_options: true });
  const rules = await call('GET', '/automation/rules');
  const home = places.find((p) => p.type === 'home').id;
  const living = places.find((p) => p.type === 'room' && p.name === 'Living room').id;
  const there = rules.some((r) => r.document?.id === RULE_ID);
  await call(there ? 'PUT' : 'POST', there ? `/automation/rules/${RULE_ID}` : '/automation/rules', {
    format: 1,
    type: 'rule',
    id: RULE_ID,
    name: 'Evening at home',
    enabled: true,
    when: [{ id: 'sunset', kind: 'sun', event: 'sunset' }],
    if: { fn: 'anyone_home' },
    then: [
      { id: 'dim', do: 'command', target: { place: living, kind: 'light' }, capability: 'level', command: 'set_level', args: { level: { number: 40, unit: 'percent' }, transition: { duration: 'PT1M' } } },
      { id: 'wait', do: 'delay', for: { duration: 'PT10M' } },
      {
        id: 'together',
        do: 'parallel',
        branches: [
          [{ id: 'shutters', do: 'command', target: { place: home, kind: 'shutter', include_inner_places: true }, capability: 'window_covering', command: 'close' }],
          [{ id: 'tell', do: 'notify', to: 'everyone_home', message: [{ text: 'Good evening. The lamps are dimmed and the shutters are going down.' }] }],
        ],
      },
    ],
  });
  say('More options on; the rule "Evening at home" saved');
}

async function plansUp(places, devices, north) {
  const room = (name) => places.find((p) => p.type === 'room' && p.name === name)?.id ?? fail(`no room "${name}"`);
  const byId = new Map(DEVICES.map((d) => [d.id, d]));
  const dev = (id) => devices.find((x) => x.name === byId.get(id).label)?.id ?? fail(`no device "${id}"`);
  const { ground, first } = plans(room, dev);
  for (const [key, plan] of [['ground', ground], ['first', first]]) {
    const floor = places.find((p) => p.type === 'floor' && p.name === FLOORS.find((f) => f.key === key).name);
    const old = await call('GET', `/places/${floor.id}/plan`);
    const keep = north ?? old?.north;
    await call('PUT', `/places/${floor.id}/plan`, keep === undefined ? plan : { ...plan, north: keep });
  }
  say(`plans saved${north !== undefined ? `, north at ${north} degrees` : ''}`);
}

// A command to the main part of a device, by its capability.
async function command(devices, id, capability, cmd, cmdArgs) {
  const label = DEVICES.find((d) => d.id === id).label;
  const d = devices.find((x) => x.name === label);
  const part = d.parts.find((p) => p.capabilities.some((c) => c.capability === capability));
  if (!part) fail(`${label} has no ${capability}`);
  await call('POST', `/devices/${d.id}/command`, { part: part.id, capability, command: cmd, ...(cmdArgs ? { args: cmdArgs } : {}) });
}

// Opens or closes a contact sensor through the module's "Make something happen" conversation.
async function contact(id, open) {
  const label = DEVICES.find((d) => d.id === id).label;
  let step = await call('POST', '/modules/sim/setup', { flow: 'event' });
  const pick = async (re, what) => {
    const choice = step.step.choices?.find((c) => re.test(c.title));
    if (!choice) fail(`the event conversation offers no ${what}: ${JSON.stringify(step.step).slice(0, 400)}`);
    step = await call('POST', `/setup/${step.flow_id}/step`, { input: { choice: choice.id } });
  };
  await pick(new RegExp(`^${label}\\b`), label);
  await pick(open ? /^open/i : /^close/i, open ? 'open' : 'close');
  if (step.step.kind !== 'done') fail(`the event conversation for ${label} ended "${step.step.kind}": ${step.step.title}`);
}

async function scene(name, devices) {
  const s = SCENES[name];
  for (const d of DEVICES.filter((x) => x.night)) {
    const n = d.night;
    if (name === 'day') {
      await command(devices, d.id, 'onoff', 'turn_off');
      continue;
    }
    if (n.rgb) await command(devices, d.id, 'color', 'set_color', { color: { rgb: n.rgb } });
    if (n.kelvin) await command(devices, d.id, 'color_temperature', 'set_color_temperature', { kelvin: n.kelvin });
    await command(devices, d.id, 'level', 'set_level', { level: n.level });
  }
  for (const [id, position] of Object.entries(s.positions)) await command(devices, id, 'window_covering', 'set_position', { position });
  for (const [id, open] of Object.entries(s.open)) await contact(id, open);
  // The coverings take a few seconds to get there.
  await sleep(7000);
  say(`scene "${name}" set: lamps ${name === 'day' ? 'off' : 'on'}, coverings and doors as it says`);
}

// ---------------------------------------------------------------------------

const system = await call('GET', '/system').catch((e) => fail(`HomeSM does not answer at ${base}: ${e.message}`));
if (system.demo) fail(`${base} runs a demo, which refuses every change: start HomeSM without --demo`);
if (system.setup_needed) await firstVisit();
else await signIn();

const places = await placesUp();
const devices = await devicesUp(places);

// The place and the north for the scene.
let north = args.north !== undefined ? Number(args.north) : undefined;
if (args.scene) {
  const now = new Date();
  if (!place) {
    const scored = CITIES.map((c) => ({ ...c, sun: sunAt(now, c.latitude, c.longitude) }));
    place = args.scene === 'day'
      ? scored.filter((c) => c.sun.elevation > 12).sort((a, b) => Math.abs(a.sun.elevation - 25) - Math.abs(b.sun.elevation - 25))[0]
      : scored.sort((a, b) => a.sun.elevation - b.sun.elevation)[0];
    if (!place) fail('no city has the sun high enough now');
  }
  const sun = sunAt(now, place.latitude, place.longitude);
  if (args.scene === 'day' && north === undefined) north = Math.round((((LIGHT_TOWARDS - sun.azimuth - 180) % 360) + 360) % 360);
  await call('PATCH', '/system', { location: { latitude: place.latitude, longitude: place.longitude } });
  say(`the home is at ${place.name} (${place.latitude}, ${place.longitude}): the sun at ${sun.azimuth.toFixed(0)} degrees, ${sun.elevation.toFixed(0)} degrees high at ${now.toISOString().slice(11, 16)} UTC`);
}
await plansUp(places, devices, north);
await editorsUp(places);
if (args.scene) await scene(args.scene, await call('GET', '/devices'));
say('done');
