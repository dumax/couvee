// Scènes 3D dont sont tirées les images du jeu. S'exécute dans un navigateur, voir dessiner.js.
import * as THREE from 'three';
import { HAUTEUR, NID, paroi, PINCE } from '../src/regles.js';
import { alea, feuillu, fleur, ilot, sapin, touffe } from './formes.ts';

// motif 0 : taches ; 1 : écailles
const DESSINS = [
  { fond: '#F1E3C2', tache: '#54382A', claire: '#B08A60', densite: 0.62, grain: 3.4 },
  { fond: '#68C5C0', tache: '#7A4B34', claire: '#4C9F9F', densite: 0.32, grain: 4.4 },
  { fond: '#A9BDD6', tache: '#3F4A66', claire: '#7C92B3', densite: 0.85, grain: 5.6 },
  { fond: '#D98A56', tache: '#A95F36', claire: '#E8A878', densite: 0.3, grain: 5 },
  { fond: '#FFF9EE', tache: '#E6D3B4', claire: '#F0E3CB', densite: 0.35, grain: 3 },
  { fond: '#B4CF82', tache: '#6F8F4C', claire: '#D2E3A8', densite: 0.35, grain: 4 },
  { fond: '#F4BE4A', tache: '#D9922B', claire: '#FFE08F', densite: 0.35, grain: 3.6 },
  { fond: '#D3C5EA', tache: '#A08CC8', claire: '#EDE5F8', densite: 0.45, grain: 3 },
  { fond: '#23786F', tache: '#134A4C', claire: '#4FA595', densite: 0.75, grain: 6.5 },
  { fond: '#F7E8CF', tache: '#D2A679', claire: '#E7CBA3', densite: 0.95, grain: 9 },
  { fond: '#C93A4B', tache: '#7C1838', claire: '#FF8C5A', densite: 0, grain: 1, motif: 1 },
];

const vertex = /* glsl */ `
varying vec3 vObj; varying vec3 vN; varying float vPhi; varying float vTheta;
attribute float aPhi; attribute float aTheta;
void main() { vObj = position; vN = normal; vPhi = aPhi; vTheta = aTheta; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const fragment = /* glsl */ `
varying vec3 vObj; varying vec3 vN; varying float vPhi; varying float vTheta;
uniform vec3 fond, tache, claire; uniform float densite, grain, motif;
vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float rond(vec3 p, float d) {
  vec3 c = floor(p), f = p - c, h = h3(c + 40.), g = h3(c + 91.);
  float r = mix(.14, .42, h.y * h.y);
  return (1. - smoothstep(r * .78, r, length(f - (vec3(r) + g * (1. - 2. * r))))) * step(h.x, d);
}
vec3 ecailles() {
  float n = 11.; vec3 c = tache * .7;
  // Du rang le plus bas au plus haut : chaque écaille recouvre la suivante.
  for (int k = 1; k >= -1; k--) {
    float v = vPhi * n, rang = floor(v) + float(k);
    float nb = max(5., floor(sin((rang + .5) / n * 3.14159) * 11.));
    float u = vTheta * nb + mod(rang, 2.) * .5;
    vec2 q = vec2(fract(u) - .5, v - rang);
    float d = length(vec2(q.x * 1.75, (q.y - .35) * .95));
    if (d < .92 && q.y > -.7) {
      vec3 e = mix(claire, fond, smoothstep(.0, .75, d));
      e = mix(e, tache, smoothstep(.66, .92, d));
      c = e;
    }
  }
  return c;
}
void main() {
  vec3 q = vObj * grain + .22 * sin(vObj.yzx * grain * 2.6);
  vec3 c = mix(fond, claire, .85 * rond(q * .8 + 7., densite));
  c = mix(c, tache, rond(q, densite));
  c = mix(c, tache, rond(q * 2.1 + 3., densite * .6));
  if (motif > .5) c = ecailles();
  // Lumière de face : l'œuf peut tourner dans le nid sans que son ombre se retourne.
  float f = clamp(normalize(vN).z, 0., 1.);
  c *= mix(.42, 1.06, pow(f, .62));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

function formeOeuf() {
  const R = 96, C = 96, pos = [], nor = [], phi = [], theta = [], index = [];
  for (let i = 0; i <= R; i++)
    for (let j = 0; j <= C; j++) {
      const a = (i / R) * Math.PI, t = (j / C) * 2 * Math.PI - Math.PI, s = Math.sin(a), c = Math.cos(a);
      const r = s * (1 - PINCE * c);
      pos.push(r * Math.sin(t), HAUTEUR * c, r * Math.cos(t));
      const nr = HAUTEUR * s, ny = c * (1 - PINCE * c) + PINCE * s * s, l = Math.hypot(nr, ny);
      nor.push((nr / l) * Math.sin(t), ny / l, (nr / l) * Math.cos(t));
      phi.push(i / R);
      theta.push(j / C);
    }
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + C + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPhi', new THREE.Float32BufferAttribute(phi, 1));
  g.setAttribute('aTheta', new THREE.Float32BufferAttribute(theta, 1));
  return g.setIndex(index);
}

function rendre(scene, camera, l, h, type, q) {
  // Rendu au double puis réduit : bords propres.
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(l * 2, h * 2);
  r.render(scene, camera);
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(r.domElement, 0, 0, l, h);
  r.dispose();
  r.forceContextLoss();
  return c.toDataURL(type, q);
}

window.oeuf = (n) => {
  const d = DESSINS[n], u = (v) => ({ value: v });
  const m = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { fond: u(new THREE.Color(d.fond)), tache: u(new THREE.Color(d.tache)), claire: u(new THREE.Color(d.claire)), densite: u(d.densite), grain: u(d.grain), motif: u(d.motif ?? 0) } });
  const s = new THREE.Scene();
  const o = new THREE.Mesh(formeOeuf(), m);
  s.add(o);
  const w = 1.04, h = HAUTEUR * 1.04;
  const c = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 10);
  c.position.z = 5;
  const px = [160, 180, 200, 220, 250, 280, 310, 340, 380, 420, 460][n];
  return rendre(s, c, px, Math.round((px * h) / w), 'image/webp', 0.9);
};

