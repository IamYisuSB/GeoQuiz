import { events } from '../core/events.js';
import { deckCountries } from '../learn/questions.js';
import { flagUrl } from '../data/meta.js';
import { continentName } from '../ui/hud.js';
import { confetti } from '../ui/letter.js';
import { speak, stopSpeaking } from '../ui/voice.js';
import { createPanel, fitBelow, gameStats, esc, GOOD, BAD } from './shared.js';

/** Mejoras del avión: cada nivel cuesta monedas (el nivel 0 es gratis y viene de serie). */
const UPGRADES = {
  engine: { icon: '🚀', name: 'Motor', desc: 'Vuela más rápido', values: [1.6, 2.3, 3.2, 4.5], costs: [0, 30, 70, 120], unit: (v) => `×${v}` },
  time: { icon: '⏱️', name: 'Reloj', desc: 'Más tiempo de reparto', values: [75, 90, 105, 120], costs: [0, 30, 70, 120], unit: (v) => `${v} s` },
  radar: { icon: '📡', name: 'Radar', desc: 'Ilumina el continente si tardas', values: [0, 1], costs: [0, 60], unit: (v) => (v ? 'Activo' : 'No') },
};
const RADAR_DELAY = 6; // segundos sin acertar antes de que el radar ayude

/**
 * 📦 Mensajero del Mundo: reparte todos los paquetes que puedas antes de que se acabe el tiempo.
 * Las entregas seguidas dan racha (más puntos) y los puntos se convierten en monedas para mejorar el avión.
 */
