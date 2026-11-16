// Guardado local de la partida de cada jugador. Si localStorage no está disponible (modo privado, etc.)
// el juego sigue funcionando, solo que sin recordar el progreso.
import { saveKeyFor } from './profiles.js';

// completed: { missionId: estrellas } · location: iso del avión
// alive: { iso: nivel 1|2 } países que han florecido · decor: [{ key, iso }] monumentos/animales colocados
// quiz: récords del Quiz · study: ver modes/study.js · games: { rescue, courier, detective } (minijuegos)
const empty = () => ({ completed: {}, location: null, alive: {}, decor: [], quiz: { best: 0, played: 0 }, study: null, games: {} });

export function loadSave(profileId) {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(saveKeyFor(profileId)) || '{}') };
  } catch {
    return empty();
  }
}

export function writeSave(profileId, save) {
  try {
    localStorage.setItem(saveKeyFor(profileId), JSON.stringify(save));
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

export function clearSave(profileId) {
  try {
    localStorage.removeItem(saveKeyFor(profileId));
  } catch {
    /* idem */
  }
}

export const totalStars = (save) => Object.values(save.completed).reduce((a, b) => a + b, 0);
