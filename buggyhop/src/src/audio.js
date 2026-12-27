// Website: all sound is synthesised, so there is nothing to download.
// Playgama build: recorded sounds from playgama-public/audio, since Playgama does not accept sound made in code.
import { PLAYGAMA as RECORDED, storage } from './storage.js';

const MUTE_KEY = 'skyhop-muted';
let ctx = null;
let master;
let music;
let engine;
let engineGain;
let muted = false;
let hostMuted = false; // the platform (YouTube) switched audio off
let musicOn = true;
let beat = 0;
// Called once the save storage is ready.
export function init() {
  muted = storage.get(MUTE_KEY) === '1';
  apply();
}

export const isMuted = () => muted || hostMuted;
const apply = () => {
  if (master) master.gain.value = isMuted() ? 0 : 0.5;
};
export function setMuted(v) {
  muted = v;
  storage.set(MUTE_KEY, v ? '1' : '0');
  apply();
}
export function setHostAudio(on) {
  hostMuted = !on;
  apply();
}
export function setMusic(on) {
  musicOn = on;
  music?.gain.setTargetAtTime(on ? (RECORDED ? 0.6 : 1) : 0, ctx.currentTime, 0.08);
}
export function suspend(v) {
  if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(() => {});
}
export function unlock() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  apply();
  music = ctx.createGain();
  music.gain.value = musicOn ? (RECORDED ? 0.6 : 1) : 0;
  music.connect(master);
  if (RECORDED) return startRecorded();
  engine = [1, 0.503].map((ratio, i) => {
    const o = ctx.createOscillator();
    o.type = i ? 'square' : 'sawtooth';
    return { o, ratio };
  });
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  for (const { o } of engine) {
    o.connect(lp);
    o.start();
  }
  lp.connect(engineGain).connect(master);
  engine.lp = lp;
  setInterval(tick, 150);
}

function tone(freq, len, type, vol, { to, out = master, at = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}
let noiseBuf;
function hiss(len, vol, freq, { type = 'bandpass', out = master, at = 0, to } = {}) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.4, len);
}

let coinStep = 0;
let coinAt = 0;
const synth = {
  // Coins picked up in a row climb a scale.
  coin() {
    const now = performance.now();
    coinStep = now - coinAt < 700 ? Math.min(7, coinStep + 1) : 0;
    coinAt = now;
    const f = 988 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][coinStep] / 12);
    tone(f, 0.09, 'square', 0.07);
    tone(f * 1.335, 0.22, 'square', 0.06, { at: 0.06 });
  },
  land: (v) => {
    hiss(0.25, Math.min(0.9, 0.2 + v * 0.05), 160);
    tone(90, 0.16, 'sine', 0.35, { to: 40 });
  },
  boost: () => hiss(0.7, 0.32, 500, { to: 2600 }),
  pad: () => {
    tone(320, 0.35, 'sawtooth', 0.1, { to: 1280 });
    hiss(0.4, 0.2, 900, { to: 3000 });
  },
  crash: () => {
    hiss(0.35, 0.6, 700);
    hiss(0.18, 0.4, 2200, { at: 0.03 });
    tone(140, 0.2, 'triangle', 0.3, { to: 60 });
  },
  flip: () => tone(500, 0.25, 'triangle', 0.18, { to: 1000 }),
  checkpoint: () => [659, 988].forEach((f, i) => tone(f, 0.25, 'triangle', 0.2, { at: i * 0.1 })),
  count: (go) => tone(go ? 1047 : 523, go ? 0.4 : 0.14, 'square', 0.09),
  click: () => tone(700, 0.05, 'triangle', 0.14),
  star: (i) => tone([784, 988, 1175][i], 0.35, 'triangle', 0.22),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.2, { at: i * 0.12 })),
  lose: () => tone(300, 0.5, 'sawtooth', 0.12, { to: 80 }),
};

