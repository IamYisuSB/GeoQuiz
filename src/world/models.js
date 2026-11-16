import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Todos los modelos se construyen con primitivas (sin archivos externos): low-poly, flatShading.
// Base en y = 0 y "arriba" = +Y; Bloom los orienta sobre la esfera.

// =====================================================================
// Detalles instanciados (vegetación, casas…): una geometría con colores de vértice por tipo.
// Unidades: mundo (radio del planeta = 1). Un árbol mide ≈ 0.011.
// =====================================================================

function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg);
const ico = (r) => new THREE.IcosahedronGeometry(r, 0);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);

function palmGeometry() {
  const parts = [paint(cyl(0.0008, 0.0011, 0.011, 5).rotateZ(0.12).translate(0.0006, 0.0055, 0), '#b08a5a')];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(paint(box(0.007, 0.0006, 0.0018).translate(0.0035, 0, 0).rotateZ(-0.4).rotateY(a).translate(0.0012, 0.011, 0), '#5cc06b'));
  }
  return mergeGeometries(parts);
}

const BUILDERS = {
  tree: () => mergeGeometries([
    paint(cyl(0.0011, 0.0014, 0.005, 5).translate(0, 0.0025, 0), '#a0724a'),
    paint(ico(0.0045).translate(0, 0.0072, 0), '#6fbf5a'),
  ]),
  pine: () => mergeGeometries([
    paint(cyl(0.0008, 0.001, 0.003, 5).translate(0, 0.0015, 0), '#8a5f3c'),
    paint(cone(0.0042, 0.007).translate(0, 0.0055, 0), '#3f9a5c'),
    paint(cone(0.003, 0.005).translate(0, 0.0088, 0), '#4aa866'),
  ]),
  palm: palmGeometry,
  cactus: () => mergeGeometries([
    paint(cyl(0.0014, 0.0016, 0.009).translate(0, 0.0045, 0), '#6aa84f'),
    paint(cyl(0.0009, 0.0009, 0.004).translate(0.0028, 0.0058, 0), '#6aa84f'),
    paint(box(0.0024, 0.0012, 0.0012).translate(0.0016, 0.0036, 0), '#6aa84f'),
    paint(cyl(0.0008, 0.0008, 0.003).translate(-0.0026, 0.0048, 0), '#77b55a'),
    paint(box(0.0022, 0.0011, 0.0011).translate(-0.0015, 0.0033, 0), '#77b55a'),
  ]),
  rock: () => paint(new THREE.DodecahedronGeometry(0.0028, 0).scale(1, 0.6, 1).translate(0, 0.001, 0), '#b8ada0'),
  bush: () => paint(ico(0.003).scale(1, 0.7, 1).translate(0, 0.0015, 0), '#8fcf6a'),
  house: () => mergeGeometries([
    paint(box(0.005, 0.004, 0.005).translate(0, 0.002, 0), '#fff3dc'),
    paint(cone(0.0042, 0.003, 4).rotateY(Math.PI / 4).translate(0, 0.0055, 0), '#e76f51'),
    paint(box(0.0014, 0.0022, 0.0004).translate(0, 0.0011, 0.0025), '#9c6644'),
  ]),
  peak: () => mergeGeometries([
    paint(cone(0.007, 0.011, 5).translate(0, 0.0055, 0), '#a99a8a'),
    paint(cone(0.0029, 0.0046, 5).translate(0, 0.0088, 0), '#ffffff'),
  ]),
  iceberg: () => mergeGeometries([
    paint(cone(0.0045, 0.007, 4).translate(0, 0.0035, 0), '#e6f4ff'),
    paint(ico(0.003).translate(0.003, 0.001, 0.001), '#cfe8fa'),
  ]),
  acacia: () => mergeGeometries([
    paint(cyl(0.0007, 0.001, 0.006, 5).translate(0, 0.003, 0), '#8a6a45'),
    paint(cyl(0.005, 0.0042, 0.0015, 7).translate(0, 0.0066, 0), '#9bbf4f'),
  ]),
};

const geometryCache = new Map();
export function propGeometry(type) {
  if (!geometryCache.has(type)) geometryCache.set(type, BUILDERS[type]());
  return geometryCache.get(type);
}

export const propMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });

