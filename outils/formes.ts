import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
type Espece = 'caille' | 'merle' | 'chouette' | 'emeu';

type Peinture = string | ((x: number, y: number, z: number) => string);
type Triplet = [number, number, number];

/** Une forme peinte sommet par sommet, prête à être fusionnée. */
function piece(g: THREE.BufferGeometry, peinture: Peinture, pos: Triplet = [0, 0, 0], ech: Triplet | number = 1, rot: Triplet = [0, 0, 0]) {
  const p = g.getAttribute('position');
  const couleurs = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(typeof peinture === 'string' ? peinture : peinture(p.getX(i), p.getY(i), p.getZ(i)));
    c.toArray(couleurs, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3));
  g.deleteAttribute('uv');
  const e = typeof ech === 'number' ? new THREE.Vector3(ech, ech, ech) : new THREE.Vector3(...ech);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), e));
  return g;
}
const boule = (n = 20) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7));
const cone = (n = 10) => new THREE.ConeGeometry(1, 2, n);

interface Duvet {
  corps: Peinture;
  tete: Peinture;
  aile: string;
  bec: string;
  becLong: number;
  teteY: number;
  teteR: number;
  oeil: number;
}

// Rayures nettes : la peinture suit des bandes longitudinales, comme chez les vrais poussins.
const raies = (clair: string, sombre: string, n: number) => (x: number, _y: number, z: number) =>
  Math.cos(Math.atan2(x, z) * n) < -0.25 ? sombre : clair;

const DUVETS: Record<Espece, Duvet> = {
  caille: { corps: (x, y, z) => (z > 0.35 ? '#F3DFA9' : raies('#D9A95B', '#5E3B22', 6)(x, y, z)), tete: (x, y, z) => (y > 0.35 && Math.abs(Math.abs(x) - 0.38) < 0.17 ? '#5E3B22' : '#F0CC80'), aile: '#8A5A32', bec: '#C98B5B', becLong: 0.11, teteY: 0.62, teteR: 0.4, oeil: 0.062 },
  merle: { corps: (_x, y, z) => (z > 0.5 && y > -0.2 ? '#8A6A56' : '#3D3337'), tete: '#4A3D3F', aile: '#2B2529', bec: '#F2A02C', becLong: 0.19, teteY: 0.62, teteR: 0.39, oeil: 0.066 },
  chouette: { corps: (x, y, z) => (z > 0.3 && Math.sin(x * 14) * Math.sin(y * 14) > 0.45 ? '#CDB593' : '#F3EADB'), tete: '#D9BD93', aile: '#C7A677', bec: '#D9A08A', becLong: 0.1, teteY: 0.6, teteR: 0.48, oeil: 0.088 },
  emeu: { corps: raies('#EBD9B4', '#3E2C22', 6), tete: (x, y) => (y > 0.1 && Math.cos(x * 13) < -0.1 ? '#3E2C22' : '#DDC79D'), aile: '#6B4E38', bec: '#4B4038', becLong: 0.17, teteY: 0.86, teteR: 0.32, oeil: 0.058 },
};

/** Oisillon tourné vers +z, assis dans une coquille dont le centre est l'origine. */
export function oisillon(e: Espece, n: number): THREE.BufferGeometry {
  const d = DUVETS[e];
  const petit = Math.min(12, Math.round(n * 0.7));
  const { teteY: ty, teteR: tr } = d;
  const parts = [
    piece(boule(n), d.corps, [0, 0.02, 0], [0.6, 0.58, 0.58]),
    piece(boule(n), d.tete, [0, ty, 0.05], tr),
    piece(cone(), d.bec, [0, ty - tr * 0.12, 0.05 + tr + d.becLong * 0.55], [0.085, d.becLong, 0.075], [Math.PI / 2, 0, 0]),
  ];
  if (e === 'emeu') parts.push(piece(boule(n), raies('#DDC79D', '#3E2C22', 3), [0, 0.52, 0], [0.24, 0.36, 0.24]));
  const ecart = e === 'chouette' ? 0.4 : 0.52;
  for (const s of [-1, 1]) {
    parts.push(piece(boule(petit), d.aile, [s * 0.57, 0.12, -0.02], [0.13, 0.34, 0.3], [0, 0, s * 0.32]));
    if (e === 'chouette') parts.push(piece(boule(n), '#FFFBF2', [s * 0.17, ty + 0.03, 0.05 + tr * 0.72], [0.23, 0.29, 0.16], [0, s * 0.3, -s * 0.2]));
    const ox = s * tr * ecart;
    const oz = 0.05 + (e === 'chouette' ? tr * 0.98 : tr * 0.84);
    const oy = ty + tr * 0.14;
    parts.push(piece(boule(petit), '#17131A', [ox, oy, oz], [d.oeil, d.oeil * 1.1, d.oeil * 0.75]));
    parts.push(piece(boule(5), '#FFFFFF', [ox + d.oeil * 0.3, oy + d.oeil * 0.42, oz + d.oeil * 0.6], d.oeil * 0.3));
  }
  if (e !== 'chouette') {
    const teinte = e === 'merle' ? '#7C6660' : e === 'caille' ? '#E5BC6C' : '#6B4E38';
    for (const [x, a] of [[-0.06, 0.45], [0, 0], [0.06, -0.45]])
      parts.push(piece(cone(6), teinte, [x, ty + tr + 0.04, 0], [0.025, 0.085, 0.025], [-0.25, 0, a]));
  }
  return mergeGeometries(parts);
}

