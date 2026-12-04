// random.js — a small seeded random number source for Starlight Cartographer.
//
// The whole star system is generated from one seed, so every playthrough (and
// every screenshot preset) sees the same Veyl Reach. The generator below is
// mulberry32, a compact 32-bit PRNG with a long enough period for world
// generation and starfield placement.

/**
 * Build a mulberry32 generator from an integer seed.
 * Returns a function that yields a float in [0, 1) on every call.
 */
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max] inclusive. */
export function intIn(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of `items`, chosen uniformly. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/**
 * A shuffled copy of `items` (Fisher-Yates), driven by the seeded generator
 * so the order is stable for a given seed.
 */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/** Clamp `value` into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation between a and b by t in [0, 1]. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
