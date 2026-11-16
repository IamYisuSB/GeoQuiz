import * as THREE from 'three';

const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

/** Interpolación esférica entre dos direcciones unitarias. */
function slerpDir(a, b, omega, t, target) {
  if (omega < 1e-5) return target.copy(b);
  const s = Math.sin(omega);
  return target
    .copy(a)
    .multiplyScalar(Math.sin((1 - t) * omega) / s)
    .addScaledVector(b, Math.sin(t * omega) / s);
}

/**
 * Trayectoria de vuelo: sigue el círculo máximo (la ruta más corta sobre la esfera)
 * y sube en arco más alto cuanto más lejos esté el destino.
 */
export class Flight {
  constructor(fromPos, toDir, altEnd) {
    this.a = fromPos.clone().normalize();
    this.b = toDir.clone().normalize();
    this.omega = this.a.angleTo(this.b);
    if (this.omega > Math.PI - 0.01) {
      // Destino justo en las antípodas: desviamos un poco para que el arco esté definido.
      this.b.add(new THREE.Vector3(0, 0.02, 0)).normalize();
      this.omega = this.a.angleTo(this.b);
    }
    this.alt0 = fromPos.length();
    this.alt1 = altEnd;
    this.height = Math.min(0.22, 0.03 + this.omega * 0.1);
    this.duration = THREE.MathUtils.clamp(1.2 + this.omega * 1.6, 1.6, 6);
    this.t = 0;
    this._dir = new THREE.Vector3();
  }

  get done() {
    return this.t >= 1;
  }

  /** Posición en el instante t ∈ [0, 1]. */
  positionAt(t, target = new THREE.Vector3()) {
    const e = easeInOutSine(THREE.MathUtils.clamp(t, 0, 1));
    slerpDir(this.a, this.b, this.omega, e, this._dir);
    const alt = THREE.MathUtils.lerp(this.alt0, this.alt1, e) + this.height * Math.sin(Math.PI * e);
    return target.copy(this._dir).normalize().multiplyScalar(alt);
  }

  /** Dirección de avance en el instante t. */
  forwardAt(t, target = new THREE.Vector3()) {
    const t0 = Math.min(t, 0.99);
    const p0 = this.positionAt(t0);
    const p1 = this.positionAt(t0 + 0.01);
    return target.subVectors(p1, p0).normalize();
  }

  advance(dt) {
    this.t = Math.min(1, this.t + dt / this.duration);
  }
}