/** Cadre commun aux deux images du nid, en unités du monde. */
export const CADRE = { x: 4.3, haut: -0.9, bas: 9.1 };

window.nid = (devant) => {
  const s = new THREE.Scene();
  const soleil = new THREE.DirectionalLight('#FFEFD0', 2.6);
  soleil.position.set(-3, 5, 6);
  s.add(new THREE.HemisphereLight('#FFF7EA', '#5B3B25', 1.7), soleil);
  const h = alea(devant ? 21 : 5);
  const tons = devant ? ['#8B6743', '#A67F52', '#6E4F35', '#C49E69', '#7A5B3C', '#94693F'] : ['#4A3324', '#553B29', '#3E2A1E', '#5C412D'];
  const matieres = tons.map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const tige = (x, y, z, angle, l, r) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, l, 7), matieres[Math.floor(h() * matieres.length)]);
    m.position.set(x, -y, z);
    m.rotation.set((h() - 0.5) * 0.3, 0, -angle + Math.PI / 2);
    s.add(m);
  };
  const bord = paroi();
  if (!devant) {
    const f = new THREE.Shape(bord.map(([x, y]) => new THREE.Vector2(x * 1.03, -y * 1.01)));
    const fond = new THREE.Mesh(new THREE.ShapeGeometry(f), new THREE.MeshBasicMaterial({ color: '#3A271B' }));
    fond.position.z = -2;
    s.add(fond);
    for (let i = 0; i < 520; i++) {
      const y = h() * NID.fond, x = (h() - 0.5) * 2 * NID.large;
      const creux = NID.fond - NID.coin;
      const bordX = y < creux ? NID.large : NID.large - NID.coin + Math.sqrt(Math.max(0, NID.coin ** 2 - (y - creux) ** 2));
      if (Math.abs(x) > bordX - 0.25) continue;
      tige(x, y, -1.4 + h() * 0.8, (x / NID.large) * -0.45 + (h() - 0.5) * 0.35, 0.9 + h() * 1.1, 0.035 + h() * 0.03);
    }
  } else {
    // Brindilles couchées le long de la paroi, en plusieurs couches.
    for (let i = 0; i < bord.length - 1; i++) {
      const [ax, ay] = bord[i], [bx, by] = bord[i + 1];
      const l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
      const n = Math.max(1, Math.round(l * 26));
      for (let k = 0; k < n; k++) {
        const t = h(), e = 0.02 + h() * 0.62;
        const x = ax + (bx - ax) * t + Math.sin(a) * -e * -1 * -1, y = ay + (by - ay) * t + Math.cos(a) * e;
        tige(x, Math.max(0.05, y), h() * 1.1 - e * 0.6, a + (h() - 0.5) * 0.42, 0.7 + h() * 0.9, 0.04 + h() * 0.035);
      }
    }
  }
  const { x, haut, bas } = CADRE;
  const c = new THREE.OrthographicCamera(-x, x, -haut, -bas, 0.1, 20);
  c.position.z = 10;
  return rendre(s, c, 900, Math.round((900 * (bas - haut)) / (2 * x)), 'image/webp', 0.86);
};

window.decor = () => {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#BFE0EE');
  const soleil = new THREE.DirectionalLight('#FFF1D6', 2.3);
  soleil.position.set(-3, 6, 4);
  s.add(new THREE.HemisphereLight('#F4FAFF', '#8FA06A', 2.1), soleil);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const sol = new THREE.Mesh(ilot(16, 1.6), m);
  sol.position.z = 9;
  s.add(sol);
  const h = alea(12);
  const poser = (g, x, z, e) => { const o = new THREE.Mesh(g, m); o.position.set(x, 0, z); o.scale.setScalar(e); o.rotation.y = h() * 6; s.add(o); };
  const arbres = [sapin(), feuillu()];
  for (let i = 0; i < 34; i++) { const a = (i / 33 - 0.5) * 1.5; poser(arbres[h() < 0.5 ? 0 : 1], Math.sin(a) * 15.2, 9 - Math.cos(a) * 15.2 + h() * 0.8, 0.95 + h() * 0.6); }
  const semis = [[touffe(), 420], [fleur('#E9B44C', '#FFFDF6'), 110], [fleur('#F6E2A8', '#D98BA6'), 60]];
  for (const [g, n] of semis) for (let i = 0; i < n; i++) poser(g, (h() - 0.5) * 16, -4 + h() * 13, 0.9 + h() * 0.8);
  const c = new THREE.PerspectiveCamera(38, 1000 / 1500, 0.1, 80);
  c.position.set(0, 5.4, 15);
  c.lookAt(0, 2.6, 0);
  return rendre(s, c, 1000, 1500, 'image/webp', 0.8);
};
window.pret = true;
