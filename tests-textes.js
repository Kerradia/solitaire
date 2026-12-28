// Textes et choix de la langue.
test('textes : les deux langues ont les mêmes clés, de même nature et jamais vides', () => {
  const { fr, en } = Textes.TEXTS;
  assert.deepEqual(Object.keys(en), Object.keys(fr));
  for (const key of Object.keys(fr)) {
    assert.equal(typeof en[key], typeof fr[key]);
    assert.equal(en[key].length > 0, true);
    if (typeof fr[key] === 'function') assert.equal(en[key].length, fr[key].length);
  }
});

test('langue : première langue connue du navigateur, sinon l\'anglais', () => {
  assert.equal(Textes.detect(['fr-CA', 'en']), 'fr');
  assert.equal(Textes.detect(['en-GB', 'fr']), 'en');
  assert.equal(Textes.detect(['de-DE', 'fr-FR', 'en']), 'fr');
  assert.equal(Textes.detect(['de', 'ja']), 'en');
  assert.equal(Textes.detect([]), 'en');
});

test('textes : cartes, accords et pourcentages dans chaque langue', () => {
  const fr = (...args) => Textes.translate('fr', ...args);
  const en = (...args) => Textes.translate('en', ...args);
  assert.equal([1, 10, 11, 12, 13].map((r) => fr('rank', r)).join(' '), 'A 10 V D R');
  assert.equal([1, 10, 11, 12, 13].map((r) => en('rank', r)).join(' '), 'A 10 J Q K');
  assert.equal(fr('card', { rank: 1, suit: 1 }), "l'as de cœur");
  assert.equal(en('card', { rank: 12, suit: 0 }), 'the queen of spades');
  assert.equal(fr('moves', 1), '1 coup');
  assert.equal(en('moves', 120), '120 moves');
  assert.equal(fr('statsRate', 1, 2), '1 sur 2 (50 %)');
  assert.equal(en('statsRate', 1, 2), '1 of 2 (50%)');
});
