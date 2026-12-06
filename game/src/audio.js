// Starlight Cartographer VI — sound, synthesized, no files. A slow ambient
// pad under the whole expedition, short cues for the things that matter, and
// a signal chime that does the guiding: the nearer your target, the faster
// and higher the ping — the way a signal scope leads a surveyor home.
// Everything is guarded: with no audio device the module stays silent and
// the game never notices.
export function createAudio() {
  return {
    ctx: null, muted: false, ok: false,
    pad: null, padFilter: null, padGain: null,
    hum: null, humGain: null,
    signalNext: 0, signalInterval: 1.6, signalPitch: 660,
  };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    audio.ok = true;
  } catch (e) {
    audio.ok = false;
    return null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  startPad(audio);
}

function startPad(audio) {
  const ctx = audio.ctx;
  if (!ctx || audio.pad) return;
  try {
    audio.padFilter = ctx.createBiquadFilter();
    audio.padFilter.type = 'lowpass';
    audio.padFilter.frequency.value = 420;
    audio.padGain = ctx.createGain();
    audio.padGain.gain.value = 0.035;
    audio.padFilter.connect(audio.padGain);
    audio.padGain.connect(ctx.destination);
    audio.pad = [];
    for (const freq of [110, 164.8, 220.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 8;
      osc.connect(audio.padFilter);
      osc.start();
      audio.pad.push(osc);
    }
    // The filter breathes: the pad swells and thins like weather.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(audio.padFilter.frequency);
    lfo.start();
    audio.pad.push(lfo);
  } catch (e) {
    audio.ok = false;
  }
}

/** A short tone. `when` is a context-time offset in seconds. */
function tone(audio, freq, dur, type, vol, when) {
  if (!audio.ok || audio.muted || !audio.ctx) return;
  try {
    const t0 = audio.ctx.currentTime + (when || 0);
    const osc = audio.ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.12, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (e) { /* silent is fine */ }
}

/**
 * Tell the signal chime how far the target is (world units). The ping's
 * interval shrinks and its pitch rises as the ship closes in, so a pilot can
 * fly by ear toward the next find. Call every frame; pass Infinity to hush it.
 */
export function setSignal(audio, distance) {
  if (!audio.ok || audio.muted || !audio.ctx) return;
  const d = Number.isFinite(distance) ? distance : 4000;
  audio.signalInterval = 0.35 + Math.min(1, d / 3000) * 1.9;
  audio.signalPitch = 880 - Math.min(1, d / 3000) * 320;
  const now = performance.now();
  if (now >= audio.signalNext) {
    tone(audio, audio.signalPitch, 0.28, 'sine', 0.05);
    audio.signalNext = now + audio.signalInterval * 1000;
  }
}

/** Three rising notes: a discovery landing. */
export function playDiscovery(audio) {
  tone(audio, 523.25, 0.5, 'sine', 0.11);
  tone(audio, 659.25, 0.5, 'sine', 0.11, 0.09);
  tone(audio, 783.99, 0.7, 'sine', 0.12, 0.18);
}

/** A soft two-note chime: something small collected. */
export function playPickup(audio) {
  tone(audio, 880, 0.25, 'triangle', 0.08);
  tone(audio, 1174.66, 0.35, 'triangle', 0.08, 0.07);
}

/** A low thud: the hull took a hit. */
export function playHit(audio) {
  tone(audio, 110, 0.3, 'sawtooth', 0.12);
  tone(audio, 55, 0.4, 'sawtooth', 0.1, 0.02);
}

/** A warm major chord: safely docked. */
export function playDock(audio) {
  tone(audio, 392, 0.6, 'sine', 0.09);
  tone(audio, 493.88, 0.6, 'sine', 0.09, 0.08);
  tone(audio, 587.33, 0.8, 'sine', 0.09, 0.16);
}

/** Two rising alarm notes: the sun is about to erupt. */
export function playFlare(audio) {
  tone(audio, 440, 0.4, 'square', 0.05);
  tone(audio, 554.37, 0.5, 'square', 0.05, 0.15);
}

/** A long low swell: the sun has gone nova. */
export function playNova(audio) {
  tone(audio, 196, 2.2, 'sawtooth', 0.1);
  tone(audio, 98, 2.6, 'sine', 0.12, 0.2);
  tone(audio, 392, 1.8, 'sine', 0.06, 0.4);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.padGain) audio.padGain.gain.value = muted ? 0 : 0.035;
  if (audio.humGain) audio.humGain.gain.value = 0;
}

/** A quiet engine hum while thrusting; silent otherwise. */
export function setThrustHum(audio, on) {
  if (!audio.ok || !audio.ctx) return;
  try {
    if (on && !audio.hum) {
      audio.hum = audio.ctx.createOscillator();
      audio.hum.type = 'sawtooth';
      audio.hum.frequency.value = 58;
      audio.humGain = audio.ctx.createGain();
      audio.humGain.gain.value = 0.018;
      audio.hum.connect(audio.humGain);
      audio.humGain.connect(audio.ctx.destination);
      audio.hum.start();
    } else if (!on && audio.hum) {
      audio.hum.stop();
      audio.hum = null;
      audio.humGain = null;
    }
  } catch (e) { /* silent is fine */ }
}