// =====================================================================
// Decoración: monumentos y animales (uno por postal). Unidades de modelo ≈ 1 = 1/80 del radio.
// =====================================================================

const matCache = new Map();
function mat(color, opacity = 1) {
  const key = `${color}|${opacity}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, transparent: opacity < 1, opacity }));
  }
  return matCache.get(key);
}

/** Pequeño ayudante: g.add(m(geometría, color, x, y, z)). */
function m(geo, color, x = 0, y = 0, z = 0, opacity = 1) {
  const mesh = new THREE.Mesh(geo, mat(color, opacity));
  mesh.position.set(x, y, z);
  return mesh;
}
const sph = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz);
const group = (...children) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};
const eyes = (y, z, spread = 0.13, r = 0.05) => [m(sph(r), '#2d2a32', -spread, y, z), m(sph(r), '#2d2a32', spread, y, z)];

// ---------- Monumentos ----------
const eiffel = () => group(
  m(cyl(0.6, 1.4, 1.3, 4).rotateY(Math.PI / 4), '#8a6f5a', 0, 0.65, 0),
  m(box(1.3, 0.12, 1.3), '#7a604c', 0, 1.36, 0),
  m(cyl(0.22, 0.55, 1.6, 4).rotateY(Math.PI / 4), '#8a6f5a', 0, 2.2, 0),
  m(box(0.6, 0.1, 0.6), '#7a604c', 0, 3.02, 0),
  m(cyl(0.05, 0.22, 1.5, 4).rotateY(Math.PI / 4), '#8a6f5a', 0, 3.8, 0),
  m(cone(0.05, 0.4, 4), '#ffd166', 0, 4.75, 0)
);

const pyramids = () => group(
  m(cone(1.4, 1.5, 4), '#e8c27a', 0, 0.75, 0),
  m(cone(1.0, 1.05, 4), '#ddb46c', 1.7, 0.52, 0.9),
  m(cone(0.6, 0.65, 4), '#e8c27a', -1.4, 0.32, 1.0)
);

const coliseo = () => {
  const wall = new THREE.CylinderGeometry(1.4, 1.4, 0.8, 18, 1, true);
  const top = new THREE.CylinderGeometry(1.4, 1.4, 0.45, 18, 1, true, 0, Math.PI * 1.3);
  const g = group(
    m(wall, '#d9b38c', 0, 0.4, 0),
    m(top, '#cfa57c', 0, 1.02, 0),
    m(new THREE.CylinderGeometry(1.0, 1.0, 0.55, 18, 1, true), '#c99d74', 0, 0.28, 0),
    m(cyl(1.0, 1.0, 0.05, 18), '#f0dca8', 0, 0.05, 0)
  );
  // Las paredes abiertas deben verse por dentro y por fuera.
  g.traverse((o) => {
    if (!o.material) return;
    o.material = o.material.clone();
    o.material.side = THREE.DoubleSide;
  });
  return g;
};

const libertad = () => group(
  m(box(1.0, 1.0, 1.0), '#c9b9a0', 0, 0.5, 0),
  m(cyl(0.22, 0.34, 1.4), '#6fbfa5', 0, 1.7, 0),
  m(sph(0.2), '#6fbfa5', 0, 2.55, 0),
  m(cone(0.18, 0.18, 7), '#6fbfa5', 0, 2.75, 0),
  m(cyl(0.05, 0.06, 0.7).rotateZ(-0.35), '#6fbfa5', 0.3, 2.65, 0),
  m(cone(0.1, 0.25, 6), '#ffd166', 0.44, 3.1, 0)
);

const tajmahal = () => {
  const g = group(
    m(box(2.6, 0.2, 2.6), '#efe6d8', 0, 0.1, 0),
    m(box(1.3, 0.9, 1.3), '#fbf7f0', 0, 0.65, 0),
    m(sph(0.55, 1, 1.15, 1), '#f7f2ea', 0, 1.35, 0),
    m(cone(0.08, 0.35, 6), '#e9c46a', 0, 2.1, 0)
  );
  for (const [x, z] of [[1.1, 1.1], [-1.1, 1.1], [1.1, -1.1], [-1.1, -1.1]]) {
    g.add(m(cyl(0.08, 0.1, 1.5), '#fbf7f0', x, 0.95, z), m(sph(0.12), '#f7f2ea', x, 1.75, z));
  }
  return g;
};

const bigben = () => group(
  m(box(0.6, 2.6, 0.6), '#d8b56d', 0, 1.3, 0),
  m(cyl(0.22, 0.22, 0.64, 12).rotateX(Math.PI / 2), '#fff8e6', 0, 2.2, 0),
  m(cyl(0.22, 0.22, 0.64, 12).rotateZ(Math.PI / 2), '#fff8e6', 0, 2.2, 0),
  m(cone(0.45, 0.9, 4).rotateY(Math.PI / 4), '#5b6b7a', 0, 3.05, 0),
  m(box(1.6, 0.8, 0.7), '#d8b56d', 1.0, 0.4, 0)
);

const chichenitza = () => {
  const g = group();
  [2, 1.6, 1.2, 0.8].forEach((s, i) => g.add(m(box(s, 0.35, s), i % 2 ? '#cdb88c' : '#d8c49a', 0, 0.175 + i * 0.35, 0)));
  g.add(m(box(0.5, 0.4, 0.5), '#c9a97a', 0, 1.6, 0), m(box(0.35, 0.05, 1.05), '#bba277', 0, 0.75, 0.55).rotateX(-0.75));
  return g;
};

const partenon = () => {
  const g = group(
    m(box(2.4, 0.2, 1.4), '#e9e1cc', 0, 0.1, 0),
    m(box(2.4, 0.14, 1.4), '#f1ead8', 0, 1.17, 0),
    m(cyl(0.72, 0.72, 2.4, 3).rotateZ(Math.PI / 2).scale(1, 0.45, 1), '#f1ead8', 0, 1.4, 0)
  );
  for (let i = 0; i < 6; i++) {
    const x = -1.0 + i * 0.4;
    g.add(m(cyl(0.08, 0.08, 0.9), '#fbf7ec', x, 0.65, 0.55), m(cyl(0.08, 0.08, 0.9), '#fbf7ec', x, 0.65, -0.55));
  }
  return g;
};

const moais = () => {
  const g = group(m(box(2.1, 0.2, 0.6), '#9a9187', 0, 0.1, 0));
  for (const x of [-0.65, 0, 0.65]) {
    g.add(
      m(box(0.38, 1.0, 0.32), '#8c8278', x, 0.7, 0),
      m(box(0.42, 0.1, 0.14), '#7d746b', x, 0.95, 0.17),
      m(box(0.09, 0.3, 0.12), '#7d746b', x, 0.75, 0.19),
      m(cyl(0.16, 0.16, 0.15, 8), '#9c5a45', x, 1.28, 0)
    );
  }
  return g;
};

const torii = () => group(
  m(cone(0.9, 1.1, 7), '#8aa1c4', 0, 0.55, -1.3),
  m(cone(0.33, 0.4, 7), '#ffffff', 0, 0.9, -1.3),
  m(cyl(0.1, 0.12, 1.6), '#e5533d', -0.6, 0.8, 0),
  m(cyl(0.1, 0.12, 1.6), '#e5533d', 0.6, 0.8, 0),
  m(box(1.8, 0.14, 0.22), '#2d2a32', 0, 1.68, 0),
  m(box(1.4, 0.1, 0.14), '#e5533d', 0, 1.38, 0)
);

const cristo = () => group(
  m(cone(1.3, 1.9, 7), '#7fbf6a', 0, 0.95, 0),
  m(cyl(0.08, 0.13, 0.7), '#ffffff', 0, 2.2, 0),
  m(box(0.9, 0.09, 0.09), '#ffffff', 0, 2.42, 0),
  m(sph(0.09), '#ffffff', 0, 2.63, 0)
);

const basilio = () => {
  const g = group(
    m(box(1.6, 0.6, 1.2), '#d8574a', 0, 0.3, 0),
    m(cyl(0.25, 0.3, 1.4), '#e8d0a0', 0, 1.2, 0),
    m(cone(0.3, 0.7, 8), '#4caf7a', 0, 2.25, 0)
  );
  const colors = ['#4f7fd6', '#4caf7a', '#f2c14e', '#e5533d'];
  [[0.55, 0.4], [-0.55, 0.4], [0.55, -0.4], [-0.55, -0.4]].forEach(([x, z], i) => {
    g.add(
      m(cyl(0.15, 0.15, 0.5), '#e8d0a0', x, 0.85, z),
      m(sph(0.22, 1, 1.2, 1), colors[i], x, 1.3, z),
      m(cone(0.07, 0.25, 6), '#f2c14e', x, 1.65, z)
    );
  });
  return g;
};

const machupicchu = () => group(
  m(cone(0.9, 2.2, 6), '#6fae5a', 0, 1.1, -0.9),
  m(cyl(1.3, 1.35, 0.2, 9), '#9fd07a', 0, 0.1, 0),
  m(cyl(1.05, 1.1, 0.2, 9), '#93c86e', 0, 0.3, 0),
  m(cyl(0.8, 0.85, 0.2, 9), '#9fd07a', 0, 0.5, 0),
  m(box(0.25, 0.2, 0.25), '#a9a39a', -0.35, 0.7, 0.25),
  m(box(0.25, 0.2, 0.25), '#a9a39a', 0.3, 0.7, 0.3),
  m(box(0.25, 0.2, 0.25), '#a9a39a', 0, 0.7, -0.2)
);

const brandenburgo = () => {
  const g = group(m(box(2.0, 0.15, 0.5), '#d9c591', 0, 0.075, 0), m(box(2.1, 0.3, 0.55), '#e6d3a3', 0, 1.3, 0), m(box(0.4, 0.25, 0.25), '#6b9e7f', 0, 1.57, 0));
  for (let i = 0; i < 6; i++) g.add(m(cyl(0.07, 0.07, 1.0), '#efe0b5', -0.85 + i * 0.34, 0.65, 0));
  return g;
};

const pagoda = (roof) => () => {
  const g = group();
  let y = 0;
  for (let i = 0; i < 3; i++) {
    const s = 1.0 - i * 0.25;
    g.add(m(box(s, 0.45, s), '#f3e3c3', 0, y + 0.225, 0), m(box(s + 0.55, 0.1, s + 0.55), roof, 0, y + 0.5, 0));
    y += 0.55;
  }
  g.add(m(cone(0.12, 0.5, 6), '#f2c14e', 0, y + 0.25, 0));
  return g;
};

const obelisco = () => group(
  m(box(0.8, 0.1, 0.8), '#cfc6b8', 0, 0.05, 0),
  m(cyl(0.12, 0.22, 3, 4).rotateY(Math.PI / 4), '#f4f1ea', 0, 1.6, 0),
  m(cone(0.17, 0.3, 4).rotateY(Math.PI / 4), '#f4f1ea', 0, 3.25, 0)
);

const cabana = () => group(
  m(box(0.9, 0.6, 0.7), '#c9473b', 0, 0.3, 0),
  m(cyl(0.5, 0.5, 1.0, 3).rotateZ(Math.PI / 2).scale(1, 0.6, 1.1), '#4a3b35', 0, 0.75, 0),
  m(box(0.18, 0.3, 0.02), '#fff3dc', 0, 0.15, 0.36),
  m(cone(0.35, 0.9, 6), '#3f9a5c', 0.9, 0.55, -0.2),
  m(cone(0.28, 0.7, 6), '#4aa866', -0.85, 0.45, -0.3)
);

const geiser = () => {
  const column = m(cyl(0.1, 0.2, 1.6, 7), '#bfe6ff', 0, 1.2, 0, 0.75);
  const g = group(m(cone(0.75, 0.4, 7), '#b8b3a8', 0, 0.2, 0), m(cyl(0.35, 0.35, 0.05, 10), '#7cc8ea', 0, 0.41, 0), column);
  g.userData.anim = { type: 'geyser', target: column };
  return g;
};

const capadocia = () => {
  const balloon = group(
    m(sph(0.55, 1, 1.1, 1), '#ff7b6b', 0, 0, 0),
    m(new THREE.TorusGeometry(0.5, 0.06, 4, 12).rotateX(Math.PI / 2), '#ffd166', 0, -0.1, 0),
    m(box(0.25, 0.2, 0.25), '#9c6644', 0, -0.85, 0),
    m(cyl(0.015, 0.015, 0.4), '#6b4f3a', 0.12, -0.6, 0),
    m(cyl(0.015, 0.015, 0.4), '#6b4f3a', -0.12, -0.6, 0)
  );
  balloon.position.y = 2.2;
  const g = group(
    m(cone(0.3, 1.0, 6), '#e6c79c', -0.7, 0.5, 0),
    m(sph(0.18, 1, 0.6, 1), '#9c6644', -0.7, 1.02, 0),
    m(cone(0.25, 0.75, 6), '#e6c79c', 0.6, 0.37, 0.4),
    m(sph(0.15, 1, 0.6, 1), '#9c6644', 0.6, 0.77, 0.4),
    balloon
  );
  g.userData.anim = { type: 'float', target: balloon };
  return g;
};

const totem = () => {
  const g = group();
  ['#e5533d', '#3fa796', '#f2c14e', '#4f7fd6'].forEach((c, i) => {
    g.add(m(box(0.5, 0.5, 0.5), c, 0, 0.25 + i * 0.5, 0), ...eyes(0.32 + i * 0.5, 0.26, 0.12, 0.05));
  });
  g.add(m(box(1.6, 0.12, 0.3), '#f2c14e', 0, 1.9, 0), m(cone(0.12, 0.3, 4).rotateX(Math.PI / 2), '#f2c14e', 0, 1.6, 0.35));
  return g;
};

const isla = () => {
  const palm = new THREE.Mesh(propGeometry('palm'), propMaterial);
  palm.scale.setScalar(140);
  palm.position.set(-0.2, 0.15, 0);
  return group(
    m(cyl(1.0, 1.15, 0.15, 10), '#f5df9e', 0, 0.075, 0),
    palm,
    m(box(0.18, 0.04, 0.8).rotateX(-1.2), '#ff7b6b', 0.55, 0.45, 0.2),
    m(sph(0.15), '#e5533d', 0.3, 0.2, -0.45)
  );
};

// ---------- Animales (todos dan saltitos) ----------
const hop = (inner) => {
  const g = group(inner);
  g.userData.anim = { type: 'hop', target: inner };
  return g;
};

const panda = () => hop(group(
  m(sph(0.55, 1, 0.9, 1), '#ffffff', 0, 0.55, 0),
  m(sph(0.42), '#ffffff', 0, 1.2, 0.1),
  m(sph(0.14), '#2d2a32', -0.3, 1.55, 0.05),
  m(sph(0.14), '#2d2a32', 0.3, 1.55, 0.05),
  m(sph(0.12, 1, 1, 0.5), '#2d2a32', -0.15, 1.25, 0.5),
  m(sph(0.12, 1, 1, 0.5), '#2d2a32', 0.15, 1.25, 0.5),
  m(sph(0.05), '#2d2a32', 0, 1.12, 0.52),
  m(sph(0.2), '#2d2a32', -0.45, 0.7, 0.25),
  m(sph(0.2), '#2d2a32', 0.45, 0.7, 0.25),
  m(sph(0.2), '#2d2a32', -0.3, 0.15, 0.2),
  m(sph(0.2), '#2d2a32', 0.3, 0.15, 0.2),
  m(cyl(0.04, 0.04, 0.9).rotateZ(0.5), '#7fbf6a', 0.6, 0.8, 0.35)
));

const pinguino = () => hop(group(
  m(sph(0.5, 1, 1.4, 1), '#2d2a32', 0, 0.7, 0),
  m(sph(0.4, 1, 1.3, 1), '#ffffff', 0, 0.65, 0.18),
  m(sph(0.35), '#2d2a32', 0, 1.4, 0),
  m(sph(0.24), '#ffffff', 0, 1.38, 0.16),
  m(cone(0.08, 0.25).rotateX(Math.PI / 2), '#f4a259', 0, 1.33, 0.45),
  ...eyes(1.46, 0.39, 0.1, 0.04),
  m(sph(0.09), '#f2c14e', -0.22, 1.22, 0.16),
  m(sph(0.09), '#f2c14e', 0.22, 1.22, 0.16),
  m(box(0.18, 0.05, 0.25), '#f4a259', -0.15, 0.03, 0.15),
  m(box(0.18, 0.05, 0.25), '#f4a259', 0.15, 0.03, 0.15)
));

const quadruped = (body, { head = body, extra = [] } = {}) => group(
  m(sph(0.55, 1, 0.85, 1.45), body, 0, 0.75, 0),
  m(sph(0.36), head, 0, 1.0, 0.85),
  m(sph(0.1), head, -0.2, 1.3, 0.78),
  m(sph(0.1), head, 0.2, 1.3, 0.78),
  m(sph(0.16), head, 0, 0.9, 1.15),
  m(sph(0.06), '#2d2a32', 0, 0.95, 1.3),
  ...eyes(1.08, 1.18, 0.14, 0.045),
  ...[[-0.3, 0.5], [0.3, 0.5], [-0.3, -0.5], [0.3, -0.5]].map(([x, z]) => m(cyl(0.15, 0.15, 0.5), body, x, 0.25, z)),
  ...extra
);

const osopolar = () => hop(quadruped('#f7f7f2'));

const leon = () => hop(quadruped('#e9a64a', {
  extra: [
    m(new THREE.TorusGeometry(0.36, 0.16, 6, 10), '#9c5a2e', 0, 1.0, 0.8),
    m(cyl(0.04, 0.04, 0.7).rotateX(-0.8), '#e9a64a', 0, 0.85, -0.95),
    m(sph(0.1), '#9c5a2e', 0, 1.1, -1.2),
  ],
}));

const tigre = () => hop(quadruped('#f28a30', {
  extra: [-0.35, 0, 0.35].map((z) => m(box(1.14, 0.9, 0.08), '#2d2a32', 0, 0.78, z)).concat([m(sph(0.17), '#ffffff', 0, 0.88, 1.15)]),
}));

const canguro = () => hop(group(
  m(sph(0.45, 1, 1.3, 1), '#c98b55', 0, 0.75, 0),
  m(sph(0.3, 1, 1.1, 1), '#e6c29a', 0, 0.7, 0.22),
  m(sph(0.28), '#c98b55', 0, 1.45, 0.15),
  m(cone(0.08, 0.35, 5), '#c98b55', -0.12, 1.78, 0.1),
  m(cone(0.08, 0.35, 5), '#c98b55', 0.12, 1.78, 0.1),
  m(sph(0.14), '#c98b55', 0, 1.4, 0.38),
  m(sph(0.04), '#2d2a32', 0, 1.42, 0.52),
  ...eyes(1.52, 0.41, 0.1, 0.04),
  m(box(0.15, 0.1, 0.55), '#b07a48', -0.18, 0.05, 0.2),
  m(box(0.15, 0.1, 0.55), '#b07a48', 0.18, 0.05, 0.2),
  m(cyl(0.06, 0.14, 0.9).rotateX(-1.1), '#c98b55', 0, 0.35, -0.5)
));

const lemur = () => {
  const g = group(
    m(sph(0.4, 1, 1.2, 1), '#9aa0a6', 0, 0.6, 0),
    m(sph(0.3), '#9aa0a6', 0, 1.2, 0.1),
    m(sph(0.2), '#ffffff', 0, 1.15, 0.25),
    m(sph(0.07), '#f4a259', -0.1, 1.25, 0.37),
    m(sph(0.07), '#f4a259', 0.1, 1.25, 0.37),
    m(sph(0.1), '#2d2a32', -0.22, 1.45, 0.05),
    m(sph(0.1), '#2d2a32', 0.22, 1.45, 0.05)
  );
  for (let i = 0; i < 7; i++) g.add(m(cyl(0.08, 0.08, 0.18), i % 2 ? '#2d2a32' : '#ffffff', 0, 0.35 + i * 0.18, -0.45 - Math.sin(i / 3) * 0.15));
  return hop(g);
};

const kiwi = () => hop(group(
  m(sph(0.5, 1, 0.85, 1.15), '#8a6440', 0, 0.55, 0),
  m(sph(0.2), '#8a6440', 0, 0.78, 0.5),
  m(cyl(0.025, 0.04, 0.6).rotateX(Math.PI / 2 + 0.45), '#e9d8b4', 0, 0.65, 0.85),
  ...eyes(0.84, 0.65, 0.09, 0.035),
  m(cyl(0.04, 0.04, 0.3), '#e9c46a', -0.15, 0.12, 0),
  m(cyl(0.04, 0.04, 0.3), '#e9c46a', 0.15, 0.12, 0)
));

const perezoso = () => {
  const sloth = group(
    m(sph(0.33, 1, 1.3, 1), '#a38464', 0, 0, 0),
    m(sph(0.22), '#e9d8b4', 0, 0.4, 0.15),
    m(sph(0.07, 1.4, 1, 1), '#5c4632', -0.08, 0.43, 0.33),
    m(sph(0.07, 1.4, 1, 1), '#5c4632', 0.08, 0.43, 0.33),
    m(sph(0.03), '#2d2a32', 0, 0.35, 0.37)
  );
  sloth.position.set(0, 1.2, 0.32);
  const g = group(m(cyl(0.15, 0.18, 2.4), '#8a5f3c', 0, 1.2, 0), m(ico(0.75), '#5cc06b', 0, 2.65, 0), sloth);
  g.userData.anim = { type: 'sway', target: sloth };
  return g;
};

const tucan = () => hop(group(
  m(cyl(0.2, 0.25, 0.5), '#8a5f3c', 0, 0.25, 0),
  m(sph(0.3, 1, 1.3, 1), '#2d2a32', 0, 0.9, 0),
  m(sph(0.2), '#ffd166', 0, 0.95, 0.2),
  m(cone(0.13, 0.55).rotateX(Math.PI / 2), '#f4a259', 0, 1.15, 0.45),
  m(sph(0.06), '#4f9dd6', -0.12, 1.22, 0.18),
  m(sph(0.06), '#4f9dd6', 0.12, 1.22, 0.18)
));

/**
 * Decoración por postal. `at`: coordenadas reales [lat, lon] (o null = centro del país donde aterrizaste,
 * para misiones de continente). `size`: escala en unidades de mundo.
 */
const L = 0.012; // monumentos
const A = 0.016; // animales
export const DECOR = {
  eiffel: { at: [48.86, 2.29], size: L, build: eiffel },
  canguro: { at: [-25, 134], size: A, build: canguro },
  piramides: { at: [29.98, 31.13], size: L, build: pyramids },
  panda: { at: [30.6, 103.9], size: A, build: panda },
  brasil: { at: [-22.95, -43.21], size: L, build: cristo },
  sabana: { at: null, size: A, build: leon },
  coliseo: { at: [41.89, 12.49], size: L, build: coliseo },
  pinguino: { at: [-75, 10], size: A, build: pinguino },
  libertad: { at: [40.69, -74.04], size: L, build: libertad },
  rusia: { at: [55.75, 37.62], size: L, build: basilio },
  amazonas: { at: null, size: A, build: tucan },
  norteamerica: { at: null, size: L, build: totem },
  oceania: { at: null, size: L, build: isla },
  tajmahal: { at: [27.17, 78.04], size: L, build: tajmahal },
  machupicchu: { at: [-13.16, -72.55], size: L, build: machupicchu },
  tokio: { at: [35.68, 139.69], size: L, build: torii },
  osopolar: { at: [58.77, -94.17], size: A, build: osopolar },
  buenosaires: { at: [-34.6, -58.38], size: L, build: obelisco },
  chichenitza: { at: [20.68, -88.57], size: L, build: chichenitza },
  bigben: { at: [51.5, -0.12], size: L, build: bigben },
  partenon: { at: [37.97, 23.73], size: L, build: partenon },
  berlin: { at: [52.52, 13.4], size: L, build: brandenburgo },
  asia: { at: null, size: L, build: pagoda('#e5533d') },
  lemur: { at: [-19, 46.8], size: A, build: lemur },
  kiwi: { at: [-38.5, 176], size: A, build: kiwi },
  moais: { at: [-27.06, -70.82], size: L, build: moais },
  fiordos: { at: [61.5, 6.5], size: L, build: cabana },
  seul: { at: [37.57, 126.98], size: L, build: pagoda('#3fa796') },
  islandia: { at: [64.3, -20.3], size: L, build: geiser },
  perezoso: { at: [10.0, -84.0], size: A, build: perezoso },
  capadocia: { at: [38.64, 34.83], size: L, build: capadocia },
  tigre: { at: [22.5, 80], size: A, build: tigre },
};
