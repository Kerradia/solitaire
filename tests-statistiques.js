// Statistiques. Utilise `seeded` et `playRandomly`, définis dans les autres tests.
test('statistiques : victoires, séries et records, séparés par mélange', () => {
  let s = Statistiques.load(null);
  s = Statistiques.addWin(s, 'parfait', { moves: 150, elapsed: 60000.4, hints: 0 });
  s = Statistiques.addWin(s, 'parfait', { moves: 120, elapsed: 90000, hints: 3 });
  s = Statistiques.addWin(s, 'main', { moves: 99, elapsed: 30000, hints: 1 });
  s = Statistiques.addLoss(s, 'parfait');
  s = Statistiques.addWin(s, 'parfait', { moves: 200, elapsed: 80000, hints: 0 });
  assert.deepEqual(s, {
    parfait: { won: 3, lost: 1, wonWithoutHint: 2, streak: 1, bestStreak: 2, bestTime: 60000, fewestMoves: 120 },
    main: { won: 1, lost: 0, wonWithoutHint: 0, streak: 1, bestStreak: 1, bestTime: 30000, fewestMoves: 99 },
  });
  assert.deepEqual(Statistiques.load(JSON.stringify(s)), s);
});

test('statistiques d\'avant la séparation : reprises dans le mélange parfait', () => {
  const old = { won: 2, lost: 5, wonWithoutHint: 1, streak: 0, bestStreak: 2, bestTime: 1000, fewestMoves: 130 };
  const s = Statistiques.load(JSON.stringify(old));
  assert.deepEqual(s.parfait, old);
  assert.equal(s.main.won + s.main.lost, 0);
});

test('statistiques absentes ou abîmées : on repart de zéro', () => {
  for (const bad of [null, '', '{', '{}', '5', '{"won":-1}', '[]', '{"main":3}']) {
    const s = Statistiques.load(bad);
    assert.equal(s.parfait.won + s.main.won, 0);
  }
});

test('la partie retient son mélange, même sauvegardée ou recommencée', () => {
  const first = Partie.create(seeded(13));
  assert.equal(first.shuffle, 'parfait');
  const next = Partie.create(seeded(14), first.game);
  playRandomly(next, seeded(15), 5);
  Partie.restart(next);
  assert.equal(Partie.load(Partie.save(next)).shuffle, 'main');
});
test('abandon : seulement si la donne a été jouée et pas encore gagnée', () => {
  const partie = Partie.create(seeded(8));
  assert.ok(!Partie.isAbandon(partie));
  playRandomly(partie, seeded(9), 5);
  assert.ok(Partie.isAbandon(partie));
  Partie.restart(partie);
  assert.ok(Partie.isAbandon(partie));
  assert.ok(Partie.isAbandon(Partie.load(Partie.save(partie))));
  partie.won = true;
  Partie.restart(partie);
  assert.ok(!Partie.isAbandon(Partie.load(Partie.save(partie))));
});