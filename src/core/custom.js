// Modo profesor: cartas (misiones) creadas por el usuario. Son del dispositivo, no de un jugador.
const KEY = 'mundovivo.custom.v1';
export const EXPORT_FORMAT = 'mundovivo-cartas';

const empty = () => ({ missions: [], only: false });

export function loadCustom() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return empty();
  }
}

export function saveCustom(custom) {
  try {
    localStorage.setItem(KEY, JSON.stringify(custom));
  } catch {
    /* sin almacenamiento */
  }
}

const clean = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Convierte unos datos sueltos en una misión válida, o devuelve { error }.
 * `byIso`: Map de países del planeta · `characters`: personajes disponibles.
 */
export function makeCustomMission(input, { byIso, characters }) {
  const country = byIso.get(String(input.target ?? '').toUpperCase());
  if (!country) return { error: 'El país no existe en el mapa.' };
  const text = clean(input.text, 220);
  if (text.length < 8) return { error: 'Escribe el texto de la carta (al menos 8 letras).' };
  const difficulty = [1, 2, 3].includes(+input.difficulty) ? +input.difficulty : 1;
  return {
    mission: {
      id: typeof input.id === 'string' && input.id.startsWith('c') ? input.id : `c${Date.now().toString(36)}${Math.floor(Math.random() * 1e5).toString(36)}`,
      custom: true,
      type: 'country',
      target: country.iso,
      character: characters[input.character] ? input.character : Object.keys(characters)[0],
      difficulty,
      text,
      hint: clean(input.hint, 160) || undefined,
      fact: clean(input.fact, 220) || `¡Has encontrado ${country.name}!`,
      title: country.name,
    },
  };
}

/** Texto JSON para compartir las cartas con otra clase o dispositivo. */
export function exportCustom(custom) {
  return JSON.stringify({ format: EXPORT_FORMAT, version: 1, missions: custom.missions }, null, 2);
}

/**
 * Importa cartas desde un JSON exportado. Cada carta se valida de nuevo (el archivo viene de fuera).
 * Devuelve { added, skipped, error? }; las cartas se añaden a `custom.missions` con ids nuevos.
 */
export function importCustom(custom, text, ctx) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { added: 0, skipped: 0, error: 'El archivo no es un JSON válido.' };
  }
  if (data?.format !== EXPORT_FORMAT || !Array.isArray(data.missions)) {
    return { added: 0, skipped: 0, error: 'El archivo no contiene cartas de Mundo Vivo.' };
  }
  let added = 0;
  let skipped = 0;
  for (const raw of data.missions.slice(0, 200)) {
    const { mission } = makeCustomMission({ ...raw, id: undefined }, ctx);
    const dup = mission && custom.missions.some((m) => m.target === mission.target && m.text === mission.text);
    if (!mission || dup) skipped++;
    else {
      custom.missions.push(mission);
      added++;
    }
  }
  return { added, skipped };
}

/** Misiones que juega Mundo Vivo: las del juego más las propias (o solo las propias). */
export function mergeMissions(base, custom) {
  if (!custom.missions.length) return base;
  return custom.only ? custom.missions : [...base, ...custom.missions];
}
