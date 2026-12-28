// Lancer en ouvrant tests.html dans un navigateur.
const R = Regles;

const [PIQUE, COEUR, TREFLE, CARREAU] = [0, 1, 2, 3];
let nextId = 1000;
const c = (rank, suit, up = true) => ({ id: nextId++, rank, suit, up });
const hidden = (rank, suit) => c(rank, suit, false);
const col = (i) => ({ type: 'column', col: i });
const at = (i, index) => ({ type: 'column', col: i, index });
const fond = (f) => ({ type: 'foundation', f });

function game({ columns = [], stock = [], foundations = [] }) {
  return {
    columns: Array.from({ length: 11 }, (_, i) => columns[i] || []),
    stock,
    foundations: Array.from({ length: 8 }, (_, i) => foundations[i] || []),
  };
}
const pile = (suit, n) => Array.from({ length: n }, (_, i) => c(i + 1, suit));

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('le paquet contient deux jeux de 52 cartes', () => {
  const counts = {};
  for (const x of R.createDeck()) counts[`${x.rank}-${x.suit}`] = (counts[`${x.rank}-${x.suit}`] || 0) + 1;
  assert.equal(Object.keys(counts).length, 52);
  assert.ok(Object.values(counts).every((n) => n === 2));
});

test('mise en place : colonnes de 11 à 1, une carte visible au bout, 38 en pioche', () => {
  const g = R.deal(R.createDeck());
  assert.deepEqual(g.columns.map((x) => x.length), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  for (const x of g.columns) assert.deepEqual(x.map((k) => k.up), x.map((_, i) => i === x.length - 1));
  assert.equal(g.stock.length, 38);
  assert.ok(g.stock.every((x) => !x.up));
});

test('on pose sur la carte supérieure de couleur opposée uniquement', () => {
  const g = game({ columns: [[c(7, COEUR)], [c(8, PIQUE)], [c(8, CARREAU)], [c(9, TREFLE)], [c(6, PIQUE)]] });
  assert.ok(R.canMove(g, at(0, 0), col(1)));
  for (const i of [0, 2, 3, 4]) assert.ok(!R.canMove(g, at(0, 0), col(i)));
});

test('une colonne vide accepte uniquement un roi', () => {
  const g = game({ columns: [[c(12, COEUR)], [c(13, COEUR), c(12, PIQUE)]] });
  assert.ok(!R.canMove(g, at(0, 0), col(5)));
  assert.ok(R.move(g, at(1, 0), col(5)));
  assert.equal(g.columns[5].length, 2);
});

test('on déplace une suite, ou une partie, et la carte cachée se retourne', () => {
  const g = game({ columns: [[hidden(4, PIQUE), c(8, PIQUE), c(7, COEUR)], [c(9, CARREAU)], [c(8, TREFLE)]] });
  assert.ok(R.canMove(g, at(0, 2), col(2)));
  assert.ok(R.move(g, at(0, 1), col(1)));
  assert.deepEqual(g.columns[1].map((x) => x.rank), [9, 8, 7]);
  assert.ok(g.columns[0][0].up);
});

test('une suite cassée ou une carte cachée ne se déplace pas', () => {
  const g = game({ columns: [[hidden(8, PIQUE), c(8, PIQUE), c(11, COEUR)], [c(9, CARREAU)]] });
  assert.equal(R.cardsFrom(g, at(0, 1)), null);
  assert.equal(R.cardsFrom(g, at(0, 0)), null);
  assert.ok(!R.move(g, at(0, 1), col(1)));
});

test('les as découverts montent seuls, en chaîne, sur deux fondations par famille', () => {
  const g = game({ columns: [[hidden(5, PIQUE), hidden(1, COEUR), c(1, COEUR)]] });
  R.settle(g);
  assert.equal(g.foundations[1].length, 1);
  assert.equal(g.foundations[5].length, 1);
  assert.ok(g.columns[0].length === 1 && g.columns[0][0].up);
});

test('mise en place : un as visible reste en place jusqu\'à ce que le joueur le monte', () => {
  let seen = 0;
  for (let seed = 0; seed < 50; seed++) {
    const g = R.newGame(seeded(seed));
    assert.ok(g.foundations.every((p) => !p.length));
    assert.equal(R.hiddenCount(g), 55);
    seen += g.columns.filter((x) => x.at(-1).rank === 1).length;
  }
  assert.ok(seen > 0);

  const g = game({ columns: [[c(1, COEUR)], [hidden(1, PIQUE), c(7, COEUR)], [c(8, PIQUE)]] });
  assert.ok(R.move(g, at(1, 1), col(2)));
  assert.equal(g.foundations[0].length, 1); // l'as découvert en jouant monte seul
  assert.equal(g.columns[0].length, 1);     // celui de départ attend
  assert.ok(R.move(g, at(0, 0), fond(1)));
  assert.equal(g.foundations[1].length, 1);
});

test('fondation : même famille, ordre croissant, une seule carte à la fois', () => {
  const g = game({
    columns: [[c(2, COEUR)], [c(2, CARREAU)], [c(3, COEUR)], [c(3, PIQUE), c(2, COEUR)]],
    foundations: [[], pile(COEUR, 1)],
  });
  assert.ok(R.canMove(g, at(0, 0), fond(1)));
  assert.ok(!R.canMove(g, at(1, 0), fond(1)));
  assert.ok(!R.canMove(g, at(2, 0), fond(1)));
  assert.ok(!R.canMove(g, at(3, 0), fond(1)));
  assert.ok(!R.canMove(g, at(0, 0), fond(5)));
});

test('on reprend une carte de fondation pour la reposer dans le jeu', () => {
  const g = game({ columns: [[c(9, COEUR)], [c(7, CARREAU)]], foundations: [[], [], pile(TREFLE, 8)] });
  assert.ok(R.move(g, fond(2), col(0)));
  assert.ok(R.move(g, at(1, 0), col(0)));
  assert.deepEqual(g.columns[0].map((x) => x.rank), [9, 8, 7]);
  assert.equal(g.foundations[2].length, 7);
});

test('pioche : évite les rois visibles au fond, sert les vides et les rois cachés', () => {
  const g = game({
    columns: [[c(13, PIQUE), c(12, COEUR)], [], [hidden(13, PIQUE), c(4, COEUR)], [c(5, COEUR), c(13, COEUR)]],
    stock: Array.from({ length: 20 }, () => hidden(6, PIQUE)),
  });
  assert.ok(R.dealStock(g));
  assert.deepEqual(g.columns.map((x) => x.length), [2, 1, 3, 3, 1, 1, 1, 1, 1, 1, 1]);
  assert.equal(g.stock.length, 10);
  assert.ok(g.columns[1][0].up);
});

test('dernière distribution : de gauche à droite, puis plus rien', () => {
  const g = game({ stock: [hidden(3, PIQUE), hidden(4, PIQUE)] });
  assert.ok(R.dealStock(g));
  assert.deepEqual(g.columns.map((x) => x.length), [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.ok(!R.dealStock(g));
});

test('fin automatique proposée seulement si elle aboutit', () => {
  const almost = () => [0, 1, 2, 3, 0, 1, 2, 3].map((s, i) => pile(s, i === 0 ? 11 : 13));
  const ok = game({ columns: [[c(13, PIQUE)], [c(12, PIQUE)]], foundations: almost() });
  assert.ok(R.canFinish(ok));
  while (R.autoStep(ok));
  assert.ok(R.isWon(ok));
  assert.ok(!R.canFinish(ok));
  const blocked = game({ columns: [[c(12, PIQUE), c(13, PIQUE)]], foundations: almost() });
  assert.ok(!R.canFinish(blocked));
});

test('500 parties au hasard : aucune carte perdue ni dupliquée', () => {
  for (let seed = 0; seed < 500; seed++) {
    const random = seeded(seed);
    const g = R.newGame(random);
    for (let step = 0; step < 150; step++) {
      const moves = [];
      g.columns.forEach((x, i) => x.forEach((_, index) => {
        for (const to of R.legalTargets(g, at(i, index))) moves.push([at(i, index), to]);
      }));
      g.foundations.forEach((_, f) => {
        for (const to of R.legalTargets(g, fond(f))) moves.push([fond(f), to]);
      });
      if (moves.length && random() > 0.05) assert.ok(R.move(g, ...moves[Math.floor(random() * moves.length)]));
      else if (!R.dealStock(g) && !moves.length) break;
      const all = [...g.columns, ...g.foundations, g.stock].flat();
      assert.equal(all.length, 104);
      assert.equal(new Set(all.map((x) => x.id)).size, 104);
      for (const x of g.columns) if (x.length) assert.ok(x.at(-1).up);
      g.foundations.forEach((p, f) => p.forEach((x, i) => assert.ok(x.rank === i + 1 && x.suit === f % 4)));
    }
  }
});
