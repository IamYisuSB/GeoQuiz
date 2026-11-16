import * as THREE from 'three';
import { LAND_TOP, countryContains } from './countries.js';
import { vector3ToLatLon } from './geo.js';

// Picking analítico: rayo → esfera → lat/lon → país que contiene el punto.
// Es mucho más rápido que hacer raycast contra 125k triángulos.
export class Picker {
  constructor(camera, countries) {
    this.camera = camera;
    this.countries = countries;
    this.raycaster = new THREE.Raycaster();
    this.sphere = new THREE.Sphere(new THREE.Vector3(), LAND_TOP);
    this.ndc = new THREE.Vector2();
    this.hit = new THREE.Vector3();
  }

  /** Devuelve { country, lat, lon } bajo la posición de pantalla, o null si no toca el planeta. */
  pick(clientX, clientY, element) {
    const rect = element.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (!this.raycaster.ray.intersectSphere(this.sphere, this.hit)) return null;
    const { lat, lon } = vector3ToLatLon(this.hit);
    const country = this.countries.find((c) => countryContains(c, lon, lat)) ?? null;
    return { country, lat, lon };
  }
}
