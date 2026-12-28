# Solitaire à deux jeux

**Français** · [English](README.en.md)

Un solitaire à 104 cartes et 11 colonnes, qui se joue dans le navigateur. Aucune installation, aucune dépendance.

## Jouer

**En ligne** : <https://kerradia.github.io/solitaire/>

**Sur votre ordinateur** :

1. Téléchargez le projet : bouton **Code**, puis **Download ZIP**.
2. Décompressez-le.
3. Double-cliquez sur `index.html`.

La partie en cours, les statistiques et les réglages sont enregistrés dans votre navigateur.

## Règles

Le but est de ranger toutes les cartes sur les huit fondations, par famille, de l'as au roi.

- **Mise en place** : les colonnes comptent de 11 cartes à 1 carte, et seule la dernière de chacune est visible. Les 38 cartes restantes forment la pioche.
- **Déplacements** : on pose une carte sur la carte juste supérieure, de couleur opposée. Une suite ordonnée se déplace en bloc, en entier ou en partie.
- **Colonne vide** : elle n'accepte qu'un roi, seul ou avec sa suite.
- **Fondations** : la carte du dessus peut être reprise, sauf un as.
- **Pioche** : elle distribue une carte visible sur chaque colonne, sauf celles qui commencent par un roi visible. Elle ne sert qu'une fois.

Le bouton **Règles** du jeu donne le détail, avec des conseils de stratégie.

## Commandes

| Action | Commande |
|---|---|
| Déplacer une carte ou une suite | Glisser |
| Envoyer une carte sur sa fondation | Double-clic |
| Distribuer la pioche | Clic sur la pioche |
| Annuler un coup | `Ctrl` + `Z` |
| Afficher un indice | `I` |

## Fonctions

- Annulation illimitée, et possibilité de recommencer la même donne.
- Indices, et signalement de la plupart des parties bloquées.
- Statistiques séparées selon le type de mélange.
- En français ou en anglais : le jeu suit la langue du navigateur, et les réglages permettent d'en choisir une autre.
- Plein écran, pour gagner de la place sur tablette.
- Choix du tapis, du dos des cartes et de ce qui s'affiche en leur centre.
- Deux mélanges :
  - **Parfait** : chaque donne est tirée entièrement au hasard.
  - **À la main** : les cartes de la partie précédente sont ramassées et mélangées imparfaitement, comme avec de vraies cartes. Le jeu est un peu plus facile.

Toutes les donnes ne sont pas gagnables, cela fait partie du jeu. Sur 500 donnes simulées avec un mélange parfait, une solution a été trouvée pour 77 % d'entre elles, en connaissant toutes les cartes.

## Pour les développeurs

Le projet est en HTML, CSS et JavaScript, sans étape de compilation.

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css`, `jeu.js` | Affichage et interactions |
| `regles.js` | Règles et mélanges, sans affichage |
| `textes.js` | Textes français et anglais, sauf les règles du jeu, dans `index.html` |
| `partie.js` | Partie en cours : historique et sauvegarde |
| `statistiques.js`, `reglages.js` | Statistiques et réglages |
| `solveur.js` | Recherche de solutions, indices et parties bloquées |
| `simulation.html`, `simulation-worker.js` | Mesure de la part de donnes gagnables |
| `tests.html`, `tests*.js` | Tests |

**Tests** : ouvrez `tests.html`, le résultat s'affiche dans la page.

**Simulation** : `simulation.html` doit passer par un serveur local, car les navigateurs bloquent ses calculs en arrière-plan quand la page est ouverte par double-clic. Par exemple, avec Python :

```sh
python -m http.server 8000
```

Ouvrez ensuite `http://localhost:8000/simulation.html`.

## Utilisation de l'IA

[Claude](https://claude.com), l'assistant d'Anthropic, a été utilisé pour la conception, le code et les tests de ce jeu.

## Licence

Copyright © 2026 Kerradia

Ce logiciel est distribué sous la licence libre [CeCILL 2.1](LICENSE), soumise au droit français et compatible avec la GNU GPL. Vous pouvez l'utiliser, le modifier et le redistribuer. Si vous redistribuez une version modifiée, elle doit rester sous la même licence, avec son code source.
