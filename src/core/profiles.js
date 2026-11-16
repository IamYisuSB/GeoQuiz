// Jugadores del dispositivo. Cada uno tiene un tipo (edad) y su propio guardado.
const KEY = 'mundovivo.profiles.v1';
const LEGACY_SAVE = 'mundovivo.save.v1';

/**
 * Tipos de perfil. Ajustan Mundo Vivo y el Quiz:
 * - difficulties: orden en que salen las misiones (las que no aparecen no salen nunca).
 * - hintOrder: orden de las pistas (0 brújula · 1 pista propia · 2 continente · 3 marcar en el mapa).
 * - flightSpeed: multiplicador de velocidad del avión.
 * - voice: leer en voz alta las cartas y preguntas automáticamente.
 * - quiz: types (mazos de la Mezcla), categories (categorías que se ofrecen; por defecto todas), pool y count.
 */
export const PROFILE_KINDS = {
  peques: {
    label: 'Peques',
    emoji: '🐣',
    ages: '4 a 7 años',
    desc: 'Continentes, animales y países grandes. ¡Te leo las cartas en voz alta!',
    difficulties: [1],
    hintOrder: [2, 1, 3],
    flightSpeed: 1,
    voice: true,
    quiz: { types: ['locate', 'flag'], categories: ['locate', 'flag'], pool: 'easy', count: 8 },
  },
  exploradores: {
    label: 'Exploradores',
    emoji: '🧭',
    ages: '8 a 12 años',
    desc: 'La aventura completa: cartas, pistas y el mundo que cobra vida.',
    difficulties: [1, 2, 3],
    hintOrder: [0, 1, 2, 3],
    flightSpeed: 1,
    voice: false,
    quiz: { types: ['locate', 'flag', 'capital'], pool: 'famous', count: 10 },
  },
  aventureros: {
    label: 'Aventureros',
    emoji: '🚀',
    ages: 'De 13 años en adelante',
    desc: 'Misiones más difíciles, menos ayudas y vuelos más rápidos.',
    difficulties: [2, 3, 1],
    hintOrder: [1, 2, 0, 3],
    flightSpeed: 2,
    voice: false,
    quiz: { types: ['locate', 'identify', 'flag', 'capital'], pool: 'all', count: 10 },
  },
  estudio: {
    label: 'Estudio',
    emoji: '🎓',
    ages: 'Adultos y práctica',
    desc: 'Aprende todos los países, capitales y banderas con repetición espaciada.',
    difficulties: [2, 3, 1],
    hintOrder: [1, 2, 0, 3],
    flightSpeed: 3,
    voice: false,
    startMode: 'study',
    quiz: { types: ['locate', 'identify', 'flag', 'capital'], pool: 'all', count: 10 },
  },
};

export const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐢', '🐧', '🦉', '🐨', '🐯', '🐰', '🐳', '🦖', '🐝', '🧑‍🚀'];

const empty = () => ({ current: null, list: [] });

export function loadProfiles() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return empty();
  }
}

export function saveProfiles(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
}

export const saveKeyFor = (id) => `${LEGACY_SAVE}.${id}`;

export function createProfile(p, { name, kind, avatar }) {
  const id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  p.list.push({ id, name: name.trim() || PROFILE_KINDS[kind].label, kind, avatar });
  // La partida de antes de que existieran los perfiles pasa al primer jugador.
  if (p.list.length === 1) {
    try {
      const legacy = localStorage.getItem(LEGACY_SAVE);
      if (legacy) {
        localStorage.setItem(saveKeyFor(id), legacy);
        localStorage.removeItem(LEGACY_SAVE);
      }
    } catch {
      /* idem */
    }
  }
  p.current = id;
  saveProfiles(p);
  return id;
}

export function deleteProfile(p, id) {
  p.list = p.list.filter((x) => x.id !== id);
  if (p.current === id) p.current = p.list[0]?.id ?? null;
  try {
    localStorage.removeItem(saveKeyFor(id));
  } catch {
    /* idem */
  }
  saveProfiles(p);
}

export const currentProfile = (p) => p.list.find((x) => x.id === p.current) ?? null;
