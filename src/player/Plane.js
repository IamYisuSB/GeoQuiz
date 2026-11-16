import * as THREE from 'three';
import { latLonToVector3, vector3ToLatLon } from '../globe/geo.js';
import { LAND_TOP, countryContains } from '../globe/countries.js';
import { events } from '../core/events.js';
import { Flight } from './flight.js';
import { Trail } from './trail.js';

const ALT_IDLE = 1.075; // altura de vuelo en reposo (por encima de los países levantados)
const CIRCLE_R = 0.045; // radio del círculo que traza sobre el país
const CIRCLE_SPEED = 0.9; // rad/s
const IDLE_BANK = -0.4; // alabeo al girar (ala izquierda abajo)

const COLORS = { body: '#ff7b6b', wing: '#fff5e6', accent: '#ffd166', glass: '#8fd3ff' };

function buildModel() {
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.65 });
  const g = new THREE.Group();
  const add = (geo, color, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  // El morro apunta a +Z (convención de Object3D.lookAt) y +Y hacia arriba.
  add(new THREE.CylinderGeometry(0.009, 0.005, 0.05, 8).rotateX(Math.PI / 2), COLORS.body);
  add(new THREE.SphereGeometry(0.009, 8, 6), COLORS.body, 0, 0, 0.025);
  add(new THREE.SphereGeometry(0.0055, 8, 6).scale(1, 0.8, 1.5), COLORS.glass, 0, 0.0065, 0.008);
  add(new THREE.BoxGeometry(0.072, 0.003, 0.016), COLORS.wing, 0, 0.001, 0.004);
  add(new THREE.BoxGeometry(0.028, 0.0025, 0.009), COLORS.wing, 0, 0.001, -0.022);
  add(new THREE.BoxGeometry(0.0025, 0.014, 0.011), COLORS.body, 0, 0.0075, -0.021);
  add(new THREE.ConeGeometry(0.004, 0.008, 6).rotateX(Math.PI / 2), COLORS.accent, 0, 0, 0.036);

  const propeller = new THREE.Group();
  propeller.position.z = 0.035;
  propeller.add(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0035, 0.0015), mat(COLORS.accent)));
  g.add(propeller);

  g.scale.setScalar(0.95);
  return { model: g, propeller };
}

/** Base tangente (este, norte) en un punto de la esfera. */
function tangentBasis(dir) {
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(dir, -dir.y);
  if (north.lengthSq() < 1e-6) north.set(1, 0, 0);
  north.normalize();
  const east = new THREE.Vector3().crossVectors(north, dir).normalize();
  return { east, north };
}

export class Plane {
  constructor(globe) {
    this.globe = globe;
    this.group = new THREE.Group();

    const { model, propeller } = buildModel();
    this.object = model;
    this.propeller = propeller;
    this.group.add(model);

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.022, 20),
      new THREE.MeshBasicMaterial({ color: '#3b3355', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })
    );
    this.group.add(this.shadow);

    this.trail = new Trail();
    this.group.add(this.trail.mesh);

    this.location = null;
    this.flight = null;
    this.target = null;
    this.idle = { center: new THREE.Vector3(), east: new THREE.Vector3(), north: new THREE.Vector3(), angle: 0, t: 0 };
    this.trailTimer = 0;
    this._pos = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._dummy = new THREE.Object3D();
    this._tail = new THREE.Vector3();
  }

  get flying() {
    return this.flight !== null;
  }

  /** Coloca el avión sobre un país sin animación (inicio de partida). */
  setLocation(country) {
    this.location = country;
    this.#startIdle(latLonToVector3(country.center.lat, country.center.lon, 1), null, true);
    this.#updateIdle(0);
    this.object.position.copy(this._pos);
    this.#orient(1, IDLE_BANK);
  }

  flyTo(country, speed = 1) {
    if (this.flying || country === this.location) return false;
    this.target = country;
    const to = latLonToVector3(country.center.lat, country.center.lon, 1);
    this.flight = new Flight(this.object.position, to, ALT_IDLE);
    this.flight.duration /= speed;
    events.emit('flight:start', { from: this.location, to: country });
    return true;
  }

  #startIdle(centerDir, heading, full = false) {
    const idle = this.idle;
    idle.center.copy(centerDir).normalize();
    const { east, north } = tangentBasis(idle.center);
    idle.east.copy(east);
    idle.north.copy(north);
    // Empezamos el círculo con la tangente alineada con el rumbo de llegada para que no haya saltos.
    idle.angle = heading ? Math.atan2(-heading.dot(east), heading.dot(north)) : 0;
    idle.t = full ? 10 : 0;
  }

  #updateIdle(dt) {
    const idle = this.idle;
    idle.t += dt;
    idle.angle += CIRCLE_SPEED * dt;
    const r = CIRCLE_R * Math.min(1, idle.t / 1.2);
    const c = Math.cos(idle.angle);
    const s = Math.sin(idle.angle);
    this._pos
      .copy(idle.center)
      .addScaledVector(idle.east, c * r)
      .addScaledVector(idle.north, s * r)
      .normalize()
      .multiplyScalar(ALT_IDLE + Math.sin(idle.t * 2.2) * 0.003);
    this._fwd.copy(idle.east).multiplyScalar(-s).addScaledVector(idle.north, c);
  }

  #orient(k, bank) {
    const d = this._dummy;
    d.position.copy(this._pos);
    d.up.copy(this._pos).normalize();
    d.lookAt(this._pos.clone().add(this._fwd));
    d.rotateZ(bank);
    this.object.quaternion.slerp(d.quaternion, k);
  }

  #updateShadow() {
    const dir = this.object.position.clone().normalize();
    const { lat, lon } = vector3ToLatLon(dir);
    const country = this.globe.countries.find((c) => countryContains(c, lon, lat));
    const ground = country ? LAND_TOP * (1 + country.lift) + 0.002 : 1.006;
    this.shadow.position.copy(dir).multiplyScalar(ground);
    this.shadow.lookAt(0, 0, 0);
    const height = this.object.position.length() - ground;
    this.shadow.material.opacity = THREE.MathUtils.clamp(0.24 - height * 0.8, 0.04, 0.22);
    this.shadow.scale.setScalar(1 + height * 4);
  }

  update(dt) {
    const k = 1 - Math.exp(-dt * 8);
    let bank = IDLE_BANK;

    if (this.flight) {
      const f = this.flight;
      f.advance(dt);
      f.positionAt(f.t, this._pos);
      f.forwardAt(f.t, this._fwd);
      bank = 0;
      if (f.done) {
        // Rumbo de llegada proyectado sobre el plano tangente del destino.
        const heading = this._fwd.clone().addScaledVector(f.b, -this._fwd.dot(f.b)).normalize();
        this.location = this.target;
        this.flight = null;
        this.target = null;
        this.#startIdle(f.b, heading);
        events.emit('flight:end', this.location);
      }
    } else {
      this.#updateIdle(dt);
    }

    this.object.position.copy(this._pos);
    this.#orient(k, bank);
    this.propeller.rotation.z += dt * (this.flight ? 60 : 30);
    this.#updateShadow();

    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = this.flight ? 0.03 : 0.18;
      this.object.localToWorld(this._tail.set(0, 0, -0.03));
      this.trail.spawn(this._tail, this.flight ? 1.2 : 0.7, this.flight ? 1.4 : 0.9);
    }
    this.trail.update(dt);
  }
}
