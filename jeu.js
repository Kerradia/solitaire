// Affichage et interactions. Les règles sont dans regles.js, les textes dans textes.js,
// l'historique et la sauvegarde dans partie.js.
const { t } = Textes;
// Le suffixe FE0E demande un symbole texte plutôt qu'un emoji.
const SYMBOLS = ['♠', '♥', '♣', '♦'].map((s) => s + '\uFE0E');
const RAISED = 1000;
const MOVE_MS = 200;          // identique à la transition de .card
const SAVE_KEY = 'solitaire-deux-jeux';
const STATS_KEY = 'solitaire-deux-jeux-statistiques';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const $ = (id) => document.getElementById(id);
const board = $('board');
const dialogOpen = () => Boolean(document.querySelector('dialog[open]'));

let partie;
let size = { w: 0, h: 0, gap: 0 };
const cardEls = new Map();    // id de carte -> élément
const positions = new Map();  // id de carte -> { x, y }
let drag = null;
let lastTap = { id: null, time: 0 };
let finishing = false;
let settleTimer;
let clockAt = performance.now();

// --- Éléments fixes : pioche, fondations, colonnes ---

function makeSlot(tag) {
  const el = document.createElement(tag);
  el.className = 'slot';
  board.append(el);
  return el;
}

const stockEl = makeSlot('button');
stockEl.id = 'stock';
const stockCount = document.createElement('div');
stockCount.id = 'stock-count';
board.append(stockCount);
const foundationEls = Array.from({ length: Regles.FOUNDATIONS }, (_, f) => {
  const suit = Regles.foundationSuit(f);
  const el = makeSlot('div');
  el.textContent = SYMBOLS[suit];
  return el;
});
const columnEls = Array.from({ length: Regles.COLUMNS }, () => makeSlot('div'));

const columnX = (col) => col * (size.w + size.gap);
const foundationX = (f) => columnX(Regles.COLUMNS - Regles.FOUNDATIONS + f);
const tableauY = () => size.h + Math.max(14, size.gap * 2);
const place = (el, x, y) => { el.style.translate = `${x}px ${y}px`; };

// --- Cartes ---

function createCardEl(card) {
  const el = document.createElement('div');
  el.className = 'card' + (Regles.isRed(card) ? ' red' : '');
  const corner = document.createElement('div');
  corner.className = 'corner';
  const rank = document.createElement('span');
  rank.className = 'rank';
  const suit = document.createElement('span');
  suit.textContent = SYMBOLS[card.suit];
  corner.append(rank, suit);
  const center = document.createElement('div');
  center.className = 'center';
  // Les deux versions sont présentes ; le réglage choisit laquelle est affichée.
  const value = document.createElement('span');
  value.className = 'value rank';
  const symbol = document.createElement('span');
  symbol.className = card.rank > 10 ? 'symbol rank' : 'symbol';
  symbol.textContent = SYMBOLS[card.suit];
  center.append(value, symbol);
  el.append(corner, center);
  el.addEventListener('pointerdown', (event) => startDrag(event, card.id));
  return el;
}

// Lettres des cartes et noms des emplacements, dans la langue choisie.
function nameCards() {
  stockEl.setAttribute('aria-label', t('dealStock'));
  foundationEls.forEach((el, f) => el.setAttribute('aria-label', t('foundation', Regles.foundationSuit(f))));
  for (const card of Regles.createDeck()) {
    for (const el of cardEls.get(card.id).querySelectorAll('.rank')) el.textContent = t('rank', card.rank);
  }
}

function locate(id) {
  const { game } = partie;
  for (let col = 0; col < Regles.COLUMNS; col++) {
    const index = game.columns[col].findIndex((card) => card.id === id);
    if (index >= 0) return { type: 'column', col, index };
  }
  const f = game.foundations.findIndex((pile) => pile.length && pile[pile.length - 1].id === id);
  return f >= 0 ? { type: 'foundation', f } : null;
}

