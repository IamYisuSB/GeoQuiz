import * as THREE from 'three';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** Latitud/longitud (grados) → punto 3D en una esfera de radio r. Lon 0 apunta a +X, el norte a +Y. */
export function latLonToVector3(lat, lon, r = 1, target = new THREE.Vector3()) {
  const phi = (90 - lat) * D2R;
  const theta = (lon + 180) * D2R;
  return target.set(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

/** Punto 3D → { lat, lon } en grados. */
export function vector3ToLatLon(v) {
  const r = v.length();
  const lat = 90 - Math.acos(THREE.MathUtils.clamp(v.y / r, -1, 1)) * R2D;
  let lon = Math.atan2(v.z, -v.x) * R2D - 180;
  if (lon < -180) lon += 360;
  return { lat, lon };
}

/** Punto dentro de un anillo [[lon, lat], ...] (ray casting en el plano lon/lat). */
export function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distancia en km entre dos puntos (fórmula del haversine). */
export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * D2R;
  const dLon = (b.lon - a.lon) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
