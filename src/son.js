let ctx = null;
export let actif = true;
export const regler = (v) => (actif = v);

/** À appeler sur un geste : les navigateurs refusent le son avant. */
export function reveiller() {
  if (!actif) return;
  try {
    ctx ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  } catch {
    // Pas de son sur cet appareil : le jeu continue sans.
  }
}

function note(f, duree, volume, type = 'sine', glisse = 1, retard = 0) {
  if (!actif || ctx?.state !== 'running') return;
  const t = ctx.currentTime + retard;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * glisse, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}

// Gamme pentatonique : toute réaction en chaîne sonne juste.
const GAMME = [0, 2, 4, 7, 9];
const hauteur = (n) => 330 * 2 ** ((GAMME[n % 5] + 12 * Math.floor(n / 5)) / 12);

export const pose = (niveau) => note(190 - niveau * 11, 0.09, 0.1, 'triangle', 0.6);
export function fusion(niveau, serie) {
  const n = Math.min(13, niveau + serie - 2);
  note(hauteur(n), 0.22, 0.2, 'triangle', 1.02);
  note(hauteur(n + 2), 0.3, 0.13, 'sine', 1, 0.06);
}
export const nouveau = () => [0, 2, 4, 7].forEach((n, i) => note(hauteur(n + 2), 0.32, 0.12, 'triangle', 1, 0.12 + i * 0.09));
export const fin = () => [4, 2, 0].forEach((n, i) => note(hauteur(n) / 2, 0.4, 0.16, 'triangle', 0.97, i * 0.16));
