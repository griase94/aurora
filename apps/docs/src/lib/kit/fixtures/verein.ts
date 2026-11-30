/**
 * The Kit-Handbuch's fabricated Verein.
 *
 * Every name, amount and date on this site comes from here. NOTHING is imported
 * from `tests/fixtures`, the seed scripts or the database — the site is public
 * by default, and a story that reached for a fixture would publish member data
 * (the ESLint rule in `eslint.config.js` is what makes that a build error
 * rather than a promise).
 *
 * The Verein is "Nachbarschaftsgarten Wolkenstein e. V.": 20 members, one
 * Kassenwärtin, a Buchungsjahr that runs 2026. It is small on purpose — the app
 * is built for a 20-person Verein, and a specimen with 4 000 rows would document
 * a product nobody has.
 *
 * Money is integer cents everywhere and rendered through
 * `formatMoney`, so a specimen can never disagree with the app about what
 * `1.234,56 €` looks like.
 */

/** The Buchungsjahr every specimen speaks in. */
export const YEAR = 2026;

/**
 * The day the specimens stand on: 15 September 2026, the day after Anna
 * handed in her Auslage. A chart of the year shows January to September as
 * booked and October to December as not reached yet (MONTHS_REACHED), so no
 * specimen claims December while its rows are dated in September.
 */
export const TODAY = "2026-09-15";
/** Months of YEAR booked by TODAY (January to September). */
export const MONTHS_REACHED = 9;

/** Members, as a list head or a matrix row needs them; `seit` is the year they joined, the same on every page. */
export const MEMBERS = [
  { id: "m-01", vorname: "Anna", nachname: "Huber", seit: 2021 },
  { id: "m-02", vorname: "Bernd", nachname: "Kaltenbrunner", seit: 2022 },
  { id: "m-03", vorname: "Sepp", nachname: "Obermeier", seit: 2019 },
  { id: "m-04", vorname: "Leyla", nachname: "Özdemir", seit: 2023 },
  { id: "m-05", vorname: "Kathrin", nachname: "Wimmer-Grasegger", seit: 2025 },
  { id: "m-06", vorname: "Tobias", nachname: "Reindl", seit: 2024 },
  { id: "m-07", vorname: "Marie", nachname: "Steinberger", seit: 2024 },
] as const;

/**
 * The Auslagen waiting for review on TODAY: three of them, 142,70 € in all
 * (Anna's 23,80 € among them). Every tile that counts open Auslagen reads it.
 */
export const AUSLAGEN_OFFEN = { count: 3, cents: 14_270 } as const;

/**
 * One IBAN typed one digit short: 21 characters where a German IBAN has 22.
 * FieldGroup and ErrorSummary show the same value, placeholder and sentence,
 * with one noun ("Zeichen") for the rule.
 */
export const IBAN_ZU_KURZ = {
  value: "DE89 3704 0044 0532 0130 0",
  placeholder: "DE00 0000 0000 0000 0000 00",
  error: "Die IBAN hat 22 Zeichen, hier sind es 21.",
} as const;

/**
 * The one open invoice the specimens show (InlineConfirm, StickyActionBar,
 * PageHeader): one number, one title, one amount and one due date (two numbering schemes and three titles for one invoice).
 */
export const RECHNUNG = {
  nummer: "RE-2026-014",
  titel: "Standmiete Gartenfest",
  cents: 12_000,
  offenSeit: "14.09.2026",
  faellig: "28.09.2026",
  an: "Stadtteilverein Nord",
  sphaere: "Wirtschaftlicher Geschäftsbetrieb",
} as const;

/** The Regelbeitrag of the Verein, in cents. */
export const REGELBEITRAG_CENTS = 6_900;

/**
 * Expense categories, most-spent first.
 *
 * Deliberately NOT `as const`: the chart props take a mutable array,
 * and a readonly tuple cannot be handed to one.
 */
export const AUSGABEN_KATEGORIEN: { name: string; cents: number }[] = [
  { name: "Saatgut & Jungpflanzen", cents: 58_400 },
  { name: "Pacht Gartengrundstück", cents: 48_000 },
  { name: "Vereinshaftpflicht", cents: 31_800 },
  { name: "Gartenfest", cents: 24_600 },
  { name: "Werkzeug & Geräte", cents: 17_450 },
  { name: "Wasser & Strom", cents: 13_300 },
  { name: "Öffentlichkeitsarbeit", cents: 8_900 },
  { name: "Porto & Büro", cents: 4_740 },
  { name: "Kontoführung", cents: 3_320 },
  { name: "Fortbildung Gartenpflege", cents: 2_600 },
  { name: "Kleinmaterial", cents: 885 },
];

