// Espèces, de la plus commune à la plus rare. r : demi-largeur de l'œuf, en unités du monde.
export const ESPECES = [
  { nom: 'Caille', r: 0.3, points: 1 },
  { nom: 'Merle', r: 0.4, points: 3 },
  { nom: 'Pie', r: 0.52, points: 6 },
  { nom: 'Poule', r: 0.65, points: 10 },
  { nom: 'Chouette', r: 0.79, points: 15 },
  { nom: 'Canard', r: 0.94, points: 21 },
  { nom: 'Oie', r: 1.1, points: 28 },
  { nom: 'Cygne', r: 1.27, points: 36 },
  { nom: 'Émeu', r: 1.45, points: 45 },
  { nom: 'Autruche', r: 1.65, points: 55 },
  { nom: 'Dragon', r: 1.88, points: 66 },
];
/** Seules les premières espèces tombent du ciel, les petites plus souvent. */
export const TIRAGE = [30, 28, 20, 14, 8];

// Forme d'un œuf de demi-largeur 1 : hauteur, et pincement du sommet.
export const HAUTEUR = 1.2;
export const PINCE = 0.13;

/** Contour de l'œuf, sommet vers le haut (y négatif, comme à l'écran). */
export function contour(n = 48) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * (1 + PINCE * Math.cos(a)), HAUTEUR * Math.cos(a)];
  });
}

/** Quelques cercles qui épousent l'œuf de l'intérieur : il roule sans accrocher. */
export const CERCLES = (() => {
  const bord = contour(720);
  return [-0.52, -0.26, 0, 0.2, 0.36].map((y) => ({ y, r: Math.min(...bord.map(([a, b]) => Math.hypot(a, b - y))) }));
})();

// Le nid : y = 0 au bord, positif vers le bas.
export const NID = { large: 3.3, fond: 7.9, coin: 1.7 };
export const LACHER_Y = -1.15;

/** Paroi intérieure du nid, du bord gauche au bord droit. */
export function paroi() {
  const { large, fond, coin } = NID;
  const p = [[-large, 0], [-large, (fond - coin) / 2]];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    p.push([-large + coin - coin * Math.cos(a), fond - coin + coin * Math.sin(a)]);
  }
  p.push([0, fond]);
  return [...p, ...p.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
}
