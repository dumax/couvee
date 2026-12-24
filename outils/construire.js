// Réunit le jeu en un seul fichier, docs/index.html : npm run site
import { buildSync } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const racine = path.join(import.meta.dirname, '..');
const lire = (f) => fs.readFileSync(path.join(racine, f));
const url = (type, f) => `data:${type};base64,${lire(f).toString('base64')}`;
const images = Object.fromEntries(
  fs.readdirSync(path.join(racine, 'images')).filter((f) => f.endsWith('.webp')).map((f) => [f.slice(0, -5), url('image/webp', `images/${f}`)]),
);
const code = buildSync({ entryPoints: [path.join(racine, 'src/jeu.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', legalComments: 'inline' }).outputFiles[0].text;
const page = lire('src/page.html')
  .toString()
  .replace('__POLICE__', () => url('font/woff2', 'node_modules/@fontsource/grandstander/files/grandstander-latin-700-normal.woff2'))
  .replace(/__IMG_([\w-]+)__/g, (_, n) => images[n])
  .replace('__IMAGES__', () => JSON.stringify(images))
  .replace('__CODE__', () => code.replaceAll('</script', '<\\/script'));
fs.mkdirSync(path.join(racine, 'docs'), { recursive: true });
fs.writeFileSync(path.join(racine, 'docs/index.html'), page);
console.log(`docs/index.html : ${Math.round(page.length / 1024)} ko`);
