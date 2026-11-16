// Mezcla los metadatos de countries.json (capital, bandera, alias…) en los objetos País del planeta.

/** @param meta contenido de src/data/countries.json */
export function applyMeta(countries, meta) {
  for (const c of countries) {
    const m = meta[c.iso] ?? {};
    if (m.name) c.name = m.name;
    c.iso2 = m.iso2 ?? null;
    c.kind = m.kind ?? 'country'; // country | territory | hidden
    c.aliases = m.aliases ?? [];
    c.capital = m.capital ?? null;
    c.capitalAliases = m.capitalAliases ?? [];
  }
}

const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';

export const flagUrl = (country) => (country.iso2 ? `${BASE}flags/${country.iso2}.svg` : null);
