// Joue une donne à la fois, à la demande de simulation.html.
importScripts('regles.js', 'solveur.js');

onmessage = ({ data: seed }) => {
  const deal = () => Regles.newGame(Solveur.seeded(seed));
  // Une victoire n'est comptée que si les vraies règles la confirment.
  const check = (result) => {
    if (result.status === 'won' && !Solveur.replay(deal(), result.moves)) result.status = 'error';
    return { status: result.status, moves: result.moves ? result.moves.length : 0, tries: result.tries };
  };
  const start = performance.now();
  const blind = check(Solveur.playBlind(deal(), Solveur.seeded(seed + 1e6)));
  const solved = check(Solveur.solve(deal(), Solveur.seeded(seed + 2e6)));
  postMessage({ seed, blind, solved, ms: performance.now() - start });
};
