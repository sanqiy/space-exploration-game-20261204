// audio.js — synthesised sound for Starlight Cartographer.
//
// No audio files: every sound is an oscillator (or a short burst of filtered
// noise) built in WebAudio. The ambient pad starts on the first user
// gesture, so browsers never autoplay it; M mutes everything. Every call is
// guarded, so a headless browser or a missing AudioContext simply stays
// silent instead of breaking the game.

/** A fresh audio engine. Nothing sounds until unlock() runs. */
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    padNodes: null,
    thrustNodes: null,
  };
}

/** Create the context and master gain (call from a user gesture). */
export function unlockAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    startPad(audio);
  } catch {
    audio.ctx = null;
  }
}

/** A quiet two-oscillator pad that hums under the whole mission. */
function startPad(audio) {
  try {
    const ctx = audio.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.045;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 55;
    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 82.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    oscA.start();
    oscB.start();
    lfo.start();
    audio.padNodes = { oscA, oscB, lfo, gain };
  } catch {
    audio.padNodes = null;
  }
}

/** A short tone: frequency, seconds, shape and volume. */
function blip(audio, freq, seconds, type, volume, slideTo) {
  if (!audio.ctx || !audio.master) return;
  try {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  } catch {
    // Silence is always an acceptable fallback.
  }
}

/** The scan ping: a rising sine that answers back. */
export function playScan(audio) {
  blip(audio, 620, 0.45, 'sine', 0.22, 1240);
}

/** The survey chime: two notes landing a discovery. */
export function playSurvey(audio) {
  blip(audio, 523, 0.3, 'triangle', 0.22);
  setTimeout(() => blip(audio, 784, 0.5, 'triangle', 0.2), 110);
}

/** The docking thunk: low, then a warm confirmation. */
export function playDock(audio) {
  blip(audio, 140, 0.35, 'sine', 0.3, 70);
  setTimeout(() => blip(audio, 392, 0.4, 'triangle', 0.18), 160);
}

/** The victory arpeggio. */
export function playWin(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => {
    setTimeout(() => blip(audio, freq, 0.55, 'triangle', 0.2), i * 140);
  });
}

/** The empty-tanks warning. */
export function playWarning(audio) {
  blip(audio, 220, 0.3, 'square', 0.1, 180);
}

/**
 * Start or stop the soft thrust noise while the engine burns.
 * A looped noise buffer through a low-pass filter, gain tied to thrust.
 */
export function setThrustSound(audio, on) {
  if (!audio.ctx || !audio.master) return;
  try {
    if (on && !audio.thrustNodes) {
      const ctx = audio.ctx;
      const length = ctx.sampleRate * 1;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      source.start();
      audio.thrustNodes = { source, gain };
    } else if (!on && audio.thrustNodes) {
      audio.thrustNodes.source.stop();
      audio.thrustNodes = null;
    }
  } catch {
    audio.thrustNodes = null;
  }
}

/** Mute or unmute everything; returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}
