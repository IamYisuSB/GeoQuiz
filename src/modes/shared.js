// Utilidades comunes de los minijuegos (Rescate, Mensajero, Detective).

export const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

export const starsHtml = (n) => [1, 2, 3].map((i) => `<span class="star ${i <= n ? 'on' : 'off'}">⭐</span>`).join('');

export const GOOD = '#7cc68a';
export const BAD = '#ec8a7a';

/** Panel superior de un minijuego (mismo estilo que el del Quiz). */
export function createPanel(id) {
  const panel = document.createElement('section');
  panel.id = id;
  panel.className = 'mode-panel quiz-panel game-panel';
  panel.hidden = true;
  document.body.appendChild(panel);
  return panel;
}

/** Centra el planeta en el hueco que queda bajo el panel (tras pintarlo). */
export function fitBelow(game, panel) {
  requestAnimationFrame(() => !panel.hidden && game.fitViewBeside(panel, 'top'));
}

/** Estadísticas guardadas de un minijuego: save.games[clave]. */
export function gameStats(game, key, defaults) {
  const games = (game.save.games ??= {});
  return (games[key] ??= { ...defaults });
}

/** Fila «📍 País elegido · ✈️ botón de volar» que comparten Rescate y Detective. */
export function pickRowHtml(picked, { here, label }) {
  if (!picked) return '<p class="quiz-tap">👆 Toca un país en el mapa</p>';
  return `<div class="pick-row">
    <span class="pick-name">📍 ${esc(picked.name)}</span>
    <button class="big-btn pick-go" data-act="go">${here ? '📍 ¡Es aquí!' : label}</button>
  </div>`;
}
