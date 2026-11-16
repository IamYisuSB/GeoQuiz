import { events } from '../core/events.js';
import { shuffle, deckCountries } from '../learn/questions.js';
import { flagUrl } from '../data/meta.js';
import { neighborsOf, bearingDeg } from '../globe/neighbors.js';
import { compass } from '../missions/hints.js';
import { biomeOf } from '../world/biomes.js';
import { continentName } from '../ui/hud.js';
import { confetti } from '../ui/letter.js';
import { speak, stopSpeaking } from '../ui/voice.js';
import { createPanel, fitBelow, gameStats, pickRowHtml, starsHtml, esc, GOOD, BAD } from './shared.js';
import cluesData from '../data/clues.json';

const THIEF = { emoji: '🦝', name: 'Zigzag' };
const STOPS = 4;
const EXTRA_FUEL = 3;
const FLIGHT_SPEED = 2.2;

const LOOT = [
  'la receta secreta de las galletas de la abuela',
  'el sombrero de copa del alcalde',
  'el osito de peluche más antiguo del museo',
  'la tarta ganadora del concurso',
  'el trofeo dorado de ajedrez',
  'la campana de la torre del reloj',
];

// Lo que mete en la maleta según el clima del país al que huye.
const PACKING = {
  desert: 'crema solar y un sombrero: allí hay mucho desierto',
  ice: 'el abrigo más gordo que tenía: allí todo es hielo',
  taiga: 'un abrigo y unas botas de nieve: allí hace mucho frío',
  tropical: 'un chubasquero y repelente de mosquitos: allí hay selva',
  savanna: 'unos prismáticos para ver animales en la sabana',
  mountain: 'unas botas de montaña: allí hay montañas altísimas',
  grassland: 'un sombrero para pasear por las grandes praderas',
  forest: 'una chaqueta ligera: allí el clima es suave y hay bosques',
};

/**
 * 🔍 Detective Geográfico: Zigzag el mapache se ha llevado algo y huye de país en país.
 * En cada parada los testigos dan pistas del siguiente país. Hay que alcanzarlo antes de quedarse sin combustible.
 */
