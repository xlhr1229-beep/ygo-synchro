/**
 * Classic Yu-Gi-Oh style Web Audio synthesizer (zero external audio files).
 * Respects the built-in sound toggle from core-duel.js.
 */

let ctx = null;

function getAudioCtx() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) ctx = new Ctor();
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.08, endFreq = null) {
  const c = getAudioCtx();
  if (!c) return;
  const now = c.currentTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(start, dur, filterFreq = 1800, vol = 0.07) {
  const c = getAudioCtx();
  if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, c.currentTime + start);
  filter.Q.value = 1.4;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, c.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(c.currentTime + start);
}

export const YgoSFX = {
  draw() {
    noiseBurst(0, 0.11, 2400, 0.06);
    tone(620, 0, 0.08, 'triangle', 0.04, 980);
  },

  summon() {
    tone(150, 0, 0.22, 'triangle', 0.12, 70);
    tone(440, 0.04, 0.18, 'sine', 0.06, 660);
  },

  synchroSummon() {
    // Rising tuning rings + radiant arrival chord
    [330, 440, 587, 784, 1046].forEach((f, idx) => {
      tone(f, idx * 0.065, 0.22, 'sine', 0.065);
    });
    tone(110, 0.34, 0.42, 'sawtooth', 0.09, 55);
    tone(523.25, 0.36, 0.55, 'triangle', 0.08);
    tone(659.25, 0.38, 0.55, 'triangle', 0.07);
    tone(1046.5, 0.4, 0.6, 'sine', 0.07);
  },

  fusionSummon() {
    tone(220, 0, 0.38, 'sawtooth', 0.06, 660);
    tone(330, 0.06, 0.35, 'triangle', 0.06, 880);
    tone(130, 0.34, 0.38, 'triangle', 0.11, 65);
  },

  chain(chainNum = 1) {
    const base = 420 + Math.min(chainNum, 8) * 95;
    tone(base, 0, 0.14, 'square', 0.045, base * 1.18);
    tone(base * 1.5, 0.06, 0.18, 'sine', 0.06);
  },

  attack() {
    noiseBurst(0, 0.16, 1200, 0.09);
    tone(520, 0, 0.18, 'sawtooth', 0.07, 140);
  },

  destroy() {
    noiseBurst(0, 0.26, 620, 0.11);
    tone(140, 0, 0.28, 'sawtooth', 0.09, 42);
  },

  lpDrop(amount = 1000) {
    // Signature rapid Yu-Gi-Oh LP counter ticks!
    const ticks = Math.min(14, Math.max(5, Math.round(amount / 280)));
    for (let i = 0; i < ticks; i++) {
      tone(980 - i * 28, i * 0.042, 0.036, 'square', 0.035);
    }
    tone(220, ticks * 0.042, 0.22, 'triangle', 0.08, 120);
  },

  lpHeal() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.06, 0.2, 'sine', 0.055));
  },

  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, i * 0.11, 0.36, 'triangle', 0.09);
    });
  },

  defeat() {
    [392, 349, 311, 261].forEach((f, i) => {
      tone(f, i * 0.14, 0.38, 'sawtooth', 0.055);
    });
  },

  draftPick() {
    tone(587, 0, 0.1, 'sine', 0.06);
    tone(880, 0.07, 0.2, 'triangle', 0.075);
  },
};
