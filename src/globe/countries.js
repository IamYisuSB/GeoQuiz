import * as THREE from 'three';
import { latLonToVector3, pointInRing } from './geo.js';

// Los países son "losetas" con grosor que sobresalen del océano, como una maqueta de juguete.
export const LAND_TOP = 1.012;
const LAND_BOTTOM = 0.985;
const BORDER_R = LAND_TOP + 0.0008;
const RING_STEP = 1.5; // grados entre puntos del contorno
const MAX_TRI_EDGE = 5; // grados: los triángulos más grandes se subdividen para seguir la curvatura
const MAX_DEPTH = 10;

export const COLORS = {
  grey: new THREE.Color('#cfc8bf'),
  side: new THREE.Color('#a69d92'),
  selected: new THREE.Color('#ffd477'),
  hint: new THREE.Color('#ff9ed2'),
  border: new THREE.Color('#fffaf2'),
};

const sideMaterial = new THREE.MeshStandardMaterial({
  color: COLORS.side,
  flatShading: true,
  roughness: 1,
  side: THREE.DoubleSide,
});
const borderMaterial = new THREE.LineBasicMaterial({ color: COLORS.border, transparent: true, opacity: 0.55 });

function cleanRing(ring) {
  const out = [];
  for (const p of ring) {
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  const a = out[0];
  const b = out[out.length - 1];
  if (out.length > 1 && a[0] === b[0] && a[1] === b[1]) out.pop();
  return out;
}

function densifyRing(ring) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    out.push(a);
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / RING_STEP);
    for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// Bordes artificiales del mapa (antimeridiano y polo sur) que no deben tener pared ni línea.
function isSeamEdge(a, b) {
  return (Math.abs(a[0]) === 180 && Math.abs(b[0]) === 180) || (a[1] <= -89.9 && b[1] <= -89.9);
}

const edgeLen = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// Bisección por el lado más largo: sigue la curvatura de la esfera con pocos triángulos.
function subdivide(out, a, b, c, depth = 0) {
  const lab = edgeLen(a, b);
  const lbc = edgeLen(b, c);
  const lca = edgeLen(c, a);
  const longest = Math.max(lab, lbc, lca);
  if (depth >= MAX_DEPTH || longest <= MAX_TRI_EDGE) return void out.push(a, b, c);
  if (longest === lab) {
    const m = mid(a, b);
    subdivide(out, a, m, c, depth + 1);
    subdivide(out, m, b, c, depth + 1);
  } else if (longest === lbc) {
    const m = mid(b, c);
    subdivide(out, a, b, m, depth + 1);
    subdivide(out, a, m, c, depth + 1);
  } else {
    const m = mid(c, a);
    subdivide(out, a, b, m, depth + 1);
    subdivide(out, m, b, c, depth + 1);
  }
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();

function pushTopTriangles(positions, ringsDense) {
  const contour = ringsDense[0].map(([x, y]) => new THREE.Vector2(x, y));
  const holes = ringsDense.slice(1).map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)));
  const all = [ringsDense[0], ...ringsDense.slice(1)].flat();
  const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
  const tris = [];
  for (const [i, j, k] of faces) subdivide(tris, all[i], all[j], all[k]);
  for (let t = 0; t < tris.length; t += 3) {
    latLonToVector3(tris[t][1], tris[t][0], LAND_TOP, _a);
    latLonToVector3(tris[t + 1][1], tris[t + 1][0], LAND_TOP, _b);
    latLonToVector3(tris[t + 2][1], tris[t + 2][0], LAND_TOP, _c);
    _n.subVectors(_b, _a).cross(_c.clone().sub(_a));
    if (_n.dot(_a) < 0) positions.push(_a.x, _a.y, _a.z, _c.x, _c.y, _c.z, _b.x, _b.y, _b.z);
    else positions.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, _c.x, _c.y, _c.z);
  }
}

function pushWallsAndBorders(walls, borders, ring) {
  const p = (pt, r) => latLonToVector3(pt[1], pt[0], r).toArray();
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if (isSeamEdge(a, b)) continue;
    const at = p(a, LAND_TOP);
    const bt = p(b, LAND_TOP);
    const ab = p(a, LAND_BOTTOM);
    const bb = p(b, LAND_BOTTOM);
    walls.push(...at, ...ab, ...bt, ...bt, ...ab, ...bb);
    borders.push(...p(a, BORDER_R), ...p(b, BORDER_R));
  }
}

function ringCentroid(ring) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    area += f;
    cx += (ring[j][0] + ring[i][0]) * f;
    cy += (ring[j][1] + ring[i][1]) * f;
  }
  area /= 2;
  if (Math.abs(area) < 1e-9) return { lon: ring[0][0], lat: ring[0][1], area: 0 };
  return { lon: cx / (6 * area), lat: cy / (6 * area), area: Math.abs(area) };
}

/** Crea un objeto País (malla 3D + datos para picking) por cada feature del GeoJSON. */
export function buildCountries(geojson) {
  return geojson.features.map((feature) => {
    const { iso, name, continent } = feature.properties;
    const g = feature.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;

    const top = [];
    const walls = [];
    const borders = [];
    const polygons = [];
    let center = null;

    for (const poly of polys) {
      const rings = poly.map(cleanRing).filter((r) => r.length >= 3);
      if (!rings.length) continue;
      const dense = rings.map(densifyRing);
      pushTopTriangles(top, dense);
      dense.forEach((r) => pushWallsAndBorders(walls, borders, r));

      const lons = rings[0].map((p) => p[0]);
      const lats = rings[0].map((p) => p[1]);
      polygons.push({ bbox: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], rings });

      const c = ringCentroid(rings[0]);
      if (!center || c.area > center.area) center = c;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...top, ...walls], 3));
    geometry.addGroup(0, top.length / 3, 0);
    geometry.addGroup(top.length / 3, walls.length / 3, 1);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    // Pequeña variación de tono para que los países vecinos se distingan.
    const baseColor = COLORS.grey.clone().offsetHSL((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.06);
    const topMaterial = new THREE.MeshStandardMaterial({ color: baseColor.clone(), flatShading: true, roughness: 0.9 });
    const mesh = new THREE.Mesh(geometry, [topMaterial, sideMaterial]);
    mesh.userData.iso = iso;

    const borderGeo = new THREE.BufferGeometry();
    borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(borders, 3));
    mesh.add(new THREE.LineSegments(borderGeo, borderMaterial));

    return {
      iso,
      name,
      continent,
      center: { lat: center.lat, lon: center.lon },
      polygons,
      mesh,
      topMaterial,
      baseColor, // color actual (gris o el de su bioma si ha florecido)
      greyColor: baseColor.clone(), // color gris original
      lift: 0,
      liftTarget: 0,
      colorTarget: baseColor.clone(),
    };
  });
}

/** ¿Contiene el país el punto (lon, lat)? */
export function countryContains(country, lon, lat) {
  for (const { bbox, rings } of country.polygons) {
    if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) continue;
    if (!pointInRing(lon, lat, rings[0])) continue;
    if (rings.slice(1).some((h) => pointInRing(lon, lat, h))) continue;
    return true;
  }
  return false;
}
