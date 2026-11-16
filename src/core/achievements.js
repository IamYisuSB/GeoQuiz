// Logros: se calculan a partir de la partida (sin DOM, se puede probar en Node).
import { MASTERED_BOX } from '../learn/srs.js';

const MAIN_CONTINENTS = ['Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania'];

/**
 * Lista de logros con su progreso.
 * ctx: { countries, missions, difficulties } (difficulties = misiones que puede jugar el perfil).
 * Devuelve [{ id, icon, title, desc, value, goal, done }].
 */
export function evaluateAchievements(save, { countries, missions, difficulties = [1, 2, 3] }) {
  const playable = missions.filter((m) => difficulties.includes(m.difficulty));
  const done = missions.filter((m) => m.id in save.completed);
  const stars = Object.values(save.completed);
  const byIso = new Map(countries.map((c) => [c.iso, c]));
  const alive = Object.keys(save.alive).filter((iso) => byIso.has(iso));
  const continents = new Set(alive.map((iso) => byIso.get(iso).continent));
  const animals = playable.filter((m) => m.type === 'animal');
  const quiz = save.quiz ?? {};
  const cards = Object.values(save.study?.cards ?? {}).flatMap((d) => Object.values(d));
  const mastered = cards.filter((c) => c.box >= MASTERED_BOX).length;
  const games = save.games ?? {};

  const list = [
    ['first_letter', '📬', 'Primera carta', 'Completa tu primera carta', done.length, 1],
    ['ten_letters', '✉️', 'Cartero experto', 'Completa 10 cartas', done.length, 10],
    ['all_letters', '🏆', 'Todas las cartas', 'Completa todas tus cartas', done.filter((m) => playable.includes(m)).length, playable.length],
    ['perfect5', '⭐', 'Sin ayuda', 'Consigue 3 estrellas en 5 cartas', stars.filter((s) => s === 3).length, 5],
    ['stars50', '🌟', 'Coleccionista de estrellas', 'Reúne 50 estrellas', stars.reduce((a, b) => a + b, 0), 50],
    ['alive5', '🌱', 'Jardinero', 'Haz que 5 países cobren vida', alive.length, 5],
    ['alive15', '🌳', 'Guardabosques', 'Haz que 15 países cobren vida', alive.length, 15],
    ['alive30', '🌍', 'Mundo vivo', 'Haz que 30 países cobren vida', alive.length, 30],
    ['thriving', '🌺', 'Rebosante', 'Lleva un país al nivel máximo', Object.values(save.alive).some((l) => l >= 2) ? 1 : 0, 1],
    ['continents', '🧭', 'Trotamundos', 'Un país vivo en cada continente', MAIN_CONTINENTS.filter((c) => continents.has(c)).length, MAIN_CONTINENTS.length],
    ['antarctica', '🐧', 'Explorador polar', 'Llega hasta la Antártida', save.alive.ATA ? 1 : 0, 1],
    ['animals', '🐾', 'Amigo de los animales', 'Lleva a casa a todos los animales', animals.filter((m) => m.id in save.completed).length, animals.length],
    ['landmarks', '🏛️', 'Gran turista', 'Visita 10 monumentos', done.filter((m) => m.type === 'landmark').length, 10],
    ['quiz_first', '❓', 'Concursante', 'Juega una ronda del Quiz', quiz.played ?? 0, 1],
    ['quiz_perfect', '💯', 'Ronda perfecta', 'Acierta todas las preguntas de un Quiz', quiz.perfect ? 1 : 0, 1],
    ['study10', '🎓', 'Estudiante', 'Domina 10 tarjetas en el Modo Estudio', mastered, 10],
    ['study50', '📚', 'Erudito', 'Domina 50 tarjetas en el Modo Estudio', mastered, 50],
    ['rescuer', '🚑', 'Rescatador', 'Lleva a casa a 10 animales en Rescate de Animales', games.rescue?.total ?? 0, 10],
    ['courier', '📦', 'Mensajero veloz', 'Entrega 8 paquetes en un solo reparto', games.courier?.bestDeliveries ?? 0, 8],
    ['detective', '🔍', 'Gran detective', 'Resuelve 3 casos de Detective Geográfico', games.detective?.solved ?? 0, 3],
    ['daily3', '🔥', 'Constante', 'Completa el desafío diario 3 días seguidos', save.daily?.bestStreak ?? 0, 3],
  ];

  return list.map(([id, icon, title, desc, value, goal]) => ({
    id,
    icon,
    title,
    desc,
    value: Math.min(value, goal),
    goal,
    done: goal > 0 && value >= goal,
  }));
}

/** Marca como conseguidos los logros nuevos y los devuelve (para avisar al jugador). */
export function unlockNew(save, list, now = Date.now()) {
  save.achievements ??= {};
  const fresh = list.filter((a) => a.done && !save.achievements[a.id]);
  for (const a of fresh) save.achievements[a.id] = now;
  return fresh;
}
