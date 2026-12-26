// Garde le jeu utilisable hors ligne. Version et liste remplies par outils/construire.js.
const CACHE = 'couvee-11af77e9eee5';
const FICHIERS = ["./","apple-touch-icon.png","confidentialite.html","icone-192.png","icone-512.png","icone-masque-512.png","manifest.webmanifest"];
const ACCUEIL = new URL('./', self.location).href;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FICHIERS.map((f) => new Request(new URL(f, self.location), { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((noms) => Promise.all(noms.filter((n) => n.startsWith('couvee-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(ACCUEIL)) return;
  if (r.mode === 'navigate') {
    // La dernière version si le réseau répond, sinon celle gardée ici.
    const gardee = () => caches.match(ACCUEIL);
    e.respondWith(fetch(r).then(async (p) => (p.ok ? p : ((await gardee()) ?? p)), async () => (await gardee()) ?? Response.error()));
    return;
  }
  e.respondWith(caches.match(r).then((p) => p ?? fetch(r)));
});
