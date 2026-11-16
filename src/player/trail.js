import * as THREE from 'three';

const POOL = 90;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

/** Estela de nubecitas que deja el avión. Usa un InstancedMesh con un pool fijo. */
export class Trail {
  constructor({ color = '#ffffff', radius = 0.006 } = {}) {
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.5,
      flatShading: true,
      roughness: 1,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(radius, 0), material, POOL);
    this.mesh.frustumCulled = false;
    this.puffs = Array.from({ length: POOL }, () => ({ pos: new THREE.Vector3(), life: 0, max: 0, size: 1 }));
    this.next = 0;
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < POOL; i++) this.mesh.setMatrixAt(i, _m);
  }

  spawn(position, size = 1, life = 1.2) {
    const p = this.puffs[this.next];
    this.next = (this.next + 1) % POOL;
    p.pos.copy(position);
    p.life = 0;
    p.max = life;
    p.size = size * (0.8 + Math.random() * 0.4);
  }

  update(dt) {
    for (let i = 0; i < POOL; i++) {
      const p = this.puffs[i];
      if (p.max === 0) continue;
      p.life += dt;
      let s = 0;
      if (p.life >= p.max) p.max = 0;
      else s = Math.sin((Math.PI * p.life) / p.max) * p.size;
      _q.identity();
      _m.compose(p.pos, _q, _s.setScalar(s));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
