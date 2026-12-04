// Starlight Cartographer — sound. Tiny WebAudio synth, no audio files: a
// soft thrust hum, a pickup blip, a discovery chord and a damage thud. All
// of it is optional and guarded, so the game plays silently when audio is
// unavailable (headless screenshots) or muted.
export function createAudio() {
  return { ctx: null, muted: false, hum: null, humGain: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    return audio.ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture so the browser lets sound start. */
export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(audio, freq, dur, type, vol, when) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  try {
    const t = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  } catch {
    // Sound never blocks the game.
  }
}

export function playPickup(audio) {
  tone(audio, 880, 0.12, 'sine', 0.1);
  tone(audio, 1320, 0.16, 'sine', 0.08, 0.06);
}

export function playDiscovery(audio) {
  tone(audio, 523, 0.3, 'triangle', 0.12);
  tone(audio, 659, 0.3, 'triangle', 0.12, 0.1);
  tone(audio, 784, 0.45, 'triangle', 0.14, 0.2);
}

export function playHit(audio) {
  tone(audio, 110, 0.25, 'sawtooth', 0.14);
  tone(audio, 70, 0.3, 'square', 0.08, 0.02);
}

/** A short rising sweep when a scan completes its first ring. */
export function playScanTick(audio) {
  tone(audio, 1200, 0.08, 'sine', 0.05);
}

export function playDock(audio) {
  tone(audio, 392, 0.2, 'sine', 0.1);
  tone(audio, 523, 0.35, 'sine', 0.1, 0.12);
}

/** Start/stop the low thrust hum while the ship burns fuel. */
export function setThrustHum(audio, on) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  try {
    if (on && !audio.hum) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audio.hum = osc;
      audio.humGain = gain;
    } else if (!on && audio.hum) {
      const osc = audio.hum;
      const gain = audio.humGain;
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
      osc.stop(ctx.currentTime + 0.1);
      audio.hum = null;
      audio.humGain = null;
    }
  } catch {
    audio.hum = null;
  }
}