/** Income categories, most-earned first. Mutable for the same reason. */
export const EINNAHMEN_KATEGORIEN: { name: string; cents: number }[] = [
  // What came in (BEITRAG.eingegangenCents), not the Soll: an EÜR books money
  // received. The fixture test ties the two.
  { name: "Mitgliedsbeiträge", cents: 117_300 },
  { name: "Spenden", cents: 84_500 },
  { name: "Zuschuss Stadtteilbudget", cents: 60_000 },
  { name: "Erlös Pflanzenmarkt", cents: 37_200 },
  { name: "Kursgebühren Hochbeet-Workshop", cents: 24_000 },
  { name: "Standmiete Gartenfest", cents: 9_800 },
  { name: "Zinsen", cents: 1_240 },
];

/** The Kontostand on 1 January, integer cents: where SALDO_WACHSTUM starts. */
export const SALDO_ANFANG = 235_000;

/**
 * Twelve month-end running balances, integer cents — a year that grows. It
 * is the same year as the EÜR and the Cashflow: each month moves by that
 * month's Einnahmen − Ausgaben, and the year ends Einnahmen − Ausgaben above
 * SALDO_ANFANG (the fixture test ties all three).
 */
export const SALDO_WACHSTUM = [
  248_900, 268_400, 259_700, 281_200, 296_800, 312_400, 318_900, 304_100,
  327_600, 341_200, 366_800, 355_045,
];

/** The month-end balances booked by TODAY: what a "Stand heute" Saldo shows. */
export const SALDO_HEUTE: number[] = SALDO_WACHSTUM.slice(0, MONTHS_REACHED);

/** The same shape for a year that runs down — the deficit is just data. */
export const SALDO_DEFIZIT = [
  96_000, 84_500, 71_200, 58_900, 44_300, 31_800, 18_400, 7_600, 2_100, -3_400,
  -9_800, -14_250,
];

/** Twelve months of income and expense, integer cents; they sum to the EÜR. */
export const CASHFLOW_MONATE = [
  { einnahmenCents: 35_500, ausgabenCents: 21_600 },
  { einnahmenCents: 31_900, ausgabenCents: 12_400 },
  { einnahmenCents: 16_200, ausgabenCents: 24_900 },
  { einnahmenCents: 38_700, ausgabenCents: 17_200 },
  { einnahmenCents: 35_300, ausgabenCents: 19_700 },
  { einnahmenCents: 35_300, ausgabenCents: 19_700 },
  { einnahmenCents: 16_300, ausgabenCents: 9_800 },
  { einnahmenCents: 11_600, ausgabenCents: 26_400 },
  { einnahmenCents: 37_200, ausgabenCents: 13_700 },
  { einnahmenCents: 25_500, ausgabenCents: 11_900 },
  { einnahmenCents: 45_400, ausgabenCents: 19_800 },
  { einnahmenCents: 5_140, ausgabenCents: 16_895 },
];

/**
 * Cumulative Beitrags-Eingang per month-end, integer cents. The 17th member
 * paid in September (TODAY), so the curve has its figure by then and stays
 * flat over the months not reached yet.
 */
export const BEITRAG_KUMULIERT = [
  27_600, 48_300, 62_100, 75_900, 82_800, 89_700, 96_600, 103_500, 117_300,
  117_300, 117_300, 117_300,
];

/** Cumulative members who have paid, per month-end. */
export const BEITRAG_MITGLIEDER = [4, 7, 9, 11, 12, 13, 14, 15, 17, 17, 17, 17];

/** The Beitrag curves up to TODAY, for a chart that stands on today. */
export const BEITRAG_KUMULIERT_HEUTE: number[] = BEITRAG_KUMULIERT.slice(
  0,
  MONTHS_REACHED,
);
export const BEITRAG_MITGLIEDER_HEUTE: number[] = BEITRAG_MITGLIEDER.slice(
  0,
  MONTHS_REACHED,
);

/** Liable member population — the denominator of every Beitrags-reading. */
export const MITGLIEDER_GESAMT = 20;

/**
 * The Beitragsjahr in one place, so no two pages disagree:
 * every one of the 20 members is liable (none befreit), 17 have paid, 3 are
 * open and one of those is overdue. Soll = liable members × Regelbeitrag,
 * offen = Soll − eingegangen; `tests/unit/kit-fixture-verein.test.ts` ties
 * these to BEITRAG_KUMULIERT and BEITRAG_MITGLIEDER.
 */
