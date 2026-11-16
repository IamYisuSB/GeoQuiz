import * as THREE from 'three';
import { buildCountries, COLORS } from './countries.js';

const LIFT_HOVER = 0.012;
const LIFT_SELECTED = 0.026;

function createOcean(uniforms) {
  const material = new THREE.MeshStandardMaterial({ color: '#7fd0f0', emissive: '#2a8fc0', emissiveIntensity: 0.25, flatShading: true, roughness: 0.5, metalness: 0.05 });
  // Olas suaves: desplazamos los vértices en la GPU. Con flatShading las facetas brillan al moverse.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float w = sin(position.x * 17.0 + uTime * 1.1) * cos(position.y * 15.0 + uTime * 0.8)
              + sin(position.z * 19.0 - uTime * 1.3) * 0.6;
      transformed += normal * w * 0.0022;`
    );
  };
  return new THREE.Mesh(new THREE.IcosahedronGeometry(1, 24), material);
}

function createAtmosphere() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color('#bfe8ff') } },
    vertexShader: `varying vec3 vNormal;
      void main() { vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; varying vec3 vNormal;
      void main() { float i = pow(max(0.0, 0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.0); gl_FragColor = vec4(uColor, i * 1.4); }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1.18, 64, 32), material);
}

export class Globe {
  constructor(geojson) {
    this.group = new THREE.Group();
    this.uniforms = { uTime: { value: 0 } };
    this.group.add(createOcean(this.uniforms), createAtmosphere());

    this.countries = buildCountries(geojson);
    this.byIso = new Map(this.countries.map((c) => [c.iso, c]));
    for (const c of this.countries) this.group.add(c.mesh);

    this.hovered = null;
    this.selected = null;
    this.hinted = new Set(); // países que parpadean como pista final
    this.palette = null; // (country) => Color | null: colores propios de un modo (Quiz, Estudio)
    this.marks = new Map(); // country → Color: marcas temporales (acierto, fallo, país preguntado)
  }

  /** Color base de un país según la paleta activa. */
  baseOf(c) {
    return this.palette ? (this.palette(c) ?? c.greyColor) : c.baseColor;
  }

  setPalette(fn) {
    this.palette = fn;
    this.refresh();
  }

  setMarks(entries = []) {
    this.marks = new Map(entries.map(([c, color]) => [c, new THREE.Color(color)]));
    this.refresh();
  }

  /** Muestra u oculta los detalles de Mundo Vivo (árboles, monumentos…). */
  setDecorVisible(visible) {
    for (const c of this.countries) if (c.decorRoot) c.decorRoot.visible = visible;
  }

  setHinted(countries = []) {
    this.hinted = new Set(countries);
    if (!countries.length) this.refresh();
  }

  setHovered(country) {
    if (this.hovered === country) return;
    this.hovered = country;
    this.refresh();
  }

  setSelected(country) {
    this.selected = country;
    this.refresh();
  }

  /** Recalcula color y altura objetivo de cada país (hover, selección, color base). */
  refresh() {
    for (const c of this.countries) {
      const base = this.baseOf(c);
      if (this.marks.has(c)) {
        c.liftTarget = LIFT_SELECTED;
        c.colorTarget.copy(this.marks.get(c));
      } else if (c === this.selected) {
        c.liftTarget = LIFT_SELECTED;
        c.colorTarget.copy(COLORS.selected);
      } else if (c === this.hovered) {
        c.liftTarget = LIFT_HOVER;
        c.colorTarget.copy(base).offsetHSL(0, 0.05, 0.07);
      } else {
        c.liftTarget = 0;
        c.colorTarget.copy(base);
      }
    }
  }

  update(dt, time) {
    this.uniforms.uTime.value = time;
    const k = Math.min(1, dt * 12);
    const pulse = (Math.sin(time * 5) + 1) / 2;
    for (const c of this.hinted) {
      if (c === this.selected || this.marks.has(c)) continue;
      c.colorTarget.copy(this.baseOf(c)).lerp(COLORS.hint, 0.35 + pulse * 0.65);
      c.liftTarget = LIFT_HOVER * pulse;
    }
    for (const c of this.countries) {
      c.lift += (c.liftTarget - c.lift) * k;
      c.mesh.scale.setScalar(1 + c.lift + (c.bounce || 0)); // bounce: rebote al florecer (Bloom)
      c.topMaterial.color.lerp(c.colorTarget, k);
    }
  }
}
