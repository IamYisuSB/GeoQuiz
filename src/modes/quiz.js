import { DECKS, deckCountries, makeQuestion, checkMapAnswer, shuffle } from '../learn/questions.js';
import { continentName } from '../ui/hud.js';
import { confetti } from '../ui/letter.js';
import { speak, stopSpeaking } from '../ui/voice.js';
import { events } from '../core/events.js';

const GOOD = '#7cc68a';
const BAD = '#ec8a7a';
const ASK = '#6d9ef5';

/**
 * Categorías del Quiz. `types`: mazos de learn/questions.js (null = los de la mezcla del perfil).
 * `world: false` → no hace falta el planeta: se oculta y deja de dibujarse (más fluido).
 */
const CATEGORIES = {
  mixed: { icon: '🎲', label: 'Mezcla', desc: 'Un poco de todo', types: null, world: true },
  flag: { icon: '🚩', label: 'Banderas', desc: '¿De qué país es esta bandera?', types: ['flag'], world: false },
  capital: { icon: '🏛️', label: 'Capitales', desc: '¿Cuál es su capital?', types: ['capital'], world: true },
  locate: { icon: '📍', label: '¿Dónde está?', desc: 'Encuentra el país en el mapa', types: ['locate'], world: true },
  identify: { icon: '🗺️', label: '¿Qué país es?', desc: 'Adivina el país marcado', types: ['identify'], world: true },
};

const starsFor = (score, n) => (score / n >= 0.9 ? 3 : score / n >= 0.6 ? 2 : 1);
const starsHtml = (n) => [1, 2, 3].map((i) => `<span class="star ${i <= n ? 'on' : 'off'}">⭐</span>`).join('');

