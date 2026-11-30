// Sound for Ember Isle: tiny WebAudio synth blips, no audio files, no network.
// One clear job: own the sounds, nothing else.

/** A sound player; created lazily on the first user gesture. */
export function makeAudio() {
  return { ctx: null, muted: false };
}

/** Create the AudioContext on demand (browsers require a gesture first). */
function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
  } catch {
    return null;
  }
  return audio.ctx;
}

/** Play one short oscillator blip. */
function blip(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

/** The game's named sounds. */
export const sfx = {
  chop(audio) { blip(audio, 180, 0.08, 'square', 0.12, 90); },
  pickup(audio) { blip(audio, 660, 0.12, 'sine', 0.14, 990); },
  craft(audio) { blip(audio, 440, 0.1, 'triangle', 0.16, 660); blip(audio, 880, 0.14, 'sine', 0.1, 880); },
  eat(audio) { blip(audio, 520, 0.09, 'sine', 0.12, 700); },
  hurt(audio) { blip(audio, 140, 0.25, 'sawtooth', 0.18, 70); },
  wolf(audio) { blip(audio, 220, 0.4, 'sawtooth', 0.1, 110); },
  swing(audio) { blip(audio, 300, 0.1, 'triangle', 0.1, 160); },
  win(audio) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(audio, f, 0.22, 'sine', 0.14), i * 130)); },
  lose(audio) { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(audio, f, 0.25, 'triangle', 0.12), i * 150)); },
  fire(audio) { blip(audio, 90, 0.3, 'sine', 0.07, 60); },
};
