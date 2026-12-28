// Une partie en cours : état du jeu, historique des coups et temps écoulé.
//
// { game, history: états précédents encodés, elapsed: millisecondes, hints: indices utilisés }
// tried : la donne a déjà été recommencée ; won : sa victoire est déjà comptée.
// shuffle : mélange de la donne, 'parfait' ou 'main', pour les statistiques.
// Le nombre de coups est la longueur de l'historique, et la donne de départ
// en est le premier état.
const Partie = (() => {
  const VERSION = 1;

  // Une carte tient en un nombre : identifiant × 2, plus 1 si elle est visible.
  function encode(game) {
    const pack = (list) => list.map((card) => card.id * 2 + (card.up ? 1 : 0));
    return JSON.stringify([game.columns.map(pack), game.foundations.map(pack), pack(game.stock)]);
  }

  // Lève une erreur si le texte ne décrit pas un jeu complet et cohérent.
  function decode(text) {
    const deck = Regles.createDeck();
    const seen = new Set();
    const unpack = (list) => list.map((n) => {
      const card = deck[n >> 1];
      if (!card || seen.has(card.id)) throw new Error('carte inconnue ou en double');
      seen.add(card.id);
      card.up = n % 2 === 1;
      return card;
    });
    const [columns, foundations, stock] = JSON.parse(text);
    const game = {
      columns: columns.map(unpack),
      foundations: foundations.map(unpack),
      stock: unpack(stock),
    };
    const ordered = game.foundations.every((pile, f) => pile.every(
      (card, i) => card.rank === i + 1 && card.suit === Regles.foundationSuit(f)));
    if (seen.size !== 104 || !ordered ||
        columns.length !== Regles.COLUMNS || foundations.length !== Regles.FOUNDATIONS) {
      throw new Error('jeu incohérent');
    }
    return game;
  }

  // Avec `previous`, le jeu précédent est ramassé et mélangé à la main.
  function create(random, previous = null) {
    const game = previous
      ? Regles.deal(Regles.handShuffle(Regles.gather(previous), random))
      : Regles.newGame(random);
    const shuffle = previous ? 'main' : 'parfait';
    return { game, history: [], elapsed: 0, hints: 0, tried: false, won: false, shuffle };
  }

  // Changer de donne maintenant compterait-il comme un abandon ?
  const isAbandon = (partie) => !partie.won && (partie.tried || partie.history.length > 0);

  // `action` modifie le jeu et renvoie false si le coup est refusé.
  function play(partie, action) {
    const before = encode(partie.game);
    if (!action(partie.game)) return false;
    partie.history.push(before);
    return true;
  }

  function undo(partie) {
    if (!partie.history.length) return false;
    partie.game = decode(partie.history.pop());
    return true;
  }

  function restart(partie) {
    if (partie.history.length) {
      partie.game = decode(partie.history[0]);
      partie.tried = true;
    }
    partie.history = [];
    partie.elapsed = 0;
    partie.hints = 0;
  }

  function save(partie) {
    return JSON.stringify({
      version: VERSION,
      game: encode(partie.game),
      history: partie.history,
      elapsed: Math.round(partie.elapsed),
      hints: partie.hints,
      tried: partie.tried,
      won: partie.won,
      shuffle: partie.shuffle,
    });
  }

  // Renvoie null si la sauvegarde est absente ou abîmée.
  function load(text) {
    try {
      // Les champs avec une valeur par défaut manquent dans les premières sauvegardes.
      const {
        version, game, history, elapsed, hints = 0, tried = false, won = false, shuffle = 'parfait',
      } = JSON.parse(text);
      if (version !== VERSION || !Number.isFinite(elapsed) || elapsed < 0) return null;
      if (!Number.isInteger(hints) || hints < 0) return null;
      if (shuffle !== 'parfait' && shuffle !== 'main') return null;
      history.forEach(decode);
      return { game: decode(game), history, elapsed, hints, tried: Boolean(tried), won: Boolean(won), shuffle };
    } catch {
      return null;
    }
  }

  return { encode, create, isAbandon, play, undo, restart, save, load };
})();
