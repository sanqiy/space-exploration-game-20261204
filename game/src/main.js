// main.js — Starlight Cartographer: game state, loop, rules and presets.
//
// This is the entry point the page loads. It assembles the modules into one
// game: the survey ship Aurora's Quill, the seeded Veyl Reach, and the rules
// that turn fuel into a clock — scan worlds to learn what they are, fly to
// them, survey them to chart them, and bring the finished atlas home to
// Haven Ring. `?shot=` presets stage the game for screenshots.

import {
  buildSystem,
  chartedCount,
  totalYield,
  worldOfKind,
  SCAN_RANGE,
  DOCK_RANGE,
} from './world.js';
import {
  createShip,
  stepShip,
  distance,
  setAutopilot,
  cancelAutopilot,
  updateArrival,
  shipSpeed,
} from './ship.js';
import { createLog, addLog } from './log.js';
import {
  createInput,
  attachKeyboard,
  attachMouse,
  drainQueue,
  takeClick,
  keyHeld,
} from './input.js';
import { drawScene, worldToScreen, screenToWorld, cameraFor } from './render.js';
import {
  bindHud,
  updateHud,
  updateLogPanel,
  updateActions,
  showScreen,
  fillVictory,
  fillGameOver,
} from './ui.js';
import {
  createAudio,
  unlockAudio,
  playScan,
  playSurvey,
  playDock,
  playWin,
  playWarning,
  setThrustSound,
  toggleMute,
} from './audio.js';
import { clamp } from './random.js';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const hud = bindHud();
const input = createInput();
const audio = createAudio();

/** The whole mission state, reset on every restart. */
let system;
let ship;
let log;
let state;
let trail;
let fx;
/** The parked world the arrival line was last logged for. */
let lastArrived = null;

function resetMission() {
  system = buildSystem();
  ship = createShip(system.station.x, system.station.y);
  log = createLog();
  state = {
    phase: 'title', // title | play | won | lost
    fuel: 100,
    credits: 0,
    data: 0,
    artifacts: 0,
    charted: 0,
    day: 1,
    score: 0,
    rank: '',
    stranded: 0,
    warned: false,
  };
  trail = [];
  fx = { scanPulse: null, surveyFlash: null };
  lastArrived = null;
}

resetMission();

/** Rank for a finished survey score. */
export function rankFor(score) {
  if (score >= 1400) return 'Master Cartographer';
  if (score >= 1000) return 'Senior Cartographer';
  if (score >= 600) return 'Cartographer';
  return 'Junior Cartographer';
}

/** Survey score: the haul, plus a bonus for finishing early. */
function surveyScore() {
  return (
    state.credits +
    state.data * 2 +
    state.artifacts * 150 +
    Math.max(0, 30 - state.day) * 20
  );
}

function nearHome() {
  return distance(ship.x, ship.y, system.station.x, system.station.y) < DOCK_RANGE;
}

function startGame() {
  if (state.phase === 'play') return;
  if (state.phase !== 'title') resetMission();
  state.phase = 'play';
  showScreen(hud, null);
  addLog(log, "Aurora's Quill away from Haven Ring. Chart all nine worlds of the Veyl Reach.");
  updateLogPanel(hud, log);
}

function restartGame() {
  resetMission();
  startGame();
}

function winGame() {
  state.phase = 'won';
  state.score = surveyScore();
  state.rank = rankFor(state.score);
  fillVictory(hud, state, state.rank, state.score);
  showScreen(hud, 'end');
  playWin(audio);
  addLog(log, `Atlas complete. Rank: ${state.rank}. The Reach is charted.`);
  updateLogPanel(hud, log);
}

function loseGame() {
  state.phase = 'lost';
  setThrustSound(audio, false);
  fillGameOver(
    hud,
    'ADRIFT IN THE DARK',
    `The tanks ran dry on day ${state.day} with ${state.charted} of 9 worlds charted. ` +
      'No rescue comes this far out.',
  );
  showScreen(hud, 'over');
  playWarning(audio);
  addLog(log, 'Signal lost. The Quill drifts, cold and dark, beyond the last beacon.');
  updateLogPanel(hud, log);
}

/** Scan every uncharted world in range and report what the crew learns. */
function doScan() {
  if (state.phase !== 'play') return;
  unlockAudio(audio);
  const found = [];
  for (const world of system.worlds) {
    if (world.scanned) continue;
    if (distance(ship.x, ship.y, world.x, world.y) <= SCAN_RANGE + world.radius) {
      world.scanned = true;
      found.push(world);
      addLog(log, `Scanned ${world.name}: ${world.kind} — ${world.note}`);
    }
  }
  if (found.length === 0) addLog(log, 'Scan complete — nothing new in range.');
  fx.scanPulse = { age: 0, life: 0.9, radius: SCAN_RANGE };
  playScan(audio);
  updateLogPanel(hud, log);
}

