import { events } from '../core/events.js';
import { speak } from './voice.js';

const MASCOT = { emoji: '🦜', name: 'Coco' };

/**
 * Pasos del tutorial. `wait`: acción del jugador que hace avanzar solo (además del botón Siguiente).
 * `glow`: elemento que se resalta.
 */
const STEPS = [
  { text: `¡Hola! Soy ${MASCOT.name}, tu guía. Este es tu planeta: arrastra con el dedo o el ratón para girarlo.`, wait: 'rotate' },
  { text: 'Con la rueda del ratón, o pellizcando con dos dedos, puedes acercarte y alejarte.', wait: 'zoom' },
  { text: '¡Te ha llegado una carta! Alguien necesita tu ayuda. Léela con calma.', glow: '#letter' },
  { text: 'Toca el país al que crees que hay que ir y pulsa «¡Volar aquí!».', wait: 'fly' },
  { text: 'Si no lo sabes, pide una pista. ¡No pasa nada por fallar! Solo ganarás alguna estrella menos.', glow: '#btn-hint' },
  { text: 'Cada vez que aciertes, ese país cobrará vida. ¡Llena el mundo de color! ¡A jugar!' },
];

/** Tutorial de Mundo Vivo, guiado por la mascota. Se muestra la primera vez que juega cada jugador. */
export function createTutorial(game) {
  const el = document.createElement('div');
  el.id = 'tutorial';
  el.className = 'tutorial';
  el.hidden = true;
  el.innerHTML = `
    <div class="tut-mascot" aria-hidden="true">${MASCOT.emoji}</div>
    <div class="tut-bubble" role="dialog" aria-label="Tutorial">
      <p class="tut-text" aria-live="polite"></p>
      <div class="tut-actions">
        <button class="link-btn" data-act="skip">Saltar</button>
        <span class="tut-dots"></span>
        <button class="small-btn" data-act="next">Siguiente</button>
      </div>
    </div>`;
  document.body.appendChild(el);

  let i = -1;
  let offs = [];
  let startDist = 0;
  let advanceTimer = null;

  function clearStep() {
    offs.forEach((off) => off());
    offs = [];
    clearTimeout(advanceTimer);
    advanceTimer = null;
    document.querySelectorAll('.tut-glow').forEach((x) => x.classList.remove('tut-glow'));
  }

  function later(ms) {
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(next, ms);
  }

  function show() {
    clearStep();
    const step = STEPS[i];
    el.querySelector('.tut-text').textContent = step.text;
    el.querySelector('.tut-dots').innerHTML = STEPS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    el.querySelector('[data-act="next"]').textContent = i === STEPS.length - 1 ? '¡Vamos!' : 'Siguiente';
    if (step.glow) document.querySelector(step.glow)?.classList.add('tut-glow');
    if (game.voiceOn) speak(step.text);

    if (step.wait === 'rotate') {
      const onStart = () => later(1400);
      game.controls.addEventListener('start', onStart);
      offs.push(() => game.controls.removeEventListener('start', onStart));
    } else if (step.wait === 'zoom') {
      startDist = game.camera.position.length();
    } else if (step.wait === 'fly') {
      offs.push(events.on('flight:start', () => later(600)));
    }
  }

  function next() {
    if (i < 0) return;
    if (i >= STEPS.length - 1) return finish();
    i++;
    show();
  }

  function finish() {
    clearStep();
    i = -1;
    el.hidden = true;
    document.body.classList.remove('tutorial-on');
    game.save.tutorialDone = true;
    game.saveNow();
  }

  el.addEventListener('click', (e) => {
    const act = e.target.closest('button')?.dataset.act;
    if (act === 'next') next();
    else if (act === 'skip') finish();
  });

  return {
    start() {
      i = 0;
      el.hidden = false;
      document.body.classList.add('tutorial-on');
      show();
    },
    /** Lo oculta sin darlo por visto (al salir del modo). */
    stop() {
      if (i < 0) return;
      clearStep();
      i = -1;
      el.hidden = true;
      document.body.classList.remove('tutorial-on');
    },
    update() {
      if (i >= 0 && STEPS[i].wait === 'zoom' && !advanceTimer && Math.abs(game.camera.position.length() - startDist) > 0.25) later(900);
    },
    get active() {
      return i >= 0;
    },
  };
}