export function createCourierMode(game) {
  const panel = createPanel('courier');
  let run = null; // { time, score, streak, deliveries, target, waited, flying }
  let offFlight = null;
  let active = false;

  const say = (t) => game.voiceOn && speak(t);
  const stats = () => gameStats(game, 'courier', { played: 0, best: 0, bestDeliveries: 0, coins: 0, upgrades: { engine: 0, time: 0, radar: 0 } });
  const level = (k) => stats().upgrades[k] ?? 0;
  const value = (k) => UPGRADES[k].values[level(k)];
  const pool = () => deckCountries(game.globe.countries, 'flag', { pool: game.kind.quiz.pool });

  // ---------- Pantalla de inicio y tienda ----------

  function showIntro() {
    run = null;
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    const s = stats();
    panel.innerHTML = `
      <div class="game-intro">
        <div class="game-emoji">📦</div>
        <h2 class="quiz-prompt">Mensajero del Mundo</h2>
        <p>Reparte todos los paquetes que puedas en ${value('time')} segundos. Toca el país de destino y el avión volará solo. ¡Las entregas seguidas dan más puntos!</p>
        <div class="shop">
          <div class="shop-coins">🪙 <b>${s.coins}</b> monedas${s.played ? ` · 🏆 Récord: ${s.best} puntos` : ''}</div>
          ${Object.entries(UPGRADES).map(([k, u]) => {
            const lv = level(k);
            const max = lv >= u.values.length - 1;
            const cost = max ? 0 : u.costs[lv + 1];
            return `<div class="shop-item">
              <span class="shop-icon">${u.icon}</span>
              <span class="shop-text"><b>${u.name}</b> <small>${u.unit(u.values[lv])}</small><br><small>${u.desc}</small></span>
              ${max ? '<span class="shop-max">Al máximo</span>' : `<button class="small-btn" data-buy="${k}" ${s.coins < cost ? 'disabled' : ''}>Mejorar · 🪙 ${cost}</button>`}
            </div>`;
          }).join('')}
        </div>
        <button class="big-btn" data-act="start">¡A repartir! ✈️</button>
      </div>`;
    fitBelow(game, panel);
  }

  function buy(k) {
    const s = stats();
    const cost = UPGRADES[k].costs[level(k) + 1];
    if (cost === undefined || s.coins < cost) return;
    s.coins -= cost;
    s.upgrades[k] = level(k) + 1;
    game.saveNow();
    showIntro();
  }

  // ---------- Partida ----------

  function nextTarget() {
    const options = pool().filter((c) => c !== game.plane.location && c !== run.target);
    run.target = options[Math.floor(Math.random() * options.length)];
    run.waited = 0;
    run.radarOn = false;
    game.globe.setHinted([]);
    render();
    say(`Paquete para ${run.target.name}`);
  }

  function render(feedback = '') {
    const t = run.target;
    panel.innerHTML = `
      <div class="hud-row">
        <span class="hud-chip" title="Tiempo">⏱️ <b data-hud="time">${Math.ceil(run.time)}</b> s</span>
        <span class="hud-chip" title="Puntos">⭐ <b>${run.score}</b></span>
        <span class="hud-chip${run.streak >= 3 ? ' hot' : ''}" title="Racha">🔥 <b>${run.streak}</b></span>
        <span class="hud-chip" title="Paquetes entregados">📦 <b>${run.deliveries}</b></span>
      </div>
      <div class="courier-target">
        <img class="courier-flag" src="${flagUrl(t)}" alt="" />
        <div>
          <div class="quiz-kind">📦 Paquete para…</div>
          <h2 class="quiz-prompt">${esc(t.name)}</h2>
        </div>
      </div>
      <p class="quiz-feedback" aria-live="polite">${feedback || (run.flying ? '✈️ ¡Volando!' : '👆 Toca el país en el mapa')}</p>`;
    fitBelow(game, panel);
  }

  function start() {
    run = { time: value('time'), score: 0, streak: 0, deliveries: 0, target: null, waited: 0, flying: false, radarOn: false };
    nextTarget();
  }

  function deliver() {
    run.flying = false;
    game.controls.enabled = true;
    run.streak++;
    run.deliveries++;
    run.score += 10 + 2 * Math.min(run.streak - 1, 10);
    game.globe.setMarks([]);
    events.emit('answer', { ok: true });
    nextTarget();
  }

  function end() {
    const s = stats();
    const coins = Math.round(run.score / 5);
    const record = run.score > s.best;
    s.best = Math.max(s.best, run.score);
    s.bestDeliveries = Math.max(s.bestDeliveries, run.deliveries);
    s.coins += coins;
    s.played++;
    game.saveNow();
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    const good = run.deliveries >= 5;
    panel.innerHTML = `
      <div class="quiz-end">
        <div class="quiz-kind">📦 Mensajero del Mundo</div>
        <h2>${run.deliveries} ${run.deliveries === 1 ? 'paquete' : 'paquetes'}</h2>
        <p>⭐ ${run.score} puntos · 🪙 +${coins} monedas</p>
        ${record && run.score ? '<p class="quiz-record">🏆 ¡Nuevo récord!</p>' : `<p class="quiz-best">Tu récord: ${s.best} puntos</p>`}
        <div class="quiz-actions">
          <button class="big-btn" data-act="start">🔁 Otro reparto</button>
          <div class="quiz-actions-row">
            <button class="small-btn" data-act="shop">🛠️ Mejorar el avión</button>
            <button class="small-btn" data-act="menu">🏠 Menú</button>
          </div>
        </div>
      </div>`;
    if (good) confetti();
    events.emit('round:end', { good });
    game.checkAchievements();
    run = null;
    fitBelow(game, panel);
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.buy) buy(b.dataset.buy);
    else if (b.dataset.act === 'start') start();
    else if (b.dataset.act === 'shop') showIntro();
    else if (b.dataset.act === 'menu') game.openMenu();
  });

  return {
    id: 'mensajero',
    tooltip: false,
    autoRotate: false,
    start() {
      active = true;
      panel.hidden = false;
      game.globe.setPalette((c) => c.greyColor);
      game.globe.setDecorVisible(false);
      game.controls.autoRotate = false;
      offFlight = events.on('flight:end', () => active && run?.flying && deliver());
      showIntro();
    },
    stop() {
      active = false;
      offFlight?.();
      stopSpeaking();
      panel.hidden = true;
      run = null;
    },
    update(dt) {
      if (!run) return;
      run.time -= dt;
      const el = panel.querySelector('[data-hud="time"]');
      if (el) el.textContent = Math.max(0, Math.ceil(run.time));
      if (run.time <= 0) return end();
      // Radar: si llevas un rato sin encontrarlo, se ilumina su continente.
      if (!run.flying && level('radar') && !run.radarOn && (run.waited += dt) > RADAR_DELAY) {
        run.radarOn = true;
        game.globe.setHinted(game.globe.countries.filter((c) => c.continent === run.target.continent));
        panel.querySelector('.quiz-feedback').textContent = `📡 Radar: está en ${continentName(run.target.continent)}`;
      }
    },
    onPick(hit) {
      if (!run || run.flying || !hit?.country) return;
      const country = hit.country;
      if (country !== run.target) {
        run.streak = 0;
        game.globe.setMarks([[country, BAD]]);
        events.emit('answer', { ok: false });
        render(`❌ Eso es ${esc(country.name)}. ¡Sigue buscando!`);
        return;
      }
      game.globe.setHinted([]);
      game.globe.setMarks([[country, GOOD]]);
      run.flying = true;
      render();
      if (!game.flyTo(country, value('engine'))) deliver(); // ya estábamos allí
    },
    onResize: () => fitBelow(game, panel),
    summary(save) {
      const s = save.games?.courier;
      return s?.played ? `Récord: ${s.best} puntos · 🪙 ${s.coins}` : 'Entregas contrarreloj por el planeta';
    },
  };
}
