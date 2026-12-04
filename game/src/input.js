// input.js — keyboard and mouse for Starlight Cartographer.
//
// Keyboard: W / arrows to fly, SPACE to scan, E to survey or dock, ENTER to
// launch, R to restart, M to mute. Mouse: click a world (or the station) to
// let the autopilot fly there; click empty space to take manual control
// again. The module only reports state and clicks — the game rules live in
// main.js.

/** Fresh input state: which movement keys are held, and the last click. */
export function createInput() {
  return {
    keys: new Set(),
    /** The most recent canvas click in screen pixels, or null. */
    click: null,
    /** Queued one-shot actions: 'scan' | 'survey' | 'launch' | 'restart' | 'mute'. */
    queue: [],
  };
}

const KEY_ACTIONS = {
  ' ': 'scan',
  Space: 'scan',
  e: 'survey',
  E: 'survey',
  Enter: 'launch',
  r: 'restart',
  R: 'restart',
  m: 'mute',
  M: 'mute',
};

/** Wire keyboard listeners onto the window. */
export function attachKeyboard(input) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      // Holding SPACE would re-scan every repeat; the action queue takes
      // one entry per physical press.
      if (event.key === ' ' || event.key === 'Spacebar') event.preventDefault();
      return;
    }
    input.keys.add(event.key.toLowerCase());
    const action = KEY_ACTIONS[event.key];
    if (action) {
      input.queue.push(action);
      if (action === 'scan') event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());
}

/** Whether a movement key is currently held. */
export function keyHeld(input, ...names) {
  return names.some((name) => input.keys.has(name));
}

/**
 * Wire canvas clicks. The handler converts the click to screen pixels
 * relative to the canvas and stores it for the game loop to pick up.
 */
export function attachMouse(input, canvas) {
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  });
}

/** Take and clear the queued one-shot actions. */
export function drainQueue(input) {
  const actions = input.queue;
  input.queue = [];
  return actions;
}

/** Take and clear the last click, or null when there was none. */
export function takeClick(input) {
  const click = input.click;
  input.click = null;
  return click;
}
