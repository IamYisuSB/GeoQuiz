import { deckCountries, makeQuestion } from '../learn/questions.js';
import { rng } from '../world/props.js';
import { events } from '../core/events.js';
import { confetti } from '../ui/letter.js';
import { stopSpeaking } from '../ui/voice.js';
import { createPanel, fitBelow, starsHtml } from './shared.js';
import { createRunner } from './runner.js';

const COUNT = 7;

const pad = (n) => String(n).padStart(2, '0');
/** Fecha local como 'AAAA-MM-DD' (la clave del desafío). */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const prettyDate = (d = new Date()) => d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/**
 * Preguntas del día: salen de una semilla con la fecha, así que son las mismas para todos
 * los jugadores del mismo perfil ese día. (Sin DOM: se puede probar en Node.)
 */
export function dailyQuestions(countries, key, { types, pool }) {
  const random = rng(`diario:${key}:${pool}`);
  const used = new Set();
  const questions = [];
  for (let i = 0; i < COUNT; i++) {
    const type = types[i % types.length];
    const candidates = deckCountries(countries, type, { pool }).filter((c) => !used.has(c.iso));
    const country = candidates[Math.floor(random() * candidates.length)];
    used.add(country.iso);
    questions.push(makeQuestion(type, country, deckCountries(countries, type, { pool: pool === 'easy' ? 'famous' : pool }), random));
  }
  return questions;
}

/**
 * 📅 Desafío diario: 7 preguntas nuevas cada día, un solo intento y racha de días seguidos.
 */
export function createDailyMode(game) {
  const panel = createPanel('daily');
  const runner = createRunner(game);
  let run = null; // { questions, i, marks }
  let active = false;

  const stats = () => (game.save.daily ??= { date: null, marks: [], streak: 0, bestStreak: 0 });
  const doneToday = () => stats().date === dayKey();
  /** La racha solo sigue viva si el último desafío fue hoy o ayer. */
  const liveStreak = () => {
    const s = stats();
    return s.date === dayKey() || s.date === yesterdayKey() ? s.streak : 0;
  };

  const squares = (marks) => marks.map((ok) => (ok ? '🟩' : '🟥')).join('');

  function shareText() {
    const s = stats();
    const d = new Date();
    return `Mundo Vivo 📅 ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} · ${s.marks.filter(Boolean).length}/${s.marks.length}\n${squares(s.marks)}\n🔥 Racha: ${s.streak} ${s.streak === 1 ? 'día' : 'días'}`;
  }

  function showHome(justFinished = false) {
    run = null;
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    const s = stats();
    if (doneToday()) {
      const score = s.marks.filter(Boolean).length;
      const stars = score / s.marks.length >= 0.85 ? 3 : score / s.marks.length >= 0.55 ? 2 : 1;
      panel.innerHTML = `
        <div class="quiz-end">
          <div class="quiz-kind">📅 Desafío del ${prettyDate()}</div>
          <div class="result-stars">${starsHtml(stars)}</div>
          <h2>${score} de ${s.marks.length}</h2>
          <p class="daily-squares" aria-label="Aciertos y fallos">${squares(s.marks)}</p>
          <p>🔥 Racha: <b>${s.streak}</b> ${s.streak === 1 ? 'día' : 'días'} seguidos${s.bestStreak > s.streak ? ` · Mejor racha: ${s.bestStreak}` : ''}</p>
          <p class="quiz-best">${justFinished ? '¡Hecho! ' : ''}Vuelve mañana para un desafío nuevo.</p>
          <div class="quiz-actions">
            <button class="big-btn" data-act="share">📋 Copiar mi resultado</button>
            <button class="small-btn" data-act="menu">🏠 Menú</button>
          </div>
          <p class="quiz-feedback" aria-live="polite"></p>
        </div>`;
    } else {
      const streak = liveStreak();
      panel.innerHTML = `
        <div class="game-intro">
          <div class="game-emoji">📅</div>
          <h2 class="quiz-prompt">Desafío diario</h2>
          <p class="quiz-kind">${prettyDate()}</p>
          <p>${COUNT} preguntas nuevas cada día, las mismas para todos. ¡Solo tienes un intento!</p>
          ${streak ? `<p>🔥 Llevas <b>${streak}</b> ${streak === 1 ? 'día' : 'días'} seguidos. ¡No pierdas la racha!</p>` : ''}
          <button class="big-btn" data-act="start">Empezar el desafío de hoy</button>
        </div>`;
    }
    fitBelow(game, panel);
  }

  async function play() {
    const { types, pool } = game.kind.quiz;
    run = { questions: dailyQuestions(game.globe.countries, dayKey(), { types, pool }), i: 0, marks: [] };
    const mine = run;
    while (mine.i < mine.questions.length) {
      panel.innerHTML = `
        <div class="quiz-dots">${mine.questions.map((_, k) => `<span class="${k < mine.i ? (mine.marks[k] ? 'ok' : 'ko') : k === mine.i ? 'now' : ''}"></span>`).join('')}</div>
        <div class="quiz-q" data-slot></div>`;
      const asked = runner.ask(panel.querySelector('[data-slot]'), mine.questions[mine.i], { label: `Pregunta ${mine.i + 1} de ${mine.questions.length}` });
      fitBelow(game, panel);
      const ok = await asked;
      if (!active || run !== mine) return; // se salió del modo a mitad
      mine.marks.push(ok);
      mine.i++;
    }
    const s = stats();
    s.streak = s.date === yesterdayKey() ? s.streak + 1 : 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    s.date = dayKey();
    s.marks = mine.marks;
    game.saveNow();
    const good = mine.marks.filter(Boolean).length / mine.marks.length >= 0.55;
    if (good) confetti();
    events.emit('round:end', { good });
    game.checkAchievements();
    showHome(true);
  }

  panel.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') play();
    else if (act === 'menu') game.openMenu();
    else if (act === 'share') {
      const out = panel.querySelector('.quiz-feedback');
      try {
        await navigator.clipboard.writeText(shareText());
        out.textContent = '✅ ¡Copiado! Pégalo donde quieras para compartirlo.';
      } catch {
        out.textContent = shareText(); // sin permiso de portapapeles: lo enseñamos para copiarlo a mano
      }
    }
  });

  return {
    id: 'diario',
    tooltip: false,
    autoRotate: false,
    start() {
      active = true;
      panel.hidden = false;
      game.globe.setPalette((c) => c.greyColor);
      game.globe.setDecorVisible(false);
      game.plane.group.visible = false;
      game.controls.autoRotate = false;
      showHome();
    },
    stop() {
      active = false;
      runner.cancel();
      stopSpeaking();
      panel.hidden = true;
      run = null;
    },
    onPick: (hit) => runner.pick(hit),
    onResize: () => fitBelow(game, panel),
    summary(save) {
      const s = save.daily;
      if (s?.date === dayKey()) return `Hoy: ${s.marks.filter(Boolean).length}/${s.marks.length} · 🔥 ${s.streak}`;
      return '¡El desafío de hoy te espera!';
    },
  };
}
