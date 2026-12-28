// Textes du jeu en français et en anglais. Les règles du jeu, plus longues,
// sont dans index.html : un bloc .rules par langue.
//
// Un texte est une chaîne, ou une fonction si des valeurs s'y insèrent.
// Dans la page, data-text, data-label et data-tip donnent la clé du contenu,
// de aria-label et de title. `use` les remplit tous dans la langue choisie.
const Textes = (() => {
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

  const FR_SUITS = ['pique', 'cœur', 'trèfle', 'carreau'];
  const FR_RANKS = { 1: "l'as", 11: 'le valet', 12: 'la dame', 13: 'le roi' };
  const EN_SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
  const EN_RANKS = { 1: 'ace', 11: 'jack', 12: 'queen', 13: 'king' };

  const TEXTS = {
    fr: {
      title: 'Solitaire à deux jeux',
      heading: 'Solitaire',
      movesLabel: 'Coups :',
      hintsLabel: 'Indices :',
      timeLabel: 'Temps :',
      status: (stock, hidden) => `Pioche : ${stock} · Cachées : ${hidden}`,

      finish: 'Terminer',
      hint: 'Indice',
      hintTip: 'Touche I',
      undo: 'Annuler',
      undoTip: 'Ctrl + Z',
      restart: 'Recommencer',
      restartTip: 'Reprendre la même donne depuis le début',
      menu: 'Menu',
      rules: 'Règles',
      rulesTitle: 'Règles et conseils',
      stats: 'Statistiques',
      settings: 'Réglages',
      fullscreen: 'Plein écran',
      exitFullscreen: 'Quitter le plein écran',
      newGame: 'Nouvelle partie',
      close: 'Fermer',
      keepPlaying: 'Continuer la partie',

      dealStock: 'Distribuer la pioche',
      foundation: (suit) => `Fondation ${FR_SUITS[suit]}`,
      rank: (rank) => ({ 1: 'A', 11: 'V', 12: 'D', 13: 'R' })[rank] || String(rank),
      card: ({ rank, suit }) => `${FR_RANKS[rank] || `le ${rank}`} de ${FR_SUITS[suit]}`,

      wonTitle: 'Bravo, partie gagnée !',
      wonText: (moves, time, hints) => `Les 104 cartes sont sur les fondations, en ${plural(moves, 'coup', 'coups')} et ${time}, ${
        hints ? `avec ${plural(hints, 'indice', 'indices')}` : 'sans indice'}.`,
      newGameTitle: 'Nouvelle partie ?',
      newGameErased: 'La partie en cours sera effacée.',
      newGameLost: 'La partie en cours comptera comme abandonnée.',
      restartTitle: 'Recommencer ?',
      restartText: 'Vous reprendrez la même donne depuis le début. Vos coups seront effacés.',

      blockedHidden: 'Partie bloquée : aucune suite de coups ne permet de découvrir une nouvelle carte. Vous pouvez annuler des coups pour tenter un autre chemin.',
      blockedFoundations: 'Partie bloquée : aucune suite de coups ne permet de compléter les fondations. Vous pouvez annuler des coups pour tenter un autre chemin.',

      hintNone: 'Pas d\'indice : aucun coup utile trouvé.',
      hintDeal: 'Indice : distribuez la pioche.',
      hintMove: (what, where) => `Indice : posez ${what} ${where}.`,
      hintTakeBack: (what, where) => `Indice : reprenez ${what} sur la fondation, à poser ${where}.`,
      withRun: (card) => `${card} et sa suite`,
      ontoFoundation: 'sur sa fondation',
      ontoCard: (card) => `sur ${card}`,
      ontoEmpty: 'dans la colonne vide',

      statsShuffle: 'Mélange',
      statsPerfect: 'Parfait',
      statsByHand: 'À la main',
      statsWon: 'Parties gagnées',
      statsRate: (won, total) => `${won} sur ${total} (${Math.round(100 * won / total)} %)`,
      statsNoHint: 'Gagnées sans indice',
      statsLost: 'Abandonnées',
      statsStreak: 'Série de victoires en cours',
      statsBestStreak: 'Meilleure série',
      statsBestTime: 'Meilleur temps',
      statsFewestMoves: 'Victoire en moins de coups',
      moves: (n) => plural(n, 'coup', 'coups'),
      statsNote: 'Une donne compte une seule fois, même recommencée. En changer après avoir joué compte comme un abandon.',

      language: 'Langue',
      'language.auto': 'Langue du navigateur',
      'language.fr': 'Français',
      'language.en': 'English',
      shuffle: 'Mélange, à partir de la prochaine donne',
      'shuffle.parfait': 'Parfait : chaque donne est tirée entièrement au hasard.',
      'shuffle.main': 'À la main : les cartes de la partie précédente sont ramassées et mélangées imparfaitement. Des suites peuvent subsister.',
      table: 'Couleur du tapis',
      'table.vert': 'Vert',
      'table.bleu': 'Bleu',
      'table.bordeaux': 'Bordeaux',
      'table.ardoise': 'Ardoise',
      'table.prune': 'Prune',
      'table.brun': 'Brun',
      center: 'Au centre des cartes',
      'center.valeur': 'Valeur',
      'center.symbole': 'Symbole',
      back: 'Dos des cartes',
      'back.bordeaux': 'Bordeaux',
      'back.bleu': 'Bleu',
      'back.nuit': 'Nuit',
      'back.cuivre': 'Cuivre',
      'back.violet': 'Violet',
      'back.ivoire': 'Ivoire',
    },

    en: {
      title: 'Two-Deck Solitaire',
      heading: 'Solitaire',
      movesLabel: 'Moves:',
      hintsLabel: 'Hints:',
      timeLabel: 'Time:',
      status: (stock, hidden) => `Stock: ${stock} · Face down: ${hidden}`,

      finish: 'Finish',
      hint: 'Hint',
      hintTip: 'I key',
      undo: 'Undo',
      undoTip: 'Ctrl + Z',
      restart: 'Restart',
      restartTip: 'Play the same deal again from the start',
      menu: 'Menu',
      rules: 'Rules',
      rulesTitle: 'Rules and tips',
      stats: 'Statistics',
      settings: 'Settings',
      fullscreen: 'Full screen',
      exitFullscreen: 'Exit full screen',
      newGame: 'New game',
      close: 'Close',
      keepPlaying: 'Keep playing',

      dealStock: 'Deal from the stock',
      foundation: (suit) => `Foundation: ${EN_SUITS[suit]}`,
      rank: (rank) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank] || String(rank),
      card: ({ rank, suit }) => `the ${EN_RANKS[rank] || rank} of ${EN_SUITS[suit]}`,

      wonTitle: 'Well done, you won!',
      wonText: (moves, time, hints) => `All 104 cards are on the foundations, in ${plural(moves, 'move', 'moves')} and ${time}, ${
        hints ? `with ${plural(hints, 'hint', 'hints')}` : 'without hints'}.`,
      newGameTitle: 'New game?',
      newGameErased: 'The current game will be erased.',
      newGameLost: 'The current game will count as abandoned.',
      restartTitle: 'Restart?',
      restartText: 'You will play the same deal again from the start. Your moves will be erased.',

      blockedHidden: 'No way forward: no sequence of moves can reveal another card. You can undo moves to try a different path.',
      blockedFoundations: 'No way forward: no sequence of moves can complete the foundations. You can undo moves to try a different path.',

      hintNone: 'No hint: no useful move found.',
      hintDeal: 'Hint: deal from the stock.',
      hintMove: (what, where) => `Hint: move ${what} ${where}.`,
      hintTakeBack: (what, where) => `Hint: take ${what} back from the foundation and move it ${where}.`,
      withRun: (card) => `${card} and its run`,
      ontoFoundation: 'to its foundation',
      ontoCard: (card) => `onto ${card}`,
      ontoEmpty: 'to the empty column',

      statsShuffle: 'Shuffle',
      statsPerfect: 'Perfect',
      statsByHand: 'By hand',
      statsWon: 'Games won',
      statsRate: (won, total) => `${won} of ${total} (${Math.round(100 * won / total)}%)`,
      statsNoHint: 'Won without hints',
      statsLost: 'Abandoned',
      statsStreak: 'Current winning streak',
      statsBestStreak: 'Best streak',
      statsBestTime: 'Best time',
      statsFewestMoves: 'Fewest moves in a win',
      moves: (n) => plural(n, 'move', 'moves'),
      statsNote: 'Each deal counts once, even if restarted. Leaving a deal after playing a move counts as abandoning it.',

      language: 'Language',
      'language.auto': 'Browser language',
      'language.fr': 'Français',
      'language.en': 'English',
      shuffle: 'Shuffle, from the next deal',
      'shuffle.parfait': 'Perfect: every deal is completely random.',
      'shuffle.main': 'By hand: the cards from the previous game are gathered and shuffled imperfectly. Some runs may survive.',
      table: 'Table color',
      'table.vert': 'Green',
      'table.bleu': 'Blue',
      'table.bordeaux': 'Burgundy',
      'table.ardoise': 'Slate',
      'table.prune': 'Plum',
      'table.brun': 'Brown',
      center: 'Center of the cards',
      'center.valeur': 'Rank',
      'center.symbole': 'Suit',
      back: 'Card backs',
      'back.bordeaux': 'Burgundy',
      'back.bleu': 'Blue',
      'back.nuit': 'Night',
      'back.cuivre': 'Copper',
      'back.violet': 'Purple',
      'back.ivoire': 'Ivory',
    },
  };

  let current = 'fr';

  function translate(lang, key, ...values) {
    const text = TEXTS[lang][key];
    return typeof text === 'function' ? text(...values) : text;
  }
  const t = (key, ...values) => translate(current, key, ...values);

  // Première langue du navigateur que le jeu connaît, sinon l'anglais.
  function detect(languages) {
    const known = languages.map((tag) => tag.toLowerCase().split('-')[0]).find((lang) => lang in TEXTS);
    return known || 'en';
  }

  // `choice` : 'auto', 'fr' ou 'en'.
  function use(choice) {
    current = choice in TEXTS ? choice : detect(navigator.languages || [navigator.language || 'en']);
    document.documentElement.lang = current;
    document.title = t('title');
    for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
    for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
    for (const el of document.querySelectorAll('[data-tip]')) el.title = t(el.dataset.tip);
    for (const el of document.querySelectorAll('.rules')) el.hidden = el.lang !== current;
    // jeu.js met à jour ce qui dépend de la partie.
    document.dispatchEvent(new Event('langue'));
  }

  return { TEXTS, translate, t, detect, use };
})();
