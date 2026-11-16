import * as THREE from 'three';
import { events } from '../core/events.js';
import { shuffle } from '../learn/questions.js';
import { BIOMES, biomeOf } from '../world/biomes.js';
import { confetti } from '../ui/letter.js';
import { speak, stopSpeaking } from '../ui/voice.js';
import { createPanel, fitBelow, gameStats, pickRowHtml, starsHtml, esc, GOOD, BAD } from './shared.js';
import animalsData from '../data/animals.json';

const FLIGHT_SPEED = 2.5;

/**
 * 🐾 Rescate de Animales: un animal perdido da una pista y hay que llevarlo volando a un país donde vive.
 * El mapa se colorea por biomas (desierto, selva, hielo…) para razonar la respuesta.
 */
export function createAnimalRescueMode(game) {
  const panel = createPanel('rescue');
  const biomeColors = new Map();
  let round = null; // { animals, i, tries, stars, picked, done }
  let offFlight = null;
  let active = false;

  const say = (t) => game.voiceOn && speak(t);
  const stats = () => gameStats(game, 'rescue', { played: 0, best: 0, total: 0 });
  const count = () => (game.kind.quiz.pool === 'easy' ? 5 : 6);
  const animal = () => round.animals[round.i];
  const valid = (country) => animal().countries.includes(country.iso);

  function biomeColor(country) {
    if (!biomeColors.has(country)) biomeColors.set(country, new THREE.Color(BIOMES[biomeOf(country)].color));
    return biomeColors.get(country);
  }

  // ---------- Pantallas ----------

  function showIntro() {
    round = null;
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    game.globe.setSelected(null);
    const s = stats();
    panel.innerHTML = `
      <div class="game-intro">
        <div class="game-emoji">🐾</div>
        <h2 class="quiz-prompt">Rescate de Animales</h2>
        <p>Hay animales perdidos lejos de casa. Lee su pista, toca un país donde vivan y llévalos volando.</p>
        <div class="biome-legend">
          ${Object.values(BIOMES).map((b) => `<span><i style="background:${b.color}"></i>${b.name}</span>`).join('')}
        </div>
        ${s.played ? `<p class="quiz-best">🏆 Mejor rescate: ${s.best} ⭐ · Animales rescatados: ${s.total}</p>` : ''}
        <button class="big-btn" data-act="start">¡A rescatar! 🚑</button>
      </div>`;
    fitBelow(game, panel);
  }

  function dots() {
    return `<div class="quiz-dots">${round.animals
      .map((a, i) => `<span class="${i < round.i || (i === round.i && round.done) ? 'ok' : i === round.i ? 'now' : ''}"></span>`)
      .join('')}</div>`;
  }

  function showAnimal(feedback = '') {
    const a = animal();
    panel.innerHTML = `
      ${dots()}
      <div class="game-animal">
        <div class="game-emoji">${a.emoji}</div>
        <div class="game-animal-text">
          <div class="quiz-kind">🐾 ${esc(a.name)} · Animal ${round.i + 1} de ${round.animals.length}</div>
          <p class="game-clue">«${esc(a.clue)}»</p>
        </div>
      </div>
      <ul class="game-hints">${round.hints.map((h) => `<li>${h}</li>`).join('')}</ul>
      ${round.done ? '' : pickRowHtml(round.picked, { here: round.picked === game.plane.location, label: '✈️ ¡Llévame aquí!' })}
      <p class="quiz-feedback" aria-live="polite">${feedback}</p>
      ${round.done ? `<button class="big-btn" data-act="next">${round.i === round.animals.length - 1 ? 'Ver resultado 🏁' : 'Siguiente animal ➜'}</button>` : ''}`;
    fitBelow(game, panel);
  }

  function startRound() {
    round = { animals: shuffle(animalsData).slice(0, count()), i: 0, tries: 0, stars: 0, picked: null, done: false, hints: [] };
    showAnimal();
    say(animal().clue);
  }

  function nextAnimal() {
    round.i++;
    if (round.i >= round.animals.length) return showEnd();
    Object.assign(round, { tries: 0, picked: null, done: false, hints: [] });
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    game.globe.setSelected(null);
    showAnimal();
    say(animal().clue);
  }

  // ---------- Juego ----------

  function arrive(country) {
    const a = animal();
    game.controls.enabled = true;
    game.globe.setSelected(null);
    if (valid(country)) {
      const stars = Math.max(1, 3 - round.tries);
      round.stars += stars;
      round.done = true;
      stats().total++;
      game.globe.setHinted([]);
      game.globe.setMarks([[country, GOOD]]);
      events.emit('answer', { ok: true });
      showAnimal(`✅ ¡Gracias! Vivo en ${esc(a.habitat)}. ${starsHtml(stars)}<br><span class="game-fact">💡 ${esc(a.fact)}</span>`);
      say(`¡Gracias! ${a.fact}`);
    } else {
      round.tries++;
      round.picked = null;
      game.globe.setMarks([[country, BAD]]);
      events.emit('answer', { ok: false });
      if (round.tries === 1) round.hints.push(`💡 Vivo en ${esc(a.habitat)}.`);
      else if (round.tries === 2) {
        round.hints.push('✨ ¡Mira el mapa! Brillan los países donde vivo.');
        const homes = a.countries.map((iso) => game.globe.byIso.get(iso)).filter(Boolean);
        game.globe.setHinted(homes);
        if (homes[0]) game.focusCountry(homes[0], 3); // que se vean, aunque estén al otro lado del planeta
      }
      showAnimal(`😢 En ${esc(country.name)} no vivo. ¡Prueba otra vez!`);
      say(round.tries === 1 ? `Aquí no vivo. Vivo en ${a.habitat}` : 'Mira el mapa');
    }
  }

  function go() {
    const target = round?.picked;
    if (!target || round.done) return;
    if (!game.flyTo(target, FLIGHT_SPEED)) arrive(target); // ya estábamos allí
  }

  function showEnd() {
    const max = round.animals.length * 3;
    const stars = round.stars / max >= 0.85 ? 3 : round.stars / max >= 0.55 ? 2 : 1;
    const s = stats();
    const record = round.stars > s.best;
    s.best = Math.max(s.best, round.stars);
    s.played++;
    game.saveNow();
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    panel.innerHTML = `
      <div class="quiz-end">
        <div class="quiz-kind">🐾 Rescate de Animales</div>
        <div class="result-stars">${starsHtml(stars)}</div>
        <h2>${round.animals.map((a) => a.emoji).join(' ')}</h2>
        <p>¡Has llevado a casa a ${round.animals.length} animales! Has ganado ${round.stars} ⭐ de ${max}.</p>
        ${record ? '<p class="quiz-record">🏆 ¡Nuevo récord!</p>' : `<p class="quiz-best">Tu récord: ${s.best} ⭐</p>`}
        <div class="quiz-actions">
          <button class="big-btn" data-act="start">🔁 Otro rescate</button>
          <button class="small-btn" data-act="menu">🏠 Menú</button>
        </div>
      </div>`;
    if (stars >= 2) confetti();
    events.emit('round:end', { good: stars >= 2 });
    game.checkAchievements();
    round = null;
    fitBelow(game, panel);
  }

  panel.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') startRound();
    else if (act === 'go') go();
    else if (act === 'next') nextAnimal();
    else if (act === 'menu') game.openMenu();
  });

  return {
    id: 'rescate',
    tooltip: false,
    autoRotate: false,
    start() {
      active = true;
      panel.hidden = false;
      game.globe.setPalette(biomeColor); // el mapa enseña los biomas
      game.globe.setDecorVisible(false);
      game.controls.autoRotate = false;
      offFlight = events.on('flight:end', (country) => active && round && arrive(country));
      showIntro();
    },
    stop() {
      active = false;
      offFlight?.();
      stopSpeaking();
      panel.hidden = true;
      round = null;
    },
    onPick(hit) {
      if (!round || round.done) return;
      round.picked = hit?.country ?? null;
      game.globe.setSelected(round.picked);
      if (round.picked) game.focusCountry(round.picked);
      showAnimal();
    },
    onResize: () => fitBelow(game, panel),
    summary(save) {
      const s = save.games?.rescue;
      return s?.played ? `${s.total} animales rescatados` : 'Lleva a cada animal a su hogar';
    },
  };
}
