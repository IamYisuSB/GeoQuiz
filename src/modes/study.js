import * as THREE from 'three';
import { DECKS, deckCountries, makeQuestion, checkMapAnswer, answerLabels, shuffle } from '../learn/questions.js';
import { matchAnswer } from '../learn/answers.js';
import { review, nextCard, mastery, deckStats } from '../learn/srs.js';
import { continentName } from '../ui/hud.js';
import { attachAutocomplete } from '../ui/autocomplete.js';
import { countryArea } from '../world/props.js';
import { events } from '../core/events.js';

const CONTINENTS = ['all', 'Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania'];
const SESSIONS = {
  practice: { label: 'Práctica', desc: 'Sin fin, con repetición espaciada' },
  sprint: { label: 'Sprint 60 s', desc: 'Todas las que puedas en un minuto' },
  exam: { label: 'Examen', desc: 'Sin repetir, con nota final' },
};
const SPRINT_MS = 60_000;

const MASTERY_COLORS = {
  new: new THREE.Color('#d6d1c8'),
  weak: new THREE.Color('#e98b7c'),
  learning: new THREE.Color('#f0c56a'),
  mastered: new THREE.Color('#79c48a'),
};
const OUT_OF_SCOPE = new THREE.Color('#ece8e1');
const ASK = '#5b8def';
const GOOD = '#4fb06a';
const BAD = '#e0604f';

const THEME_KEY = 'mundovivo.studyTheme';
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const fmtMs = (ms) => (ms ? `${(ms / 1000).toFixed(1)} s` : '–');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function emptyStudy() {
  return {
    cards: Object.fromEntries(Object.keys(DECKS).map((d) => [d, {}])),
    sessions: [],
    prefs: { deck: 'locate', continent: 'all', method: 'type', session: 'practice', examN: 20, suggestions: true },
  };
}

/**
 * 🎓 Modo Estudio: práctica seria y fluida. Sin vuelos ni esperas, con repetición espaciada (Leitner),
 * tres formas de responder, sesiones de práctica/sprint/examen, estadísticas y mapa de dominio.
 */