function measure() {
  const { clientWidth: width, clientHeight: height } = board;
  const gap = Math.max(3, Math.min(14, width * 0.011));
  const w = Math.min(104, height * 0.17, (width - gap * (Regles.COLUMNS - 1)) / Regles.COLUMNS);
  // L'espace restant est réparti entre les colonnes, jusqu'à une limite.
  const spread = Math.min(w * 0.35, (width - w * Regles.COLUMNS) / (Regles.COLUMNS - 1));
  size = { w, h: w * 1.4, gap: Math.max(gap, spread) };
  const used = columnX(Regles.COLUMNS - 1) + w;
  board.style.setProperty('--w', `${w}px`);
  board.style.setProperty('--h', `${size.h}px`);
  size.left = (width - used) / 2;
}

// Décalages verticaux, resserrés si la colonne dépasse le bas de l'écran.
function columnOffsets(column) {
  const room = board.clientHeight - tableauY() - size.h;
  const covered = column.slice(0, -1);
  const hidden = covered.filter((card) => !card.up).length;
  const visible = covered.length - hidden;
  const fit = (count, space, min, max) => (count ? Math.min(max, Math.max(min, space / count)) : 0);
  // Les cartes cachées se resserrent d'abord, pour garder les valeurs lisibles.
  const down = fit(hidden, room - visible * size.h * 0.24, size.h * 0.035, size.h * 0.1);
  const up = fit(visible, room - hidden * down, 0, size.h * 0.24);
  let y = 0;
  return column.map((_, i) => (i ? (y += covered[i - 1].up ? up : down) : 0));
}

// Retourne une carte sur place.
function flip(el) {
  if (!reducedMotion.matches) el.animate([{ scale: '0 1' }, { scale: '1 1' }], { duration: 160, easing: 'ease-out' });
}

// `delays` (id de carte -> ms) échelonne une distribution : ces cartes voyagent
// face cachée, puis se retournent toutes ensemble à la fin.
function render(delays = new Map()) {
  if (reducedMotion.matches) delays = new Map();
  clearHint();
  const { game } = partie;
  const left = size.left;
  place(stockEl, left, 0);
  place(stockCount, left, 0);
  stockCount.style.left = `${size.w + 8}px`;
  foundationEls.forEach((el, f) => place(el, left + foundationX(f), 0));
  columnEls.forEach((el, col) => place(el, left + columnX(col), tableauY()));

  const putCard = (card, x, y, z, movable) => {
    const el = cardEls.get(card.id);
    const before = positions.get(card.id);
    const moved = !before || before.x !== x || before.y !== y;
    positions.set(card.id, { x, y });
    place(el, x, y);
    // Une carte en mouvement passe au-dessus des autres le temps de l'animation.
    el.dataset.z = z;
    el.style.zIndex = moved ? RAISED + z : z;
    el.style.transitionDelay = delays.has(card.id) ? `${delays.get(card.id)}ms` : '';
    const down = !card.up || delays.has(card.id);
    if (before && !moved && !down && el.classList.contains('down')) flip(el);
    el.classList.toggle('down', down);
    el.classList.toggle('movable', movable);
  };

  game.columns.forEach((column, col) => {
    const offsets = columnOffsets(column);
    column.forEach((card, i) => {
      const movable = Boolean(Regles.cardsFrom(game, { type: 'column', col, index: i }));
      putCard(card, left + columnX(col), tableauY() + offsets[i], i + 1, movable);
    });
  });
  game.foundations.forEach((pile, f) => pile.forEach((card, i) => {
    putCard(card, left + foundationX(f), 0, i + 1, i === pile.length - 1 && card.rank > 1);
  }));
  game.stock.forEach((card, i) => {
    putCard(card, left, 0, game.stock.length - i, false);
    cardEls.get(card.id).style.pointerEvents = 'none';
  });
  for (const card of [...game.columns, ...game.foundations].flat()) {
    cardEls.get(card.id).style.pointerEvents = '';
  }
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    for (const el of cardEls.values()) {
      el.style.transitionDelay = '';
      if (!el.classList.contains('dragging')) el.style.zIndex = el.dataset.z;
    }
    for (const card of [...game.columns, ...game.foundations].flat()) {
      const el = cardEls.get(card.id);
      if (card.up && el.classList.contains('down')) {
        el.classList.remove('down');
        flip(el);
      }
    }
  }, Math.max(0, ...delays.values()) + MOVE_MS + 30);

  const stock = game.stock.length;
  const hidden = Regles.hiddenCount(game);
  stockEl.disabled = !stock;
  stockCount.textContent = stock;
  $('status').textContent = t('status', stock, hidden);
  $('finish').hidden = finishing || !Regles.canFinish(game);
  $('moves').textContent = partie.history.length;
  $('hints').textContent = partie.hints;
  $('hint').disabled = finishing || Regles.isWon(game) || !$('blocked').hidden;
  $('undo').disabled = $('restart').disabled = finishing || !partie.history.length;
  showTime();
}

