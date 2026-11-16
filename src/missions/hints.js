import { distanceKm } from '../globe/geo.js';
import { continentName } from '../ui/hud.js';

const D2R = Math.PI / 180;
const DIRS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];

/** Rumbo inicial (0 = norte, 90 = este) de a hacia b. */
function bearing(a, b) {
  const f1 = a.lat * D2R;
  const f2 = b.lat * D2R;
  const dl = (b.lon - a.lon) * D2R;
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (Math.atan2(y, x) / D2R + 360) % 360;
}

export const compass = (deg) => DIRS[Math.round(deg / 45) % 8];

function niceKm(km) {
  const step = km < 1000 ? 100 : 500;
  return Math.max(step, Math.round(km / step) * step).toLocaleString('es-ES');
}

/** País objetivo más cercano a `from` (para misiones de continente hay muchos válidos). */
function nearest(from, targets) {
  let best = targets[0];
  let bestD = Infinity;
  for (const t of targets) {
    const d = distanceKm(from.center, t.center);
    if (d < bestD) [best, bestD] = [t, d];
  }
  return { country: best, km: bestD };
}

/**
 * Pistas progresivas. Cada una es una función que devuelve { icon, text, highlight? } o null
 * si no aplica a esa misión (se salta). Orden: brújula → pista propia → continente → marcar en el mapa.
 */
const HINTS = [
  (m, { from, targets }) => {
    if (!from) return null;
    const { country, km } = nearest(from, targets);
    const dir = compass(bearing(from.center, country.center));
    if (km < 400) return { icon: '🧭', text: `¡Estás muy cerca! Busca un poco hacia el ${dir}.` };
    return { icon: '🧭', text: `Desde ${from.name}, vuela hacia el ${dir} unos ${niceKm(km)} km.` };
  },
  (m) => (m.hint ? { icon: '💡', text: m.hint } : null),
  (m, { targets }) =>
    m.continent ? null : { icon: '🌍', text: `Está en ${continentName(targets[0].continent)}.` },
  () => ({ icon: '✨', text: '¡Mira el mapa! Te lo he marcado brillando.', highlight: true }),
];

export const DEFAULT_HINT_ORDER = [0, 1, 2, 3];

/**
 * Devuelve la siguiente pista a partir de la posición `index` dentro de `order`
 * (lista de índices de HINTS, depende del perfil) y la posición en la que continuar.
 */
export function nextHint(index, mission, ctx, order = DEFAULT_HINT_ORDER) {
  for (let i = index; i < order.length; i++) {
    const hint = HINTS[order[i]](mission, ctx);
    if (hint) return { hint, nextIndex: i + 1 };
  }
  return { hint: null, nextIndex: order.length };
}