export function createStudyMode(game) {
  const panel = document.createElement('section');
  panel.id = 'study';
  panel.className = 'mode-panel study-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Modo Estudio');
  document.body.appendChild(panel);

  let active = false;
  let view = 'setup'; // setup | session | summary
  let session = null;
  let ac = null;
  let tick = null;

  const study = () => (game.save.study ??= emptyStudy());
  const prefs = () => study().prefs;
  const cards = (deck = prefs().deck) => (study().cards[deck] ??= {});

  function scopeCountries(deck = prefs().deck, continent = prefs().continent) {
    return deckCountries(game.globe.countries, deck, { continent });
  }

  // El planeta se centra en el hueco que deja el panel (a la izquierda; abajo en el móvil).
  function fitView() {
    if (active) game.fitViewBeside(panel, window.innerWidth <= 700 ? 'bottom' : 'left');
  }

  // ---------- Mapa de dominio ----------

  function paintMastery() {
    const { deck, continent } = prefs();
    const inScope = new Set(scopeCountries(deck, continent));
    const c = cards(deck);
    game.globe.setPalette((country) => (inScope.has(country) ? MASTERY_COLORS[mastery(c[country.iso])] : OUT_OF_SCOPE));
  }

  // ---------- Vistas ----------

  function seg(name, options, current) {
    return `<div class="seg" role="radiogroup" data-seg="${name}">${options
      .map(([v, l]) => `<button role="radio" aria-checked="${v === current}" class="${v === current ? 'on' : ''}" data-v="${v}">${l}</button>`)
      .join('')}</div>`;
  }

  function renderSetup() {
    view = 'setup';
    const p = prefs();
    const list = scopeCountries();
    const s = deckStats(cards(), list.map((c) => c.iso));
    const recent = study().sessions.slice(-10);
    const acc = pct(recent.reduce((a, x) => a + x.right, 0), recent.reduce((a, x) => a + x.n, 0));
    const bar = (k) => `<span class="m-${k}" style="width:${(s[k] / (s.total || 1)) * 100}%"></span>`;

    panel.innerHTML = `
      <header class="st-head">
        <h2>🎓 Modo Estudio</h2>
        <button class="st-icon" data-act="theme" title="Cambiar tema claro/oscuro" aria-label="Cambiar tema">🌓</button>
      </header>

      <div class="st-label">Qué estudiar</div>
      ${seg('deck', Object.entries(DECKS).map(([k, d]) => [k, `${d.icon} ${d.label}`]), p.deck)}

      <div class="st-row">
        <label class="st-label" for="st-scope">Zona</label>
        <select id="st-scope" class="st-select">
          ${CONTINENTS.map((c) => `<option value="${c}" ${c === p.continent ? 'selected' : ''}>${c === 'all' ? 'Todo el mundo' : continentName(c)}</option>`).join('')}
        </select>
      </div>

      ${DECKS[p.deck].answer === 'map' ? '' : `
        <div class="st-label">Responder</div>
        ${seg('method', [['type', '⌨️ Escribir'], ['options', '🔢 4 opciones']], p.method)}
        ${p.method === 'type' ? `<label class="st-check"><input type="checkbox" data-pref="suggestions" ${p.suggestions ? 'checked' : ''}/> Sugerencias al escribir</label>` : ''}`}

      <div class="st-label">Sesión</div>
      ${seg('session', Object.entries(SESSIONS).map(([k, v]) => [k, v.label]), p.session)}
      <p class="st-hint">${SESSIONS[p.session].desc}</p>
      ${p.session === 'exam' ? `<div class="st-row"><label class="st-label" for="st-n">Preguntas</label>
        <select id="st-n" class="st-select">${[10, 20, 50, 0].map((n) => `<option value="${n}" ${n === p.examN ? 'selected' : ''}>${n || `Todas (${list.length})`}</option>`).join('')}</select></div>` : ''}

      <div class="st-stats">
        <div class="st-stats-top"><b>${s.mastered}</b> de ${s.total} dominados <span>${pct(s.mastered, s.total)}%</span></div>
        <div class="m-bar">${bar('mastered')}${bar('learning')}${bar('weak')}</div>
        <div class="m-legend">
          <span><i class="m-mastered"></i>Dominados ${s.mastered}</span>
          <span><i class="m-learning"></i>Aprendiendo ${s.learning}</span>
          <span><i class="m-weak"></i>A repasar ${s.weak}</span>
          <span><i class="m-new"></i>Nuevos ${s.new}</span>
        </div>
        ${recent.length ? `<div class="st-recent">Precisión en tus últimas ${recent.length} sesiones: <b>${acc}%</b></div>` : ''}
      </div>

      <button class="st-primary" data-act="start">Empezar <kbd>Enter</kbd></button>
      <p class="st-keys">Atajos: <kbd>1</kbd>–<kbd>4</kbd> opciones · <kbd>Enter</kbd> responder · <kbd>Espacio</kbd> siguiente · <kbd>Esc</kbd> terminar</p>`;

    panel.querySelectorAll('[data-seg]').forEach((g) =>
      g.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        prefs()[g.dataset.seg] = b.dataset.v;
        game.saveNow();
        paintMastery();
        renderSetup();
      })
    );
    panel.querySelector('#st-scope').addEventListener('change', (e) => {
      prefs().continent = e.target.value;
      game.saveNow();
      paintMastery();
      renderSetup();
      if (prefs().continent !== 'all') {
        const cs = scopeCountries();
        const avg = cs.reduce((a, c) => ({ lat: a.lat + c.center.lat / cs.length, lon: a.lon + c.center.lon / cs.length }), { lat: 0, lon: 0 });
        game.focusOn(avg.lat, avg.lon, 3.1);
      }
    });
    panel.querySelector('#st-n')?.addEventListener('change', (e) => {
      prefs().examN = +e.target.value;
      game.saveNow();
    });
    panel.querySelector('[data-pref="suggestions"]')?.addEventListener('change', (e) => {
      prefs().suggestions = e.target.checked;
      game.saveNow();
    });
  }

  // ---------- Sesión ----------

  function startSession(onlyIsos = null) {
    const p = prefs();
    const list = scopeCountries();
    if (!list.length) return;
    const pool = list.length >= 4 ? list : deckCountries(game.globe.countries, p.deck);
    const queue =
      onlyIsos ? shuffle(onlyIsos) :
      p.session === 'exam' ? shuffle(list.map((c) => c.iso)).slice(0, p.examN || list.length) : null;
    session = {
      deck: p.deck,
      type: onlyIsos ? 'review' : p.session,
      method: DECKS[p.deck].answer === 'map' ? 'map' : p.method,
      isos: list.map((c) => c.iso),
      pool,
      queue,
      started: performance.now(),
      n: 0,
      right: 0,
      streak: 0,
      bestStreak: 0,
      totalMs: 0,
      misses: [],
      q: null,
      asked: 0,
      answered: false,
      last: null,
    };
    view = 'session';
    renderSessionFrame();
    nextQuestion();
    if (session.type === 'sprint') tick = setInterval(updateTimer, 200);
  }

  function renderSessionFrame() {
    const s = session;
    panel.innerHTML = `
      <header class="st-head">
        <h2>${DECKS[s.deck].icon} ${DECKS[s.deck].label}</h2>
        <button class="st-ghost" data-act="end">Terminar <kbd>Esc</kbd></button>
      </header>
      <div class="st-sub">${prefs().continent === 'all' ? 'Todo el mundo' : continentName(prefs().continent)} · ${s.type === 'review' ? 'Repaso de fallos' : SESSIONS[s.type].label}</div>
      <div class="st-counters">
        <span title="Aciertos">✔ <b data-c="right">0</b></span>
        <span title="Fallos">✖ <b data-c="wrong">0</b></span>
        <span title="Racha">🔥 <b data-c="streak">0</b></span>
        <span title="Tiempo medio por respuesta">⏱ <b data-c="avg">–</b></span>
        <span class="st-progress" data-c="progress"></span>
      </div>
      <div class="st-timer" ${s.type === 'sprint' ? '' : 'hidden'}><span></span></div>
      <div class="st-question">
        <div class="st-prompt" data-q="prompt"></div>
        <img class="st-flag" data-q="flag" alt="Bandera" hidden />
        <div data-q="answer"></div>
        <div class="st-feedback" data-q="feedback" aria-live="polite"></div>
      </div>`;
  }

  function updateCounters() {
    const s = session;
    const set = (k, v) => (panel.querySelector(`[data-c="${k}"]`).textContent = v);
    set('right', s.right);
    set('wrong', s.n - s.right);
    set('streak', s.streak);
    set('avg', fmtMs(s.n ? s.totalMs / s.n : 0));
    const prog = s.queue ? `${Math.min(s.asked, s.queue.length)}/${s.queue.length}` : `${s.n} respondidas`;
    set('progress', prog);
  }

  function updateTimer() {
    if (!session || session.type !== 'sprint') return;
    const left = Math.max(0, SPRINT_MS - (performance.now() - session.started));
    const bar = panel.querySelector('.st-timer span');
    if (bar) bar.style.width = `${(left / SPRINT_MS) * 100}%`;
    if (left <= 0 && session.answered !== null) endSession();
  }

  function pickNext() {
    const s = session;
    if (s.queue) return s.asked < s.queue.length ? s.queue[s.asked] : null;
    return nextCard(cards(s.deck), s.isos, { last: s.last });
  }

  function nextQuestion() {
    const s = session;
    const iso = pickNext();
    if (!iso) return endSession();
    s.asked++;
    s.last = iso;
    const country = game.globe.byIso.get(iso);
    s.q = makeQuestion(s.deck, country, s.pool);
    s.answered = false;
    s.qStart = performance.now();

    const q = s.q;
    panel.querySelector('[data-q="prompt"]').textContent = q.prompt;
    const flag = panel.querySelector('[data-q="flag"]');
    flag.hidden = !q.flag;
    if (q.flag) flag.src = q.flag;
    panel.querySelector('[data-q="feedback"]').innerHTML = '';

    const ans = panel.querySelector('[data-q="answer"]');
    if (s.method === 'map') {
      ans.innerHTML = '<p class="st-tap">Haz clic o toca el país en el mapa.</p>';
    } else if (s.method === 'options') {
      ans.innerHTML = `<div class="st-options">${q.options
        .map((o, i) => `<button class="st-opt" data-i="${i}"><kbd>${i + 1}</kbd> ${esc(o.label)}</button>`)
        .join('')}</div>`;
      ans.querySelectorAll('.st-opt').forEach((b) => b.addEventListener('click', () => answerOption(+b.dataset.i)));
    } else {
      ans.innerHTML = `<div class="st-input-wrap">
          <input class="st-input" type="text" autocomplete="off" spellcheck="false" placeholder="${q.answer === 'capital' ? 'Escribe la capital…' : 'Escribe el país…'}" aria-label="Tu respuesta" aria-controls="st-ac" />
          <ul class="st-ac" id="st-ac" hidden></ul>
        </div>
        <button class="st-ghost st-skip" data-act="skip">No lo sé</button>`;
      const input = ans.querySelector('.st-input');
      ac = attachAutocomplete(input, ans.querySelector('.st-ac'), {
        getLabels: () => answerLabels(s.deck, game.globe.countries),
        enabled: () => prefs().suggestions,
        onSubmit: (text) => answerText(text),
      });
      setTimeout(() => input.focus(), 30);
    }

    // País marcado (Nombrar) o la cámara se acerca un poco si es pequeño.
    if (s.deck === 'identify') {
      game.globe.setMarks([[country, ASK]]);
      game.focusCountry(country, countryArea(country) < 25 ? 1.75 : 2.3);
    } else {
      game.globe.setMarks([]);
    }
    updateCounters();
  }

  function grade(correct, extra = '') {
    const s = session;
    if (s.answered) return;
    s.answered = true;
    const ms = performance.now() - s.qStart;
    const q = s.q;
    const c = cards(s.deck);
    c[q.country.iso] = review(c[q.country.iso], correct, ms);
    s.n++;
    s.totalMs += ms;
    events.emit('answer', { ok: correct });
    if (correct) {
      s.right++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
    } else {
      s.streak = 0;
      s.misses.push({ iso: q.country.iso, answer: q.correctLabel, name: q.country.name });
    }
    paintMastery();
    const fb = panel.querySelector('[data-q="feedback"]');
    fb.className = `st-feedback ${correct ? 'ok' : 'ko'}`;
    fb.innerHTML = `${correct ? '✔ Correcto' : `✖ Respuesta: <b>${esc(q.correctLabel)}</b>`}${extra}
      <button class="st-next" data-act="next">Siguiente <kbd>Espacio</kbd></button>`;
    updateCounters();
    game.saveNow();
    // Los aciertos avanzan solos para mantener el ritmo; los fallos esperan para que dé tiempo a fijarse.
    if (correct) setTimeout(() => s === session && s.answered && view === 'session' && advance(), 900);
  }

  function advance() {
    if (!session?.answered) return;
    if (session.type === 'sprint' && performance.now() - session.started >= SPRINT_MS) return endSession();
    nextQuestion();
  }

  function answerOption(i) {
    const s = session;
    if (s.answered) return;
    const q = s.q;
    const ok = q.options[i].country === q.country;
    panel.querySelectorAll('.st-opt').forEach((b, j) => {
      b.disabled = true;
      if (q.options[j].country === q.country) b.classList.add('right');
      else if (j === i) b.classList.add('wrong');
    });
    game.globe.setMarks([[q.country, ok ? GOOD : BAD]]);
    if (!ok && s.deck !== 'identify') game.focusCountry(q.country, 2.6);
    grade(ok);
  }

  function answerText(text) {
    const s = session;
    if (s.answered) return;
    const q = s.q;
    const m = matchAnswer(text, q.accepted);
    const input = panel.querySelector('.st-input');
    if (input) input.disabled = true;
    game.globe.setMarks([[q.country, m ? GOOD : BAD]]);
    if (!m && s.deck !== 'identify') game.focusCountry(q.country, 2.6);
    const extra = m === 'close' ? ` <span class="st-close">(casi: se escribe <b>${esc(q.correctLabel)}</b>)</span>` : !m && text.trim() ? ` <span class="st-close">Tu respuesta: ${esc(text)}</span>` : '';
    grade(!!m, extra);
  }

  function answerMap(hit) {
    const s = session;
    if (!s || s.answered || s.method !== 'map') return;
    const q = s.q;
    const m = checkMapAnswer(q, hit);
    const picked = hit?.country;
    game.globe.setMarks([...(picked && picked !== q.country && !m ? [[picked, BAD]] : []), [q.country, m ? GOOD : BAD]]);
    if (!m) game.focusCountry(q.country, 2.6);
    const extra = !m && picked ? ` <span class="st-close">Has tocado: ${esc(picked.name)}</span>` : '';
    grade(!!m, extra);
  }

  function endSession() {
    const s = session;
    if (!s) return;
    clearInterval(tick);
    s.answered = null;
    ac?.close();
    game.globe.setMarks([]);
    if (s.n) {
      study().sessions.push({ date: Date.now(), deck: s.deck, type: s.type, continent: prefs().continent, n: s.n, right: s.right, ms: Math.round(s.totalMs / s.n) });
      study().sessions = study().sessions.slice(-100);
      game.saveNow();
      game.checkAchievements();
    }
    view = 'summary';
    const missesUnique = [...new Map(s.misses.map((x) => [x.iso, x])).values()];
    panel.innerHTML = `
      <header class="st-head"><h2>Resultado</h2></header>
      <div class="st-score">${pct(s.right, s.n)}<small>%</small></div>
      <div class="st-summary">
        <div><b>${s.right}</b>/${s.n}<span>aciertos</span></div>
        <div><b>${fmtMs(s.n ? s.totalMs / s.n : 0)}</b><span>por respuesta</span></div>
        <div><b>${s.bestStreak}</b><span>mejor racha</span></div>
      </div>
      ${missesUnique.length ? `<div class="st-label">Para repasar (${missesUnique.length})</div>
        <ul class="st-misses">${missesUnique.map((x) => `<li><span>${esc(x.name)}</span><b>${esc(x.answer)}</b></li>`).join('')}</ul>` : '<p class="st-hint">¡Sin fallos! 🎯</p>'}
      <div class="st-actions">
        ${missesUnique.length ? '<button class="st-primary" data-act="review">Repasar fallos</button>' : ''}
        <button class="${missesUnique.length ? 'st-ghost' : 'st-primary'}" data-act="setup">Nueva sesión</button>
      </div>`;
    session = { ...s, missesUnique };
    session.answered = null;
  }

  // ---------- Eventos ----------

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'start') startSession();
    else if (act === 'end') endSession();
    else if (act === 'next') advance();
    else if (act === 'skip') answerText('');
    else if (act === 'setup') renderSetup();
    else if (act === 'review') startSession(session.missesUnique.map((x) => x.iso));
    else if (act === 'theme') toggleTheme();
  });

  document.addEventListener('keydown', (e) => {
    if (!active || document.getElementById('menu-root')?.className || document.getElementById('album-root')?.className) return;
    const typing = e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT';
    if (view === 'setup' && e.key === 'Enter' && !typing) {
      e.preventDefault();
      startSession();
    } else if (view === 'session') {
      if (e.key === 'Escape') endSession();
      else if (session.answered && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        advance();
      } else if (!session.answered && session.method === 'options' && /^[1-4]$/.test(e.key)) answerOption(+e.key - 1);
    } else if (view === 'summary' && e.key === 'Enter' && !typing) {
      e.preventDefault();
      renderSetup();
    }
  });

  function applyTheme() {
    let dark = false;
    try {
      dark = localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      /* sin almacenamiento */
    }
    document.documentElement.dataset.theme = dark ? 'study-dark' : 'study';
  }

  function toggleTheme() {
    const dark = document.documentElement.dataset.theme !== 'study-dark';
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      /* idem */
    }
    applyTheme();
  }

  return {
    id: 'study',
    tooltip: false,
    autoRotate: false,
    start() {
      active = true;
      panel.hidden = false;
      applyTheme();
      game.globe.setDecorVisible(false);
      game.plane.group.visible = false;
      game.clouds.group.visible = false;
      game.controls.autoRotate = false;
      paintMastery();
      renderSetup();
      requestAnimationFrame(fitView);
    },
    onResize: () => fitView(),
    stop() {
      active = false;
      clearInterval(tick);
      ac?.close();
      session = null;
      panel.hidden = true;
    },
    onPick(hit) {
      if (view === 'session') answerMap(hit);
    },
    summary(save) {
      const s = save.study;
      if (!s) return 'Países, capitales y banderas';
      const mastered = Object.values(s.cards).reduce((a, d) => a + Object.values(d).filter((c) => mastery(c) === 'mastered').length, 0);
      return `${mastered} tarjetas dominadas · ${s.sessions.length} sesiones`;
    },
  };
}
