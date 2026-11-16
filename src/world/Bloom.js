import * as THREE from 'three';
import { LAND_TOP } from '../globe/countries.js';
import { latLonToVector3 } from '../globe/geo.js';
import { events } from '../core/events.js';
import { Trail } from '../player/trail.js';
import { BIOMES, biomeOf } from './biomes.js';
import { DECOR } from './models.js';
import { rng, spawnProps, propCount, insidePoint, surfaceTransform, sampleInside, writeItem } from './props.js';

const BLOOM_TIME = 1.6;
const GROW_TIME = 0.7;
const DECOR_CLEARANCE = 1.6; // grados libres de árboles alrededor de un monumento

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
function elasticOut(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

const sideBase = new THREE.Color('#a69d92');

/**
 * "Mundo Vivo": hace florecer países (color de su bioma + vegetación + monumentos y animales).
 * Los detalles son hijos de la malla del país, así que suben con él al seleccionarlo.
 */
export class Bloom {
  constructor(globe) {
    this.globe = globe;
    this.group = new THREE.Group();
    this.sparkles = new Trail({ color: '#ffe27a', radius: 0.005 });
    this.group.add(this.sparkles.mesh);
    this.blooming = []; // { country, t }
    this.growing = []; // { items, t }
    this.decors = []; // { group, size, t, anim, phase }
  }

  /** Grupo hijo de la malla del país donde cuelgan todos sus detalles (se puede ocultar o borrar entero). */
  static root(country) {
    if (!country.decorRoot) {
      country.decorRoot = new THREE.Group();
      country.mesh.add(country.decorRoot);
    }
    return country.decorRoot;
  }

  /** Deja todos los países grises y sin detalles (al cambiar de jugador). */
  reset() {
    for (const c of this.globe.countries) {
      if (c.decorRoot) {
        c.mesh.remove(c.decorRoot);
        c.decorRoot = null;
      }
      c.baseColor.copy(c.greyColor);
      c.sideMaterial?.color.copy(sideBase);
      c.propLevels = null;
      c.propItems = null;
      c.decorSpots = null;
      c.aliveLevel = 0;
      c.bounce = 0;
    }
    this.blooming = [];
    this.growing = [];
    this.decors = [];
    this.globe.refresh();
  }

  /** Nivel 1 = vivo, nivel 2 = rebosante (más detalles y color más intenso). */
  revive(country, { level = 1, animate = true } = {}) {
    const biome = biomeOf(country);
    const random = rng(`${country.iso}:${level}`);
    country.greyColor ??= country.baseColor.clone();
    country.aliveLevel = level;
    country.aliveColor = new THREE.Color(BIOMES[biome].color).offsetHSL(
      (random() - 0.5) * 0.03,
      level > 1 ? 0.08 : 0,
      (random() - 0.5) * 0.05 - (level > 1 ? 0.03 : 0)
    );

    if (!country.sideMaterial) {
      country.sideMaterial = new THREE.MeshStandardMaterial({ color: sideBase.clone(), flatShading: true, roughness: 1, side: THREE.DoubleSide });
      country.mesh.material = [country.topMaterial, country.sideMaterial];
    }
    country.sideFrom = country.sideMaterial.color.clone();
    country.sideTarget = country.aliveColor.clone().offsetHSL(0, -0.05, -0.2);
    country.colorFrom = country.baseColor.clone();

    // Un lote de detalles por nivel (el nivel 2 añade más).
    country.propLevels ??= new Set();
    if (!country.propLevels.has(level)) {
      country.propLevels.add(level);
      const n = level === 1 ? propCount(country) : Math.ceil(propCount(country) * 0.6);
      const avoid = (country.decorSpots ?? []).map((p) => ({ ...p, r: DECOR_CLEARANCE }));
      const batch = spawnProps(country, biome, n, random, avoid);
      country.propItems = [...(country.propItems ?? []), ...batch.items];
      for (const mesh of batch.meshes) Bloom.root(country).add(mesh);
      for (const item of batch.items) writeItem(item, animate ? 0 : 1);
      if (animate) this.growing.push({ items: batch.items, t: 0 });
    }

    if (animate) {
      this.blooming = this.blooming.filter((b) => b.country !== country);
      this.blooming.push({ country, t: 0 });
      this.#sparkle(country);
    } else {
      this.#applyColor(country, 1);
      this.globe.refresh();
    }
    events.emit('country:bloom', { country, level, animate });
  }

  /** Coloca el monumento o animal de una postal. */
  addDecor(country, key, { animate = true } = {}) {
    const def = DECOR[key];
    if (!def) return;
    const [lat, lon] = def.at ?? [country.center.lat, country.center.lon];
    const spot = insidePoint(country, lat, lon);
    (country.decorSpots ??= []).push(spot);

    // Quitamos los árboles que hayan quedado encima.
    for (const item of country.propItems ?? []) {
      if (Math.hypot(item.lat - spot.lat, (item.lon - spot.lon) * Math.cos((spot.lat * Math.PI) / 180)) < DECOR_CLEARANCE) {
        item.scale = 0;
        writeItem(item, 0);
      }
    }

    const model = def.build();
    const holder = new THREE.Group();
    const { position, quaternion } = surfaceTransform(spot.lat, spot.lon, Math.random() * Math.PI * 2);
    holder.position.copy(position);
    holder.quaternion.copy(quaternion);
    holder.add(model);
    holder.scale.setScalar(animate ? 0 : def.size);
    Bloom.root(country).add(holder);
    this.decors.push({ holder, size: def.size, t: animate ? 0 : 1, anim: model.userData.anim, phase: Math.random() * 6 });
  }

  #applyColor(country, e) {
    country.baseColor.copy(country.colorFrom).lerp(country.aliveColor, e);
    country.sideMaterial.color.copy(country.sideFrom).lerp(country.sideTarget, e);
  }

  #sparkle(country) {
    const pts = sampleInside(country, 40, Math.random);
    const v = new THREE.Vector3();
    for (const p of pts) {
      latLonToVector3(p.lat, p.lon, LAND_TOP + 0.006 + Math.random() * 0.03, v);
      this.sparkles.spawn(v, 1 + Math.random(), 0.8 + Math.random() * 0.9);
    }
  }

  update(dt, time) {
    if (this.blooming.length) {
      for (const b of this.blooming) {
        b.t = Math.min(1, b.t + dt / BLOOM_TIME);
        this.#applyColor(b.country, easeOutCubic(b.t));
        b.country.bounce = Math.sin(Math.PI * Math.min(1, b.t * 2.2)) * 0.03 * (1 - b.t);
        if (b.t >= 1) b.country.bounce = 0;
      }
      this.blooming = this.blooming.filter((b) => b.t < 1);
      this.globe.refresh();
    }

    for (const g of this.growing) {
      g.t += dt;
      for (const item of g.items) {
        if (item.scale === 0) continue;
        writeItem(item, elasticOut((g.t - 0.3 - item.delay) / GROW_TIME));
      }
    }
    this.growing = this.growing.filter((g) => g.t < 0.3 + 0.9 + GROW_TIME);

    for (const d of this.decors) {
      if (d.t < 1) {
        d.t = Math.min(1, d.t + dt / 0.9);
        d.holder.scale.setScalar(d.size * elasticOut(Math.max(0, d.t * 1.3 - 0.3)));
      }
      const a = d.anim;
      if (!a) continue;
      const s = time * 3 + d.phase;
      if (a.type === 'hop') {
        a.target.position.y = Math.abs(Math.sin(s)) * 0.35;
        a.target.scale.set(1, 1 - Math.max(0, -Math.cos(s * 2)) * 0.06, 1);
      } else if (a.type === 'float') {
        a.target.position.y = 2.2 + Math.sin(s * 0.4) * 0.25;
      } else if (a.type === 'geyser') {
        a.target.scale.y = 0.5 + Math.abs(Math.sin(s * 0.5)) * 0.8;
      } else if (a.type === 'sway') {
        a.target.position.y = 1.2 + Math.sin(s * 0.3) * 0.1;
      }
    }

    this.sparkles.update(dt);
  }
}