export function createDetectiveMode(game) {
  const panel = createPanel('detective');
  let c = null; // caso: { loot, route, i, fuel, wrong, shown, clues, picked, origin, over }
  let offFlight = null;
  let active = false;

  const say = (t) => game.voiceOn && speak(t);
  const stats = () => gameStats(game, 'detective', { played: 0, solved: 0, best: 0 });
  const target = () => c.route[c.i];

  /** Tres pistas sobre `to`, de la más vaga a la más clara. `from` es donde estamos. */
  function buildClues(from, to) {
    const data = cluesData[to.iso];
    const dir = compass(bearingDeg(from.center, to.center));
    // Solo vecinos del mismo continente: "Francia está al lado de Brasil" (por la Guayana) despistaría.
    const neighbors = neighborsOf(to, game.globe.countries).filter((n) => n.continent === to.continent);
    const vague = shuffle([
      { who: '🧑‍✈️', text: `Su avión despegó de ${from.name} hacia el ${dir}.` },
      { who: '🧳', text: `Metió en la maleta ${PACKING[biomeOf(to)]}.` },
      { who: '👮', text: `Compró un billete para ${continentName(to.continent)}.` },
    ]);
    const medium = shuffle([
      { who: '🧑‍🍳', text: `Dijo que tenía muchas ganas de probar ${data.food}.` },
      { who: '👩‍🏫', text: `Iba practicando frases en ${data.language}.` },
      ...(neighbors.length ? [{ who: '🗺️', text: `Dijo que su destino está al lado de ${neighbors[Math.floor(Math.random() * neighbors.length)].name}.` }] : []),
    ]);
    const clear = shuffle([
      { who: '🧒', text: 'Llevaba una banderita como esta:', flag: flagUrl(to) },
      { who: '🎫', text: `Preguntó cómo se llega a ${to.capital}.` },
    ]);
    return [vague[0], medium[0], clear[0]];
  }

  // ---------- Pantallas ----------

  function showIntro() {
    c = null;
    game.globe.setMarks([]);
    game.globe.setHinted([]);
    game.globe.setSelected(null);
    const s = stats();
    panel.innerHTML = `
      <div class="game-intro">
        <div class="game-emoji">🔍</div>
        <h2 class="quiz-prompt">Detective Geográfico</h2>
        <p>${THIEF.emoji} ${THIEF.name}, el mapache más travieso del mundo, ha vuelto a hacer de las suyas. Pregunta a los testigos, sigue su rastro por ${STOPS} países y alcánzalo antes de quedarte sin combustible.</p>
        ${s.played ? `<p class="quiz-best">🏆 Casos resueltos: ${s.solved} de ${s.played}</p>` : ''}
        <button class="big-btn" data-act="start">Empezar el caso 🕵️</button>
      </div>`;
    fitBelow(game, panel);
  }

  function render(feedback = '') {
    const here = game.plane.location;
    const trail = Array.from({ length: STOPS }, (_, k) => `<span class="${k < c.i ? 'ok' : k === c.i ? 'now' : ''}"></span>`).join('');
    panel.innerHTML = `
      <div class="hud-row">
        <span class="hud-chip" title="Rastro">🐾 <b>${c.i}</b>/${STOPS}</span>
        <span class="quiz-dots">${trail}</span>
        <span class="hud-chip${c.fuel <= 1 ? ' hot' : ''}" title="Vuelos que te quedan">⛽ <b>${c.fuel}</b></span>
      </div>
      <div class="quiz-kind">📍 Estás en ${esc(here.name)}. Los testigos dicen:</div>
      <ul class="game-clues">
        ${c.clues.slice(0, c.shown).map((k) => `<li><span class="clue-who">${k.who}</span><span>«${esc(k.text)}»${k.flag ? `<img class="clue-flag" src="${k.flag}" alt="Bandera" />` : ''}</span></li>`).join('')}
      </ul>
      ${c.shown < c.clues.length ? '<button class="small-btn" data-act="clue">🗣️ Preguntar a otro testigo</button>' : ''}
      ${pickRowHtml(c.picked, { here: c.picked === here, label: '✈️ ¡Seguirle hasta aquí!' })}
      <p class="quiz-feedback" aria-live="polite">${feedback}</p>`;
    fitBelow(game, panel);
  }

  function start() {
    // La ruta sale de los países con pistas (idioma y comida), según la edad del jugador.
    const allowed = new Set(deckCountries(game.globe.countries, 'flag', { pool: game.kind.quiz.pool === 'easy' ? 'famous' : game.kind.quiz.pool }));
    const candidates = game.globe.countries.filter((x) => cluesData[x.iso] && allowed.has(x) && x !== game.plane.location);
    const route = shuffle(candidates).slice(0, STOPS);
    c = { loot: LOOT[Math.floor(Math.random() * LOOT.length)], route, i: 0, fuel: STOPS + EXTRA_FUEL, wrong: 0, shown: 1, clues: [], picked: null, over: false };
    c.clues = buildClues(game.plane.location, target());
    render(`${THIEF.emoji} ¡${THIEF.name} se ha llevado ${esc(c.loot)}!`);
    say(`${THIEF.name} se ha llevado ${c.loot}. ${c.clues[0].text}`);
  }

  function arrive(country) {
    game.controls.enabled = true;
    game.globe.setSelected(null);
    c.picked = null;
    c.fuel--;
    if (country === target()) {
      c.i++;
      events.emit('answer', { ok: true });
      game.globe.setMarks([[country, GOOD]]);
      if (c.i >= STOPS) return finish(true);
      if (c.fuel <= 0) return finish(false);
      c.shown = 1;
      c.clues = buildClues(country, target());
      render(`✅ ¡Buen olfato! ${THIEF.name} estuvo en ${esc(country.name)}, pero ya se ha ido…`);
      say(`Buen olfato. ${c.clues[0].text}`);
    } else {
      c.wrong++;
      events.emit('answer', { ok: false });
      game.globe.setMarks([[country, BAD]]);
      if (c.fuel <= 0) return finish(false);
      // Las pistas se recalculan desde donde estamos ahora (la dirección cambia).
      const shown = Math.min(c.clues.length, c.shown + 1);
      c.clues = buildClues(country, target());
      c.shown = shown;
      render(`🤷 En ${esc(country.name)} nadie ha visto a ${THIEF.name}. Te doy otra pista.`);
      say('Aquí nadie lo ha visto');
    }
  }

  function finish(caught) {
    const s = stats();
    const stars = c.wrong === 0 ? 3 : c.wrong <= 2 ? 2 : 1;
    s.played++;
    if (caught) {
      s.solved++;
      s.best = Math.max(s.best, stars);
    }
    game.saveNow();
    game.globe.setHinted([]);
    const last = c.route[STOPS - 1];
    panel.innerHTML = caught
      ? `<div class="quiz-end">
          <div class="game-emoji">${THIEF.emoji}</div>
          <div class="result-stars">${starsHtml(stars)}</div>
          <h2>¡Caso resuelto!</h2>
          <p>Has alcanzado a ${THIEF.name} en ${esc(last.name)}. Ha devuelto ${esc(c.loot)} y ha prometido portarse bien… por ahora 😉</p>
          <div class="quiz-actions">
            <button class="big-btn" data-act="start">🔁 Otro caso</button>
            <button class="small-btn" data-act="menu">🏠 Menú</button>
          </div>
        </div>`
      : `<div class="quiz-end">
          <div class="game-emoji">⛽</div>
          <h2>¡Se ha escapado!</h2>
          <p>Te has quedado sin combustible y ${THIEF.name} ha huido a ${esc(target().name)}. ¡La próxima vez lo atrapas!</p>
          <div class="quiz-actions">
            <button class="big-btn" data-act="start">🔁 Intentarlo otra vez</button>
            <button class="small-btn" data-act="menu">🏠 Menú</button>
          </div>
        </div>`;
    if (!caught) {
      game.globe.setMarks([[target(), GOOD]]);
      game.focusCountry(target());
    } else confetti();
    events.emit('round:end', { good: caught });
    game.checkAchievements();
    c = null;
    fitBelow(game, panel);
  }

  panel.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') start();
    else if (act === 'menu') game.openMenu();
    else if (act === 'clue' && c) {
      c.shown++;
      render();
      say(c.clues[c.shown - 1].text);
    } else if (act === 'go' && c?.picked) {
      const dest = c.picked;
      if (!game.flyTo(dest, FLIGHT_SPEED)) render('📍 Ya estás aquí. Elige otro país.');
    }
  });

  return {
    id: 'detective',
    tooltip: false,
    autoRotate: false,
    start() {
      active = true;
      panel.hidden = false;
      game.globe.setPalette((x) => x.greyColor);
      game.globe.setDecorVisible(false);
      game.controls.autoRotate = false;
      offFlight = events.on('flight:end', (country) => active && c && arrive(country));
      showIntro();
    },
    stop() {
      active = false;
      offFlight?.();
      stopSpeaking();
      panel.hidden = true;
      c = null;
    },
    onPick(hit) {
      if (!c) return;
      c.picked = hit?.country ?? null;
      game.globe.setSelected(c.picked);
      if (c.picked) game.focusCountry(c.picked);
      render();
    },
    onResize: () => fitBelow(game, panel),
    summary(save) {
      const s = save.games?.detective;
      return s?.played ? `${s.solved} casos resueltos` : 'Sigue las pistas de un ladrón muy simpático';
    },
  };
}
