# Couvée

Fais tomber les œufs dans le nid : deux œufs identiques fusionnent en un œuf plus rare, de la caille au dragon.
Si un œuf dépasse du bord pendant deux secondes, la partie est finie.

`docs/index.html` est le jeu complet, en un seul fichier. Sur GitHub : **Settings > Pages**, branche principale, dossier `/docs`.

- `src/regles.js` : espèces, tailles, points, chances de tirage, forme du nid
- `src/partie.js` : physique (planck) et règles, sans affichage
- `src/jeu.js`, `src/page.html`, `src/son.js` : écran, commandes, sons
- `npm run site` : reconstruit le jeu
- `npm run images` : redessine les images en 3D (demande Playwright)
- `npm test`