// Tente un coup, l'enregistre et rafraîchit l'écran.
function play(action, delaysFor) {
  tick();
  const played = Partie.play(partie, action);
  if (played && Regles.isWon(partie.game)) finishing = false;
  render(played && delaysFor ? delaysFor() : undefined);
  if (!played) return false;
  if (Regles.isWon(partie.game) && !partie.won) {
    partie.won = true;
    const { history, elapsed, hints, shuffle } = partie;
    updateStats((stats) => Statistiques.addWin(stats, shuffle, { moves: history.length, elapsed, hints }));
  }
  store();
  // Une partie bloquée le reste, quels que soient les coups suivants.
  if (!finishing && $('blocked').hidden) watchBlocked();
  if (Regles.isWon(partie.game)) setTimeout(celebrate, 350);
  return true;
}

function celebrate() {
  if (!Regles.isWon(partie.game)) return;
  ask(t('wonTitle'), t('wonText', partie.history.length, formatTime(partie.elapsed), partie.hints),
    t('close'), t('newGame'), start);
}

// --- Statistiques ---

function readStats() {
  try {
    return Statistiques.load(localStorage.getItem(STATS_KEY));
  } catch {
    return Statistiques.load(null);
  }
}

function updateStats(change) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(change(readStats())));
  } catch {
    // Stockage indisponible : on joue sans statistiques.
  }
}

$('stats').addEventListener('click', () => {
  if (drag || finishing) return;
  const { parfait, main } = readStats();
  const rate = ({ won, lost }) => (won + lost ? t('statsRate', won, won + lost) : '0');
  const rows = [
    ['statsWon', rate],
    ['statsNoHint', (s) => s.wonWithoutHint],
    ['statsLost', (s) => s.lost],
    ['statsStreak', (s) => s.streak],
    ['statsBestStreak', (s) => s.bestStreak],
    ['statsBestTime', (s) => (s.bestTime === null ? '–' : formatTime(s.bestTime))],
    ['statsFewestMoves', (s) => (s.fewestMoves === null ? '–' : t('moves', s.fewestMoves))],
  ];
  $('stats-rows').replaceChildren(...rows.map(([name, value]) => {
    const row = document.createElement('tr');
    const head = document.createElement('th');
    head.scope = 'row';
    head.textContent = t(name);
    row.append(head, ...[parfait, main].map((s) => {
      const cell = document.createElement('td');
      cell.textContent = value(s);
      return cell;
    }));
    return row;
  }));
  tick();
  $('stats-dialog').showModal();
});
$('stats-dialog').addEventListener('close', () => { clockAt = performance.now(); });

$('rules').addEventListener('click', () => $('rules-dialog').showModal());

// --- Menu des écrans étroits : style.css le remplace par une rangée de boutons sinon ---

function openMenu(open) {
  $('menu').classList.toggle('open', open);
  $('menu-button').setAttribute('aria-expanded', open);
}
$('menu-button').addEventListener('click', () => openMenu(!$('menu').classList.contains('open')));
$('menu').addEventListener('click', () => openMenu(false));
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('#menu, #menu-button')) openMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !$('menu').classList.contains('open')) return;
  openMenu(false);
  $('menu-button').focus();
});

// --- Plein écran ---

// Le bouton reste caché si le navigateur ne le permet pas, comme sur iPhone.
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').addEventListener('click', () => {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  change.catch(() => {}); // refusé par le navigateur : l'affichage ne change pas
});
// On peut aussi en sortir par la touche Échap ou le geste de retour.
document.addEventListener('fullscreenchange', () => {
  const key = document.fullscreenElement ? 'exitFullscreen' : 'fullscreen';
  Object.assign($('fullscreen').dataset, { label: key, tip: key });
  $('fullscreen').title = t(key);
  $('fullscreen').setAttribute('aria-label', t(key));
});

// --- Indices ---