export const BEITRAG = {
  mitglieder: MITGLIEDER_GESAMT,
  befreit: 0,
  bezahlt: 17,
  offen: 3,
  ueberfaellig: 1,
  sollCents: MITGLIEDER_GESAMT * REGELBEITRAG_CENTS,
  eingegangenCents: 17 * REGELBEITRAG_CENTS,
  offenCents: 3 * REGELBEITRAG_CENTS,
} as const;

/** Who is still open (BEITRAG.offen of them; the first is overdue). */
export const BEITRAG_OFFEN_IDS = ["m-02", "m-06", "m-07"] as const;

/** Who of them is overdue (BEITRAG.ueberfaellig of them): every specimen that
 *  shows a member's pill paints this one "Überfällig", not "Offen". */
export const BEITRAG_UEBERFAELLIG_IDS: readonly string[] =
  BEITRAG_OFFEN_IDS.slice(0, BEITRAG.ueberfaellig);

/**
 * The year's Einnahmen by Sphäre: the same money as
 * EINNAHMEN_KATEGORIEN, assigned explicitly. Ideeller Bereich: Beiträge,
 * Spenden, Zuschuss; Zweckbetrieb: the Hochbeet workshop; wirtschaftlicher
 * Geschäftsbetrieb: Pflanzenmarkt and Standmiete; Vermögensverwaltung: Zinsen.
 */
export const SPHAEREN_EINNAHMEN = [
  { sphere: "ideeller", cents: 117_300 + 84_500 + 60_000 },
  { sphere: "zweckbetrieb", cents: 24_000 },
  { sphere: "wirtschaftlich", cents: 37_200 + 9_800 },
  { sphere: "vermoegen", cents: 1_240 },
] as const;

/**
 * The same categories booked by TODAY (January to September): what a screen
 * that stands on today shows, so its EÜR, its rankings and its Saldo agree
 * (the EÜR said 1.200,45 € for the whole year beside a Saldo of
 * +926,00 € since January). They sum to CASHFLOW_MONATE's first
 * MONTHS_REACHED months, and Einnahmen − Ausgaben is SALDO_HEUTE's last
 * value − SALDO_ANFANG (the fixture test ties them). Beiträge are the
 * year's 17 payments, all in by September; Zinsen and the autumn workshop
 * are mostly still to come; the Fortbildung is booked in November.
 */
export const EINNAHMEN_KATEGORIEN_HEUTE: { name: string; cents: number }[] = [
  { name: "Mitgliedsbeiträge", cents: 117_300 },
  { name: "Zuschuss Stadtteilbudget", cents: 60_000 },
  { name: "Erlös Pflanzenmarkt", cents: 37_200 },
  { name: "Spenden", cents: 23_500 },
  { name: "Standmiete Gartenfest", cents: 9_800 },
  { name: "Kursgebühren Hochbeet-Workshop", cents: 9_600 },
  { name: "Zinsen", cents: 600 },
];
export const AUSGABEN_KATEGORIEN_HEUTE: { name: string; cents: number }[] = [
  { name: "Pacht Gartengrundstück", cents: 48_000 },
  { name: "Saatgut & Jungpflanzen", cents: 45_000 },
  { name: "Vereinshaftpflicht", cents: 31_800 },
  { name: "Gartenfest", cents: 24_600 },
  { name: "Werkzeug & Geräte", cents: 4_800 },
  { name: "Wasser & Strom", cents: 4_600 },
  { name: "Kontoführung", cents: 2_490 },
  { name: "Öffentlichkeitsarbeit", cents: 1_900 },
  { name: "Porto & Büro", cents: 1_610 },
  { name: "Kleinmaterial", cents: 600 },
];
/** EINNAHMEN_KATEGORIEN_HEUTE by Sphäre, assigned as SPHAEREN_EINNAHMEN is. */
export const SPHAEREN_EINNAHMEN_HEUTE = [
  { sphere: "ideeller", cents: 117_300 + 60_000 + 23_500 },
  { sphere: "zweckbetrieb", cents: 9_600 },
  { sphere: "wirtschaftlich", cents: 37_200 + 9_800 },
  { sphere: "vermoegen", cents: 600 },
] as const;

/**
 * How an amount that is owed but not yet received is inked: an open claim
 * wears the income green it will have once paid, and the "Offen" pill beside
 * it says that it has not arrived yet ("neutral", the ink-while-open option,
 * stays possible). The fixture states the rule itself so the docs app reads
 * no product code; the reference app keeps its own copy of the same pick.
 */
export const OPEN_CLAIM_KIND: "neutral" | "einnahme" = "einnahme";
