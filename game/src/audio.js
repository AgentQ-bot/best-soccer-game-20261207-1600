// Harbour Lights — audio.js: every sound is synthesized with WebAudio,
// so the game ships no audio files and makes no network request.

let ctx = null;
let muted = false;

function audioContext() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, seconds, type, gainValue, when = 0) {
  const ac = audioContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(gainValue, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noiseBurst(seconds, gainValue, when = 0) {
  const ac = audioContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const len = Math.floor(ac.sampleRate * seconds);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(gain).connect(ac.destination);
  src.start(t0);
}

export const sounds = {
  /** Unlock audio on the first user gesture; browsers need one. */
  unlock() { audioContext(); },
  kick() { noiseBurst(0.07, 0.25); tone(140, 0.08, 'sine', 0.18); },
  pass() { noiseBurst(0.05, 0.15); },
  whistle(times = 1) {
    for (let i = 0; i < times; i++) tone(2350, 0.28, 'square', 0.06, i * 0.36);
  },
  goalCheer() {
    noiseBurst(1.4, 0.22);
    tone(523, 0.5, 'triangle', 0.08);
    tone(659, 0.5, 'triangle', 0.08, 0.12);
    tone(784, 0.7, 'triangle', 0.09, 0.24);
  },
  save() { noiseBurst(0.35, 0.2); },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  isMuted() { return muted; },
};
