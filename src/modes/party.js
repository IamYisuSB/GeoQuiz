import { deckCountries, makeQuestion, shuffle } from '../learn/questions.js';
import { AVATARS } from '../core/profiles.js';
import { events } from '../core/events.js';
import { confetti } from '../ui/letter.js';
import { stopSpeaking } from '../ui/voice.js';
import { createPanel, fitBelow, esc } from './shared.js';
import { createRunner } from './runner.js';

const CATEGORIES = {
  mixed: { label: '🎲 Mezcla', types: ['locate', 'flag', 'capital', 'identify'] },
  flag: { label: '🚩 Banderas', types: ['flag'] },
  capital: { label: '🏛️ Capitales', types: ['capital'] },
  locate: { label: '📍 ¿Dónde está?', types: ['locate'] },
  identify: { label: '🗺️ ¿Qué país es?', types: ['identify'] },
};
const LEVELS = { easy: 'Fácil', famous: 'Normal', all: 'Difícil' };
const MEDALS = ['🥇', '🥈', '🥉', '🎖️'];

/**
 * 🎉 En familia: de 2 a 4 jugadores se turnan en el mismo dispositivo.
 * Cada uno responde el mismo número de preguntas y gana quien más acierte.
 */
export function createPartyMode(game) {
  const panel = createPanel('party');
  const runner = createRunner(game);
  let setup = null; // { players: [{ name, avatar }], category, level, perPlayer }
  let match = null; // { players: [{ name, avatar, score }], questions, turn }
  let active = false;

  function defaultSetup() {
    // Proponemos los jugadores que ya existen en el dispositivo.
    const known = game.profiles.list.map((p) => ({ name: p.name, avatar: p.avatar }));
    const players = [0, 1].map((i) => known[i] ?? { name: `Jugador ${i + 1}`, avatar: AVATARS[(i * 5 + 2) % AVATARS.length] });
    return { players, known, category: 'mixed', level: 'famous', perPlayer: 5 };
  }

  // ---------- Preparación ----------

  function readNames() {
    panel.querySelectorAll('[data-name]').forEach((input) => {
      const p = setup.players[+input.dataset.name];
      if (p) p.name = input.value.trim() || `Jugador ${+input.dataset.name + 1}`;
    });
  }

  function showSetup() {
    match = null;
    runner.cancel();
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    const s = (setup ??= defaultSetup());
    const opts = (obj, cur, f = (v) => v) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === String(cur) ? 'selected' : ''}>${f(v)}</option>`).join('');
    panel.innerHTML = `
      <div class="game-intro">
        <div class="game-emoji">🎉</div>
        <h2 class="quiz-prompt">En familia</h2>
        <p>Jugad por turnos en este dispositivo. ¡Gana quien más acierte!</p>
        <div class="party-players">
          ${s.players.map((p, i) => `<div class="party-player">
            <button class="avatar-btn" data-avatar="${i}" title="Cambiar avatar" aria-label="Cambiar el avatar de ${esc(p.name)}">${p.avatar}</button>
            <input class="text-input" data-name="${i}" value="${esc(p.name)}" maxlength="14" aria-label="Nombre del jugador ${i + 1}" />
            ${s.players.length > 2 ? `<button class="icon-btn" data-remove="${i}" aria-label="Quitar a ${esc(p.name)}">✕</button>` : ''}
          </div>`).join('')}
          ${s.players.length < 4 ? '<button class="small-btn" data-act="add">➕ Añadir jugador</button>' : ''}
        </div>
        <div class="party-options">
          <label>Categoría <select data-opt="category">${opts(CATEGORIES, s.category, (v) => v.label)}</select></label>
          <label>Nivel <select data-opt="level">${opts(LEVELS, s.level)}</select></label>
          <label>Preguntas por jugador <select data-opt="perPlayer">${opts({ 3: 3, 5: 5, 8: 8 }, s.perPlayer)}</select></label>
        </div>
        <button class="big-btn" data-act="start">¡Empezar! 🎉</button>
      </div>`;
    fitBelow(game, panel);
  }

  // ---------- Partida ----------

  function buildQuestions() {
    const { category, level, perPlayer, players } = setup;
    const types = CATEGORIES[category].types;
    const used = new Set();
    const total = perPlayer * players.length;
    const order = shuffle(Array.from({ length: total }, (_, i) => types[i % types.length]));
    return order.map((type) => {
      const all = deckCountries(game.globe.countries, type, { pool: level });
      const fresh = all.filter((c) => !used.has(c.iso));
      const list = fresh.length ? fresh : all;
      const country = list[Math.floor(Math.random() * list.length)];
      used.add(country.iso);
      return makeQuestion(type, country, deckCountries(game.globe.countries, type, { pool: level === 'easy' ? 'famous' : level }));
    });
  }

  const scoreboard = (currentIndex = -1) =>
    `<div class="party-scores">${match.players
      .map((p, i) => `<span class="party-score${i === currentIndex ? ' now' : ''}">${p.avatar} ${esc(p.name)} <b>${p.score}</b></span>`)
      .join('')}</div>`;

  function showTurn() {
    const n = match.players.length;
    if (match.turn >= match.questions.length) return showEnd();
    const who = match.turn % n;
    const p = match.players[who];
    const round = Math.floor(match.turn / n) + 1;
    game.globe.setMarks([]);
    panel.innerHTML = `
      ${scoreboard(who)}
      <div class="party-turn">
        <div class="game-emoji">${p.avatar}</div>
        <h2 class="quiz-prompt">Turno de ${esc(p.name)}</h2>
        <p class="quiz-kind">Ronda ${round} de ${setup.perPlayer}</p>
        <button class="big-btn" data-act="ready">¡Estoy listo!</button>
      </div>`;
    fitBelow(game, panel);
  }

  async function playTurn() {
    const mine = match;
    const n = mine.players.length;
    const who = mine.turn % n;
    panel.innerHTML = `${scoreboard(who)}<div class="quiz-q" data-slot></div>`;
    const asked = runner.ask(panel.querySelector('[data-slot]'), mine.questions[mine.turn], { label: `Pregunta para ${esc(mine.players[who].name)}` });
    fitBelow(game, panel);
    const ok = await asked;
    if (!active || match !== mine) return;
    if (ok) mine.players[who].score++;
    mine.turn++;
    showTurn();
  }

  function showEnd() {
    const ranking = [...match.players].sort((a, b) => b.score - a.score);
    const top = ranking[0].score;
    const winners = ranking.filter((p) => p.score === top);
    game.globe.setMarks([]);
    let place = 0;
    panel.innerHTML = `
      <div class="quiz-end">
        <div class="game-emoji">🏆</div>
        <h2>${winners.length > 1 ? '¡Empate!' : `¡Gana ${esc(winners[0].name)}!`}</h2>
        <ol class="party-ranking">
          ${ranking.map((p, i) => {
            if (i > 0 && p.score < ranking[i - 1].score) place = i;
            return `<li><span>${MEDALS[place]} ${p.avatar} ${esc(p.name)}</span><b>${p.score} de ${setup.perPlayer}</b></li>`;
          }).join('')}
        </ol>
        <div class="quiz-actions">
          <button class="big-btn" data-act="rematch">🔁 Revancha</button>
          <div class="quiz-actions-row">
            <button class="small-btn" data-act="setup">⚙️ Cambiar jugadores</button>
            <button class="small-btn" data-act="menu">🏠 Menú</button>
          </div>
        </div>
      </div>`;
    confetti();
    events.emit('round:end', { good: true });
    fitBelow(game, panel);
  }

  function startMatch() {
    match = { players: setup.players.map((p) => ({ ...p, score: 0 })), questions: buildQuestions(), turn: 0 };
    showTurn();
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act;
    if (b.dataset.avatar !== undefined) {
      readNames();
      const p = setup.players[+b.dataset.avatar];
      p.avatar = AVATARS[(AVATARS.indexOf(p.avatar) + 1) % AVATARS.length];
      showSetup();
    } else if (b.dataset.remove !== undefined) {
      readNames();
      setup.players.splice(+b.dataset.remove, 1);
      showSetup();
    } else if (act === 'add') {
      readNames();
      const i = setup.players.length;
      setup.players.push(setup.known[i] ?? { name: `Jugador ${i + 1}`, avatar: AVATARS[(i * 5 + 2) % AVATARS.length] });
      showSetup();
    } else if (act === 'start') {
      readNames();
      startMatch();
    } else if (act === 'ready') playTurn();
    else if (act === 'rematch') startMatch();
    else if (act === 'setup') showSetup();
    else if (act === 'menu') game.openMenu();
  });

  panel.addEventListener('change', (e) => {
    const k = e.target.dataset?.opt;
    if (!k) return;
    setup[k] = k === 'perPlayer' ? +e.target.value : e.target.value;
  });

  return {
    id: 'familia',
    tooltip: false,
    autoRotate: false,
    start() {
      active = true;
      panel.hidden = false;
      game.globe.setPalette((c) => c.greyColor);
      game.globe.setDecorVisible(false);
      game.plane.group.visible = false;
      game.controls.autoRotate = false;
      setup = null; // por si han cambiado los jugadores del dispositivo
      showSetup();
    },
    stop() {
      active = false;
      runner.cancel();
      stopSpeaking();
      panel.hidden = true;
      match = null;
    },
    onPick: (hit) => runner.pick(hit),
    onResize: () => fitBelow(game, panel),
    summary: () => 'De 2 a 4 jugadores, por turnos',
  };
}
