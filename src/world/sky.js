import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Nubes low-poly que orbitan despacio alrededor del planeta.
function cloudGeometry() {
  const puffs = [];
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const s = 0.035 + Math.random() * 0.03;
    const g = new THREE.IcosahedronGeometry(s, 0);
    g.translate((i - (n - 1) / 2) * 0.04 + (Math.random() - 0.5) * 0.02, (Math.random() - 0.3) * 0.02, (Math.random() - 0.5) * 0.03);
    puffs.push(g);
  }
  const merged = mergeGeometries(puffs);
  merged.scale(1, 0.75, 1);
  return merged;
}

export function createClouds(count = 14) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#eaf4ff', emissiveIntensity: 0.45, flatShading: true, roughness: 1, transparent: true, opacity: 0.92 });
  const clouds = [];

  for (let i = 0; i < count; i++) {
    const pivot = new THREE.Object3D();
    pivot.quaternion.random();
    const cloud = new THREE.Mesh(cloudGeometry(), material);
    cloud.position.set(0, 0, 1.13 + Math.random() * 0.12);
    cloud.rotation.z = Math.random() * Math.PI;
    pivot.add(cloud);
    group.add(pivot);
    clouds.push({
      pivot,
      axis: new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize(),
      speed: 0.015 + Math.random() * 0.025,
    });
  }

  return {
    group,
    update(dt, cameraDistance) {
      for (const c of clouds) c.pivot.rotateOnAxis(c.axis, c.speed * dt);
      // Al acercarse, las nubes se vuelven transparentes para no tapar el mapa.
      material.opacity = THREE.MathUtils.clamp((cameraDistance - 1.6) / 1.2, 0.12, 0.92);
    },
  };
}
