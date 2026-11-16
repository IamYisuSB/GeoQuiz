import { flagUrl } from '../data/meta.js';
import { countryArea } from '../world/props.js';
import { distanceKm } from '../globe/geo.js';

/**
 * Tipos de pregunta (mazos):
 * - locate:   «¿Dónde está X?» → se responde tocando el mapa.
 * - identify: el país aparece marcado → di su nombre.
 * - capital:  «¿Cuál es la capital de X?» → nombre de la capital.
 * - flag:     se ve una bandera → di el país.
 */
export const DECKS = {
  locate: { label: 'Ubicar países', icon: '📍', answer: 'map', prompt: (c) => `¿Dónde está ${c.name}?` },
  identify: { label: 'Nombrar países', icon: '🗺️', answer: 'country', prompt: () => '¿Qué país está marcado?' },
  capital: { label: 'Capitales', icon: '🏛️', answer: 'capital', prompt: (c) => `¿Cuál es la capital de ${c.name}?` },
  flag: { label: 'Banderas', icon: '🚩', answer: 'country', prompt: () => '¿De qué país es esta bandera?' },
};

// Países conocidos para los más pequeños y para Exploradores.
const EASY = 'ESP FRA ITA DEU GBR PRT RUS CHN JPN IND AUS BRA ARG MEX USA CAN EGY ZAF MAR PER CHL COL GRL ATA NZL MDG KEN SAU TUR GRC';
const FAMOUS = `${EASY} NOR SWE FIN POL UKR IRL NLD BEL CHE AUT CUB VEN BOL ECU URY PRY NGA ETH DZA LBY TZA COD KOR PRK THA VNM IDN PHL PAK IRN IRQ KAZ MNG ISL`;
const EASY_SET = new Set(EASY.split(' '));
const FAMOUS_SET = new Set(FAMOUS.split(' '));

/** Países válidos para un mazo, filtrados por continente y por "pool" (easy | famous | all). */
export function deckCountries(countries, deck, { continent = 'all', pool = 'all' } = {}) {
  return countries.filter((c) => {
    if (c.kind === 'hidden' && !(deck === 'locate' && pool === 'easy' && c.iso === 'ATA')) return false;
    if (continent !== 'all' && c.continent !== continent) return false;
    if (pool === 'easy' && !EASY_SET.has(c.iso)) return false;
    if (pool === 'famous' && !FAMOUS_SET.has(c.iso)) return false;
    if (deck === 'capital') return c.kind === 'country' && !!c.capital;
    if (deck === 'flag') return c.kind === 'country' && !!c.iso2;
    return true;
  });
}

const shuffle = (arr, random = Math.random) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export { shuffle };

const label = (deck, c) => (deck === 'capital' ? c.capital : c.name);

/** Respuestas que se aceptan al escribir. */
export function acceptedAnswers(deck, c) {
  if (deck === 'capital') return [c.capital, ...c.capitalAliases];
  return [c.name, ...c.aliases];
}

/** Tres distractores: preferimos países del mismo continente (más didáctico) y que no repitan texto. */
function distractors(deck, target, pool, random) {
  const valid = pool.filter((c) => c !== target && label(deck, c) && label(deck, c) !== label(deck, target));
  const near = shuffle(valid.filter((c) => c.continent === target.continent), random);
  const far = shuffle(valid.filter((c) => c.continent !== target.continent), random);
  return [...near.slice(0, 2), ...far, ...near.slice(2)].slice(0, 3);
}

/** Construye una pregunta lista para mostrar. `pool`: países entre los que elegir distractores. */
export function makeQuestion(deck, country, pool, random = Math.random) {
  const d = DECKS[deck];
  const q = {
    deck,
    country,
    prompt: d.prompt(country),
    answer: d.answer, // map | country | capital
    flag: deck === 'flag' ? flagUrl(country) : null,
    accepted: d.answer === 'map' ? [] : acceptedAnswers(deck, country),
    correctLabel: d.answer === 'map' ? country.name : label(deck, country),
  };
  if (d.answer !== 'map') {
    q.options = shuffle([country, ...distractors(deck, country, pool, random)], random).map((c) => ({ label: label(deck, c), country: c }));
  }
  return q;
}

/**
 * ¿Ha tocado bien en el mapa? Para países pequeños se acepta tocar cerca (área de toque ampliada).
 * Devuelve 'exact', 'close' o null.
 */
export function checkMapAnswer(question, hit) {
  if (!hit) return null;
  if (hit.country === question.country) return 'exact';
  const area = countryArea(question.country); // grados² (≈ 12.000 km² cada uno)
  if (area < 25 && distanceKm(hit, question.country.center) < 250) return 'close';
  return null;
}

/** Todas las etiquetas posibles para el autocompletado de un mazo. */
export function answerLabels(deck, countries) {
  const set = new Set();
  for (const c of countries) {
    if (c.kind === 'hidden') continue;
    const l = label(deck, c);
    if (l) set.add(l);
  }
  return [...set];
}