let hintTimer;
let hintAnimations = [];
// Suite de coups déjà proposée (état encodé -> coup) : en la suivant, les
// indices restent cohérents et ne tournent pas en rond.
let hintPlan = new Map();
let hintedAt = null; // position du dernier indice compté

function clearHint() {
  clearTimeout(hintTimer);
  hintAnimations.forEach((animation) => animation.cancel());
  hintAnimations = [];
  for (const el of board.querySelectorAll('.hinted')) {
    el.classList.remove('hinted');
    if (el.dataset.z) el.style.zIndex = el.dataset.z;
  }
  $('hint-text').textContent = '';
}

function nextHint() {
  const key = Partie.encode(partie.game);
  if (!hintPlan.has(key)) {
    hintPlan = new Map();
    const copy = JSON.parse(JSON.stringify(partie.game));
    for (const move of Solveur.hint(partie.game)) {
      hintPlan.set(Partie.encode(copy), move);
      if (move.deal) break;
      const { from, to } = Solveur.endpoints(copy, move);
      Regles.move(copy, from, to);
    }
  }
  return hintPlan.get(key);
}


function showHint() {
  if ($('hint').disabled || drag || dialogOpen()) return;
  clearHint();
  const { game } = partie;
  const move = nextHint();
  let text;
  if (!move) {
    text = t('hintNone');
  } else if (move.deal) {
    stockEl.classList.add('hinted');
    cardEls.get(game.stock[0].id).classList.add('hinted');
    text = t('hintDeal');
  } else {
    const { from, to } = Solveur.endpoints(game, move);
    const cards = Regles.cardsFrom(game, from);
    const pile = to.type === 'column' ? game.columns[to.col] : game.foundations[to.f];
    const under = pile[pile.length - 1];
    const card = t('card', cards[0]);
    const what = cards.length > 1 ? t('withRun', card) : card;
    const where = to.type === 'foundation' ? t('ontoFoundation')
      : under ? t('ontoCard', t('card', under)) : t('ontoEmpty');
    text = t(from.type === 'foundation' ? 'hintTakeBack' : 'hintMove', what, where);
    pointTo(cards, to, under);
  }
  $('hint-text').textContent = text;
  // Revoir le même indice ne compte pas deux fois.
  const key = Partie.encode(game);
  if (move && key !== hintedAt) {
    hintedAt = key;
    partie.hints++;
    $('hints').textContent = partie.hints;
    store();
  }
  hintTimer = setTimeout(clearHint, 6000);
}

// Entoure les cartes et la destination, et mime le déplacement une fois.
function pointTo(cards, to, under) {
  targetEl(to).classList.add('hinted');
  const x = size.left + (to.type === 'column' ? columnX(to.col) : foundationX(to.f));
  const y = to.type === 'foundation' ? 0
    : under ? positions.get(under.id).y + size.h * 0.24 : tableauY();
  const start = positions.get(cards[0].id);
  cards.forEach((card, i) => {
    const el = cardEls.get(card.id);
    const p = positions.get(card.id);
    el.classList.add('hinted');
    if (reducedMotion.matches) return;
    el.style.zIndex = RAISED + i;
    const home = `${p.x}px ${p.y}px`;
    const away = `${p.x + x - start.x}px ${p.y + y - start.y}px`;
    hintAnimations.push(el.animate(
      [{ translate: home }, { translate: away, offset: 0.35 }, { translate: away, offset: 0.65 }, { translate: home }],
      { duration: 1700, easing: 'ease-in-out' }));
  });
}

$('hint').addEventListener('click', showHint);
document.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'i' && !event.ctrlKey && !event.metaKey && !event.altKey) showHint();
});

// --- Partie bloquée ---

let blockedCheck = null;

function showBlocked(blocked) {
  $('blocked').textContent = blocked ? t(Regles.hiddenCount(partie.game) ? 'blockedHidden' : 'blockedFoundations') : '';
  $('blocked').hidden = !blocked;
  $('hint').disabled = blocked || finishing || Regles.isWon(partie.game);
  if (blocked) clearHint();
}

// Cherche par petites tranches, pour ne pas gêner le jeu.
function watchBlocked() {
  const check = Solveur.checkBlocked(partie.game);
  blockedCheck = check;
  const slice = () => {
    if (blockedCheck !== check) return; // la partie a changé entre-temps
    const end = performance.now() + 6;
    let step;
    do step = check.next(); while (!step.done && performance.now() < end);
    if (!step.done) setTimeout(slice, 0);
    else showBlocked(step.value === 'blocked');
  };
  slice();
}

