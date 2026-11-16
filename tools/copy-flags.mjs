// Copia a public/flags/ las banderas SVG (paquete flag-icons, licencia MIT) de los países del juego.
// Uso: npm run build:flags
import { readFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';

const meta = JSON.parse(readFileSync('src/data/countries.json', 'utf8'));
mkdirSync('public/flags', { recursive: true });
let n = 0;
for (const { iso2 } of Object.values(meta)) {
  if (!iso2) continue;
  const src = `node_modules/flag-icons/flags/4x3/${iso2}.svg`;
  if (!existsSync(src)) {
    console.warn('sin bandera:', iso2);
    continue;
  }
  copyFileSync(src, `public/flags/${iso2}.svg`);
  n++;
}
console.log(`${n} banderas copiadas a public/flags/`);
