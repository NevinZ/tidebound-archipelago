// Tiny WebAudio harbour sounds — no audio assets, everything is a bleep
// shaped at runtime. The context is only created after the player's first
// interaction, so the game is silent until they touch it (browser policy
// and good manners agree on this).
let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.16;
  master.connect(ctx.destination);
}

function tone(freq, dur, { type = 'sine', delay = 0, slide = 0, gain = 1 } = {}) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A ship's bell for a lighthouse lit: two bright strikes and a shimmer.
export function chimeLighthouse() {
  tone(880, 0.9, { gain: 0.9 });
  tone(1318, 1.1, { delay: 0.12, gain: 0.7 });
  tone(1760, 1.3, { delay: 0.26, gain: 0.45 });
}
// A glassy plink for a star shell.
export function plinkShell(n = 0) {
  const base = 1046 * Math.pow(1.059, Math.min(n, 12));
  tone(base, 0.35, { gain: 0.55 });
  tone(base * 1.5, 0.3, { delay: 0.06, gain: 0.3 });
}
// A dull wooden thud for reef and shoreline bumps.
export function thud() {
  tone(96, 0.28, { type: 'triangle', slide: -40, gain: 1 });
  tone(64, 0.34, { type: 'sine', slide: -20, gain: 0.9 });
}
// A low warning roll when the storm ring closes in.
export function stormRoll() {
  tone(72, 1.6, { type: 'sawtooth', slide: 38, gain: 0.22 });
  tone(110, 1.4, { type: 'triangle', slide: 30, delay: 0.15, gain: 0.3 });
}
// A little harbour fanfare for the settlement screen.
export function fanfare() {
  [523, 659, 784, 1046].forEach((f, i) =>
    tone(f, 0.55, { type: 'triangle', delay: i * 0.14, gain: 0.7 }));
  tone(1318, 1.0, { delay: 0.58, gain: 0.5 });
}
export function click() { tone(660, 0.09, { type: 'triangle', gain: 0.4 }); }
