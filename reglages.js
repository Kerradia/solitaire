// Réglages du jeu. Les choix sont posés en attributs sur <body>
// (data-table, data-back, data-center) et dessinés par style.css, sauf
// data-shuffle, que jeu.js lit à chaque nouvelle donne, et data-language,
// appliqué par textes.js. Les libellés sont dans textes.js : « réglage.valeur ».
(() => {
  const KEY = 'solitaire-deux-jeux-reglages';
  const CHOICES = {
    language: ['auto', 'fr', 'en'],
    shuffle: ['parfait', 'main'],
    table: ['vert', 'bleu', 'bordeaux', 'ardoise', 'prune', 'brun'],
    center: ['valeur', 'symbole'],
    back: ['bordeaux', 'bleu', 'nuit', 'cuivre', 'violet', 'ivoire'],
  };
  const TEXT_ONLY = ['language', 'shuffle']; // réglages sans aperçu dessiné
  const dialog = document.getElementById('settings-dialog');

  // Premier choix de chaque liste si rien n'est enregistré ou si la valeur est inconnue.
  function load() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      // Stockage indisponible ou abîmé : réglages d'origine.
    }
    return Object.fromEntries(Object.entries(CHOICES).map(([name, options]) => [
      name, options.includes(saved[name]) ? saved[name] : options[0],
    ]));
  }

  const settings = load();
  Object.assign(document.body.dataset, settings);

  function choose(name, value) {
    settings[name] = value;
    document.body.dataset[name] = value;
    if (name === 'language') Textes.use(value);
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Le choix reste valable jusqu'à la fermeture de la page.
    }
  }

  function preview(name, value) {
    const card = document.createElement('span');
    card.className = 'preview';
    if (name !== 'center') {
      card.classList.add(name);
      card.dataset[name] = value;
    } else {
      card.textContent = value === 'valeur' ? '7' : '♣\uFE0E';
    }
    return card;
  }

  for (const [name, options] of Object.entries(CHOICES)) {
    const list = document.getElementById(`settings-${name}`);
    for (const value of options) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.value = value;
      input.checked = settings[name] === value;
      input.addEventListener('change', () => choose(name, value));
      label.append(input);
      if (!TEXT_ONLY.includes(name)) label.append(preview(name, value));
      const text = document.createElement('span');
      text.dataset.text = `${name}.${value}`;
      label.append(text);
      list.append(label);
    }
  }

  Textes.use(settings.language);

  document.getElementById('settings').addEventListener('click', () => dialog.showModal());
})();
