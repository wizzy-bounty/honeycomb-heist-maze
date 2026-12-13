// Tiny synthesized sound kit: no audio files, everything is an oscillator.
// The context is created on the first user gesture so browsers allow it.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.07, 'triangle', 0.025, 140); },
  bump() { tone(90, 0.1, 'square', 0.04, 60); },
  pollen() { tone(880, 0.12, 'sine', 0.07); tone(1318, 0.16, 'sine', 0.06, null, 0.06); },
  key() { tone(659, 0.12, 'triangle', 0.08); tone(988, 0.2, 'triangle', 0.08, null, 0.09); },
  gate() { tone(220, 0.3, 'sawtooth', 0.045, 440); },
  honey() { tone(523, 0.14, 'sine', 0.07, 784); tone(784, 0.18, 'sine', 0.06, 1046, 0.1); },
  sting() { tone(1200, 0.22, 'sawtooth', 0.09, 300); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.09, null, i * 0.11)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.26, 'triangle', 0.08, null, i * 0.13)); },
};
