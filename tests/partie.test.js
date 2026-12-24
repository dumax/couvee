import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Partie } from '../src/partie.js';
import { ESPECES, NID } from '../src/regles.js';

const suite = (n) => () => ((n = (n * 16807) % 2147483647), n / 2147483647);
const attendre = (p, s) => { for (let i = 0; i < s * 60; i++) p.avancer(1 / 60); };

test('deux œufs identiques fusionnent en un œuf plus rare', () => {
  const p = new Partie();
  p.ajouter(0, 0, 5);
  p.ajouter(0, 0.1, 6);
  attendre(p, 2);
  assert.deepEqual(p.oeufs.map((o) => o.niveau), [1]);
  assert.equal(p.score, ESPECES[1].points);
  assert.ok(p.prendre().some((e) => e.type === 'fusion' && e.nouveau));
});
test('trois œufs identiques : un seul couple fusionne', () => {
  const p = new Partie();
  for (const x of [-0.35, 0, 0.35]) p.ajouter(0, x, 7.4);
  attendre(p, 2);
  assert.deepEqual(p.oeufs.map((o) => o.niveau).sort(), [0, 1]);
});
test('des œufs différents ne fusionnent pas', () => {
  const p = new Partie();
  p.ajouter(1, 0, 5);
  p.ajouter(2, 0, 7);
  attendre(p, 2);
  assert.equal(p.oeufs.length, 2);
});
test('une réaction en chaîne rapporte plus', () => {
  const p = new Partie();
  p.ajouter(1, 0, 7.3);
  p.ajouter(0, 0, 6.2);
  p.ajouter(0, 0.05, 5.4);
  attendre(p, 2);
  assert.deepEqual(p.oeufs.map((o) => o.niveau), [2]);
  assert.equal(p.score, ESPECES[1].points + 2 * ESPECES[2].points);
});
test('deux dragons disparaissent', () => {
  const p = new Partie();
  p.ajouter(10, -1.3, 5);
  p.ajouter(10, 1.3, 2);
  attendre(p, 3);
  assert.equal(p.oeufs.length, 0);
  assert.equal(p.score, 100);
});
test('il faut attendre un peu entre deux œufs', () => {
  const p = new Partie();
  assert.equal(p.lacher(0), true);
  assert.equal(p.lacher(0), false);
  attendre(p, 0.6);
  assert.equal(p.lacher(99), true);
});
test('une sauvegarde rend la même partie, une sauvegarde abîmée est ignorée', () => {
  const p = new Partie({ alea: suite(4) });
  for (let i = 0; i < 12; i++) { p.lacher((i % 5) - 2); attendre(p, 0.7); }
  const s = JSON.parse(JSON.stringify(p.sauver()));
  assert.deepEqual(new Partie({ sauvegarde: s }).sauver(), s);
  assert.equal(new Partie({ sauvegarde: { ...s, oeufs: [[99, 0, 0, 0]] } }).oeufs.length, 0);
});
test('des parties entières au hasard : les œufs restent dans le nid et la partie finit', () => {
  const bilans = [];
  for (let g = 1; g <= 6; g++) {
    const h = suite(g * 991);
    const p = new Partie({ alea: h });
    let n = 0;
    while (!p.finie && n < 700) {
      if (p.lacher((h() - 0.5) * 7)) n++;
      attendre(p, 0.6);
      for (const o of p.oeufs) {
        const { x, y } = o.corps.getPosition();
        assert.ok(Math.abs(x) < NID.large && y < NID.fond, `œuf sorti : ${x} ${y}`);
      }
    }
    assert.ok(p.finie);
    bilans.push(`${n} œufs, ${p.score} pts, ${ESPECES[p.meilleur].nom}`);
  }
  console.log(bilans.join('\n'));
});
