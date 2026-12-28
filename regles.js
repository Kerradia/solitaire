// Règles du solitaire, sans aucun affichage.
//
// Carte      : { id, rank: 1 (as) à 13 (roi), suit: 0..3, up: visible ? }
// Partie     : { columns: 11 listes, stock: liste, foundations: 8 listes }
// Une source : { type: 'column', col, index } ou { type: 'foundation', f }
// Une cible  : { type: 'column', col }        ou { type: 'foundation', f }
const Regles = (() => {
  const COLUMNS = 11;
  const FOUNDATIONS = 8;
  const KING = 13;
  const SUITS = ['pique', 'cœur', 'trèfle', 'carreau']; // impair = rouge

  const isRed = (card) => card.suit % 2 === 1;
  const last = (list) => list[list.length - 1];
  // Chaque famille a deux fondations : f et f + 4.
  const foundationSuit = (f) => f % 4;

  function createDeck() {
    const deck = [];
    for (let i = 0; i < 104; i++) {
      deck.push({ id: i, rank: (i % 13) + 1, suit: Math.floor(i / 13) % 4, up: false });
    }
    return deck;
  }

  function shuffle(deck, random = Math.random) {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  // Ramasse les cartes telles qu'elles sont posées : fondations, colonnes, puis pioche.
  // Les suites formées pendant la partie restent donc groupées dans le paquet.
  const gather = (game) => [...game.foundations, ...game.columns, game.stock].flat()
    .map((card) => ({ ...card, up: false }));

  // Mélange à l'américaine : on coupe vers le milieu, puis les deux moitiés
  // s'imbriquent, chaque carte tombant plus souvent du tas le plus épais.
  function riffle(deck, random) {
    let cut = 0;
    for (let i = 0; i < deck.length; i++) if (random() < 0.5) cut++;
    const left = deck.slice(0, cut);
    const right = deck.slice(cut);
    const mixed = [];
    while (left.length || right.length) {
      const fromLeft = random() * (left.length + right.length) < left.length;
      mixed.push((fromLeft ? left : right).shift());
    }
    return mixed;
  }

  // Trois passages, chacun suivi d'une coupe : environ une carte sur huit garde sa
  // voisine. Avec cinq, la simulation ne voit plus de différence avec un mélange parfait.
  function handShuffle(deck, random = Math.random, passes = 3) {
    let cards = deck;
    for (let i = 0; i < passes; i++) {
      cards = riffle(cards, random);
      const cut = Math.floor(random() * cards.length);
      cards = [...cards.slice(cut), ...cards.slice(0, cut)];
    }
    return cards;
  }

  // Première carte distribuée = première du paquet.
  function deal(deck) {
    const cards = deck.slice();
    const columns = Array.from({ length: COLUMNS }, () => []);
    for (let size = COLUMNS; size >= 1; size--) {
      for (let col = 0; col < size; col++) {
        const card = cards.shift();
        card.up = col === size - 1;
        columns[col].push(card);
      }
    }
    return {
      columns,
      stock: cards,
      foundations: Array.from({ length: FOUNDATIONS }, () => []),
    };
  }

  // Un as visible à la mise en place reste dans sa colonne : au joueur de le monter.
  const newGame = (random) => deal(shuffle(createDeck(), random));

  // Retourne les cartes découvertes et monte les as, tant qu'il y en a. À n'appeler
  // que sur les colonnes que le coup vient de changer.
  function settle(game, columns = game.columns) {
    for (const column of columns) {
      while (column.length) {
        const card = last(column);
        card.up = true;
        if (card.rank !== 1) break;
        const f = game.foundations.findIndex((p, i) => !p.length && foundationSuit(i) === card.suit);
        game.foundations[f].push(column.pop());
      }
    }
  }

  // Cartes emportées depuis une source, ou null si elles ne sont pas déplaçables.
  function cardsFrom(game, from) {
    if (from.type === 'foundation') {
      const card = last(game.foundations[from.f]);
      // Reprendre un as ne sert à rien : aucune carte ne se pose dessus.
      return card && card.rank > 1 ? [card] : null;
    }
    const cards = game.columns[from.col].slice(from.index);
    if (!cards.length || !cards[0].up) return null;
    for (let i = 1; i < cards.length; i++) {
      if (!follows(cards[i], cards[i - 1])) return null;
    }
    return cards;
  }

  // `card` peut-elle être posée sur `under` dans une colonne ?
  function follows(card, under) {
    return under.up && card.rank === under.rank - 1 && isRed(card) !== isRed(under);
  }

  function canMove(game, from, to) {
    const cards = cardsFrom(game, from);
    if (!cards) return false;
    if (to.type === 'foundation') {
      const pile = game.foundations[to.f];
      return from.type === 'column' && cards.length === 1 &&
        cards[0].suit === foundationSuit(to.f) && cards[0].rank === pile.length + 1;
    }
    if (from.type === 'column' && from.col === to.col) return false;
    const column = game.columns[to.col];
    return column.length ? follows(cards[0], last(column)) : cards[0].rank === KING;
  }

  function legalTargets(game, from) {
    const targets = [];
    for (let f = 0; f < FOUNDATIONS; f++) targets.push({ type: 'foundation', f });
    for (let col = 0; col < COLUMNS; col++) targets.push({ type: 'column', col });
    return targets.filter((to) => canMove(game, from, to));
  }

  function move(game, from, to) {
    if (!canMove(game, from, to)) return false;
    const source = from.type === 'column' ? game.columns[from.col] : game.foundations[from.f];
    const cards = source.splice(from.type === 'column' ? from.index : source.length - 1);
    const target = to.type === 'column' ? game.columns[to.col] : game.foundations[to.f];
    target.push(...cards);
    if (from.type === 'column') settle(game, [source]);
    return true;
  }

  // Une colonne dont le fond est un roi visible ne reçoit pas de carte de la pioche.
  function receivesStock(column) {
    return !(column.length && column[0].up && column[0].rank === KING);
  }

  function dealStock(game) {
    if (!game.stock.length) return false;
    const served = game.columns.filter(receivesStock).slice(0, game.stock.length);
    for (const column of served) {
      const card = game.stock.shift();
      card.up = true;
      column.push(card);
    }
    settle(game, served);
    return true;
  }

  // Envoie une carte de colonne sur une fondation. Renvoie false si aucune ne peut monter.
  function autoStep(game) {
    for (let col = 0; col < COLUMNS; col++) {
      if (!game.columns[col].length) continue;
      const from = { type: 'column', col, index: game.columns[col].length - 1 };
      const to = legalTargets(game, from).find((t) => t.type === 'foundation');
      if (to) return move(game, from, to);
    }
    return false;
  }

  const hiddenCount = (game) => game.columns.flat().filter((c) => !c.up).length;
  const isWon = (game) => game.foundations.every((pile) => pile.length === 13);

  // Vrai si tout est découvert et que les fondations suffisent pour finir.
  function canFinish(game) {
    if (isWon(game) || game.stock.length || hiddenCount(game)) return false;
    const copy = JSON.parse(JSON.stringify(game));
    while (autoStep(copy));
    return isWon(copy);
  }

  return {
    COLUMNS, FOUNDATIONS, SUITS, isRed, foundationSuit, createDeck, shuffle, gather, handShuffle, deal, newGame,
    settle, cardsFrom, canMove, legalTargets, move, receivesStock, dealStock, autoStep,
    hiddenCount, isWon, canFinish,
  };
})();