const alea = (graine: number) => () => {
  graine = (graine * 16807) % 2147483647;
  return graine / 2147483647;
};

/** Nid de brindilles, posé sur y = 0. */
export function nid(rayon: number, brindilles: number, graine = 7): THREE.BufferGeometry {
  const h = alea(graine);
  const tons = ['#8B6743', '#A67F52', '#6E4F35', '#BF9A66', '#7A5B3C'];
  const parts: THREE.BufferGeometry[] = [
    piece(new THREE.TorusGeometry(1, 0.2, 6, 28), '#6E4F35', [0, 0.13, 0], [rayon, rayon, rayon * 0.9], [Math.PI / 2, 0, 0]),
    piece(new THREE.CircleGeometry(rayon, 20), '#5A402B', [0, 0.05, 0], 1, [-Math.PI / 2, 0, 0]),
  ];
  for (let i = 0; i < brindilles; i++) {
    const a = h() * Math.PI * 2;
    const r = rayon * (0.86 + h() * 0.34);
    const y = 0.05 + h() * 0.34 - Math.abs(r / rayon - 1.02) * 0.6;
    // Couchée d'abord, puis orientée le long du bord avec un peu de désordre.
    const tige = new THREE.CylinderGeometry(0.018, 0.026, 0.55 + h() * 0.5, 5);
    tige.rotateX(Math.PI / 2 + (h() - 0.5) * 0.5).rotateY(a + Math.PI / 2 + (h() - 0.5) * 0.7);
    parts.push(piece(tige, tons[Math.floor(h() * 5)], [Math.sin(a) * r, Math.max(0.03, y), Math.cos(a) * r]));
  }
  return mergeGeometries(parts);
}

export function touffe(): THREE.BufferGeometry {
  const h = alea(31);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(piece(new THREE.ConeGeometry(0.035, 0.24 + h() * 0.18, 4), h() > 0.5 ? '#6FA052' : '#86B25F', [Math.sin(a) * 0.07, 0.13, Math.cos(a) * 0.07], 1, [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]));
  }
  return mergeGeometries(parts);
}

export function fleur(coeur: string, petale: string): THREE.BufferGeometry {
  const parts = [
    piece(new THREE.CylinderGeometry(0.012, 0.016, 0.24, 5), '#6FA052', [0, 0.12, 0]),
    piece(boule(8), coeur, [0, 0.26, 0], [0.035, 0.028, 0.035]),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(piece(boule(8), petale, [Math.sin(a) * 0.058, 0.25, Math.cos(a) * 0.058], [0.04, 0.014, 0.04]));
  }
  return mergeGeometries(parts);
}

export function sapin(): THREE.BufferGeometry {
  return mergeGeometries([
    piece(new THREE.CylinderGeometry(0.1, 0.14, 0.6, 7), '#6E4F35', [0, 0.3, 0]),
    piece(new THREE.ConeGeometry(0.72, 1.1, 9), '#2F6B4F', [0, 1.0, 0]),
    piece(new THREE.ConeGeometry(0.56, 1.0, 9), '#38785A', [0, 1.6, 0]),
    piece(new THREE.ConeGeometry(0.37, 0.85, 9), '#458867', [0, 2.15, 0]),
  ]);
}

export function feuillu(): THREE.BufferGeometry {
  return mergeGeometries([
    piece(new THREE.CylinderGeometry(0.09, 0.14, 1.1, 7), '#7A5B3C', [0, 0.55, 0]),
    piece(boule(12), '#5E9A55', [0, 1.55, 0], [0.72, 0.68, 0.72]),
    piece(boule(10), '#74AD60', [0.32, 1.92, 0.12], 0.44),
    piece(boule(10), '#528A4D', [-0.38, 1.35, 0.16], 0.42),
  ]);
}

/** Disque de prairie à bord rond, dessus en y = 0. */
export function ilot(rayon: number, profondeur: number): THREE.BufferGeometry {
  const b = Math.min(0.5, profondeur / 2);
  const pts = [
    [0, 0], [rayon * 0.35, 0], [rayon * 0.7, 0], [rayon - b, 0],
    [rayon - b * 0.62, -b * 0.08], [rayon - b * 0.29, -b * 0.29], [rayon - b * 0.08, -b * 0.62], [rayon, -b],
    [rayon * 0.985, -b * 1.02], [rayon * 0.95, -profondeur * 0.8], [rayon * 0.86, -profondeur], [0, -profondeur],
  ].reverse().map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 72);
  return piece(g, (x, y, z) => {
    if (y < -b - 0.001) return y < -profondeur * 0.7 ? '#7B5A43' : '#96704F';
    const d = Math.hypot(x, z) / rayon;
    return d > 0.98 ? '#86AD5E' : d > 0.6 ? '#9CC173' : '#A9C77F';
  });
}

/** Ombre douce au sol : dense au centre, transparente au bord. */
export function ombre(force: number): { forme: THREE.BufferGeometry; matiere: THREE.Material } {
  const forme = new THREE.RingGeometry(0, 1, 32, 6).rotateX(-Math.PI / 2);
  const p = forme.getAttribute('position');
  const c = new THREE.Color('#35482A');
  const v = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const d = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)));
    v.set([c.r, c.g, c.b, force * (1 - d * d) ** 1.5], i * 4);
  }
  forme.setAttribute('color', new THREE.BufferAttribute(v, 4));
  return { forme, matiere: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }) };
}
export { alea };
