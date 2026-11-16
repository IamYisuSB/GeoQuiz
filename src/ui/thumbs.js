import * as THREE from 'three';
import { DECOR } from '../world/models.js';

// Miniaturas de las postales: cada monumento o animal se dibuja una vez con un renderer pequeño
// y se guarda como imagen (data URL). Se crea solo cuando hace falta.
const SIZE = { w: 320, h: 240 };
const cache = new Map();
let stage = null;

function getStage() {
  if (stage) return stage;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE.w, SIZE.h);
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#f3d9b8', 1.7));
  const sun = new THREE.DirectionalLight('#fff3dc', 1.9);
  sun.position.set(-2, 3, 2.5);
  scene.add(sun);
  const ground = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.0, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: '#a8dc8a', flatShading: true, roughness: 1 })
  );
  ground.position.y = -0.04;
  scene.add(ground);
  const camera = new THREE.PerspectiveCamera(32, SIZE.w / SIZE.h, 0.1, 50);
  stage = { renderer, scene, camera, ground };
  return stage;
}

/** Imagen (data URL) del modelo de una postal, o null si no existe o no hay WebGL. */
export function getThumb(key) {
  if (cache.has(key)) return cache.get(key);
  const def = DECOR[key];
  let url = null;
  if (def) {
    try {
      const { renderer, scene, camera } = getStage();
      const model = def.build();
      // Escalamos y centramos el modelo para que quepa sobre la peana (radio ≈ 0,8 y altura ≈ 1,3).
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const s = Math.min(1.5 / Math.max(size.x, size.z, 0.001), 1.35 / Math.max(size.y, 0.001));
      model.scale.setScalar(s);
      model.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      model.rotation.y = -0.5;
      const holder = new THREE.Group();
      holder.add(model);
      scene.add(holder);
      const h = size.y * s;
      camera.position.set(0, 0.9 + h * 0.35, 3.6);
      camera.lookAt(0, h * 0.42, 0);
      renderer.render(scene, camera);
      url = renderer.domElement.toDataURL('image/png');
      scene.remove(holder);
    } catch (err) {
      console.warn('No se pudo dibujar la postal', key, err);
    }
  }
  cache.set(key, url);
  return url;
}