// --- Chronomètre et sauvegarde ---

function formatTime(ms) {
  const total = Math.floor(ms / 1000);
  const two = (n) => String(n).padStart(2, '0');
  const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

function showTime() {
  $('time').textContent = formatTime(partie.elapsed);
}

// Le temps part au premier coup. Il s'arrête quand la page est masquée,
// qu'un message est affiché ou que la partie est gagnée.
function tick() {
  const now = performance.now();
  const running = partie.history.length && !document.hidden && !dialogOpen() && !Regles.isWon(partie.game);
  // Un long silence signifie que l'ordinateur était en veille.
  if (running && now - clockAt < 5000) partie.elapsed += now - clockAt;
  clockAt = now;
  showTime();
}
setInterval(tick, 500);

function store() {
  try {
    localStorage.setItem(SAVE_KEY, Partie.save(partie));
  } catch {
    // Stockage indisponible ou plein : on joue sans sauvegarde.
  }
}

function restore() {
  try {
    return Partie.load(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

window.addEventListener('pagehide', store);
document.addEventListener('visibilitychange', () => {
  // Le temps passé masqué n'est pas compté.
  clockAt = performance.now();
  if (document.hidden) store();
});

// --- Déplacements ---

function targetEl(to) {
  const { game } = partie;
  const pile = to.type === 'column' ? game.columns[to.col] : game.foundations[to.f];
  if (pile.length) return cardEls.get(pile[pile.length - 1].id);
  return to.type === 'column' ? columnEls[to.col] : foundationEls[to.f];
}

function startDrag(event, id) {
  if (drag || finishing || event.button !== 0) return;
  const from = locate(id);
  const cards = from && Regles.cardsFrom(partie.game, from);
  if (!cards) return;
  event.preventDefault();
  clearHint();
  const el = cardEls.get(id);
  el.setPointerCapture(event.pointerId);
  const targets = Regles.legalTargets(partie.game, from).map((to) => ({ to, el: targetEl(to) }));
  drag = { id, from, cards, el, targets, pointer: event.pointerId, x: event.clientX, y: event.clientY, active: false };
}

board.addEventListener('pointermove', (event) => {
  if (!drag || event.pointerId !== drag.pointer) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.active) {
    if (Math.hypot(dx, dy) < 5) return;
    drag.active = true;
    drag.targets.forEach((t) => t.el.classList.add('target'));
  }
  drag.cards.forEach((card, i) => {
    const el = cardEls.get(card.id);
    const { x, y } = positions.get(card.id);
    el.classList.add('dragging');
    el.style.zIndex = 2 * RAISED + i;
    place(el, x + dx, y + dy);
  });
});

// Destination autorisée que la carte déplacée recouvre le plus.
function bestTarget() {
  const a = drag.el.getBoundingClientRect();
  let best = null;
  let bestArea = 0;
  for (const { to, el } of drag.targets) {
    const b = el.getBoundingClientRect();
    // Toute la hauteur d'une colonne accepte le dépôt.
    const top = to.type === 'column' ? columnEls[to.col].getBoundingClientRect().top : b.top;
    const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const height = Math.min(a.bottom, b.bottom + size.h * 0.3) - Math.max(a.top, top);
    const area = Math.max(0, width) * Math.max(0, height);
    if (area > bestArea) [best, bestArea] = [to, area];
  }
  return best;
}

function endDrag(event, cancelled) {
  if (!drag || event.pointerId !== drag.pointer) return;
  const { id, from, cards, targets, active } = drag;
  let to = active && !cancelled ? bestTarget() : null;
  if (!active && !cancelled) {
    // Double-clic (ou double appui) : envoi sur la fondation.
    const now = performance.now();
    if (lastTap.id === id && now - lastTap.time < 400) {
      to = (targets.find((t) => t.to.type === 'foundation') || {}).to;
      lastTap = { id: null, time: 0 };
    } else {
      lastTap = { id, time: now };
    }
  }
  targets.forEach((t) => t.el.classList.remove('target'));
  cards.forEach((card) => cardEls.get(card.id).classList.remove('dragging'));
  drag = null;
  if (to) play((game) => Regles.move(game, from, to));
  else render();
}
board.addEventListener('pointerup', (event) => endDrag(event, false));
board.addEventListener('pointercancel', (event) => endDrag(event, true));

stockEl.addEventListener('click', () => {
  if (drag || finishing) return;
  const dealt = partie.game.stock.slice(0, Regles.COLUMNS).map((card) => card.id);
  play(Regles.dealStock, () => {
    const left = new Set(partie.game.stock.map((card) => card.id));
    return new Map(dealt.filter((id) => !left.has(id)).map((id, i) => [id, i * 40]));
  });
});

$('finish').addEventListener('click', () => {
  if (drag) return;
  finishing = true;
  const step = () => {
    if (finishing && play(Regles.autoStep) && finishing) setTimeout(step, 90);
  };
  step();
});

function undo() {
  if (drag || finishing || dialogOpen()) return;
  tick();
  if (!Partie.undo(partie)) return;
  render();
  store();
  watchBlocked();
}
$('undo').addEventListener('click', undo);
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    undo();
  }
});

