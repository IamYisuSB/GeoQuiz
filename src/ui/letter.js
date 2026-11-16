import { TYPE_ICONS } from '../missions/MissionManager.js';

const $ = (id) => document.getElementById(id);

const starsHtml = (n) =>
  [1, 2, 3].map((i) => `<span class="star ${i <= n ? 'on' : 'off'}">⭐</span>`).join('');

/** Carta de misión (arriba), pantalla de resultado y contador de estrellas. */
export function createLetterUi() {
  const letter = $('letter');
  const avatar = $('letter-avatar');
  const from = $('letter-from');
  const stars = $('letter-stars');
  const type = $('letter-type');
  const text = $('letter-text');
  const hints = $('letter-hints');
  const hintBtn = $('btn-hint');

  const result = $('result');
  const score = $('score-value');

  function bump(el, cls = 'bump') {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  return {
    showMission(mission, character, starCount) {
      avatar.textContent = character.emoji;
      from.textContent = character.name;
      type.textContent = TYPE_ICONS[mission.type] ?? '📬';
      text.textContent = mission.text;
      hints.innerHTML = '';
      stars.innerHTML = starsHtml(starCount);
      hintBtn.disabled = false;
      hintBtn.hidden = false;
      letter.classList.remove('done');
      letter.classList.add('visible');
      bump(letter, 'arrive');
    },
    showAllDone() {
      avatar.textContent = '🏆';
      from.textContent = '¡Enhorabuena!';
      type.textContent = '🎉';
      text.textContent = '¡Has completado todas las cartas! Pronto llegarán más aventuras.';
      hints.innerHTML = '';
      stars.innerHTML = '';
      hintBtn.hidden = true;
      letter.classList.add('visible', 'done');
    },
    hide() {
      letter.classList.remove('visible');
    },
    addHint(hint, starCount, more) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="hint-icon">${hint.icon}</span><span></span>`;
      li.lastChild.textContent = hint.text;
      hints.appendChild(li);
      stars.innerHTML = starsHtml(starCount);
      hintBtn.disabled = !more;
      bump(letter, 'wiggle');
    },
    onHint(fn) {
      hintBtn.addEventListener('click', fn);
    },
    onSpeak(fn) {
      $('btn-speak').addEventListener('click', fn);
    },
    /** Plegar o desplegar la carta (útil en el móvil). fn se llama después de cambiar. */
    onToggle(fn) {
      const btn = $('btn-letter-toggle');
      btn.addEventListener('click', () => {
        const collapsed = letter.classList.toggle('collapsed');
        btn.setAttribute('aria-expanded', String(!collapsed));
        btn.textContent = collapsed ? '▾' : '▴';
        fn();
      });
    },
    hideResult() {
      result.classList.remove('visible');
    },
    setScore(n, animate = false) {
      score.textContent = n;
      if (animate) bump(score.parentElement);
    },

    /** Muestra la pantalla de "¡Lo conseguiste!" y resuelve cuando se pulsa "Siguiente". */
    showResult({ mission, character, stars: n, country, postcard = null }) {
      $('result-avatar').textContent = character.emoji;
      $('result-title').textContent = n === 3 ? '¡Perfecto!' : '¡Lo conseguiste!';
      $('result-stars').innerHTML = starsHtml(n);
      $('result-place').textContent = `📍 ${country.name}`;
      $('result-thanks').textContent = `${character.name}: «${mission.thanks ?? '¡Muchísimas gracias! 💖'}»`;
      $('result-fact').textContent = mission.fact;
      // Postal nueva para el álbum (si se pudo dibujar la miniatura).
      $('result-postcard').hidden = !postcard;
      if (postcard) {
        $('result-postcard-img').src = postcard;
        $('result-postcard-title').textContent = mission.title ?? '';
      }
      result.classList.add('visible');
      confetti();
      return new Promise((resolve) => {
        // onclick (no addEventListener) para que una pantalla anterior sin cerrar no deje manejadores colgando.
        $('btn-next').onclick = () => {
          result.classList.remove('visible');
          resolve();
        };
      });
    },
  };
}

const CONFETTI = ['🎉', '⭐', '✨', '🎈', '💛', '🌟'];

export function confetti(count = 36) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.textContent = CONFETTI[i % CONFETTI.length];
    s.style.left = `${Math.random() * 100}%`;
    s.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`);
    s.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    s.style.animationDelay = `${Math.random() * 0.5}s`;
    s.style.fontSize = `${18 + Math.random() * 18}px`;
    layer.appendChild(s);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3500);
}