export function engineSound(speed, gas, on, air) {
  if (RECORDED) return recordedEngine(speed, gas, on, air);
  if (!ctx) return;
  const t = ctx.currentTime;
  const gear = speed < 9 ? speed / 9 : speed < 18 ? 0.45 + (speed - 9) / 16 : 0.55 + Math.min(1, (speed - 18) / 22);
  for (const { o, ratio } of engine) o.frequency.setTargetAtTime((52 + gear * 105 + (air ? 28 : 0)) * ratio, t, 0.06);
  engine.lp.frequency.setTargetAtTime(300 + gear * 500 + (gas ? 200 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(on ? (gas ? 0.1 : 0.045) : 0, t, 0.08);
}

// Four-chord loop: bass, plucked arpeggio, light drums.
const CHORDS = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
const PATTERN = [0, 1, 2, 1, 0, 2, 1, 2];
function tick() {
  if (!ctx || ctx.state !== 'running' || isMuted() || !musicOn) return;
  const chord = CHORDS[Math.floor(beat / 16) % 4];
  const i = beat % 16;
  if (i % 2 === 0) tone(chord[PATTERN[(i / 2) % 8]] * (Math.floor(beat / 64) % 2 ? 2 : 1), 0.26, 'triangle', 0.045, { out: music });
  if (i === 0 || i === 6 || i === 10) tone(chord[0] / 2, 0.24, 'sine', 0.13, { out: music });
  if (i % 8 === 0) tone(110, 0.13, 'sine', 0.2, { to: 45, out: music });
  if (i % 8 === 4) hiss(0.1, 0.055, 1900, { out: music });
  if (i % 2 === 0) hiss(0.03, 0.02, 7000, { type: 'highpass', out: music });
  beat++;
}

// ---- Recorded sounds (Playgama build) ----------------------------------------------------------
const FILES = ['music', 'engine', 'boost', 'coin', 'land', 'flip', 'win', 'lose', 'click'];
const raw = {};
const buf = {};
let engineSrc = null;

// Downloads the sound files; decoding waits for the first tap, when the AudioContext may start.
export function preload(onProgress) {
  if (!RECORDED) return Promise.resolve();
  let done = 0;
  return Promise.all(FILES.map((n) => fetch(`audio/${n}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null)
    .then((b) => {
      raw[n] = b;
      onProgress?.(++done / FILES.length);
    })));
}
function startRecorded() {
  for (const n of FILES) {
    if (!raw[n]) continue;
    const r = raw[n];
    raw[n] = null;
    ctx.decodeAudioData(r).then((b) => {
      buf[n] = b;
      if (n === 'music') loop(b, music);
      if (n === 'engine') {
        engineGain = ctx.createGain();
        engineGain.gain.value = 0;
        engineGain.connect(master);
        engineSrc = loop(b, engineGain, 0.03); // skip the mp3 padding so the loop does not click
      }
    }).catch(() => {});
  }
}
function loop(b, out, trim = 0) {
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = true;
  if (trim) {
    s.loopStart = trim;
    s.loopEnd = Math.max(0.1, b.duration - trim);
  }
  s.connect(out);
  s.start(0, trim);
  return s;
}
function play(n, vol = 1, rate = 1, at = 0) {
  if (!ctx || !buf[n]) return;
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  s.buffer = buf[n];
  s.playbackRate.value = rate;
  g.gain.value = vol * 1.6;
  s.connect(g).connect(master);
  s.start(ctx.currentTime + at);
}
function recordedEngine(speed, gas, on, air) {
  if (!engineSrc) return;
  const t = ctx.currentTime;
  engineSrc.playbackRate.setTargetAtTime(0.75 + Math.min(speed, 40) / 40 * 0.9 + (air ? 0.12 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(on ? (gas ? 0.6 : 0.25) : 0, t, 0.1);
}
const recorded = {
  coin() {
    const now = performance.now();
    coinStep = now - coinAt < 700 ? Math.min(7, coinStep + 1) : 0;
    coinAt = now;
    play('coin', 0.8, 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][coinStep] / 12));
  },
  land: (v) => play('land', Math.min(1, 0.35 + v * 0.05)),
  boost: () => play('boost', 0.8),
  pad: () => play('boost', 0.9, 1.3),
  crash: () => play('land', 1, 0.7),
  flip: () => play('flip', 0.8),
  checkpoint: () => {
    play('coin', 0.8, 1);
    play('coin', 0.8, 1.5, 0.1);
  },
  count: (go) => play('click', go ? 1 : 0.7, go ? 1.5 : 1),
  click: () => play('click', 0.6),
  star: (i) => play('coin', 0.9, [1, 1.26, 1.5][i]),
  win: () => play('win', 0.8),
  lose: () => play('lose', 0.8),
};
export const sfx = RECORDED ? recorded : synth;