import { settings, onSettings } from '../core/settings.js';

// Sonido generado con Web Audio (sin archivos): efectos cortos y una música de fondo suave.
// El navegador solo deja sonar tras el primer gesto del usuario; hasta entonces no se crea nada.

const N = { C3: 130.81, E3: 164.81, F3: 174.61, G3: 196, A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98 };

let ctx = null;
let sfxGain = null;
let musicGain = null;
let noiseBuffer = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.9;
    sfxGain.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Una nota con envolvente suave (ataque rápido y caída exponencial). */
function note(freq, t0, dur, { type = 'sine', vol = 0.15, dest = sfxGain, attack = 0.012, slideTo = null } = {}) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/** Soplido de ruido filtrado (despegue del avión). */
function whoosh(t0, dur = 0.7, vol = 0.12) {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(300, t0);
  filter.frequency.exponentialRampToValueAtTime(1800, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(sfxGain);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

const seq = (t, notes, step, opts) => notes.forEach((f, i) => note(f, t + i * step, opts.dur ?? step * 2.2, opts));

const SFX = {
  click: (t) => note(N.A5, t, 0.05, { type: 'triangle', vol: 0.05 }),
  select: (t) => seq(t, [N.E5, N.A5], 0.06, { type: 'sine', vol: 0.1, dur: 0.14 }),
  takeoff: (t) => {
    whoosh(t);
    note(N.C4, t, 0.5, { type: 'triangle', vol: 0.06, slideTo: N.G4 });
  },
  land: (t) => {
    note(N.G3, t, 0.18, { vol: 0.14, slideTo: N.C3 });
    note(N.E5, t + 0.08, 0.25, { type: 'triangle', vol: 0.07 });
  },
  success: (t) => seq(t, [N.C5, N.E5, N.G5, N.C6, N.E6], 0.09, { type: 'triangle', vol: 0.13, dur: 0.45 }),
  fail: (t) => seq(t, [N.E4, N.C4], 0.13, { type: 'sine', vol: 0.11, dur: 0.3 }),
  hint: (t) => seq(t, [N.A5, N.D6], 0.07, { type: 'sine', vol: 0.09, dur: 0.25 }),
  bloom: (t) => {
    const scale = [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6, N.G6];
    for (let i = 0; i < 9; i++) note(scale[i], t + i * 0.07 + Math.random() * 0.02, 0.5, { type: 'sine', vol: 0.06 });
  },
  achievement: (t) => seq(t, [N.G5, N.B5, N.D6, N.G6], 0.1, { type: 'triangle', vol: 0.12, dur: 0.6 }),
  correct: (t) => seq(t, [N.G5, N.C6], 0.08, { type: 'triangle', vol: 0.11, dur: 0.28 }),
  wrong: (t) => note(N.D4, t, 0.28, { type: 'sine', vol: 0.12, slideTo: N.C4 }),
};

// ---------- Música: acordes lentos + melodía pentatónica al azar ----------

const BEAT = 0.46;
const CHORDS = [
  [N.C3, N.E3, N.G3],
  [N.A3 / 2, N.C3, N.E3],
  [N.F3 / 2, N.A3 / 2, N.C3],
  [N.G3 / 2, N.B3 / 2, N.D4 / 2],
];
const MELODY = [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6];
let musicTimer = null;
let nextBeat = 0;
let beat = 0;
let melodyIndex = 2;

function scheduleMusic() {
  while (nextBeat < ctx.currentTime + 0.4) {
    const chord = CHORDS[Math.floor(beat / 8) % CHORDS.length];
    if (beat % 8 === 0) {
      for (const f of chord) note(f * 2, nextBeat, BEAT * 8.5, { type: 'sine', vol: 0.035, dest: musicGain, attack: 0.6 });
    }
    if (beat % 4 === 0) note(chord[0], nextBeat, BEAT * 3, { type: 'sine', vol: 0.06, dest: musicGain, attack: 0.03 });
    if (Math.random() < 0.6) {
      melodyIndex = Math.max(0, Math.min(MELODY.length - 1, melodyIndex + Math.floor(Math.random() * 3) - 1));
      note(MELODY[melodyIndex], nextBeat, BEAT * 1.8, { type: 'triangle', vol: 0.035, dest: musicGain, attack: 0.02 });
    }
    nextBeat += BEAT;
    beat++;
  }
}

function applyMusic() {
  const want = !settings.muted && settings.music;
  if (want && !musicTimer) {
    if (!ensure()) return;
    nextBeat = ctx.currentTime + 0.1;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 1.5);
    musicTimer = setInterval(scheduleMusic, 120);
  } else if (!want && musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
  }
}

export function play(name) {
  if (settings.muted || !settings.sfx || !SFX[name]) return;
  if (!ensure()) return;
  SFX[name](ctx.currentTime);
}

/** Conecta el sonido a los eventos del juego y a los clics de la interfaz. */
export function initSound(events) {
  if (typeof window === 'undefined') return;
  events.on('country:select', () => play('select'));
  events.on('flight:start', () => play('takeoff'));
  events.on('flight:end', () => play('land'));
  events.on('mission:success', () => play('success'));
  events.on('mission:fail', () => play('fail'));
  events.on('mission:hint', () => play('hint'));
  events.on('country:bloom', ({ animate }) => animate && play('bloom'));
  events.on('achievement', () => play('achievement'));
  events.on('answer', ({ ok }) => play(ok ? 'correct' : 'wrong'));
  events.on('round:end', ({ good }) => good && play('success'));

  document.addEventListener('click', (e) => e.target.closest?.('button') && play('click'), true);
  // La música solo puede empezar tras un gesto del usuario.
  document.addEventListener('pointerdown', applyMusic, { once: true });
  onSettings((key) => (key === 'music' || key === 'muted') && applyMusic());
}
