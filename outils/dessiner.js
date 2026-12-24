// Dessine les images du jeu : npm run images (demande Playwright).
import { buildSync } from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ici = import.meta.dirname;
const { outputFiles } = buildSync({ entryPoints: [path.join(ici, 'scenes.js')], bundle: true, write: false, format: 'iife' });
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await nav.newPage();
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 500)));
await page.setContent('<!doctype html><body></body>');
await page.addScriptTag({ content: outputFiles[0].text });
await page.waitForFunction('window.pret');
const ecrire = async (nom, f, arg) => fs.writeFileSync(path.join(ici, '../images', `${nom}.webp`), Buffer.from((await page.evaluate(([f, a]) => window[f](a), [f, arg])).split(',')[1], 'base64'));
for (let n = 0; n < 11; n++) await ecrire(`oeuf-${n}`, 'oeuf', n);
await ecrire('nid-fond', 'nid', false);
await ecrire('nid-devant', 'nid', true);
await ecrire('decor', 'decor');
await nav.close();
