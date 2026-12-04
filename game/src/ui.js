// ui.js — the HUD, the ship's log panel, the hint bar and the screens.
//
// The game canvas is the view; everything the crew reads lives in DOM
// around it: the resource bar across the top, the log down the left, the
// hint along the bottom, and full-screen overlays for the title, the victory
// and the game over. Buttons mirror the keyboard so the whole game is
// playable with a mouse alone.

import { recentLog } from './log.js';

/** Grab the HUD elements once, by id. */
export function bindHud() {
  const byId = (id) => document.getElementById(id);
  return {
    fuel: byId('hud-fuel'),
    credits: byId('hud-credits'),
    data: byId('hud-data'),
    artifacts: byId('hud-artifacts'),
    charted: byId('hud-charted'),
    day: byId('hud-day'),
    fuelBar: byId('fuel-bar-fill'),
    logList: byId('log-list'),
    hint: byId('hint-bar'),
    scanBtn: byId('btn-scan'),
    surveyBtn: byId('btn-survey'),
    dockBtn: byId('btn-dock'),
    launchBtn: byId('btn-launch'),
    restartBtn: byId('btn-restart'),
    restartOverBtn: byId('btn-restart-over'),
    muteBtn: byId('btn-mute'),
    screenStart: byId('screen-start'),
    screenEnd: byId('screen-end'),
    screenOver: byId('screen-over'),
    endTitle: byId('end-title'),
    endStats: byId('end-stats'),
    endRank: byId('end-rank'),
    overTitle: byId('over-title'),
    overText: byId('over-text'),
  };
}

/** Refresh the resource bar from the game state. */
export function updateHud(hud, state) {
  hud.fuel.textContent = `${Math.round(state.fuel)}%`;
  hud.credits.textContent = String(state.credits);
  hud.data.textContent = String(state.data);
  hud.artifacts.textContent = String(state.artifacts);
  hud.charted.textContent = `${state.charted} / 9`;
  hud.day.textContent = `DAY ${state.day}`;
  hud.fuelBar.style.width = `${Math.max(0, Math.min(100, state.fuel))}%`;
  hud.fuelBar.classList.toggle('low', state.fuel <= 25);
}

/** Render the last few log lines into the panel. */
export function updateLogPanel(hud, log) {
  const lines = recentLog(log, 7);
  hud.logList.innerHTML = '';
  for (const line of lines) {
    const li = document.createElement('li');
    li.textContent = line;
    hud.logList.appendChild(li);
  }
  hud.logList.scrollTop = hud.logList.scrollHeight;
}

/**
 * The contextual hint and which action buttons are live right now.
 * The parked world always wins over the dock hint: a world sitting next to
 * Haven Ring must stay surveyable while the ship is parked on it.
 */
export function updateActions(hud, state, ship, nearHome, strandedIn) {
  const parked = ship.arrivedAt;
  const parkedUncharted = parked && !parked.charted;
  hud.surveyBtn.disabled = !(state.phase === 'play' && parkedUncharted);
  // Docking is live at Haven Ring whenever no uncharted world is parked:
  // parked on a charted world, E docks just the same.
  hud.dockBtn.disabled = !(state.phase === 'play' && nearHome && !parkedUncharted);
  hud.scanBtn.disabled = state.phase !== 'play';

  let hint;
  if (state.phase === 'title') {
    hint = 'Press ENTER or LAUNCH to begin the survey.';
  } else if (state.phase === 'won') {
    hint = 'The atlas is complete. Press R to fly it again.';
  } else if (state.phase === 'lost') {
    hint = 'Press R to try the Reach again.';
  } else if (strandedIn !== null) {
    hint = `Tanks dry — adrift in ${Math.ceil(strandedIn)}s. No rescue out here.`;
  } else if (parkedUncharted) {
    hint = `Parked at ${parked.name} (${parked.kind}). Press E or SURVEY to chart it.`;
  } else if (parked) {
    hint = `${parked.name} is charted. Fly on — click another world.`;
  } else if (nearHome) {
    hint = state.charted >= 9
      ? 'All nine worlds charted. Press E or DOCK to bring the atlas home.'
      : 'Haven Ring — press E or DOCK to refuel.';
  } else if (ship.target) {
    hint = `Autopilot flying to ${ship.target.name}. Click empty space to take the helm.`;
  } else {
    hint = 'W thrust · A / D turn · Click a world to fly there · SPACE scan · E survey / dock';
  }
  if (hud.hint.textContent !== hint) hud.hint.textContent = hint;
}

/** Show exactly one of the three full-screen overlays (or none). */
export function showScreen(hud, which) {
  hud.screenStart.classList.toggle('hidden', which !== 'start');
  hud.screenEnd.classList.toggle('hidden', which !== 'end');
  hud.screenOver.classList.toggle('hidden', which !== 'over');
}

/** Fill in the victory overlay: totals, rank and the score behind it. */
export function fillVictory(hud, state, rank, score) {
  hud.endTitle.textContent = 'THE REACH IS CHARTED';
  hud.endStats.textContent =
    `9 / 9 worlds charted · ${state.credits} credits · ${state.data} data · ` +
    `${state.artifacts} artifacts · Day ${state.day}`;
  hud.endRank.textContent = `Rank: ${rank} — survey score ${score}`;
}

/** Fill in the game-over overlay. */
export function fillGameOver(hud, title, text) {
  hud.overTitle.textContent = title;
  hud.overText.textContent = text;
}
