// world.js — builds the Veyl Reach: one star, Haven Ring station, nine worlds.
//
// Everything here is derived from a single seed, so the system is identical
// on every load. Each world carries its kind, its look (colour, bands, rings,
// moons), a short field note shown when it is scanned, and the yield its
// survey pays out: credits, data, fuel and (for ruins and anomalies) artifacts.

import { intIn, makeRng, range, shuffled } from './random.js';

/** The seed every game and screenshot preset shares. */
export const WORLD_SEED = 7;

/** How far a scan reaches from the ship, in world pixels. */
export const SCAN_RANGE = 460;

/** How close the ship must park to survey a world (world radius + this). */
export const SURVEY_MARGIN = 55;

/** How close the ship must be to Haven Ring to dock. */
export const DOCK_RANGE = 110;

/** Names for the nine worlds, dealt out in orbit order. */
const WORLD_NAMES = [
  'Aethra',
  'Bralor',
  'Cindrel',
  'Duskmoor',
  'Eryndor',
  'Fenn',
  'Ghal',
  'Ivara',
  'Jorun',
];

/**
 * The nine kinds in the Reach. Gas giants and frost worlds are the only ones
 * that pay fuel when surveyed; dead worlds and anomalies are the only ones
 * that hold artifacts.
 */
const WORLD_KINDS = [
  'Ember',
  'Verdant',
  'Frost',
  'Gas Giant',
  'Dead World',
  'Anomaly',
  'Verdant',
  'Ember',
  'Frost',
];

/** Palette and surface dressing per kind. */
const KIND_STYLE = {
  'Ember': { base: '#c65a2e', dark: '#7a2d12', light: '#f2a35e', bands: true, rings: false },
  'Verdant': { base: '#4d9e57', dark: '#1f5c33', light: '#9ed69a', bands: false, rings: false },
  'Frost': { base: '#a8c8dd', dark: '#5d84a3', light: '#e8f4fb', bands: true, rings: false },
  'Gas Giant': { base: '#d9a05b', dark: '#8a5f2c', light: '#f4d9a0', bands: true, rings: true },
  'Dead World': { base: '#8d8578', dark: '#57503f', light: '#c9c0ab', bands: false, rings: false },
  'Anomaly': { base: '#8b5fd0', dark: '#4b2a86', light: '#c9a8f5', bands: false, rings: true },
};

/** Field notes: what a scan reports about a world of each kind. */
const KIND_NOTES = {
  'Ember': 'a scorched rock where rivers of lava cool into black glass.',
  'Verdant': 'green continents under slow white weather, and something grows there.',
  'Frost': 'a white marble of ice; deep radar hints at a warm ocean below.',
  'Gas Giant': 'banded storms wider than moons, rich in scoopable hydrogen.',
  'Dead World': 'a grey husk of a planet, its cities empty, its vaults unopened.',
  'Anomaly': 'the instruments refuse to agree about what this is.',
};

/** Fuel a survey pays, by kind (min, max, inclusive). */
const FUEL_YIELD = {
  'Gas Giant': [30, 58],
  'Frost': [8, 22],
  'Ember': [0, 6],
  'Verdant': [0, 6],
  'Dead World': [0, 4],
  'Anomaly': [0, 4],
};

/** Build one world's survey yield from the seeded generator. */
function makeYield(rng, kind) {
  const fuelRange = FUEL_YIELD[kind];
  return {
    credits: intIn(rng, 20, 59),
    data: intIn(rng, 12, 47),
    fuel: intIn(rng, fuelRange[0], fuelRange[1]),
    artifacts: kind === 'Dead World' || kind === 'Anomaly' ? 1 : 0,
  };
}

/**
 * Generate the whole system. Returns:
 *   star    { x, y, radius }
 *   station { x, y, radius, name }
 *   worlds  [{ name, kind, orbit, angle, radius, moons, scanned, charted, yield, note }]
 */
export function buildSystem() {
  const rng = makeRng(WORLD_SEED);
  const kinds = shuffled(rng, WORLD_KINDS);

  const star = { x: 0, y: 0, radius: 70 };
  const stationAngle = range(rng, -0.9, -0.2);
  const station = {
    x: Math.cos(stationAngle) * 175,
    y: Math.sin(stationAngle) * 175,
    radius: 26,
    name: 'Haven Ring',
  };

  const worlds = [];
  for (let i = 0; i < 9; i++) {
    const kind = kinds[i];
    const style = KIND_STYLE[kind];
    const orbit = 265 + i * 105 + range(rng, 0, 45);
    const angle = i * 2.399963 + range(rng, -0.35, 0.35);
    const radius = kind === 'Gas Giant' ? 48 : intIn(rng, 22, 34);
    const moons = kind === 'Gas Giant' ? intIn(rng, 2, 3) : intIn(rng, 0, 2);
    worlds.push({
      name: WORLD_NAMES[i],
      kind,
      style,
      orbit,
      angle,
      radius,
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      moons: Array.from({ length: moons }, (_, m) => ({
        distance: radius + 16 + m * 14,
        speed: range(rng, 0.25, 0.6) * (m % 2 === 0 ? 1 : -1),
        phase: range(rng, 0, Math.PI * 2),
        size: range(rng, 3, 5),
      })),
      note: KIND_NOTES[kind],
      yield: makeYield(rng, kind),
      scanned: false,
      charted: false,
    });
  }

  // A seeded starfield, drawn behind everything, in a wide band around the star.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const d = range(rng, 120, 1650);
    stars.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      size: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
    });
  }

  return { star, station, worlds, stars };
}

/** The world of a given kind, or undefined when the system holds none. */
export function worldOfKind(system, kind) {
  return system.worlds.find((w) => w.kind === kind);
}

/** How many worlds are charted. */
export function chartedCount(system) {
  return system.worlds.filter((w) => w.charted).length;
}

/** Total yield of every world in the system (used by the victory preset). */
export function totalYield(system) {
  const total = { credits: 0, data: 0, fuel: 0, artifacts: 0 };
  for (const w of system.worlds) {
    total.credits += w.yield.credits;
    total.data += w.yield.data;
    total.fuel += w.yield.fuel;
    total.artifacts += w.yield.artifacts;
  }
  return total;
}
