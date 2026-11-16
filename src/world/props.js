import * as THREE from 'three';
import { LAND_TOP, countryContains } from '../globe/countries.js';
import { latLonToVector3 } from '../globe/geo.js';
import { BIOMES } from './biomes.js';
import { propGeometry, propMaterial } from './models.js';

const D2R = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);

/** Generador pseudoaleatorio con semilla: el mismo país siempre florece igual. */
export function rng(seedText) {
  let h = 1779033703;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(a / 2);
}

/** Área aproximada (grados² corregidos por latitud) de cada polígono del país. */
function polygonWeights(country) {
  return country.polygons.map((p) => ringArea(p.rings[0]) * Math.cos(((p.bbox[1] + p.bbox[3]) / 2) * D2R));
}

export function countryArea(country) {
  return polygonWeights(country).reduce((a, b) => a + b, 0);
}

const degDist = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * D2R));

/**
 * Puntos aleatorios dentro del país, separados al menos `minDeg` entre sí
 * y lejos de los puntos de `avoid` ({ lat, lon, r }).
 */
export function sampleInside(country, n, random, { minDeg = 0, avoid = [] } = {}) {
  const weights = polygonWeights(country);
  const total = weights.reduce((a, b) => a + b, 0);
  const pts = [];
  let attempts = n * 40;
  while (pts.length < n && attempts-- > 0) {
    let r = random() * total;
    let i = 0;
    while (i < weights.length - 1 && r > weights[i]) r -= weights[i++];
    const [x0, y0, x1, y1] = country.polygons[i].bbox;
    const p = { lon: x0 + random() * (x1 - x0), lat: y0 + random() * (y1 - y0) };
    if (!countryContains(country, p.lon, p.lat)) continue;
    if (pts.some((q) => degDist(p, q) < minDeg)) continue;
    if (avoid.some((q) => degDist(p, q) < q.r)) continue;
    pts.push(p);
  }
  return pts;
}

/** Devuelve (lat, lon) si cae dentro del país; si no, el punto válido más cercano camino del centro. */
export function insidePoint(country, lat, lon) {
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = { lat: lat + (country.center.lat - lat) * t, lon: lon + (country.center.lon - lon) * t };
    if (countryContains(country, p.lon, p.lat)) return p;
  }
  return sampleInside(country, 1, rng(country.iso))[0] ?? { ...country.center };
}

/** Orientación "de pie" sobre la esfera en (lat, lon), con giro aleatorio alrededor de la vertical. */
export function surfaceTransform(lat, lon, yaw = 0) {
  const normal = latLonToVector3(lat, lon, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, normal);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  return { position: normal.clone().multiplyScalar(LAND_TOP), quaternion: q };
}

function pickType(mix, r) {
  let acc = 0;
  for (const [type, w] of Object.entries(mix)) {
    acc += w;
    if (r <= acc) return type;
  }
  return Object.keys(mix)[0];
}

/** Cuántos detalles le tocan a un país según su tamaño. */
export function propCount(country) {
  return Math.round(THREE.MathUtils.clamp(4 + Math.sqrt(countryArea(country)) * 1.6, 4, 55));
}

/**
 * Crea un lote de detalles del bioma dentro del país: un InstancedMesh por tipo.
 * Devuelve { meshes, items } para animar su crecimiento y ocultar los que estorben.
 */
export function spawnProps(country, biome, n, random, avoid = []) {
  const area = countryArea(country);
  const minDeg = Math.sqrt(area / n) * 0.45;
  const pts = sampleInside(country, n, random, { minDeg, avoid });
  const mix = BIOMES[biome].props;

  const byType = new Map();
  for (const p of pts) {
    const type = pickType(mix, random());
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(p);
  }

  const meshes = [];
  const items = [];
  for (const [type, list] of byType) {
    const mesh = new THREE.InstancedMesh(propGeometry(type), propMaterial, list.length);
    mesh.frustumCulled = false;
    list.forEach((p, i) => {
      const { position, quaternion } = surfaceTransform(p.lat, p.lon, random() * Math.PI * 2);
      const scale = 0.75 + random() * 0.5;
      items.push({ mesh, index: i, lat: p.lat, lon: p.lon, position, quaternion, scale, delay: random() * 0.9 });
    });
    meshes.push(mesh);
  }
  return { meshes, items };
}

const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();

/** Escribe la matriz de un detalle con un factor de crecimiento g ∈ [0, 1+]. */
export function writeItem(item, g) {
  _m.compose(item.position, item.quaternion, _s.setScalar(item.scale * g));
  item.mesh.setMatrixAt(item.index, _m);
  item.mesh.instanceMatrix.needsUpdate = true;
}
