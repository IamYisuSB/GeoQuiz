// Bioma de cada país: decide su color "vivo" y qué detalles crecen en él.
// Regla por latitud + lista de excepciones conocidas (se puede afinar país a país).

export const BIOMES = {
  forest: { name: 'Bosque', color: '#9fd77e', props: { tree: 0.45, pine: 0.1, bush: 0.15, house: 0.3 } },
  taiga: { name: 'Taiga', color: '#86c99c', props: { pine: 0.7, tree: 0.1, house: 0.2 } },
  tropical: { name: 'Selva', color: '#66d08a', props: { palm: 0.4, tree: 0.3, bush: 0.1, house: 0.2 } },
  desert: { name: 'Desierto', color: '#f1d28c', props: { cactus: 0.4, rock: 0.35, palm: 0.1, house: 0.15 } },
  savanna: { name: 'Sabana', color: '#e3d27a', props: { acacia: 0.45, bush: 0.35, rock: 0.1, house: 0.1 } },
  grassland: { name: 'Pradera', color: '#cfe388', props: { bush: 0.35, tree: 0.2, house: 0.3, rock: 0.15 } },
  mountain: { name: 'Montaña', color: '#bccb98', props: { peak: 0.4, pine: 0.35, house: 0.25 } },
  ice: { name: 'Hielo', color: '#f2f7fc', props: { iceberg: 0.7, rock: 0.3 } },
};

const OVERRIDES = {
  desert: 'EGY LBY DZA SAH MRT MLI NER TCD SDN SAU YEM OMN ARE QAT KWT IRQ JOR SYR IRN AFG PAK TKM UZB NAM BWA DJI ERI SOM AUS MEX',
  ice: 'ATA GRL',
  taiga: 'RUS CAN FIN SWE NOR EST LVA',
  mountain: 'NPL BTN CHE AUT KGZ TJK BOL ARM GEO ISL LSO SVN CHL',
  grassland: 'ARG URY KAZ MNG UKR HUN',
  savanna: 'KEN TZA ZMB ZWE MOZ MWI SDS CAF ETH BFA SEN GMB AGO ZAF NGA',
};

const byIso = new Map();
for (const [biome, list] of Object.entries(OVERRIDES)) for (const iso of list.split(' ')) byIso.set(iso, biome);

export function biomeOf(country) {
  const fixed = byIso.get(country.iso);
  if (fixed) return fixed;
  const lat = Math.abs(country.center.lat);
  if (lat < 23.5) return 'tropical';
  if (lat > 56) return 'taiga';
  return 'forest';
}
