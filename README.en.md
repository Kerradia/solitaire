# Two-Deck Solitaire

[Français](README.md) · **English**

A solitaire game with 104 cards and 11 columns, played in the browser. Nothing to install, no dependencies.

## Play

**Online**: <https://kerradia.github.io/solitaire/>

**On your computer**:

1. Download the project: **Code** button, then **Download ZIP**.
2. Unzip it.
3. Double-click `index.html`.

Your current game, statistics and settings are saved in your browser.

## Rules

The goal is to build every card up on the eight foundations, by suit, from ace to king.

- **Setup**: the columns hold from 11 cards down to 1, and only the last card of each is face up. The remaining 38 cards form the stock.
- **Moves**: a card goes onto a card one rank higher and of the opposite color. An ordered run moves as a unit, whole or in part.
- **Empty column**: it only takes a king, alone or with its run.
- **Foundations**: the top card can be taken back, except for an ace.
- **Stock**: it deals one face-up card to each column, except those that start with a face-up king. It can only be used once.

The **Rules** button in the game gives the details, along with strategy tips.

## Controls

| Action | Control |
|---|---|
| Move a card or a run | Drag |
| Send a card to its foundation | Double-click |
| Deal from the stock | Click the stock |
| Undo a move | `Ctrl` + `Z` |
| Show a hint | `I` |

## Features

- Unlimited undo, and the option to restart the same deal.
- Hints, and a warning for most blocked games.
- Separate statistics for each type of shuffle.
- In French or English: the game follows the browser language, and you can choose another one in the settings.
- Full screen, to gain space on tablets.
- Choice of table color, card backs and what is shown in the center of the cards.
- Two shuffles:
  - **Perfect**: every deal is completely random.
  - **By hand**: the cards from the previous game are gathered and shuffled imperfectly, as with real cards. This makes the game slightly easier.

Not every deal can be won, and that is part of the game. Out of 500 simulated deals with a perfect shuffle, a solution was found for 77% of them, with every card known.

## For developers

The project is written in HTML, CSS and JavaScript, with no build step. Code comments, tests and the simulation page are in French.

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `jeu.js` | Display and interactions |
| `regles.js` | Rules and shuffles, with no display code |
| `textes.js` | French and English texts, except for the game rules, which are in `index.html` |
| `partie.js` | Current game: history and saving |
| `statistiques.js`, `reglages.js` | Statistics and settings |
| `solveur.js` | Solution search, hints and blocked games |
| `simulation.html`, `simulation-worker.js` | Measures the share of winnable deals |
| `tests.html`, `tests*.js` | Tests |

**Tests**: open `tests.html`; the results appear on the page.

**Simulation**: `simulation.html` must be opened through a local server, because browsers block its background computations when the page is opened by double-clicking. For example, with Python:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000/simulation.html`.

## Use of AI

[Claude](https://claude.com), Anthropic's assistant, was used for the design, code and tests of this game.

## License

Copyright © 2026 Kerradia

This software is distributed under the [CeCILL 2.1](LICENSE) free software license, which is governed by French law and compatible with the GNU GPL. You may use, modify and redistribute it. If you redistribute a modified version, it must stay under the same license, with its source code.

The `LICENSE` file contains the French text. An [English version](https://cecill.info/licences/Licence_CeCILL_V2.1-en.html), equally authentic, is available on the CeCILL website.
