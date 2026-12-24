import { Partie } from './partie.js';
import { contour, ESPECES, HAUTEUR, LACHER_Y, NID } from './regles.js';
import * as son from './son.js';

const $ = (id) => document.getElementById(id);
const toile = $('jeu');
const x2 = toile.getContext('2d');
const calme = matchMedia('(prefers-reduced-motion: reduce)');

const memoire = {
  lire(cle) {
    try {
      return JSON.parse(localStorage.getItem(`couvee.${cle}`));
    } catch {
      return null;
    }
  },
  ecrire(cle, v) {
    try {
      localStorage.setItem(`couvee.${cle}`, JSON.stringify(v));
    } catch {
      // Stockage refusé : on joue sans mémoire.
    }
  },
};

const charger = (nom) =>
  new Promise((ok, non) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = non;
    i.src = IMAGES[nom];
  });

let record = memoire.lire('record') || 0;
const vus = new Set(memoire.lire('vus') || [0, 1, 2, 3, 4]);
let partie = new Partie({ sauvegarde: memoire.lire('partie') });
let recordBattu = false;
let viseur = 0;
let vise = false;
let aide = !memoire.lire('aide');
let eclats = [];
let textes = [];
let secousse = 0;
let images = {};

// ---------- Mise en page ----------
// Le monde fait 7,8 de large ; le nid commence sous la zone de lâcher.
const VUE = { demi: 3.95, haut: -2.7, bas: 8.75 };
const CADRE = { x: 4.3, haut: -0.9, bas: 9.1 };
let l = 0, h = 0, e = 1, ox = 0, oy = 0, dpr = 1;
let fond = null;

function disposer() {
  l = toile.clientWidth;
  h = toile.clientHeight;
  dpr = Math.min(3, devicePixelRatio || 1);
  toile.width = Math.round(l * dpr);
  toile.height = Math.round(h * dpr);
  const entete = 62, bas = 58;
  e = Math.min(l / (VUE.demi * 2), (h - entete - bas) / (VUE.bas - VUE.haut));
  ox = l / 2;
  oy = entete + (h - entete - bas - (VUE.bas - VUE.haut) * e) / 2 - VUE.haut * e;
  const large = Math.min(l, VUE.demi * 2 * e + 24);
  document.querySelector('header').style.width = `${Math.max(Math.min(l, 330), large)}px`;
  const ech = Math.min(l - 16, Math.max(large, 320));
  $('echelle').style.width = `${ech}px`;
  [...$('echelle').querySelectorAll('img')].forEach((i, n) => (i.style.width = `${(ech - 20) * (0.058 + n * 0.0043)}px`));

  // Prairie et nid ne bougent pas : dessinés une fois pour toutes.
  if (!images.decor) return;
  fond = document.createElement('canvas');
  fond.width = toile.width;
  fond.height = toile.height;
  const f = fond.getContext('2d');
  f.scale(dpr, dpr);
  f.imageSmoothingQuality = 'high';
  const d = images.decor, z = Math.max(l / d.width, h / d.height);
  f.drawImage(d, (l - d.width * z) / 2, (h - d.height * z) / 2, d.width * z, d.height * z);
  f.fillStyle = 'rgb(43 60 30 / .28)';
  f.beginPath();
  f.ellipse(ox, oy + (NID.fond + 0.62) * e, 3.9 * e, 0.42 * e, 0, 0, 7);
  f.fill();
  dessinerCadre(f, images['nid-fond']);
}
const dessinerCadre = (c, i) => c.drawImage(i, ox - CADRE.x * e, oy + CADRE.haut * e, CADRE.x * 2 * e, (CADRE.bas - CADRE.haut) * e);

