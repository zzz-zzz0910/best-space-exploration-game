// Starlight Cartographer VII — sound, synthesized live, no audio files.
// A slow ambient pad sits under the whole expedition; short cues mark the
// things that matter; a signal chime does the guiding, pinging faster and
// higher as the ship closes on its target — the way a survey scope leads a
// pilot home by ear. Every call is guarded, so on a machine with no audio
// device the module stays silent and the game never notices.
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    ok: false,
    padNodes: null,
    filter: null,
    padLevel: null,
    engineOsc: null,
    engineLevel: null,
    nextPing: 0,
    pingGap: 1.6,
    pingFreq: 660,
  };
}

function openContext(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    audio.ok = true;
  } catch (err) {
    audio.ok = false;
    return null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = openContext(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  beginPad(audio);
}

// The pad: three detuned sines through a lowpass filter, breathing slowly
// as an LFO rides the filter's cutoff up and down like weather.
function beginPad(audio) {
  const ctx = audio.ctx;
  if (!ctx || audio.padNodes) return;
  try {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const level = ctx.createGain();
    level.gain.value = 0.035;
    filter.connect(level);
    level.connect(ctx.destination);
    audio.filter = filter;
    audio.padLevel = level;
    const voices = [
      { freq: 110, detune: -3 },
      { freq: 164.8, detune: 2 },
      { freq: 220.5, detune: -1 },
    ];
    audio.padNodes = voices.map((voice) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = voice.freq;
      osc.detune.value = voice.detune + (Math.random() - 0.5) * 4;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 180;
    lfo.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);
    lfo.start();
    audio.padNodes.push(lfo);
  } catch (err) {
    audio.ok = false;
  }
}

// One short note: quick attack, exponential fall to silence. `delay` is an
// offset in seconds from now; `shape` is the oscillator type.
function playNote(audio, freq, dur, shape, vol, delay) {
  if (!audio.ok || audio.muted || !audio.ctx) return;
  try {
    const start = audio.ctx.currentTime + (delay || 0);
    const osc = audio.ctx.createOscillator();
    osc.type = shape || 'sine';
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol || 0.12, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  } catch (err) { /* silence is always acceptable */ }
}

// A little melody: a list of [frequency, duration, shape, volume, delay].
function playPhrase(audio, notes) {
  for (const note of notes) playNote(audio, note[0], note[1], note[2], note[3], note[4]);
}

/**
 * Tell the signal chime how far the target is, in world units. The ping's
 * gap shrinks and its pitch climbs as the ship closes in, so a pilot can
 * fly toward the next find by ear. Call every frame; pass Infinity to hush
 * it. The gap runs 2.25s far away down to 0.35s on top of the target, and
 * the pitch runs 560Hz far away up to 880Hz close in.
 */
export function setSignal(audio, distance) {
  if (!audio.ok || audio.muted || !audio.ctx) return;
  const d = Number.isFinite(distance) ? distance : 4000;
  const nearness = 1 - Math.min(1, d / 3000);
  audio.pingGap = 2.25 - nearness * 1.9;
  audio.pingFreq = 560 + nearness * 320;
  const now = performance.now();
  if (now >= audio.nextPing) {
    playNote(audio, audio.pingFreq, 0.28, 'sine', 0.05, 0);
    audio.nextPing = now + audio.pingGap * 1000;
  }
}

/** Three rising notes: a discovery landing. */
export function playDiscovery(audio) {
  playPhrase(audio, [
    [523.25, 0.5, 'sine', 0.11, 0],
    [659.25, 0.5, 'sine', 0.11, 0.09],
    [783.99, 0.7, 'sine', 0.12, 0.18],
  ]);
}

/** v7: one bright note when a hint's lesson is done — the game notices the
 * pilot learned something. Quiet on purpose: a lesson is a small thing. */
export function playHintDone(audio) {
  playPhrase(audio, [
    [1046.5, 0.3, 'sine', 0.05, 0],
  ]);
}

/** A soft two-note chime: something small collected. */
export function playPickup(audio) {
  playPhrase(audio, [
    [880, 0.25, 'triangle', 0.08, 0],
    [1174.66, 0.35, 'triangle', 0.08, 0.07],
  ]);
}

/** A low thud: the hull took a hit. */
export function playHit(audio) {
  playPhrase(audio, [
    [110, 0.3, 'sawtooth', 0.12, 0],
    [55, 0.4, 'sawtooth', 0.1, 0.02],
  ]);
}

/** A warm major chord: safely docked. */
export function playDock(audio) {
  playPhrase(audio, [
    [392, 0.6, 'sine', 0.09, 0],
    [493.88, 0.6, 'sine', 0.09, 0.08],
    [587.33, 0.8, 'sine', 0.09, 0.16],
  ]);
}

/** Two rising alarm notes: the sun is about to erupt. */
export function playFlare(audio) {
  playPhrase(audio, [
    [440, 0.4, 'square', 0.05, 0],
    [554.37, 0.5, 'square', 0.05, 0.15],
  ]);
}

/** A long low swell: the sun has gone nova. */
export function playNova(audio) {
  playPhrase(audio, [
    [196, 2.2, 'sawtooth', 0.1, 0],
    [98, 2.6, 'sine', 0.12, 0.2],
    [392, 1.8, 'sine', 0.06, 0.4],
  ]);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.padLevel) audio.padLevel.gain.value = muted ? 0 : 0.035;
  if (audio.engineLevel) audio.engineLevel.gain.value = 0;
}

/** A quiet engine hum while thrusting; silent otherwise. */
export function setThrustHum(audio, on) {
  if (!audio.ok || !audio.ctx) return;
  try {
    if (on && !audio.engineOsc) {
      const osc = audio.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      const level = audio.ctx.createGain();
      // Fade the hum in over a tenth of a second: a hard cut clicks.
      level.gain.setValueAtTime(0, audio.ctx.currentTime);
      level.gain.linearRampToValueAtTime(0.018, audio.ctx.currentTime + 0.1);
      osc.connect(level);
      level.connect(audio.ctx.destination);
      osc.start();
      audio.engineOsc = osc;
      audio.engineLevel = level;
    } else if (!on && audio.engineOsc) {
      // Fade out, then stop: a hard cut clicks here too.
      const osc = audio.engineOsc;
      const level = audio.engineLevel;
      audio.engineOsc = null;
      audio.engineLevel = null;
      level.gain.setValueAtTime(level.gain.value, audio.ctx.currentTime);
      level.gain.linearRampToValueAtTime(0, audio.ctx.currentTime + 0.12);
      osc.stop(audio.ctx.currentTime + 0.15);
    }
  } catch (err) { /* silence is always acceptable */ }
}
