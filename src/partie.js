import { Box, Circle, Polygon, Vec2, World } from 'planck';
import { CERCLES, ESPECES, HAUTEUR, LACHER_Y, NID, TIRAGE } from './regles.js';

const PAS = 1 / 60;
/** Temps laissé à un œuf qui dépasse du nid avant la fin de la partie. */
export const SURSIS = 2;
const ATTENTE = 0.55;
const ENCHAINEMENT = 1.1;

/** Une partie : la physique et les règles, sans affichage. */
export class Partie {
  constructor({ alea = Math.random, sauvegarde } = {}) {
    this.alea = alea;
    this.score = 0;
    this.temps = 0;
    this.finie = false;
    this.oeufs = [];
    this.evenements = [];
    this.serie = 0;
    this.derniereFusion = -10;
    this.pret = 0;
    this.reste = 0;
    this.meilleur = 0;
    this.monde = new World({ gravity: Vec2(0, 24), allowSleep: true });
    this.batir();
    this.aFusionner = [];
    this.monde.on('begin-contact', (c) => {
      const a = c.getFixtureA().getBody().getUserData();
      const b = c.getFixtureB().getBody().getUserData();
      const choc = (o) => o && !o.touche && ((o.touche = true), this.evenements.push({ type: 'pose', niveau: o.niveau }));
      choc(a);
      choc(b);
      if (a && b && a !== b && a.niveau === b.niveau) this.aFusionner.push([a, b]);
    });
    this.actuel = this.tirer();
    this.suivant = this.tirer();
    if (sauvegarde) this.reprendre(sauvegarde);
  }

  /** Murs pleins : un œuf poussé très fort est repoussé dans le nid au lieu de traverser. */
  batir() {
    const { large: l, fond, coin } = NID;
    const mur = this.monde.createBody();
    const plein = (forme) => mur.createFixture(forme, { friction: 0.4 });
    plein(new Box(9, 2, Vec2(0, fond + 2)));
    for (const s of [-1, 1]) {
      // Au-dessus du bord, le mur continue, invisible, pour garder les œufs dans le jeu.
      plein(new Box(2, 20, Vec2(s * (l + 2), fond - 20)));
      const arc = (i) => {
        const a = (i / 8) * (Math.PI / 2);
        return Vec2(s * (l - coin + coin * Math.cos(a)), fond - coin + coin * Math.sin(a));
      };
      for (let i = 0; i < 8; i++) plein(new Polygon([arc(i), arc(i + 1), Vec2(s * (l + 0.2), fond + 0.2)]));
    }
  }

  tirer() {
    let x = this.alea() * TIRAGE.reduce((a, b) => a + b);
    return TIRAGE.findIndex((p) => (x -= p) < 0);
  }

  ajouter(niveau, x, y, angle = 0) {
    const { r } = ESPECES[niveau];
    const corps = this.monde.createBody({ type: 'dynamic', position: Vec2(x, y), angle, angularDamping: 0.9, linearDamping: 0.05, bullet: r < 0.6 });
    for (const c of CERCLES) corps.createFixture(new Circle(Vec2(0, c.y * r), c.r * r), { density: 1, friction: 0.32, restitution: 0.1 });
    const o = { niveau, corps, ne: this.temps, dehors: 0, touche: false, fusion: false };
    corps.setUserData(o);
    this.oeufs.push(o);
    this.meilleur = Math.max(this.meilleur, niveau);
    return o;
  }

  borner(x, niveau = this.actuel) {
    const m = NID.large - ESPECES[niveau].r - 0.03;
    return Math.max(-m, Math.min(m, x));
  }

  peutLacher() {
    return !this.finie && this.temps >= this.pret;
  }

  lacher(x) {
    if (!this.peutLacher()) return false;
    const o = this.ajouter(this.actuel, this.borner(x), LACHER_Y, (this.alea() - 0.5) * 0.5);
    o.corps.setLinearVelocity(Vec2(0, 3));
    this.actuel = this.suivant;
    this.suivant = this.tirer();
    this.pret = this.temps + ATTENTE;
    return true;
  }

  avancer(dt) {
    if (this.finie) return;
    this.reste += Math.min(dt, 0.1);
    while (this.reste >= PAS && !this.finie) {
      this.reste -= PAS;
      this.pas();
    }
  }

