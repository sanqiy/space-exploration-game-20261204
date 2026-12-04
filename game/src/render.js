// render.js — everything the game draws on its canvas.
//
// The scene is a slice of the Veyl Reach centred on the ship: the star at
// the middle of the system, orbit rings, nine worlds with their own look,
// Haven Ring station, and the Aurora's Quill herself with engine flame and
// a fading trail. Labels name worlds the crew has seen; charted worlds earn
// a check mark. All drawing is plain canvas — no images, no fonts fetched
// from anywhere.

import { clamp } from './random.js';

/** How far the camera may zoom out as the ship gathers speed. */
const ZOOM_BASE = 0.8;
const ZOOM_FAST = 0.55;

/**
 * The camera for this frame: centred on the ship, zooming out gently with
 * speed so fast flight still reads.
 */
export function cameraFor(canvas, ship, speed) {
  const zoom = clamp(ZOOM_BASE - speed * 0.0007, ZOOM_FAST, ZOOM_BASE);
  return {
    x: ship.x,
    y: ship.y,
    zoom,
    ox: canvas.width / 2,
    oy: canvas.height / 2,
  };
}

/** Convert a world point to screen pixels under a camera. */
export function worldToScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + camera.ox,
    y: (y - camera.y) * camera.zoom + camera.oy,
  };
}

/** Convert a screen point back to world coordinates. */
export function screenToWorld(camera, x, y) {
  return {
    x: (x - camera.ox) / camera.zoom + camera.x,
    y: (y - camera.oy) / camera.zoom + camera.y,
  };
}