// ---------- Dessin ----------
const BORD = contour(40);
function dessinerOeuf(niveau, x, y, angle, echelle = 1, voile = 1) {
  const r = ESPECES[niveau].r * echelle * e;
  const i = images[`oeuf-${niveau}`];
  x2.save();
  x2.globalAlpha = voile;
  x2.translate(ox + x * e, oy + y * e);
  x2.rotate(angle);
  x2.drawImage(i, -r * 1.04, -r * HAUTEUR * 1.04, r * 2.08, r * HAUTEUR * 2.08);
  // Ombre et reflet restent orientés comme le soleil, quelle que soit la rotation.
  x2.beginPath();
  BORD.forEach(([a, b]) => x2.lineTo(a * r, b * r));
  x2.closePath();
  x2.clip();
  x2.rotate(-angle);
  const o = x2.createRadialGradient(-r * 0.35, -r * 0.5, r * 0.35, -r * 0.1, -r * 0.15, r * 1.5);
  o.addColorStop(0, 'rgb(40 20 50 / 0)');
  o.addColorStop(1, 'rgb(40 20 50 / .42)');
  x2.fillStyle = o;
  x2.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);
  const g = x2.createRadialGradient(-r * 0.36, -r * 0.55, 0, -r * 0.36, -r * 0.55, r * 0.42);
  g.addColorStop(0, 'rgb(255 255 255 / .62)');
  g.addColorStop(1, 'rgb(255 255 255 / 0)');
  x2.fillStyle = g;
  x2.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);
  x2.restore();
}

const COULEURS = ['#F1E3C2', '#68C5C0', '#A9BDD6', '#D98A56', '#FFF9EE', '#B4CF82', '#F4BE4A', '#D3C5EA', '#3B9488', '#F7E8CF', '#E0524F', '#FF8C5A'];
function eclater({ niveau, x, y, gain, serie }) {
  const r = ESPECES[Math.min(niveau, 10)].r;
  const n = calme.matches ? 0 : 7 + niveau * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, v = 2.4 + Math.random() * 3 + r;
    eclats.push({ x: x + Math.cos(a) * r * 0.7, y: y + Math.sin(a) * r * 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, t: 0, d: 0.5 + Math.random() * 0.35, r: 0.08 + Math.random() * 0.1 + r * 0.05, c: COULEURS[niveau - 1] });
  }
  textes.push({ x, y: y - r * 0.6, t: 0, texte: `+${gain}`, taille: 0.46 + Math.min(niveau, 10) * 0.045, serie });
  if (!calme.matches) secousse = Math.max(secousse, Math.min(0.16, niveau * 0.013 + serie * 0.012));
}

