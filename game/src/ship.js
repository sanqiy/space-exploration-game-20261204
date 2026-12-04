// ship.js — the survey ship Aurora's Quill: thrust, drift and autopilot.
//
// The ship is a point with a heading and a velocity. Manual thrust pushes it
// along its nose and drinks fuel fast; the autopilot steers itself toward a
// chosen world and sips fuel instead, which is the whole route-planning
// decision of the game: burn hard and arrive soon, or let the autopilot save
// the tanks for the long way out.

import { clamp } from './random.js';

/** Thrust acceleration, world pixels per second squared. */
export const THRUST_ACCEL = 110;
/** How fast the ship turns, radians per second. */
export const TURN_RATE = 3.2;
/** Top speed, world pixels per second. */
export const MAX_SPEED = 320;
/** Drag: velocity keeps this fraction after one second of coasting. */
export const DRIFT_KEEP = 0.82;
/** Fuel burned per second of manual thrust, in percent. */
export const MANUAL_BURN = 5.0;
/** Fuel burned per second while the autopilot is thrusting. */
export const AUTO_BURN = 1.1;
/** Autopilot thrusts at this fraction of full power. */
export const AUTO_POWER = 0.62;

/** A fresh ship, parked beside Haven Ring, nose pointing out into the Reach. */
export function createShip(homeX, homeY) {
  return {
    x: homeX + 46,
    y: homeY + 30,
    angle: 0.6,
    vx: 0,
    vy: 0,
    thrusting: false,
    /** The world (or station) the autopilot is flying to, or null. */
    target: null,
    /** The world the ship is parked at, or null. */
    arrivedAt: null,
  };
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Smallest signed turn from angle `from` to angle `to`, in (-PI, PI]. */
export function angleDifference(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One physics step. `controls` is { thrust, turn } with turn in [-1, 1];
 * `fuel` is the ship's current fuel percent. Returns the fuel burned by this
 * step so the caller can subtract it. Autopilot overrides manual controls
 * while a target is set.
 */
export function stepShip(ship, controls, dt, fuel) {
  let burned = 0;
  let thrust = controls.thrust;
  let turn = controls.turn;

  if (ship.target) {
    const want = Math.atan2(ship.target.y - ship.y, ship.target.x - ship.x);
    const diff = angleDifference(ship.angle, want);
    const dist = distance(ship.x, ship.y, ship.target.x, ship.target.y);
    const arriveAt = ship.target.radius + 55;
    turn = clamp(diff * 2.2, -1, 1);
    if (dist <= arriveAt) {
      const reached = ship.target;
      ship.target = null;
      // Only worlds can be parked at for a survey; the station is a dock,
      // not a survey target, so it never becomes an arrival.
      ship.arrivedAt = reached.kind ? reached : null;
      ship.vx *= 0.12;
      ship.vy *= 0.12;
      return 0;
    }
    // Closing speed toward the target (positive means approaching). Far out
    // the autopilot burns; close in it coasts — but it still nudges whenever
    // the ship is barely closing, so it can never stall inside the approach
    // band with no thrust and no arrival.
    const ux = (ship.target.x - ship.x) / dist;
    const uy = (ship.target.y - ship.y) / dist;
    const closing = ship.vx * ux + ship.vy * uy;
    thrust = dist > arriveAt + 130 || closing < 55;
    if (dist < arriveAt + 260 && Math.abs(diff) > 0.9) thrust = false;
  }

  ship.angle += turn * TURN_RATE * dt;
  if (thrust && fuel > 0) {
    const power = ship.target ? AUTO_POWER : 1;
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * power * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * power * dt;
    burned = (ship.target ? AUTO_BURN : MANUAL_BURN) * dt;
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }

  // Gentle drag, then a hard cap on speed.
  const keep = Math.pow(DRIFT_KEEP, dt);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return burned;
}

/** Current speed, world pixels per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Point the autopilot at a world or the station; clears any parked arrival. */
export function setAutopilot(ship, target) {
  ship.target = target;
  ship.arrivedAt = null;
}

/** Drop back to manual control. */
export function cancelAutopilot(ship) {
  ship.target = null;
}

/**
 * Forget a parked arrival once the ship has really flown away from that
 * world (beyond its parking ring plus a margin), so the SURVEY hint does not
 * linger after departure — but not before, so a world parked next to Haven
 * Ring stays surveyable while the ship sits there.
 */
export function updateArrival(ship, margin) {
  if (!ship.arrivedAt) return;
  const parked = ship.arrivedAt;
  const d = distance(ship.x, ship.y, parked.x, parked.y);
  if (d > parked.radius + 55 + margin) ship.arrivedAt = null;
}
