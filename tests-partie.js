// Historique et sauvegarde. Utilise `seeded` et `at`, définis dans tests.js.

// Joue des coups au hasard et renvoie les états successifs, départ compris.
function playRandomly(partie, random, steps) {
  const states = [Partie.encode(partie.game)];
  for (let step = 0; step < steps; step++) {
    const moves = [];
    partie.game.columns.forEach((x, i) => x.forEach((_, index) => {
      for (const to of Regles.legalTargets(partie.game, at(i, index))) moves.push([at(i, index), to]);
    }));
    const deal = !moves.length || random() < 0.1;
    const played = Partie.play(partie, (g) => (deal
      ? Regles.dealStock(g)
      : Regles.move(g, ...moves[Math.floor(random() * moves.length)])));
    if (played) states.push(Partie.encode(partie.game));
  }
  return states;
}

test('annulation : chaque état est retrouvé à l\'identique jusqu\'à la donne', () => {
  for (let seed = 0; seed < 30; seed++) {
    const random = seeded(seed);
    const partie = Partie.create(random);
    const states = playRandomly(partie, random, 60);
    assert.ok(states.length > 3);
    assert.equal(partie.history.length, states.length - 1);
    while (partie.history.length) {
      states.pop();
      assert.ok(Partie.undo(partie));
      assert.equal(Partie.encode(partie.game), states[states.length - 1]);
    }
    assert.equal(states.length, 1);
    assert.ok(!Partie.undo(partie));
  }
});

test('un coup refusé ne compte pas', () => {
  const partie = Partie.create(seeded(1));
  assert.ok(!Partie.play(partie, (g) => Regles.move(g, at(0, 0), at(1, 0))));
  assert.equal(partie.history.length, 0);
});

test('recommencer : même donne, compteurs à zéro', () => {
  const partie = Partie.create(seeded(2));
  const states = playRandomly(partie, seeded(3), 30);
  partie.elapsed = 5000;
  partie.hints = 3;
  Partie.restart(partie);
  assert.equal(Partie.encode(partie.game), states[0]);
  assert.equal(partie.history.length, 0);
  assert.equal(partie.elapsed, 0);
  assert.equal(partie.hints, 0);
});

test('sauvegarde : la partie rechargée est identique et reste annulable', () => {
  const partie = Partie.create(seeded(4));
  const states = playRandomly(partie, seeded(5), 30);
  partie.elapsed = 61000;
  partie.hints = 2;
  const loaded = Partie.load(Partie.save(partie));
  assert.equal(Partie.save(loaded), Partie.save(partie));
  Partie.undo(loaded);
  assert.equal(Partie.encode(loaded.game), states[states.length - 2]);
});

test('sauvegarde : une ancienne partie sans compteur d\'indices reste lisible', () => {
  const data = JSON.parse(Partie.save(Partie.create(seeded(7))));
  delete data.hints;
  assert.equal(Partie.load(JSON.stringify(data)).hints, 0);
});

test('sauvegarde absente ou abîmée : ignorée', () => {
  const text = Partie.save(Partie.create(seeded(6)));
  const data = JSON.parse(text);
  const [columns, foundations, stock] = JSON.parse(data.game);
  const withStock = (list) => JSON.stringify({ ...data, game: JSON.stringify([columns, foundations, list]) });
  assert.ok(Partie.load(text));
  for (const bad of [null, '', '{}', text.slice(0, -20), withStock(stock.slice(1)),
    withStock([stock[1], ...stock.slice(1)]), JSON.stringify({ ...data, history: ['x'] })]) {
    assert.equal(Partie.load(bad), null);
  }
});

test('mélange à la main : mêmes 104 cartes, donne normale, partie précédente intacte', () => {
  const partie = Partie.create(seeded(10));
  playRandomly(partie, seeded(11), 60);
  const before = Partie.encode(partie.game);
  const next = Partie.create(seeded(12), partie.game);
  assert.equal(Partie.encode(partie.game), before);
  assert.ok(Partie.load(Partie.save(next))); // vérifie aussi les 104 cartes
  assert.deepEqual(next.game.columns.map((x) => x.length), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(Regles.hiddenCount(next.game), 55);
  assert.ok(next.game.stock.every((x) => !x.up));
});

test('mélange à la main : des cartes voisines le restent, bien plus qu\'avec un mélange parfait', () => {
  const neighbours = (shuffle) => {
    let kept = 0;
    for (let seed = 0; seed < 200; seed++) {
      const ids = shuffle(Regles.createDeck(), seeded(seed)).map((x) => x.id);
      for (let i = 1; i < ids.length; i++) if (ids[i] === ids[i - 1] + 1) kept++;
    }
    return kept / 200;
  };
  const byHand = neighbours(Regles.handShuffle);
  const perfect = neighbours(Regles.shuffle);
  assert.ok(perfect < 2);
  assert.ok(byHand > 3 * perfect && byHand < 30);
});