function dessiner(dt) {
  x2.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (fond) x2.drawImage(fond, 0, 0, l, h);
  x2.save();
  secousse = Math.max(0, secousse - dt * 0.6);
  if (secousse) x2.translate((Math.random() - 0.5) * secousse * e, (Math.random() - 0.5) * secousse * e);

  if (partie.danger > 0.15) {
    // Le bord du nid rougit quand un œuf dépasse.
    x2.strokeStyle = `rgb(201 58 75 / ${Math.min(1, partie.danger * 1.4)})`;
    x2.lineWidth = 4;
    x2.setLineDash([12, 9]);
    x2.beginPath();
    x2.moveTo(ox - NID.large * e, oy);
    x2.lineTo(ox + NID.large * e, oy);
    x2.stroke();
    x2.setLineDash([]);
  }

  const pret = partie.peutLacher();
  if (!partie.finie) {
    const x = partie.borner(viseur);
    if (pret && (vise || aide)) {
      let sol = NID.fond;
      for (const o of partie.oeufs) {
        const p = o.corps.getPosition(), r = ESPECES[o.niveau].r;
        if (Math.abs(p.x - x) < r) sol = Math.min(sol, p.y - Math.sqrt(r * r - (p.x - x) ** 2) * 1.05);
      }
      x2.fillStyle = 'rgb(255 253 246 / .75)';
      for (let y = LACHER_Y + ESPECES[partie.actuel].r * HAUTEUR + 0.25; y < sol - 0.1; y += 0.36) {
        x2.beginPath();
        x2.arc(ox + x * e, oy + y * e, 0.055 * e, 0, 7);
        x2.fill();
      }
    }
    const montre = Math.min(1, Math.max(0, (partie.temps - partie.pret + 0.3) / 0.3));
    if (montre > 0) dessinerOeuf(partie.actuel, x, LACHER_Y, 0, 0.5 + 0.5 * montre, montre);
  }

  for (const o of partie.oeufs) {
    const p = o.corps.getPosition();
    const t = partie.temps - o.ne;
    const gonfle = o.touche && t < 0.28 && !calme.matches ? 0.72 + 0.28 * (1 + 2.2 * (t / 0.28 - 1) ** 3 + 1.2 * (t / 0.28 - 1) ** 2) : 1;
    dessinerOeuf(o.niveau, p.x, p.y, o.corps.getAngle(), gonfle);
  }
  if (images['nid-devant']) dessinerCadre(x2, images['nid-devant']);

  eclats = eclats.filter((p) => (p.t += dt) < p.d);
  for (const p of eclats) {
    p.vy += 14 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    x2.save();
    x2.globalAlpha = Math.min(1, (p.d - p.t) * 5);
    x2.translate(ox + p.x * e, oy + p.y * e);
    x2.rotate(p.a);
    x2.fillStyle = p.c;
    const r = p.r * e;
    x2.beginPath();
    x2.moveTo(-r, -r * 0.5);
    x2.lineTo(r * 0.2, -r);
    x2.lineTo(r, r * 0.3);
    x2.lineTo(-r * 0.3, r * 0.8);
    x2.fill();
    x2.restore();
  }
  textes = textes.filter((t) => (t.t += dt) < 0.95);
  x2.textAlign = 'center';
  x2.lineJoin = 'round';
  for (const t of textes) {
    x2.globalAlpha = Math.min(1, (0.95 - t.t) * 4);
    const y = oy + (t.y - (calme.matches ? 0 : t.t * 0.9)) * e;
    const ecrire = (s, taille, dy) => {
      x2.font = `700 ${Math.max(15, taille * e)}px Grandstander, sans-serif`;
      x2.lineWidth = Math.max(4, taille * e * 0.24);
      x2.strokeStyle = '#2B1A3D';
      x2.strokeText(s, ox + t.x * e, y + dy);
      x2.fillStyle = '#FFFDF6';
      x2.fillText(s, ox + t.x * e, y + dy);
    };
    ecrire(t.texte, t.taille, 0);
    if (t.serie > 1) ecrire(`×${Math.min(5, t.serie)}`, t.taille * 0.8, -Math.max(18, t.taille * e));
  }
  x2.globalAlpha = 1;

  if (aide && !partie.finie) {
    x2.font = `700 ${Math.max(17, 0.4 * e)}px Grandstander, sans-serif`;
    x2.fillStyle = '#FFFDF6';
    ['Glisse pour viser,', 'lâche pour faire tomber.', '', 'Deux œufs identiques', 'fusionnent.'].forEach((s, i) => x2.fillText(s, ox, oy + (2.7 + i * 0.55) * e));
  }
  x2.restore();
}

// ---------- Interface ----------
const nombre = (n) => n.toLocaleString('fr-FR');
let affiche = {};
function interfacer() {
  const n = { score: partie.score, record: Math.max(record, partie.score), suivant: partie.suivant };
  if (n.score !== affiche.score) $('score').textContent = nombre(n.score);
  if (n.record !== affiche.record) $('record').textContent = n.record ? `Record ${nombre(n.record)}` : '';
  if (n.suivant !== affiche.suivant) {
    $('suivant').src = IMAGES[`oeuf-${n.suivant}`];
    $('suivant').alt = ESPECES[n.suivant].nom;
  }
  affiche = n;
}
$('echelle').innerHTML = ESPECES.map((s, n) => `<li><img src="${IMAGES[`oeuf-${n}`]}" alt="${vus.has(n) ? s.nom : 'Œuf inconnu'}"${vus.has(n) ? '' : ' class="cache"'}></li>`).join('');
function decouvrir(n) {
  if (vus.has(n)) return false;
  vus.add(n);
  memoire.ecrire('vus', [...vus]);
  const i = $('echelle').querySelectorAll('img')[n];
  i.className = '';
  i.alt = ESPECES[n].nom;
  return true;
}

const garder = () => memoire.ecrire('partie', partie.finie || !partie.oeufs.length ? null : partie.sauver());
function battre() {
  if (partie.score <= record) return;
  record = partie.score;
  recordBattu = true;
  memoire.ecrire('record', record);
}

