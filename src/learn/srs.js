// Repetición espaciada (sistema Leitner) por mazo y país.
// Cada tarjeta: { box 0–5, due (ms), seen, right, wrong, streak, ms (tiempo medio de respuesta) }.
// Acertar sube una caja (se pregunta cada vez más tarde); fallar devuelve a la caja 0.

export const INTERVALS = [20e3, 2 * 60e3, 15 * 60e3, 24 * 3600e3, 4 * 24 * 3600e3, 12 * 24 * 3600e3];
export const MASTERED_BOX = 3;
const MAX_LEARNING = 6; // tarjetas nuevas "en el aire" antes de meter más

export function review(card, correct, ms, now = Date.now()) {
  const c = card ?? { box: 0, due: 0, seen: 0, right: 0, wrong: 0, streak: 0, ms: 0 };
  const box = correct ? Math.min(INTERVALS.length - 1, c.seen === 0 ? 1 : c.box + 1) : 0;
  return {
    box,
    due: now + INTERVALS[box],
    seen: c.seen + 1,
    right: c.right + (correct ? 1 : 0),
    wrong: c.wrong + (correct ? 0 : 1),
    streak: correct ? c.streak + 1 : 0,
    ms: Math.round((c.ms * c.seen + ms) / (c.seen + 1)),
  };
}

/** Estado de dominio para colorear el mapa. */
export function mastery(card) {
  if (!card) return 'new';
  if (card.box >= MASTERED_BOX) return 'mastered';
  if (card.box >= 1) return 'learning';
  return 'weak';
}

/**
 * Siguiente país a preguntar:
 * 1) las tarjetas vencidas (primero las de caja más baja),
 * 2) una nueva si no hay demasiadas aprendiéndose,
 * 3) la que vence antes (para no cortar el ritmo).
 * Nunca repite la anterior si hay alternativa.
 */
export function nextCard(cards, isos, { now = Date.now(), last = null, random = Math.random } = {}) {
  const pool = isos.length > 1 ? isos.filter((i) => i !== last) : isos;
  const due = pool.filter((i) => cards[i] && cards[i].due <= now).sort((a, b) => cards[a].box - cards[b].box || cards[a].due - cards[b].due);
  if (due.length) return due[0];
  const unseen = pool.filter((i) => !cards[i]);
  const learning = pool.filter((i) => cards[i] && cards[i].box < MASTERED_BOX).length;
  if (unseen.length && learning < MAX_LEARNING) return unseen[Math.floor(random() * unseen.length)];
  const seen = pool.filter((i) => cards[i]).sort((a, b) => cards[a].due - cards[b].due);
  return seen[0] ?? unseen[Math.floor(random() * unseen.length)] ?? pool[0];
}

/** Recuento de dominio de un conjunto de países. */
export function deckStats(cards, isos) {
  const s = { total: isos.length, new: 0, weak: 0, learning: 0, mastered: 0 };
  for (const i of isos) s[mastery(cards[i])]++;
  return s;
}
