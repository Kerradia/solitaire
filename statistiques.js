// Résultats cumulés. Chaque donne compte une seule fois : gagnée, ou abandonnée
// quand on en change après avoir joué au moins un coup.
//
// { parfait: {...}, main: {...} } : un suivi complet par type de mélange.
const Statistiques = (() => {
  const EMPTY = {
    won: 0, lost: 0, wonWithoutHint: 0, streak: 0, bestStreak: 0,
    bestTime: null, fewestMoves: null, // null tant qu'aucune partie n'est gagnée
  };

  const least = (a, b) => (a === null ? b : Math.min(a, b));

  function addWin(stats, shuffle, { moves, elapsed, hints }) {
    const s = stats[shuffle];
    const streak = s.streak + 1;
    return {
      ...stats,
      [shuffle]: {
        ...s,
        won: s.won + 1,
        wonWithoutHint: s.wonWithoutHint + (hints ? 0 : 1),
        streak,
        bestStreak: Math.max(s.bestStreak, streak),
        bestTime: least(s.bestTime, Math.round(elapsed)),
        fewestMoves: least(s.fewestMoves, moves),
      },
    };
  }

  function addLoss(stats, shuffle) {
    const s = stats[shuffle];
    return { ...stats, [shuffle]: { ...s, lost: s.lost + 1, streak: 0 } };
  }

  // Suivi vide si les données sont absentes ou abîmées.
  function clean(data) {
    const result = {};
    for (const [name, initial] of Object.entries(EMPTY)) {
      const value = data ? data[name] : undefined;
      const valid = (Number.isInteger(value) && value >= 0) || (initial === null && value === null);
      if (!valid) return { ...EMPTY };
      result[name] = value;
    }
    return result;
  }

  function load(text) {
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      // Texte abîmé : on repart de zéro.
    }
    data = data || {};
    // Avant la séparation, il n'y avait qu'un suivi : il revient au mélange parfait.
    return { parfait: clean('won' in Object(data) ? data : data.parfait), main: clean(data.main) };
  }

  return { addWin, addLoss, load };
})();