/** ❓ Quiz: rondas cortas y divertidas, por categorías y adaptadas a la edad del jugador. */
export function createQuizMode(game) {
  const panel = document.createElement('section');
  panel.id = 'quiz';
  panel.className = 'mode-panel quiz-panel';
  panel.hidden = true;
  document.body.appendChild(panel);

  let round = null; // { category, questions, i, score, tries, locked }
  let timer = null;

  const cfg = () => game.kind.quiz;
  const say = (t) => game.voiceOn && speak(t);
  const stats = () => {
    const q = (game.save.quiz ??= {});
    q.bestBy ??= {};
    return q;
  };
  const categories = () => (cfg().categories ?? Object.keys(CATEGORIES)).filter((k) => CATEGORIES[k]);

  /** Sin planeta: el panel se centra en pantalla. Con planeta: el planeta se centra bajo el panel. */
  function layout(world) {
    game.setWorldVisible(world);
    panel.classList.toggle('solo', !world);
    if (world) requestAnimationFrame(() => !panel.hidden && game.fitViewBeside(panel, 'top'));
    else game.setViewShift(0, 0);
  }

  // ---------- Elegir categoría ----------

  function showPicker() {
    clearTimeout(timer);
    round = null;
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    const best = stats().bestBy;
    panel.innerHTML = `
      <div class="quiz-pick">
        <h2 class="quiz-prompt">❓ ¿A qué quieres jugar?</h2>
        <div class="quiz-cats">
          ${categories().map((k) => {
            const c = CATEGORIES[k];
            return `<button class="quiz-cat" data-cat="${k}">
              <span class="quiz-cat-icon">${c.icon}</span>
              <span class="quiz-cat-label">${c.label}</span>
              <span class="quiz-cat-desc">${c.desc}</span>
              ${best[k] ? `<span class="quiz-cat-best">🏆 ${best[k]}</span>` : ''}
            </button>`;
          }).join('')}
        </div>
      </div>`;
    panel.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => startRound(b.dataset.cat)));
    layout(true);
    say('¿A qué quieres jugar?');
  }

  // ---------- Ronda ----------

  function buildRound(category) {
    const { pool, count, types: mixTypes } = cfg();
    const types = CATEGORIES[category].types ?? mixTypes;
    const used = new Set();
    const questions = [];
    const order = shuffle(Array.from({ length: count }, (_, i) => types[i % types.length]));
    for (const type of order) {
      const candidates = deckCountries(game.globe.countries, type, { pool }).filter((c) => !used.has(c.iso));
      if (!candidates.length) continue;
      const country = candidates[Math.floor(Math.random() * candidates.length)];
      used.add(country.iso);
      const distractorPool = deckCountries(game.globe.countries, type, { pool: pool === 'easy' ? 'famous' : pool });
      questions.push(makeQuestion(type, country, distractorPool));
    }
    return { category, questions, i: 0, score: 0, tries: 0, locked: false };
  }

  function startRound(category) {
    round = buildRound(category);
    stats().last = category;
    layout(CATEGORIES[category].world);
    showQuestion();
  }

  function dots() {
    return `<div class="quiz-dots">${round.questions
      .map((q, i) => `<span class="${i < round.i ? (q.ok ? 'ok' : 'ko') : i === round.i ? 'now' : ''}"></span>`)
      .join('')}</div>`;
  }

  function showQuestion() {
    const q = round.questions[round.i];
    const world = CATEGORIES[round.category].world;
    round.tries = 0;
    round.locked = false;
    if (world) {
      game.globe.setMarks(q.deck === 'identify' ? [[q.country, ASK]] : []);
      game.globe.setHinted([]);
      if (q.deck === 'identify') game.focusCountry(q.country, 2.3);
    }

    panel.innerHTML = `
      ${dots()}
      <div class="quiz-q">
        <div class="quiz-kind">${DECKS[q.deck].icon} Pregunta ${round.i + 1} de ${round.questions.length}</div>
        <h2 class="quiz-prompt">${q.prompt}</h2>
        ${q.flag ? `<img class="quiz-flag" src="${q.flag}" alt="Bandera" />` : ''}
        ${q.answer === 'map'
          ? '<p class="quiz-tap">👆 ¡Tócalo en el mapa!</p>'
          : `<div class="quiz-options">${q.options.map((o, i) => `<button class="opt-btn" data-i="${i}">${o.label}</button>`).join('')}</div>`}
        <p class="quiz-feedback" aria-live="polite"></p>
      </div>`;
    panel.querySelectorAll('.opt-btn').forEach((b) => b.addEventListener('click', () => answerOption(+b.dataset.i)));
    if (world) requestAnimationFrame(() => game.fitViewBeside(panel, 'top'));
    say(q.prompt);
  }

  function feedback(html) {
    panel.querySelector('.quiz-feedback').innerHTML = html;
  }

  function finishQuestion(ok) {
    const q = round.questions[round.i];
    q.ok = ok;
    round.locked = true;
    events.emit('answer', { ok });
    if (ok) round.score++;
    clearTimeout(timer);
    timer = setTimeout(() => {
      round.i++;
      if (round.i >= round.questions.length) showEnd();
      else showQuestion();
    }, ok ? 1300 : 2600);
  }

  function answerOption(i) {
    if (round.locked) return;
    const q = round.questions[round.i];
    const ok = q.options[i].country === q.country;
    panel.querySelectorAll('.opt-btn').forEach((b, j) => {
      b.disabled = true;
      if (q.options[j].country === q.country) b.classList.add('right');
      else if (j === i) b.classList.add('wrong');
    });
    if (CATEGORIES[round.category].world) {
      game.globe.setMarks([[q.country, ok ? GOOD : ASK]]);
      if (q.deck !== 'identify') game.focusCountry(q.country, 2.6);
    }
    feedback(ok ? '✅ ¡Correcto!' : `❌ Era <b>${q.correctLabel}</b>`);
    say(ok ? '¡Correcto!' : `Era ${q.correctLabel}`);
    finishQuestion(ok);
  }

  function answerMap(hit) {
    if (round.locked) return;
    const q = round.questions[round.i];
    const ok = checkMapAnswer(q, hit);
    if (ok) {
      game.globe.setMarks([[q.country, GOOD]]);
      feedback(`✅ ¡Correcto! Es <b>${q.country.name}</b>`);
      say('¡Correcto!');
      finishQuestion(true);
      return;
    }
    round.tries++;
    const picked = hit?.country;
    // Los peques tienen una segunda oportunidad con una pista.
    if (cfg().pool === 'easy' && round.tries === 1) {
      if (picked) game.globe.setMarks([[picked, BAD]]);
      const hint = `¡Casi! Está en ${continentName(q.country.continent)}.`;
      feedback(`🤔 ${picked ? `Eso es ${picked.name}. ` : ''}${hint}`);
      say(hint);
      game.globe.setHinted(game.globe.countries.filter((c) => c.continent === q.country.continent));
      return;
    }
    game.globe.setHinted([]);
    game.globe.setMarks([...(picked && picked !== q.country ? [[picked, BAD]] : []), [q.country, GOOD]]);
    game.focusCountry(q.country, 2.6);
    feedback(`❌ ${picked ? `Eso es ${picked.name}. ` : ''}<b>${q.country.name}</b> está aquí 👉`);
    say(`${q.country.name} está aquí`);
    finishQuestion(false);
  }

  function showEnd() {
    const n = round.questions.length;
    const stars = starsFor(round.score, n);
    const s = stats();
    const prev = s.bestBy[round.category] ?? 0;
    const record = round.score > prev;
    s.bestBy[round.category] = Math.max(prev, round.score);
    s.best = Math.max(s.best ?? 0, round.score);
    s.played = (s.played ?? 0) + 1;
    if (round.score === n) s.perfect = true;
    game.saveNow();
    game.checkAchievements();
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    const cat = CATEGORIES[round.category];
    panel.innerHTML = `
      ${dots()}
      <div class="quiz-end">
        <div class="quiz-kind">${cat.icon} ${cat.label}</div>
        <div class="result-stars">${starsHtml(stars)}</div>
        <h2>${round.score} de ${n}</h2>
        <p>${stars === 3 ? '¡Eres un genio de la geografía! 🌟' : stars === 2 ? '¡Muy bien! Cada vez sabes más 💪' : '¡Buen intento! Practicando se aprende 🌱'}</p>
        ${record ? '<p class="quiz-record">🏆 ¡Nuevo récord!</p>' : `<p class="quiz-best">Tu récord en ${cat.label}: ${prev}</p>`}
        <div class="quiz-actions">
          <button class="big-btn" data-act="again">🔁 Otra ronda</button>
          <div class="quiz-actions-row">
            <button class="small-btn" data-act="pick">🎯 Cambiar de categoría</button>
            <button class="small-btn" data-act="menu">🏠 Menú</button>
          </div>
        </div>
      </div>`;
    if (stars >= 2) confetti();
    events.emit('round:end', { good: stars >= 2 });
    say(`${round.score} de ${n}`);
    const category = round.category;
    panel.querySelector('[data-act="again"]').addEventListener('click', () => startRound(category));
    panel.querySelector('[data-act="pick"]').addEventListener('click', showPicker);
    panel.querySelector('[data-act="menu"]').addEventListener('click', () => game.openMenu());
    if (cat.world) requestAnimationFrame(() => game.fitViewBeside(panel, 'top'));
  }

  return {
    id: 'quiz',
    tooltip: false,
    autoRotate: false,
    start() {
      panel.hidden = false;
      game.globe.setPalette((c) => c.greyColor); // mapa neutro: sin colores que den pistas
      game.globe.setDecorVisible(false);
      game.plane.group.visible = false;
      game.controls.autoRotate = false;
      showPicker();
    },
    stop() {
      clearTimeout(timer);
      stopSpeaking();
      panel.hidden = true;
      round = null;
    },
    onPick(hit) {
      const q = round?.questions[round.i];
      if (q?.answer === 'map' && CATEGORIES[round.category].world) answerMap(hit);
    },
    onResize() {
      if (!panel.hidden && !panel.classList.contains('solo')) game.fitViewBeside(panel, 'top');
    },
    summary(save) {
      return save.quiz?.played ? `Récord: ${save.quiz.best} aciertos` : '¡Pon a prueba lo que sabes!';
    },
  };
}
