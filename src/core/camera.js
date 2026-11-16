import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const ZOOM = { min: 1.55, max: 5, start: 3.4 };

// Inclinación al acercarse: desde TILT.start hasta ZOOM.min la vista se inclina hasta TILT.max radianes.
const TILT = { start: 2.7, max: 0.6 };

/** Distancia a la que cabe el planeta entero; en pantallas verticales (móvil) hay que alejarse más. */
export function fitDistance(aspect) {
  return aspect < 1 ? ZOOM.start / Math.pow(aspect, 0.75) : ZOOM.start;
}

export function applyAspect(cameras, controls, aspect) {
  for (const camera of cameras) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  controls.maxDistance = Math.max(ZOOM.max, fitDistance(aspect) * 1.25);
}

/**
 * Dos cámaras:
 * - `camera`: la "virtual" que mueven OrbitControls y las animaciones (siempre mira al centro).
 * - `view`: la que se renderiza y usa el picking. Copia a `camera` pero, al acercarse, se coloca
 *   un poco al sur y mira al punto del suelo, como un mapa 3D: así se ven los monumentos de perfil.
 */
export function createCamera(domElement, scene) {
  const aspect = domElement.clientWidth / domElement.clientHeight;
  const camera = new THREE.PerspectiveCamera(45, aspect, 0.01, 100);
  camera.position.set(0.9, 0.9, 3.1).setLength(fitDistance(aspect));
  const view = camera.clone();

  const sun = new THREE.DirectionalLight('#fff3dc', 1.8);
  sun.position.set(-1.5, 2, 1);
  view.add(sun);
  scene.add(view);

  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = ZOOM.min;
  controls.maxDistance = ZOOM.max;
  controls.zoomSpeed = 0.7;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI - 0.12;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.45;
  applyAspect([camera, view], controls, aspect);

  // Cuanto más cerca, más despacio gira (para que sea fácil apuntar a países pequeños).
  controls.updateSpeed = () => {
    const d = camera.position.length();
    controls.rotateSpeed = 0.15 + (d - ZOOM.min) * 0.18;
  };

  return { camera, view, controls };
}

const _d = new THREE.Vector3();
const _n = new THREE.Vector3();

/** Coloca la cámara de render a partir de la virtual, con la inclinación según la distancia. */
export function updateView(camera, view) {
  const d = camera.position.length();
  const t = THREE.MathUtils.clamp((TILT.start - d) / (TILT.start - ZOOM.min), 0, 1);
  const tilt = TILT.max * t * t * (3 - 2 * t); // smoothstep
  _d.copy(camera.position).normalize();
  _n.set(0, 1, 0).addScaledVector(_d, -_d.y);
  if (_n.lengthSq() < 1e-6) _n.set(0, 0, -1);
  _n.normalize();
  // Punto del suelo bajo la cámara virtual = _d. La de render se sitúa al sur, a la misma altura.
  view.position
    .copy(_d)
    .multiplyScalar(Math.cos(tilt))
    .addScaledVector(_n, -Math.sin(tilt))
    .multiplyScalar(d - 1)
    .add(_d);
  view.up.set(0, 1, 0);
  view.lookAt(_d);
}
