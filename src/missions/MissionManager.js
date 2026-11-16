import { events } from '../core/events.js';
import { nextHint, DEFAULT_HINT_ORDER } from './hints.js';

export const TYPE_ICONS = { country: '🗺️', capital: '🏙️', landmark: '🏛️', animal: '🐾', continent: '🌍' };

/**
 * Elige misiones, valida los aterrizajes y reparte pistas y estrellas.
 * Estrellas: 3 menos el número de pistas mostradas (mínimo 1). Fallar muestra una pista automáticamente.
 */
export class MissionManager {
  /** profile: tipo de perfil (PROFILE_KINDS): difficulties y hintOrder. */
  constructor({ data, globe, save, profile = {} }) {
    this.difficulties = profile.difficulties ?? [1, 2, 3];
    this.hintOrder = profile.hintOrder ?? DEFAULT_HINT_ORDER;
    this.characters = data.characters;
    this.missions = data.missions;
    this.globe = globe;
    this.save = save;
    this.current = null;
    this.hints = [];
    this.hintIndex = 0;
  }

  get stars() {
    return Math.max(1, 3 - this.hints.length);
  }

  /** Misiones que este perfil puede jugar y aún no ha completado. */
  get remaining() {
    return this.missions.filter((m) => this.difficulties.includes(m.difficulty) && !(m.id in this.save.completed));
  }

  character(mission = this.current) {
    return this.characters[mission.character] ?? { name: 'Un amigo', emoji: '🙂' };
  }

  /** Países que cuentan como acierto para la misión. */
  targets(mission = this.current) {
    if (mission.continent) return this.globe.countries.filter((c) => c.continent === mission.continent);
    return [this.globe.byIso.get(mission.target)].filter(Boolean);
  }

  isTarget(country, mission = this.current) {
    if (!mission || !country) return false;
    return mission.continent ? country.continent === mission.continent : country.iso === mission.target;
  }

  /** Siguiente misión: por niveles en el orden del perfil, al azar dentro del mismo nivel. */
  next(location) {
    // No vale una misión que ya se cumpliría sin volar (estás en el país objetivo).
    const pool = this.remaining.filter((m) => m.continent || m.target !== location?.iso);
    if (!pool.length) {
      this.current = null;
      return null;
    }
    const level = this.difficulties.find((d) => pool.some((m) => m.difficulty === d));
    const candidates = pool.filter((m) => m.difficulty === level);
    this.current = candidates[Math.floor(Math.random() * candidates.length)];
    this.hints = [];
    this.hintIndex = 0;
    events.emit('mission:start', this.current);
    return this.current;
  }

  /** Pide la siguiente pista (desde la posición actual del avión). */
  revealHint(from) {
    if (!this.current) return null;
    const { hint, nextIndex } = nextHint(this.hintIndex, this.current, { from, targets: this.targets() }, this.hintOrder);
    this.hintIndex = nextIndex;
    if (hint) {
      this.hints.push(hint);
      events.emit('mission:hint', hint);
    }
    return hint;
  }

  get hasMoreHints() {
    return this.hintIndex < this.hintOrder.length;
  }

  /** Se llama al aterrizar. */
  validate(country) {
    const mission = this.current;
    if (!mission) return null;
    if (this.isTarget(country)) {
      const stars = this.stars;
      this.save.completed[mission.id] = Math.max(stars, this.save.completed[mission.id] ?? 0);
      this.current = null;
      events.emit('mission:success', { mission, stars, country });
      return { success: true, stars, mission };
    }
    events.emit('mission:fail', { mission, country });
    return { success: false, mission };
  }
}