// --- Partie ---

// Rassemble toutes les cartes sur la pioche, puis les distribue ligne par ligne.
function dealAnimation() {
  const { game } = partie;
  for (const [id, el] of cardEls) {
    el.style.transition = 'none';
    el.classList.add('down');
    place(el, size.left, 0);
    positions.set(id, { x: size.left, y: 0 });
  }
  board.getBoundingClientRect(); // applique la position de départ avant l'animation
  for (const el of cardEls.values()) el.style.transition = '';
  const order = [...game.columns, ...game.foundations]
    .flatMap((pile) => pile.map((card, row) => ({ id: card.id, row })))
    .sort((a, b) => a.row - b.row);
  render(new Map(order.map(({ id }, i) => [id, i * 10])));
}

function start() {
  finishing = false;
  if (partie && Partie.isAbandon(partie)) {
    const { shuffle } = partie;
    updateStats((stats) => Statistiques.addLoss(stats, shuffle));
  }
  const byHand = partie && document.body.dataset.shuffle === 'main';
  partie = Partie.create(Math.random, byHand ? partie.game : null);
  hintedAt = null;
  dealAnimation();
  store();
  watchBlocked();
}

function restart() {
  finishing = false;
  Partie.restart(partie);
  hintedAt = null;
  dealAnimation();
  store();
  watchBlocked();
}

let onConfirm = () => {};
function ask(title, text, cancelLabel, okLabel, action) {
  $('dialog-title').textContent = title;
  $('dialog-text').textContent = text;
  $('dialog-cancel').textContent = cancelLabel;
  $('dialog-ok').textContent = okLabel;
  onConfirm = action;
  $('dialog').returnValue = 'cancel';
  if (!$('dialog').open) {
    tick();
    $('dialog').showModal();
  }
}
$('dialog').addEventListener('close', () => {
  clockAt = performance.now();
  if ($('dialog').returnValue === 'ok') onConfirm();
});

$('new-game').addEventListener('click', () => {
  if (!partie.history.length || Regles.isWon(partie.game)) start();
  else {
    ask(t('newGameTitle'), t(partie.won ? 'newGameErased' : 'newGameLost'),
      t('keepPlaying'), t('newGame'), start);
  }
});
$('restart').addEventListener('click', () => {
  if (Regles.isWon(partie.game)) restart();
  else ask(t('restartTitle'), t('restartText'), t('keepPlaying'), t('restart'), restart);
});

document.addEventListener('langue', () => {
  nameCards();
  render();
  showBlocked(!$('blocked').hidden);
});


for (const card of Regles.createDeck()) {
  const el = createCardEl(card);
  cardEls.set(card.id, el);
  board.append(el);
}
nameCards();
measure();
partie = restore();
if (partie) {
  render();
  watchBlocked();
} else {
  start();
}

// Le plateau change de taille avec la fenêtre, mais aussi avec l'en-tête.
let boardSize = `${board.clientWidth}x${board.clientHeight}`;
new ResizeObserver(() => {
  const now = `${board.clientWidth}x${board.clientHeight}`;
  if (now === boardSize) return;
  boardSize = now;
  measure();
  render();
}).observe(board);
