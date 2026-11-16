// Comparación de respuestas escritas: sin tildes, sin mayúsculas y con tolerancia a pequeñas erratas.

export function normalize(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.,'’´`\-()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/**
 * ¿Es `input` una de las respuestas aceptadas?
 * Devuelve 'exact', 'close' (errata pequeña: 1 letra si ≥5 letras, 2 si ≥9) o null.
 */
export function matchAnswer(input, accepted) {
  const x = normalize(input);
  if (!x) return null;
  const list = accepted.map(normalize);
  if (list.includes(x)) return 'exact';
  for (const a of list) {
    const tol = a.length >= 9 ? 2 : a.length >= 5 ? 1 : 0;
    if (tol && levenshtein(x, a) <= tol) return 'close';
  }
  return null;
}

/** Sugerencias de autocompletado: primero las que empiezan por el texto, luego las que lo contienen. */
export function suggest(input, labels, max = 6) {
  const x = normalize(input);
  if (!x) return [];
  const starts = [];
  const contains = [];
  for (const label of labels) {
    const n = normalize(label);
    if (n.startsWith(x)) starts.push(label);
    else if (n.includes(x)) contains.push(label);
  }
  return [...starts.sort(), ...contains.sort()].slice(0, max);
}