  pas() {
    this.temps += PAS;
    this.monde.step(PAS, 8, 4);
    for (const [a, b] of this.aFusionner.splice(0)) if (!a.fusion && !b.fusion) this.fusionner(a, b);

    this.danger = 0;
    for (const o of this.oeufs) {
      const { r } = ESPECES[o.niveau];
      // Un œuf dépasse quand son centre est au-dessus du bord. Celui qui tombe ne compte pas encore.
      const dehors = o.touche && o.corps.getPosition().y < 0 && this.temps - o.ne > 0.8;
      o.dehors = dehors ? o.dehors + PAS : Math.max(0, o.dehors - PAS * 3);
      this.danger = Math.max(this.danger, o.dehors / SURSIS);
      const v = o.corps.getLinearVelocity();
      const max = 16 + r * 2;
      if (v.length() > max) o.corps.setLinearVelocity(v.mul(max / v.length()));
    }
    if (this.danger >= 1) {
      this.finie = true;
      this.evenements.push({ type: 'fin' });
    }
  }

  fusionner(a, b) {
    a.fusion = b.fusion = true;
    const pa = a.corps.getPosition(), pb = b.corps.getPosition();
    const va = a.corps.getLinearVelocity(), vb = b.corps.getLinearVelocity();
    const x = (pa.x + pb.x) / 2, y = (pa.y + pb.y) / 2;
    const angle = (a.corps.getAngle() + b.corps.getAngle()) / 2;
    const vitesse = Vec2((va.x + vb.x) / 4, (va.y + vb.y) / 4);
    this.monde.destroyBody(a.corps);
    this.monde.destroyBody(b.corps);
    this.oeufs = this.oeufs.filter((o) => o !== a && o !== b);

    this.serie = this.temps - this.derniereFusion < ENCHAINEMENT ? this.serie + 1 : 1;
    this.derniereFusion = this.temps;
    const niveau = a.niveau + 1;
    const gain = (ESPECES[niveau]?.points ?? 100) * Math.min(this.serie, 5);
    this.score += gain;
    const nouveau = niveau < ESPECES.length && niveau > this.meilleur;
    // Deux dragons réunis s'envolent et laissent la place libre.
    if (niveau < ESPECES.length) {
      const { r } = ESPECES[niveau];
      const m = NID.large - r;
      const o = this.ajouter(niveau, Math.max(-m, Math.min(m, x)), Math.min(y, NID.fond - r * HAUTEUR), angle);
      o.touche = true;
      o.corps.setLinearVelocity(vitesse);
    }
    for (const o of this.oeufs) o.corps.setAwake(true);
    this.evenements.push({ type: 'fusion', niveau, x, y, gain, serie: this.serie, nouveau });
  }

  /** Vide et renvoie ce qui s'est passé depuis le dernier appel. */
  prendre() {
    return this.evenements.splice(0);
  }

  sauver() {
    return {
      v: 1,
      score: this.score,
      actuel: this.actuel,
      suivant: this.suivant,
      meilleur: this.meilleur,
      oeufs: this.oeufs.map(({ niveau, corps }) => {
        const p = corps.getPosition();
        return [niveau, +p.x.toFixed(3), +p.y.toFixed(3), +Math.atan2(Math.sin(corps.getAngle()), Math.cos(corps.getAngle())).toFixed(3)];
      }),
    };
  }

  reprendre(s) {
    const niveau = (n) => Number.isInteger(n) && n >= 0 && n < ESPECES.length;
    if (s?.v !== 1 || !Number.isFinite(s.score) || !niveau(s.actuel) || !niveau(s.suivant) || !Array.isArray(s.oeufs)) return;
    if (!s.oeufs.every((o) => niveau(o[0]) && o.slice(1, 4).every(Number.isFinite))) return;
    for (const [n, x, y, a] of s.oeufs) Object.assign(this.ajouter(n, x, y, a), { touche: true, ne: -1 });
    Object.assign(this, { score: s.score, actuel: s.actuel, suivant: s.suivant });
    this.meilleur = Math.max(this.meilleur, niveau(s.meilleur) ? s.meilleur : 0);
  }
}