/** Survey the parked world, or dock at Haven Ring when parked on nothing. */
function doSurveyOrDock() {
  if (state.phase !== 'play') return;
  unlockAudio(audio);
  const parked = ship.arrivedAt;
  if (parked && !parked.charted) {
    const y = parked.yield;
    parked.charted = true;
    state.charted = chartedCount(system);
    state.credits += y.credits;
    state.data += y.data;
    state.fuel = Math.min(100, state.fuel + y.fuel);
    state.artifacts += y.artifacts;
    state.day += 1;
    let line =
      `Charted ${parked.name} (${parked.kind}): +${y.fuel} fuel, ` +
      `+${y.credits} credits, +${y.data} data.`;
    if (y.artifacts > 0) line += ` +${y.artifacts} artifact.`;
    addLog(log, line);
    fx.surveyFlash = { age: 0, life: 0.7, radius: parked.radius + 60 };
    playSurvey(audio);
    updateLogPanel(hud, log);
    return;
  }
  if (nearHome()) doDock();
}

function doDock() {
  state.fuel = 100;
  state.stranded = 0;
  state.warned = false;
  addLog(log, 'Docked at Haven Ring — tanks refilled to 100%.');
  playDock(audio);
  updateLogPanel(hud, log);
  if (state.charted >= 9) winGame();
}

/** Park the ship beside a world, nose pointing at it, as if just arrived. */
function parkBeside(world) {
  const dx = world.x;
  const dy = world.y;
  const len = Math.hypot(dx, dy) || 1;
  const standOff = world.radius + 50;
  ship.x = world.x - (dx / len) * standOff;
  ship.y = world.y - (dy / len) * standOff;
  ship.angle = Math.atan2(world.y - ship.y, world.x - ship.x);
  ship.vx = 0;
  ship.vy = 0;
  ship.arrivedAt = world;
}

/** Chart a world the scripted way: yields paid, log written, no animation. */
function chartScripted(world) {
  world.scanned = true;
  world.charted = true;
  const y = world.yield;
  state.credits += y.credits;
  state.data += y.data;
  state.artifacts += y.artifacts;
  state.charted = chartedCount(system);
  let line =
    `Charted ${world.name} (${world.kind}): +${y.fuel} fuel, ` +
    `+${y.credits} credits, +${y.data} data.`;
  if (y.artifacts > 0) line += ` +${y.artifacts} artifact.`;
  addLog(log, line);
}

/** Stage the game for a screenshot: ?shot=start | play | survey | end. */
function applyShotPreset() {
  const shot = new URLSearchParams(window.location.search).get('shot') || 'start';
  if (shot === 'start') {
    showScreen(hud, 'start');
    return;
  }
  if (shot === 'play') {
    // Mid-mission: three worlds charted, parked at the fourth.
    for (const world of system.worlds.slice(0, 3)) {
      addLog(log, `Scanned ${world.name}: ${world.kind} — ${world.note}`);
      chartScripted(world);
    }
    const next = system.worlds[3];
    next.scanned = true;
    parkBeside(next);
    state.fuel = 59;
    state.day = 4;
    state.phase = 'play';
    showScreen(hud, null);
    return;
  }
  if (shot === 'survey') {
    // Beside the gas giant, scan ring still rippling out, two worlds done.
    for (const world of system.worlds.slice(0, 2)) {
      addLog(log, `Scanned ${world.name}: ${world.kind} — ${world.note}`);
      chartScripted(world);
    }
    const giant = worldOfKind(system, 'Gas Giant');
    giant.scanned = true;
    addLog(log, `Scanned ${giant.name}: ${giant.kind} — ${giant.note}`);
    parkBeside(giant);
    fx.scanPulse = { age: 0.3, life: 0.9, radius: SCAN_RANGE };
    state.fuel = 74;
    state.day = 3;
    state.phase = 'play';
    showScreen(hud, null);
    return;
  }
  if (shot === 'end') {
    // The finished atlas: every world charted, victory screen up.
    for (const world of system.worlds) {
      addLog(log, `Scanned ${world.name}: ${world.kind} — ${world.note}`);
      chartScripted(world);
    }
    const totals = totalYield(system);
    state.credits = totals.credits;
    state.data = totals.data;
    state.artifacts = totals.artifacts;
    state.day = 9;
    state.fuel = 100;
    winGame();
  }
}

