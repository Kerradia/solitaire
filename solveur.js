// Joueur automatique, pour estimer la difficulté du jeu.
//
// Deux façons de jouer :
// - solve : connaît toutes les cartes. S'il gagne, la donne est gagnable.
//   S'il échoue, on ne sait pas, sauf si toutes les possibilités ont été vues.
// - playBlind : ne voit que les cartes découvertes et ne revient jamais en arrière.
//
// Les états sont compacts et jamais modifiés, pour aller vite. `replay` rejoue
// ensuite les coups avec regles.js : c'est ce contrôle qui valide une victoire.
//
// État : { cols, f, stock }
//   cols  : 11 colonnes { cards, down, ... } ; une carte vaut suit * 13 + rang - 1
//   f     : hauteur des 8 fondations, f[suit * 2] et f[suit * 2 + 1]
//   stock : nombre de cartes déjà distribuées
const Solveur = (() => {
  const RANK = Array.from({ length: 52 }, (_, c) => (c % 13) + 1);
  const SUIT = Array.from({ length: 52 }, (_, c) => Math.floor(c / 13));
  const FOLLOWS = Array.from({ length: 52 }, (_, c) => Array.from({ length: 52 },
    (_, u) => RANK[c] === RANK[u] - 1 && SUIT[c] % 2 !== SUIT[u] % 2));

  // Priorités de l'évaluation, choisies par essais comparatifs.
  const DEFAULT = { hidden: 3, broken: 3, blocker: 5, depth: 0, empty: 0, king: 0, foundation: 5, noise: 2 };

  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // `blind` : l'évaluation ignore la valeur des cartes cachées.
  function createSearch(stockCards, weights, random, blind) {
    const w = { ...DEFAULT, ...weights };

    function makeColumn(cards, down) {
      const n = cards.length;
      let h1 = 17 + down, h2 = 91 + down * 7;
      let score = -w.hidden * down;
      let blockers = 0;       // cartes posées sur une plus petite, même cachée
      let lowest = 14;        // plus petite carte rencontrée
      let lowestKnown = 14;   // idem, parmi celles que le joueur connaît
      let run = n ? n - 1 : 0; // début de la suite déplaçable
      let inRun = true;
      for (let i = n - 1; i > 0 && inRun; i--) {
        if (i - 1 >= down && FOLLOWS[cards[i]][cards[i - 1]]) run = i - 1;
        else inRun = false;
      }
      for (let i = 0; i < n; i++) {
        const c = cards[i];
        h1 = Math.imul(h1 ^ (c + 1), 0x01000193);
        h2 = Math.imul(h2 + c + 1, 0x5bd1e995) ^ (h2 >>> 13);
        const known = !blind || i >= down;
        if (known && i > 0 && !((!blind || i - 1 >= down) && FOLLOWS[c][cards[i - 1]])) score -= w.broken;
        if (RANK[c] > lowest) blockers++;
        if (known) {
          score -= w.depth * (n - 1 - i) / RANK[c];
          if (RANK[c] > lowestKnown) score -= w.blocker;
          lowestKnown = Math.min(lowestKnown, RANK[c]);
        }
        lowest = Math.min(lowest, RANK[c]);
      }
      if (!n) score += w.empty;
      else if (down === 0 && RANK[cards[0]] === 13) score += w.king;
      return { cards, down, run, score, blockers, h1, h2 };
    }
    const EMPTY = makeColumn([], 0);

    const scoreOf = (s) => {
      let score = 0;
      for (const col of s.cols) score += col.score;
      for (const n of s.f) score += n * w.foundation;
      return score + random() * w.noise;
    };

    function keyOf(s) {
      let a = s.stock, b = s.stock * 31;
      for (let i = 0; i < 11; i++) {
        a = Math.imul(a ^ s.cols[i].h1, 0x01000193) + i;
        b = Math.imul(b + s.cols[i].h2, 0x5bd1e995) ^ (b >>> 11);
      }
      for (const n of s.f) {
        a = Math.imul(a ^ n, 0x01000193);
        b = Math.imul(b + n, 0x5bd1e995) ^ (b >>> 11);
      }
      return (a >>> 0) * 2097152 + (b >>> 11);
    }

    // Retourne les cartes et monte les as des colonnes changées, comme regles.js.
    // Renvoie le nombre de cartes révélées.
    function settle(s, changedCols) {
      let flips = 0;
      for (const i of changedCols) {
        let { cards, down } = s.cols[i];
        let changed = false;
        while (cards.length) {
          if (down === cards.length) { down--; flips++; changed = true; }
          const top = cards[cards.length - 1];
          if (RANK[top] !== 1) break;
          const f = SUIT[top] * 2;
          s.f[s.f[f] === 0 ? f : f + 1] = 1;
          cards = cards.slice(0, -1);
          changed = true;
        }
        if (changed) s.cols[i] = cards.length ? makeColumn(cards, down) : EMPTY;
      }
      return flips;
    }

    const sourceOf = (move) => (move.from === undefined ? [] : [move.from]);
    const copy = (s) => ({ cols: s.cols.slice(), f: s.f.slice(), stock: s.stock });
    const without = (col, index) => (index ? makeColumn(col.cards.slice(0, index), col.down) : EMPTY);

    // Appelle visit(état avant retournement, coup) pour chaque coup possible hors pioche.
    function eachMove(s, visit) {
      let pruned = false;
      const firstEmpty = s.cols.findIndex((col) => !col.cards.length);
      for (let i = 0; i < 11; i++) {
        const { cards, run, down } = s.cols[i];
        if (!cards.length) continue;
        const top = cards[cards.length - 1];
        const base = SUIT[top] * 2;
        for (let f = base; f < base + 2; f++) {
          if (s.f[f] !== RANK[top] - 1) continue;
          const next = copy(s);
          next.f[f]++;
          next.cols[i] = without(s.cols[i], cards.length - 1);
          visit(next, { from: i, index: cards.length - 1, suit: SUIT[top] });
          break;
        }
        for (let index = run; index < cards.length; index++) {
          // Poser un as sur un 2 n'apporte rien : il peut toujours monter.
          if (RANK[cards[index]] === 1) continue;
          for (let j = 0; j < 11; j++) {
            if (j === i) continue;
            const target = s.cols[j].cards;
            if (target.length) {
              if (!FOLLOWS[cards[index]][target[target.length - 1]]) continue;
            } else {
              if (RANK[cards[index]] !== 13) continue;
              // Seule la position changerait : on ne garde qu'une colonne vide.
              if (index === 0 && down === 0) { pruned = true; continue; }
              if (j !== firstEmpty) { pruned = true; continue; }
            }
            const next = copy(s);
            next.cols[j] = makeColumn(target.concat(cards.slice(index)), s.cols[j].down);
            next.cols[i] = without(s.cols[i], index);
            visit(next, { from: i, index, to: j });
          }
        }
      }
      for (let f = 0; f < 8; f++) {
        if (s.f[f] < 2 || (f % 2 && s.f[f] === s.f[f - 1])) continue;
        const card = (f >> 1) * 13 + s.f[f] - 1;
        for (let j = 0; j < 11; j++) {
          const target = s.cols[j].cards;
          if (target.length ? !FOLLOWS[card][target[target.length - 1]] : (RANK[card] !== 13 || j !== firstEmpty)) continue;
          const next = copy(s);
          next.f[f]--;
          next.cols[j] = makeColumn(target.concat(card), s.cols[j].down);
          visit(next, { suit: f >> 1, height: s.f[f], to: j });
        }
      }
      return pruned;
    }

    function deal(s) {
      const next = copy(s);
      const served = [];
      for (let i = 0; i < 11 && next.stock < stockCards.length; i++) {
        const { cards, down } = s.cols[i];
        if (cards.length && down === 0 && RANK[cards[0]] === 13) continue;
        next.cols[i] = makeColumn(cards.concat(stockCards[next.stock++]), down);
        served.push(i);
      }
      settle(next, served);
      return next;
    }

    // Pioche vide et aucune carte sur une plus petite : tout peut monter.
    // En aveugle, on ne peut l'affirmer que si tout est découvert.
    const isWon = (s) => s.stock === stockCards.length &&
      s.cols.every((col) => !col.blockers && !(blind && col.down));

    // Explore les états atteignables sans piocher, en gardant les `width` meilleurs
    // à chaque profondeur. Avec stopAtReveal, une carte révélée arrête la branche.
    function explore(seeds, { width, patience, stopAtReveal }) {
      const seen = new Set(seeds.map((n) => keyOf(n.s)));
      const pool = seeds.slice();
      const reveals = [];
      let frontier = seeds;
      let best = Math.max(...seeds.map((n) => n.score));
      let complete = true;
      for (let stale = 0; frontier.length && stale < patience; stale++) {
        const children = [];
        for (const node of frontier) {
          let won = null;
          const pruned = eachMove(node.s, (s, move) => {
            if (won) return;
            const blindScore = stopAtReveal ? scoreOf(s) : 0;
            const flips = settle(s, sourceOf(move));
            const key = keyOf(s);
            if (seen.has(key)) return;
            seen.add(key);
            const child = { s, move, parent: node, score: stopAtReveal ? blindScore : scoreOf(s) };
            if (stopAtReveal && flips) {
              // Mieux vaut révéler une colonne presque vide.
              const left = node.s.cols[move.from].down; // avant retournement : rien de caché
              child.score += w.hidden * 1.5 - left * 0.5;
              reveals.push(child);
              return;
            }
            if (isWon(s)) won = child;
            children.push(child);
          });
          if (pruned) complete = false;
          if (won) return { won };
        }
        children.sort((a, b) => b.score - a.score);
        if (children.length > width) { children.length = width; complete = false; }
        if (children.length && children[0].score > best + w.noise) { best = children[0].score; stale = 0; }
        for (const child of children) pool.push(child);
        frontier = children;
      }
      if (frontier.length) complete = false;
      return { pool, reveals, complete };
    }

    // Clé indépendante de l'ordre des colonnes, qui ne compte plus sans pioche.
    function unorderedKey(s) {
      let a = 0, b = 0;
      for (const col of s.cols) {
        a = (a + Math.imul(col.h1 ^ (col.h2 >>> 15), 0x9e3779b1)) | 0;
        b = (b + Math.imul(col.h2 ^ (col.h1 >>> 13), 0x85ebca6b)) | 0;
      }
      for (let f = 0; f < 8; f += 2) {
        const pair = Math.max(s.f[f], s.f[f + 1]) * 14 + Math.min(s.f[f], s.f[f + 1]);
        a = Math.imul(a ^ pair, 0x01000193);
        b = Math.imul(b + pair, 0x5bd1e995) ^ (b >>> 11);
      }
      return (a >>> 0) * 2097152 + (b >>> 11);
    }

    // Parcourt tous les états atteignables, jusqu'à une carte révélée ou une victoire.
    function* findProgress(root, limit) {
      const seen = new Set([unorderedKey(root)]);
      const queue = [root];
      for (let i = 0; i < queue.length; i++) {
        if (isWon(queue[i])) return 'open';
        let revealed = false;
        eachMove(queue[i], (s, move) => {
          if (revealed) return;
          if (settle(s, sourceOf(move))) { revealed = true; return; }
          const key = unorderedKey(s);
          if (!seen.has(key)) { seen.add(key); queue.push(s); }
        });
        if (revealed) return 'open';
        if (queue.length > limit) return 'unknown';
        queue[i] = null;
        if (i % 50 === 49) yield;
      }
      return 'blocked';
    }

    return { makeColumn, scoreOf, settle, deal, isWon, explore, findProgress };
  }

  const code = (card) => card.suit * 13 + card.rank - 1;

  function setup(game, weights, random, blind) {
    const search = createSearch(game.stock.map(code), weights, random, blind);
    const s = {
      cols: game.columns.map((col) => search.makeColumn(col.map(code), col.filter((c) => !c.up).length)),
      f: [0, 0, 0, 0, 0, 0, 0, 0],
      stock: 0,
    };
    game.foundations.forEach((pile, f) => { s.f[(f % 4) * 2 + (f >> 2)] = pile.length; });
    return { search, root: { s, move: null, parent: null, score: search.scoreOf(s) }, total: game.stock.length };
  }

  // La partie est-elle bloquée ? Générateur, pour étaler le calcul dans le temps.
  // Renvoie 'blocked' si, pioche vide, aucune suite de coups ne permet de découvrir
  // une carte ni de finir ; 'open' sinon ; 'unknown' s'il y a trop de possibilités.
  // Les cartes cachées ne sont pas utilisées : un blocage ne révèle rien.
  function* checkBlocked(game, limit = 300000) {
    if (game.stock.length) return 'open';
    const { search, root } = setup(game, {}, () => 0, true);
    return yield* search.findProgress(root.s, limit);
  }

  function movesTo(node) {
    const moves = [];
    for (; node.parent; node = node.parent) moves.push(node.move);
    return moves.reverse();
  }

  // Une recherche à cartes connues. Renvoie { moves } ou { complete }.
  function attempt(game, { width, keep, patience = 14, weights }, random) {
    const { search, root, total } = setup(game, weights, random, false);
    let seeds = [root];
    let complete = true;
    for (;;) {
      const result = search.explore(seeds, { width, patience });
      if (result.won) return { moves: movesTo(result.won) };
      complete = complete && result.complete;
      if (seeds[0].s.stock === total) return { complete };
      result.pool.sort((a, b) => b.score - a.score);
      if (result.pool.length > keep) { result.pool.length = keep; complete = false; }
      seeds = result.pool.map((node) => {
        const s = search.deal(node.s);
        return { s, move: { deal: true }, parent: node, score: search.scoreOf(s) };
      });
      const won = seeds.find((node) => search.isWon(node.s));
      if (won) return { moves: movesTo(won) };
    }
  }

  // Beaucoup d'essais courts aux priorités variées trouvent plus de solutions
  // que quelques essais très larges (mesuré : le gain est faible après 60 essais).
  function solve(game, random, maxTries = 60) {
    for (let tries = 1; tries <= maxTries; tries++) {
      const weights = {};
      for (const name of ['hidden', 'broken', 'blocker', 'foundation', 'noise']) {
        weights[name] = DEFAULT[name] * (0.4 + random() * 1.4);
      }
      if (random() < 0.5) weights.king = random() * 8;
      if (random() < 0.4) weights.empty = random() * 14 - 3;
      if (random() < 0.5) weights.depth = random() * 2.5;
      const width = [60, 120, 250][tries % 3];
      const { moves, complete } = attempt(game, { width, keep: width, patience: 7, weights }, random);
      if (moves) return { status: 'won', moves, tries };
      if (complete) return { status: 'impossible', tries };
    }
    return { status: 'unknown', tries: maxTries };
  }
  // Joue comme une personne : planifie avec ce qui est visible, s'engage, découvre.
  function playBlind(game, random, weights = {}, width = 60) {
    const { search, root, total } = setup(game, weights, random, true);
    let node = root;
    for (;;) {
      if (search.isWon(node.s)) return { status: 'won', moves: movesTo(node) };
      const { won, pool, reveals } = search.explore([node], { width, patience: 14, stopAtReveal: true });
      if (won) return { status: 'won', moves: movesTo(won) };
      const best = (list) => list.reduce((a, b) => (b.score > a.score ? b : a));
      if (reveals.length) {
        node = best(reveals);
      } else if (node.s.stock < total) {
        const from = best(pool);
        const s = search.deal(from.s);
        node = { s, move: { deal: true }, parent: from };
      } else {
        return { status: 'lost', moves: movesTo(node) };
      }
      node.score = search.scoreOf(node.s);
    }
  }

  // Propose une suite de coups avec ce que voit le joueur : jusqu'à découvrir une
  // carte, finir, ou piocher. Liste vide si rien d'utile n'est trouvé.
  function hint(game) {
    const { search, root, total } = setup(game, {}, () => 0, true);
    if (search.isWon(root.s)) {
      const col = root.s.cols.findIndex(({ cards }) => cards.length &&
        root.s.f.some((n, f) => f >> 1 === SUIT[cards[cards.length - 1]] && n === RANK[cards[cards.length - 1]] - 1));
      return col < 0 ? [] : [{ from: col, index: root.s.cols[col].cards.length - 1 }];
    }
    const best = (list) => list.reduce((a, b) => (b.score > a.score ? b : a));
    for (const width of [60, 400]) {
      const { won, pool, reveals } = search.explore([root], { width, patience: 14, stopAtReveal: true });
      if (won) return movesTo(won);
      if (reveals.length) return movesTo(best(reveals));
      if (total) return [...movesTo(best(pool)), { deal: true }];
    }
    return [];
  }

  // Traduit un coup du solveur en source et cible des vraies règles.
  function endpoints(game, m) {
    const from = m.from === undefined
      ? { type: 'foundation', f: game.foundations.findIndex((p, f) => Regles.foundationSuit(f) === m.suit && p.length === m.height) }
      : { type: 'column', col: m.from, index: m.index };
    const to = m.to === undefined
      ? Regles.legalTargets(game, from).find((t) => t.type === 'foundation')
      : { type: 'column', col: m.to };
    return { from, to };
  }

  // Rejoue les coups avec les vraies règles. Modifie `game`, renvoie vrai si gagné.
  function replay(game, moves) {
    for (const m of moves) {
      let done;
      if (m.deal) {
        done = Regles.dealStock(game);
      } else {
        const { from, to } = endpoints(game, m);
        done = Boolean(to) && Regles.move(game, from, to);
      }
      if (!done) return false;
    }
    while (Regles.autoStep(game));
    return Regles.isWon(game);
  }

  return { seeded, solve, playBlind, replay, checkBlocked, hint, endpoints };
})();
