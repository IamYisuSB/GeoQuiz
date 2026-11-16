// Convierte el GeoJSON de Natural Earth (1:110m) en un GeoJSON ligero para el juego.
// Uso: node tools/build-countries.mjs <entrada.geojson> <salida.geojson>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('Uso: node tools/build-countries.mjs <entrada> <salida>');
  process.exit(1);
}

const src = JSON.parse(readFileSync(input, 'utf8'));
const round = (n) => Math.round(n * 100) / 100; // ~1 km de precisión, suficiente

const roundCoords = (c) => (typeof c[0] === 'number' ? [round(c[0]), round(c[1])] : c.map(roundCoords));

const features = src.features.map((f) => {
  const p = f.properties;
  return {
    type: 'Feature',
    properties: {
      iso: p.ADM0_A3, // ISO_A3 vale -99 en algunos países (Francia, Noruega); ADM0_A3 siempre existe
      name: p.NAME_ES || p.NAME,
      continent: p.CONTINENT,
    },
    geometry: { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) },
  };
});

writeFileSync(output, JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`${features.length} países → ${output}`);
