import * as THREE from 'three';

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Luz suave de cielo + "sol" cálido. El sol se ancla a la cámara (ver camera.js) para que
  // la cara que miras esté siempre iluminada.
  scene.add(new THREE.HemisphereLight('#e6f4ff', '#f3d9b8', 1.6));

  return { renderer, scene };
}
