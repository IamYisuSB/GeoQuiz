// Países vecinos y rumbos, calculados a partir de los polígonos (sin datos extra).

const D2R = Math.PI / 180;
const cache = new Map();
const NEAR = 0.35; // grados: dos fronteras a menos de esto se consideran pegadas

function bboxOf(country) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of country.polygons) {
    b = [Math.min(b[0], p.bbox[0]), Math.min(b[1], p.bbox[1]), Math.max(b[2], p.bbox[2]), Math.max(b[3], p.bbox[3])];
  }
  return b;
}

function touches(a, b) {
  for (const pa of a.polygons) {
    for (const pb of b.polygons) {
      if (pa.bbox[0] - NEAR > pb.bbox[2] || pb.bbox[0] - NEAR > pa.bbox[2] || pa.bbox[1] - NEAR > pb.bbox[3] || pb.bbox[1] - NEAR > pa.bbox[3]) continue;
      for (const [x1, y1] of pa.rings[0]) {
        for (const [x2, y2] of pb.rings[0]) {
          if (Math.abs(x1 - x2) < NEAR && Math.abs(y1 - y2) < NEAR) return true;
        }
      }
    }
  }
  return false;
}

/** Países que comparten frontera (o casi) con `country`. El resultado se guarda en caché. */
export function neighborsOf(country, countries) {
  if (cache.has(country.iso)) return cache.get(country.iso);
  const box = bboxOf(country);
  const list = countries.filter((o) => {
    if (o === country || o.kind === 'hidden') return false;
    const ob = bboxOf(o);
    if (box[0] - NEAR > ob[2] || ob[0] - NEAR > box[2] || box[1] - NEAR > ob[3] || ob[1] - NEAR > box[3]) return false;
    return touches(country, o);
  });
  cache.set(country.iso, list);
  return list;
}

/** Rumbo inicial (0 = norte, 90 = este) para ir de a hacia b; a y b son { lat, lon }. */
export function bearingDeg(a, b) {
  const f1 = a.lat * D2R;
  const f2 = b.lat * D2R;
  const dl = (b.lon - a.lon) * D2R;
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (Math.atan2(y, x) / D2R + 360) % 360;
}
