// Which language a piece of source text (a commit subject, a doc comment) is
// in, so German content is marked lang="de" and read with German rules.
//
// Umlauts alone decide nothing: English subjects name German domain terms
// ("The Prüfmaske makes a missing Beleg the loud case"). Function words do:
// a German subject is built from German function words (the DE set below),
// an English one from English ones (EN).
const DE = new Set(
  "der die das den dem des und oder nicht mit für auf ist sind war wird werden ein eine einen einem einer zu von vom zum zur sich auch nur noch bei aus wie im am über jetzt kein keine keinen bleibt bleiben statt ohne gegen durch nach aber wenn dann weil sein seine ihre wir es zwei drei vier fünf sechs alle jede jeder du dein deine ich ihr".split(
    " ",
  ),
);
const EN = new Set(
  "the a an and or not with for on is are was be gets get becomes become of to from its it this that into by as at in out one no every stops stays can what when".split(
    " ",
  ),
);

export function isGerman(s: string): boolean {
  let de = 0;
  let en = 0;
  for (const w of s.toLowerCase().match(/[a-zäöüß]+/g) ?? []) {
    if (DE.has(w)) de++;
    else if (EN.has(w)) en++;
  }
  return de > en;
}
