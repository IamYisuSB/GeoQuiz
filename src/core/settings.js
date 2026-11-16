// Ajustes del dispositivo (compartidos por todos los jugadores).
const KEY = 'mundovivo.settings.v1';

const defaults = {
  muted: false, // silencio total (botón rápido 🔊/🔇)
  sfx: true, // efectos de sonido
  music: false, // música de fondo
  bigText: false, // textos más grandes
  voice: null, // leer en voz alta: null = según el perfil (los Peques sí), true/false = forzado
};

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...defaults };
  }
}

export const settings = load();
const listeners = new Set();

export function setSetting(key, value) {
  settings[key] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* sin almacenamiento */
  }
  listeners.forEach((fn) => fn(key, value));
}

/** Avisa cuando cambia un ajuste: fn(clave, valor). */
export function onSettings(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
