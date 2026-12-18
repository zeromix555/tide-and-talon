// A tiny WebAudio synth: card snaps, suit chimes and duel stingers, all made
// in code so the game ships no audio files and asks the network for nothing.

let ctx = null;
let muted = false;

export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slide = 0) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; silence never breaks a duel */ }
}

const SUIT_NOTE = { ember: 392, tide: 330, thorn: 262, star: 523 };

export const sfx = {
  play: (suit) => { tone(SUIT_NOTE[suit] ?? 330, 0.22, 'triangle', 0.14); tone((SUIT_NOTE[suit] ?? 330) * 1.5, 0.3, 'sine', 0.08, 0.06); },
  draw: () => tone(660, 0.09, 'sine', 0.05, 0, 220),
  hit: () => tone(140, 0.18, 'square', 0.1, 0, -70),
  hurt: () => tone(98, 0.3, 'sawtooth', 0.1, 0, -40),
  heal: () => { tone(523, 0.25, 'sine', 0.09); tone(784, 0.35, 'sine', 0.08, 0.1); },
  turn: () => tone(440, 0.14, 'triangle', 0.07),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, 'triangle', 0.13, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.17)),
};