function terminer() {
  battre();
  garder();
  son.fin();
  const m = ESPECES[partie.meilleur];
  $('meilleur').src = IMAGES[`oeuf-${partie.meilleur}`];
  $('legende').textContent = `Ton plus bel œuf : ${m.nom.toLowerCase()}`;
  $('total').textContent = nombre(partie.score);
  $('bilan').textContent = recordBattu ? 'Nouveau record !' : `Record : ${nombre(record)}`;
  // Laisse voir le nid déborder, et évite qu'un geste en cours ferme la fenêtre.
  setTimeout(() => $('fin').open || $('fin').showModal(), 900);
}
function rejouer() {
  $('fin').close();
  partie = new Partie();
  recordBattu = false;
  eclats = [];
  textes = [];
  garder();
  toile.focus({ preventScroll: true });
}
$('rejouer').addEventListener('click', rejouer);
$('fin').addEventListener('cancel', (ev) => (ev.preventDefault(), rejouer()));

son.regler(memoire.lire('son') !== false);
$('son').setAttribute('aria-pressed', son.actif);
$('son').addEventListener('click', () => {
  son.regler(!son.actif);
  son.reveiller();
  memoire.ecrire('son', son.actif);
  $('son').setAttribute('aria-pressed', son.actif);
});

// ---------- Commandes ----------
const viser = (ev) => (viseur = partie.borner((ev.clientX - ox) / e));
function lacher() {
  son.reveiller();
  if (!partie.lacher(viseur)) return;
  if (aide) memoire.ecrire('aide', 1);
  aide = false;
}
toile.addEventListener('pointerdown', (ev) => {
  if (ev.button || !ev.isPrimary) return;
  try {
    toile.setPointerCapture(ev.pointerId);
  } catch {
    // Pointeur déjà relevé.
  }
  son.reveiller();
  vise = true;
  viser(ev);
});
toile.addEventListener('pointermove', (ev) => ev.isPrimary && (vise || ev.pointerType === 'mouse') && viser(ev));
toile.addEventListener('pointerup', (ev) => {
  if (!vise || !ev.isPrimary) return;
  viser(ev);
  vise = false;
  lacher();
});
toile.addEventListener('pointercancel', () => (vise = false));
const touches = new Set();
addEventListener('keydown', (ev) => {
  if ($('fin').open || ev.target === $('son')) return;
  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') touches.add(ev.key);
  else if (ev.key === ' ' || ev.key === 'ArrowDown') ev.repeat || lacher();
  else return;
  ev.preventDefault();
});
addEventListener('keyup', (ev) => touches.delete(ev.key));
addEventListener('blur', () => touches.clear());

// ---------- Boucle ----------
let avant = 0;
function image(t) {
  const dt = Math.min(0.1, (t - avant) / 1000 || 0);
  avant = t;
  const sens = touches.has('ArrowRight') - touches.has('ArrowLeft');
  if (sens) viseur = partie.borner(viseur + sens * dt * 5);
  if (!$('fin').open) partie.avancer(dt);
  let bruit = 0;
  for (const ev of partie.prendre()) {
    if (ev.type === 'pose' && bruit++ < 2) son.pose(ev.niveau);
    if (ev.type === 'fusion') {
      eclater(ev);
      son.fusion(ev.niveau, ev.serie);
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8 + ev.niveau * 3);
      const n = Math.min(ev.niveau, ESPECES.length - 1);
      if (decouvrir(n)) son.nouveau();
      if (ev.nouveau && ev.niveau > 4) $('annonce').textContent = `Nouvel œuf : ${ESPECES[n].nom}. Score ${partie.score}.`;
    }
    if (ev.type === 'fin') terminer();
  }
  dessiner(dt);
  interfacer();
  requestAnimationFrame(image);
}

addEventListener('resize', disposer);
setInterval(garder, 4000);
const partir = () => (battre(), garder());
document.addEventListener('visibilitychange', () => document.hidden && partir());
addEventListener('pagehide', partir);

disposer();
Promise.all([...Object.keys(IMAGES).map(async (n) => (images[n] = await charger(n))), document.fonts?.load('700 20px Grandstander').catch(() => {})]).then(() => {
  disposer();
  requestAnimationFrame(image);
});