/** Draw the whole scene for one frame. `fx` holds transient effects. */
export function drawScene(ctx, canvas, system, ship, trail, fx, time) {
  const speed = Math.hypot(ship.vx, ship.vy);
  const camera = cameraFor(canvas, ship, speed);
  const w = canvas.width;
  const h = canvas.height;

  // Deep space.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#070b1d');
  sky.addColorStop(0.55, '#0a1030');
  sky.addColorStop(1, '#120a24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(camera.ox, camera.oy);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawStarfield(ctx, system.stars, time);
  drawStar(ctx, system.star, time);
  drawOrbits(ctx, system);
  drawStation(ctx, system.station, time);
  for (const world of system.worlds) drawWorld(ctx, world, time);
  drawTrail(ctx, trail);
  drawShip(ctx, ship);
  if (fx.scanPulse) drawScanPulse(ctx, ship, fx.scanPulse);
  if (fx.surveyFlash) drawSurveyFlash(ctx, ship, fx.surveyFlash);

  ctx.restore();

  drawLabels(ctx, camera, system, ship);
}

function drawStarfield(ctx, stars, time) {
  for (const s of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * 0.0012 + s.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, star, time) {
  const pulse = 1 + 0.04 * Math.sin(time * 0.0009);
  const glow = ctx.createRadialGradient(
    star.x, star.y, star.radius * 0.4,
    star.x, star.y, star.radius * 4.2 * pulse,
  );
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 4.2 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(
    star.x - 14, star.y - 14, 6,
    star.x, star.y, star.radius,
  );
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.6, '#ffd27a');
  body.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawOrbits(ctx, system) {
  ctx.strokeStyle = 'rgba(150, 170, 230, 0.16)';
  ctx.lineWidth = 1;
  for (const world of system.worlds) {
    ctx.beginPath();
    ctx.arc(0, 0, world.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 175, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, station, time) {
  const blink = (Math.sin(time * 0.004) + 1) / 2;
  ctx.save();
  ctx.translate(station.x, station.y);
  // Ring hull.
  ctx.strokeStyle = '#b9c6e8';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5f6f9e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius - 9, 0, Math.PI * 2);
  ctx.stroke();
  // Spokes and hub.
  ctx.beginPath();
  ctx.moveTo(-station.radius, 0);
  ctx.lineTo(station.radius, 0);
  ctx.moveTo(0, -station.radius);
  ctx.lineTo(0, station.radius);
  ctx.stroke();
  ctx.fillStyle = '#dfe8ff';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  // Docking beacon.
  ctx.fillStyle = `rgba(120, 255, 170, ${0.35 + 0.65 * blink})`;
  ctx.beginPath();
  ctx.arc(station.radius + 4, -station.radius - 4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWorld(ctx, world, time) {
  const { x, y, radius, style } = world;
  ctx.save();
  ctx.translate(x, y);

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, radius * 0.8, 0, 0, radius * 1.55);
  glow.addColorStop(0, hexAlpha(style.light, 0.22));
  glow.addColorStop(1, hexAlpha(style.light, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Body.
  const body = ctx.createRadialGradient(
    -radius * 0.35, -radius * 0.35, radius * 0.1,
    0, 0, radius,
  );
  body.addColorStop(0, style.light);
  body.addColorStop(0.55, style.base);
  body.addColorStop(1, style.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Bands for banded kinds.
  if (style.bands) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = style.light;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(-radius, i * radius * 0.42 - radius * 0.09, radius * 2, radius * 0.18);
    }
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = style.dark;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(-radius, i * radius * 0.42 + radius * 0.12, radius * 2, radius * 0.1);
    }
    ctx.restore();
  }

  // Craters for the dead world.
  if (world.kind === 'Dead World') {
    ctx.fillStyle = 'rgba(40, 34, 24, 0.35)';
    const craters = [[-8, 4, 6], [10, -8, 4], [2, 12, 5], [-14, -10, 3]];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rings.
  if (style.rings) {
    ctx.save();
    ctx.rotate(-0.35);
    ctx.strokeStyle = hexAlpha(style.light, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.7, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexAlpha(style.light, 0.28);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.95, radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // The anomaly shimmers.
  if (world.kind === 'Anomaly') {
    ctx.strokeStyle = `rgba(220, 190, 255, ${0.25 + 0.2 * Math.sin(time * 0.003)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 7 + 3 * Math.sin(time * 0.002), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Moons.
  for (const moon of world.moons) {
    const a = time * 0.00035 * moon.speed + moon.phase;
    const mx = Math.cos(a) * moon.distance;
    const my = Math.sin(a) * moon.distance;
    ctx.fillStyle = '#c8cede';
    ctx.beginPath();
    ctx.arc(mx, my, moon.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTrail(ctx, trail) {
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    const fade = (i + 1) / trail.length;
    ctx.globalAlpha = fade * 0.5;
    ctx.fillStyle = '#ffb46a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1 + fade * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flicker = 12 + Math.random() * 9;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flicker - 12, 0);
    flame.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.75)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -4.5);
    ctx.lineTo(-10 - flicker - 12, 0);
    ctx.lineTo(-10, 4.5);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a swept survey dart.
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#7d8db5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit and survey dish.
  ctx.fillStyle = '#58c8ef';
  ctx.beginPath();
  ctx.arc(5, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9d4ef';
  ctx.fillRect(-13, -2, 3, 4);
  ctx.restore();
}

function drawScanPulse(ctx, ship, pulse) {
  const age = pulse.age / pulse.life;
  ctx.strokeStyle = `rgba(110, 220, 255, ${0.8 * (1 - age)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, pulse.radius * age, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSurveyFlash(ctx, ship, flash) {
  const age = flash.age / flash.life;
  ctx.strokeStyle = `rgba(255, 240, 180, ${0.9 * (1 - age)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, flash.radius * (0.4 + 0.6 * age), 0, Math.PI * 2);
  ctx.stroke();
}

function drawLabels(ctx, camera, system, ship) {
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const world of system.worlds) {
    const s = worldToScreen(camera, world.x, world.y);
    if (s.x < -80 || s.x > camera.ox * 2 + 80 || s.y < -40 || s.y > camera.oy * 2 + 60) continue;
    const label = world.charted
      ? `${world.name} ✓`
      : world.scanned
        ? `${world.name} — ${world.kind}`
        : world.name;
    ctx.fillStyle = world.charted ? '#8fe6a8' : 'rgba(225, 232, 255, 0.92)';
    ctx.fillText(label, s.x, s.y - (world.radius * camera.zoom + 10));
  }
  const home = worldToScreen(camera, system.station.x, system.station.y);
  ctx.fillStyle = 'rgba(225, 232, 255, 0.92)';
  ctx.fillText('Haven Ring', home.x, home.y - (system.station.radius * camera.zoom + 10));

  // Autopilot target marker.
  if (ship.target) {
    const t = worldToScreen(camera, ship.target.x, ship.target.y);
    ctx.strokeStyle = 'rgba(120, 255, 170, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, (ship.target.radius + 14) * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** '#rrggbb' plus an alpha, as an rgba() string. */
function hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
