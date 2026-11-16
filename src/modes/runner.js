import { DECKS, checkMapAnswer } from '../learn/questions.js';
import { events } from '../core/events.js';
import { speak } from '../ui/voice.js';
import { GOOD, BAD } from './shared.js';

const ASK = '#6d9ef5';

/**
 * "Preguntador" reutilizable: dibuja una pregunta de learn/questions.js en un contenedor,
 * recoge la respuesta (botones o toque en el mapa), enseña la solución y avisa del resultado.
 * Lo usan el Desafío diario y el modo En familia.
 */
export function createRunner(game) {
  let current = null; // { q, slot, resolve, locked, timer }

  const say = (t) => game.voiceOn && speak(t);

  function finish(ok, feedbackHtml) {
    const c = current;
    c.locked = true;
    c.slot.querySelector('.quiz-feedback').innerHTML = feedbackHtml;
    events.emit('answer', { ok });
    c.timer = setTimeout(() => {
      if (current === c) current = null;
      c.resolve(ok);
    }, ok ? 1200 : 2400);
  }

  function answerOption(i) {
    const c = current;
    if (!c || c.locked) return;
    const { q } = c;
    const ok = q.options[i].country === q.country;
    c.slot.querySelectorAll('.opt-btn').forEach((b, j) => {
      b.disabled = true;
      if (q.options[j].country === q.country) b.classList.add('right');
      else if (j === i) b.classList.add('wrong');
    });
    if (!game.worldHidden) {
      game.globe.setMarks([[q.country, ok ? GOOD : ASK]]);
      if (q.deck !== 'identify') game.focusCountry(q.country, 2.6);
    }
    say(ok ? '¡Correcto!' : `Era ${q.correctLabel}`);
    finish(ok, ok ? '✅ ¡Correcto!' : `❌ Era <b>${q.correctLabel}</b>`);
  }

  return {
    /** Hace la pregunta dentro de `slot` y resuelve con true/false cuando ya se ha visto la solución. */
    ask(slot, q, { label = '' } = {}) {
      this.cancel();
      game.globe.setHinted([]);
      game.globe.setMarks(q.deck === 'identify' ? [[q.country, ASK]] : []);
      if (q.deck === 'identify') game.focusCountry(q.country, 2.3);
      slot.innerHTML = `
        <div class="quiz-kind">${DECKS[q.deck].icon} ${label}</div>
        <h2 class="quiz-prompt">${q.prompt}</h2>
        ${q.flag ? `<img class="quiz-flag" src="${q.flag}" alt="Bandera" />` : ''}
        ${q.answer === 'map'
          ? '<p class="quiz-tap">👆 ¡Tócalo en el mapa!</p>'
          : `<div class="quiz-options">${q.options.map((o, i) => `<button class="opt-btn" data-i="${i}">${o.label}</button>`).join('')}</div>`}
        <p class="quiz-feedback" aria-live="polite"></p>`;
      slot.querySelectorAll('.opt-btn').forEach((b) => b.addEventListener('click', () => answerOption(+b.dataset.i)));
      say(q.prompt);
      return new Promise((resolve) => {
        current = { q, slot, resolve, locked: false, timer: null };
      });
    },

    /** El modo le pasa los toques en el mapa (onPick). */
    pick(hit) {
      const c = current;
      if (!c || c.locked || c.q.answer !== 'map') return;
      const { q } = c;
      const ok = !!checkMapAnswer(q, hit);
      const picked = hit?.country;
      game.globe.setMarks([...(picked && picked !== q.country && !ok ? [[picked, BAD]] : []), [q.country, GOOD]]);
      if (!ok) game.focusCountry(q.country, 2.6);
      say(ok ? '¡Correcto!' : `${q.country.name} está aquí`);
      finish(ok, ok ? `✅ ¡Correcto! Es <b>${q.country.name}</b>` : `❌ ${picked ? `Eso es ${picked.name}. ` : ''}<b>${q.country.name}</b> está aquí 👉`);
    },

    /** Abandona la pregunta en curso sin resolverla (al salir del modo). */
    cancel() {
      if (current) clearTimeout(current.timer);
      current = null;
    },
  };
}
