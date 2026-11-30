/**
 * Plural selection for message packs, over every CLDR category.
 *
 * A pack never builds a plural by string surgery: it names one form per
 * category its language has and lets `Intl.PluralRules` pick. English needs
 * `one` and `other`; Polish adds `few` and `many`; Arabic uses all six. A
 * form the pack leaves out falls back to `other`, which is required.
 *
 *   plural("pl", n, {
 *     one: "1 plik",
 *     few: (n) => `${n} pliki`,
 *     many: (n) => `${n} plików`,
 *     other: (n) => `${n} pliku`,
 *   });
 */

export type PluralCategory = Intl.LDMLPluralRule;

/** One form: a fixed string, or a function of the count. */
export type PluralForm = string | ((n: number) => string);

/** The forms of one phrase: `other` always, every other category optional. */
export type PluralForms = { other: PluralForm } & Partial<
  Record<Exclude<PluralCategory, "other">, PluralForm>
>;

const rules = new Map<string, Intl.PluralRules>();

function rulesFor(locale: string, type: Intl.PluralRuleType): Intl.PluralRules {
  const key = `${locale}\u0000${type}`;
  let r = rules.get(key);
  if (!r) {
    r = new Intl.PluralRules(locale, { type });
    rules.set(key, r);
  }
  return r;
}

/** The CLDR category of `n` in `locale` (`one`, `few`, ...). */
export function pluralCategory(
  locale: string,
  n: number,
  type: Intl.PluralRuleType = "cardinal",
): PluralCategory {
  return rulesFor(locale, type).select(n);
}

/**
 * The form of `forms` that `locale`'s plural rules pick for `n`; `other`
 * when the pack has no form for that category.
 */
export function plural(
  locale: string,
  n: number,
  forms: PluralForms,
  type: Intl.PluralRuleType = "cardinal",
): string {
  const f = forms[pluralCategory(locale, n, type)] ?? forms.other;
  return typeof f === "function" ? f(n) : f;
}
