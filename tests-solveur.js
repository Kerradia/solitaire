// Joueur automatique : ses victoires doivent passer le contrôle des vraies règles.
test('solveur : les solutions trouvées sont valides avec les règles du jeu', () => {
  let won = 0;
  for (const seed of [6, 7, 16, 17, 22, 23, 32]) {
    const deal = () => Regles.newGame(Solveur.seeded(seed));
    const result = Solveur.solve(deal(), Solveur.seeded(seed), 5);
    if (result.status !== 'won') continue;
    won++;
    assert.ok(Solveur.replay(deal(), result.moves));
    assert.ok(!Solveur.replay(deal(), result.moves.slice(0, 20)));
  }
  assert.ok(won > 0);
});
// Parties bloquées. `game`, `c`, `hidden` et `pile` sont définis dans tests.js.
function verdict(g, limit) {
  const check = Solveur.checkBlocked(g, limit);
  for (;;) {
    const step = check.next();
    if (step.done) return step.value;
  }
}

// Même question, posée lentement avec les vraies règles, sans le solveur.
function slowVerdict(g, limit) {
  const seen = new Set();
  const queue = [g];
  const keyOf = (x) => JSON.stringify([
    x.columns.map((p) => p.map((k) => [k.rank, k.suit, k.up])).map(String).sort(),
    x.foundations.map((p) => p.length)]);
  const hiddenBefore = Regles.hiddenCount(g);
  seen.add(keyOf(g));
  for (const x of queue) {
    if (Regles.isWon(x) || Regles.canFinish(x)) return 'open';
    const sources = x.foundations.map((_, f) => ({ type: 'foundation', f }));
    x.columns.forEach((p, i) => p.forEach((_, index) => sources.push(at(i, index))));
    for (const from of sources) {
      for (const to of Regles.legalTargets(x, from)) {
        const next = JSON.parse(JSON.stringify(x));
        Regles.move(next, from, to);
        if (Regles.hiddenCount(next) < hiddenBefore) return 'open';
        const key = keyOf(next);
        if (!seen.has(key)) { seen.add(key); queue.push(next); }
      }
    }
    if (queue.length > limit) return 'unknown';
  }
  return 'blocked';
}

const filler = () => Array.from({ length: 9 }, () => [c(5, COEUR)]);

test('blocage : signalé quand aucune carte cachée ne peut être découverte', () => {
  assert.equal(verdict(game({ columns: [[hidden(2, PIQUE), c(5, COEUR)], [c(9, PIQUE)], ...filler()] })), 'blocked');
});

test('blocage : jamais signalé tant qu\'il reste de la pioche', () => {
  assert.equal(verdict(game({
    columns: [[hidden(2, PIQUE), c(5, COEUR)], [c(9, PIQUE)], ...filler()], stock: [hidden(3, PIQUE)],
  })), 'open');
});

test('blocage : tient compte des cartes à reprendre sur les fondations', () => {
  assert.equal(verdict(game({
    columns: [[hidden(2, PIQUE), c(7, CARREAU)], [c(9, COEUR)], ...filler()], foundations: [[], [], pile(TREFLE, 8)],
  })), 'open');
});

test('blocage : tout découvert, mais une dame coincée sous son roi', () => {
  const stuck = [c(12, PIQUE), c(13, PIQUE)];
  assert.equal(verdict(game({ columns: [stuck, [c(5, COEUR)], ...filler()] })), 'blocked');
  assert.equal(verdict(game({ columns: [stuck, [], ...filler()] })), 'open');
});

test('blocage : même verdict que les vraies règles sur des fins de partie réelles', () => {
  const seen = { blocked: 0, open: 0 };
  for (let seed = 1; seed <= 40; seed++) {
    const g = Regles.newGame(Solveur.seeded(seed));
    const { moves } = Solveur.playBlind(Regles.newGame(Solveur.seeded(seed)), Solveur.seeded(seed));
    // On s'arrête quelques coups avant la fin une fois sur deux.
    Solveur.replay(g, seed % 2 ? moves : moves.slice(0, -6));
    if (g.stock.length || Regles.isWon(g)) continue;
    const slow = slowVerdict(g, 150);
    if (slow === 'unknown') continue;
    seen[slow]++;
    assert.equal(verdict(g), slow);
  }
  assert.ok(seen.blocked >= 3 && seen.open >= 3);
});
// Joue la suite proposée. Renvoie false si un coup est refusé.
function playHint(g, moves) {
  return moves.every((m) => {
    if (m.deal) return Regles.dealStock(g);
    const { from, to } = Solveur.endpoints(g, m);
    return Boolean(to) && Regles.move(g, from, to);
  });
}

test('indices : toujours jouables, et les suivre fait toujours avancer la partie', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = Regles.newGame(Solveur.seeded(seed));
    for (;;) {
      const moves = Solveur.hint(g);
      if (!moves.length) break;
      const before = g.stock.length + Regles.hiddenCount(g);
      assert.ok(playHint(g, moves));
      if (Regles.canFinish(g) || Regles.isWon(g)) break;
      assert.ok(g.stock.length + Regles.hiddenCount(g) < before);
    }
  }
});

test('indices : identiques si on échange les cartes cachées, donc rien n\'est révélé', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = Regles.newGame(Solveur.seeded(seed));
    for (let turn = 0; turn < 12; turn++) {
      const moves = Solveur.hint(g);
      if (!moves.length) break;
      const other = JSON.parse(JSON.stringify(g));
      const secret = [...other.columns.flat().filter((x) => !x.up), ...other.stock];
      const values = Regles.shuffle(secret.map((x) => [x.rank, x.suit]), Solveur.seeded(seed + turn));
      secret.forEach((x, i) => { [x.rank, x.suit] = values[i]; });
      assert.deepEqual(Solveur.hint(other), moves);
      assert.ok(playHint(g, moves));
    }
  }
});

test('indices : aucun quand la partie est bloquée', () => {
  assert.deepEqual(Solveur.hint(game({ columns: [[hidden(2, PIQUE), c(5, COEUR)], [c(9, PIQUE)], ...filler()] })), []);
});