/** Handle one click: a world or the station gets an autopilot course. */
function handleClick(click) {
  if (state.phase !== 'play') return;
  unlockAudio(audio);
  const world = screenToWorld(
    cameraFor(canvas, ship, shipSpeed(ship)),
    click.x,
    click.y,
  );
  let best = null;
  let bestDist = Infinity;
  for (const target of [...system.worlds, system.station]) {
    const d = distance(world.x, world.y, target.x, target.y);
    const reach = target.radius + 34;
    if (d < reach && d < bestDist) {
      best = target;
      bestDist = d;
    }
  }
  if (best) {
    setAutopilot(ship, best);
    addLog(log, `Course set for ${best.name}. Autopilot engaged.`);
    updateLogPanel(hud, log);
  } else {
    cancelAutopilot(ship);
  }
}

function handleAction(action) {
  if (action === 'scan') doScan();
  else if (action === 'survey') doSurveyOrDock();
  else if (action === 'mute') {
    const muted = toggleMute(audio);
    hud.muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  } else if (action === 'launch') {
    if (state.phase === 'title') startGame();
    else if (state.phase === 'won' || state.phase === 'lost') restartGame();
  } else if (action === 'restart') {
    restartGame();
  }
}

// --- wiring ---------------------------------------------------------------

attachKeyboard(input);
attachMouse(input, canvas);

hud.launchBtn.addEventListener('click', () => {
  unlockAudio(audio);
  startGame();
});
hud.restartBtn.addEventListener('click', () => {
  unlockAudio(audio);
  restartGame();
});
hud.restartOverBtn.addEventListener('click', () => {
  unlockAudio(audio);
  restartGame();
});
hud.scanBtn.addEventListener('click', () => doScan());
hud.surveyBtn.addEventListener('click', () => doSurveyOrDock());
hud.dockBtn.addEventListener('click', () => {
  if (state.phase === 'play' && nearHome()) doDock();
});
hud.muteBtn.addEventListener('click', () => {
  unlockAudio(audio);
  const muted = toggleMute(audio);
  hud.muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
});
canvas.addEventListener('pointerdown', () => unlockAudio(audio));

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// --- the loop ---------------------------------------------------------------

let lastTime = performance.now();

function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;

  for (const action of drainQueue(input)) handleAction(action);
  const click = takeClick(input);
  if (click) handleClick(click);

  if (state.phase === 'play') {
    const thrust = keyHeld(input, 'w', 'arrowup');
    const turn =
      (keyHeld(input, 'a', 'arrowleft') ? -1 : 0) +
      (keyHeld(input, 'd', 'arrowright') ? 1 : 0);
    const burned = stepShip(ship, { thrust, turn }, dt, state.fuel);
    state.fuel = Math.max(0, state.fuel - burned);
    setThrustSound(audio, ship.thrusting && state.fuel > 0);
    updateArrival(ship, 140);

    // The ship just parked at a world: say so once, and point at the survey.
    if (ship.arrivedAt && ship.arrivedAt !== lastArrived) {
      addLog(log, `Arrived at ${ship.arrivedAt.name}. Press E to survey it.`);
      updateLogPanel(hud, log);
    }
    lastArrived = ship.arrivedAt;

    if (ship.thrusting) {
      trail.push({ x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14 });
      if (trail.length > 26) trail.shift();
    } else if (trail.length > 0) {
      trail.shift();
    }

    if (fx.scanPulse) {
      fx.scanPulse.age += dt;
      if (fx.scanPulse.age >= fx.scanPulse.life) fx.scanPulse = null;
    }
    if (fx.surveyFlash) {
      fx.surveyFlash.age += dt;
      if (fx.surveyFlash.age >= fx.surveyFlash.life) fx.surveyFlash = null;
    }

    // Empty tanks: a few seconds of drift to reach Haven Ring, then the dark.
    if (state.fuel <= 0) {
      if (!state.warned) {
        state.warned = true;
        addLog(log, 'Fuel exhausted — drifting. Reach Haven Ring or be lost.');
        playWarning(audio);
        updateLogPanel(hud, log);
      }
      if (!nearHome()) {
        state.stranded += dt;
        if (state.stranded >= 4) loseGame();
      } else {
        state.stranded = 0;
      }
    } else {
      state.stranded = 0;
    }
  }

  drawScene(ctx, canvas, system, ship, trail, fx, now);
  updateHud(hud, state);
  updateActions(hud, state, ship, nearHome(), state.fuel <= 0 && !nearHome() ? 4 - state.stranded : null);
  requestAnimationFrame(frame);
}

applyShotPreset();
updateHud(hud, state);
updateLogPanel(hud, log);
requestAnimationFrame(frame);

/**
 * A small handle for automated tests: live state, the system, the ship, and
 * a world-to-screen helper so a test can click exactly on a world.
 */
window.__cartographer = {
  get state() {
    return state;
  },
  get system() {
    return system;
  },
  get ship() {
    return ship;
  },
  get log() {
    return log;
  },
  worldScreen(x, y) {
    return worldToScreen(cameraFor(canvas, ship, shipSpeed(ship)), x, y);
  },
  rankFor,
};
