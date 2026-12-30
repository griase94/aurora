// The Verein's own words. German terms are content (they are what the app
// says); the gloss and the code label are chrome. Aliases feed ⌘K, so an
// engineer who types a job word or a German domain term lands somewhere.
import type { Loc } from "./contract";

export interface Term {
  /** The German term, as the app writes it. */
  term: string;
  gloss: Loc;
  /** The English name used in code. */
  code: string;
  /** Search aliases: job words and spellings. */
  aliases: string[];
  /** Component ids this term leads to: Aurora's own, live or on the register. */
  leadsTo: string[];
  /** Where ⌘K goes when no component carries the term (a foundation page). */
  page?: string;
}

export const GLOSSARY: Term[] = [
  {
    term: "Auslage",
    gloss: {
      en: "Money a member paid out of pocket for the Verein and wants back.",
      de: "Geld, das ein Mitglied für den Verein vorgestreckt hat und zurückwill.",
    },
    code: "expense claim (auslage)",
    aliases: [
      "auslage",
      "auslagen",
      "reimburse",
      "erstatten",
      "erstattung",
      "claim",
      "expense claim",
      "refund",
    ],
    // Its state is a status pill, its history a timeline.
    leadsTo: ["status-pill", "timeline", "copy-field"],
  },
  {
    term: "Beleg",
    gloss: {
      en: "The receipt that proves an expense.",
      de: "Die Quittung, die eine Ausgabe belegt.",
    },
    code: "receipt (beleg)",
    aliases: ["beleg", "belege", "receipt", "quittung", "file", "attachment"],
    // Aurora has no upload of its own: a receipt is shown as facts and paper.
    leadsTo: ["facts-table", "doc-sheet"],
  },
  {
    term: "Beitrag",
    gloss: {
      en: "A member's yearly fee.",
      de: "Der Jahresbeitrag eines Mitglieds.",
    },
    code: "membership fee (beitrag)",
    aliases: [
      "beitrag",
      "beiträge",
      "beitraege",
      "fee",
      "dues",
      "membership",
      "quote",
    ],
    leadsTo: ["stat-card", "status-pill", "filter-chips"],
  },
  {
    term: "Spende",
    gloss: {
      en: "A donation; it carries its own colour and its own receipt rules.",
      de: "Eine Spende; sie hat eine eigene Farbe und eigene Belegregeln.",
    },
    code: "donation (spende)",
    aliases: ["spende", "spenden", "donation", "gift"],
    leadsTo: ["amount-field", "money", "facts-table"],
  },
  {
    term: "Sphäre",
    gloss: {
      en: "The tax sphere every booking belongs to: one of four, from the non-profit core to the business side.",
      de: "Die Steuersphäre jeder Buchung: ideeller Bereich, Vermögensverwaltung, Zweckbetrieb oder wirtschaftlicher Geschäftsbetrieb.",
    },
    code: "sphere",
    aliases: [
      "sphäre",
      "sphaere",
      "sphere",
      "sphären",
      "tax sphere",
      "ideeller",
      "zweckbetrieb",
    ],
    // The four Sphäre colours are tokens, shown on the colour page.
    leadsTo: [],
    page: "#/f/colour",
  },
  {
    term: "Freigrenze",
    gloss: {
      en: "The €50,000 turnover limit of the Verein's business side (§ 64 AO).",
      de: "Die Umsatzgrenze von 50.000 € im wirtschaftlichen Geschäftsbetrieb (§ 64 AO).",
    },
    code: "tax-free limit (freigrenze)",
    aliases: ["freigrenze", "limit", "threshold", "64", "cap"],
    leadsTo: ["stat-card"],
  },
  {
    term: "Festschreibung",
    gloss: {
      en: "Closing a booking year: after it, the year's bookings cannot change.",
      de: "Der Abschluss eines Buchungsjahres: danach ändern sich seine Buchungen nicht mehr.",
    },
    code: "year close (festschreibung)",
    aliases: [
      "festschreibung",
      "festgeschrieben",
      "lock",
      "year close",
      "close",
      "archive",
    ],
    leadsTo: ["callout", "confirm-dialog"],
  },
  {
    term: "bezahlt",
    gloss: {
      en: "Paid. The settled, good end of a fee or an invoice.",
      de: "Der erledigte, gute Endzustand eines Beitrags oder einer Rechnung.",
    },
    code: "paid",
    aliases: ["bezahlt", "paid", "settled", "erstattet", "done"],
    leadsTo: ["status-pill", "filter-chips"],
  },
  {
    term: "IBAN",
    gloss: {
      en: "The bank account a payout goes to. Always masked in demos.",
      de: "Das Konto, auf das eine Auszahlung geht. In Demos immer maskiert.",
    },
    code: "iban",
    aliases: [
      "iban",
      "bank",
      "account",
      "konto",
      "überweisung",
      "ueberweisung",
      "transfer",
      "copy",
    ],
    leadsTo: ["iban-field", "copy-field", "facts-table"],
  },
  {
    term: "Buchungsjahr",
    gloss: {
      en: "The fiscal year a booking counts in (Europe/Berlin).",
      de: "Das Jahr, in dem eine Buchung zählt (Europe/Berlin).",
    },
    code: "booking year (year_for_booking)",
    aliases: ["buchungsjahr", "fiscal year", "booking year", "year"],
    leadsTo: ["date-field", "date-calendar"],
  },
  {
    term: "Kasse",
    gloss: {
      en: "The Verein's books: balance, income, expenses.",
      de: "Die Bücher des Vereins: Saldo, Einnahmen, Ausgaben.",
    },
    code: "ledger (kasse)",
    aliases: ["kasse", "ledger", "books", "money", "geld", "saldo", "balance"],
    leadsTo: ["money", "amount-field", "stat-card"],
  },
  {
    term: "Verein",
    gloss: {
      en: "A registered German club or association (e. V.).",
      de: "Ein eingetragener Verein (e. V.).",
    },
    code: "club (verein)",
    aliases: ["verein", "club", "association", "e.v."],
    leadsTo: [],
  },
];

/**
 * The one chart Aurora ships is the sparkline; the figures a dashboard shows
 * are its stat cards, so the chart words lead there as well.
 */
const CHARTS = ["sparkline", "stat-card", "stat-card-strip"];

/**
 * Job words that point at a component, for ⌘K (English source). Every id is
 * Aurora's own, live or on the register (atlas-glossary-ids.test.ts); a job
 * Aurora has no part for yet (an upload, a page shell) has no word here.
 */
export const JOB_WORDS: Record<string, string[]> = {
  empty: ["empty-state"],
  expired: ["result"],
  outcome: ["result", "result-balance"],
  result: ["result", "result-balance"],
  menu: ["dropdown-menu", "row-actions-menu"],
  search: ["query-row", "list-head", "global-search", "combobox"],
  error: ["error-summary", "callout", "problem-flag"],
  confirm: ["confirm-dialog", "inline-confirm", "dialog", "button"],
  delete: ["confirm-dialog", "inline-confirm", "button"],
  toast: ["toaster"],
  notification: ["toaster", "callout"],
  alert: ["callout", "confirm-dialog"],
  banner: ["banner", "callout"],
  modal: ["dialog", "confirm-dialog"],
  drawer: ["sheet", "bottom-sheet"],
  panel: ["sheet", "bottom-sheet"],
  money: ["money", "amount-field", "money-field", "facts-table"],
  amount: ["amount-field", "money-field"],
  date: ["date-field", "date-calendar", "date-picker"],
  calendar: ["date-calendar", "date-picker"],
  time: ["time-field"],
  clock: ["time-field"],
  hour: ["time-field"],
  uhrzeit: ["time-field"],
  table: ["facts-table"],
  list: ["list-head", "entity-list", "entity-row"],
  row: ["entity-row", "query-row"],
  dropdown: ["dropdown-menu", "select", "combobox"],
  picker: ["select", "date-picker"],
  toggle: ["toggle-pill", "checkbox", "segmented-control"],
  switch: ["segmented-control", "toggle-pill"],
  tabs: ["tabs", "segmented-control"],
  filter: ["filter-chips", "toggle-pill"],
  chip: ["filter-chips", "status-pill", "id-chip"],
  badge: ["badge", "count-badge", "status-pill", "id-chip"],
  status: ["status-pill", "connection-status", "timeline"],
  history: ["timeline"],
  timeline: ["timeline"],
  steps: ["stepper"],
  chart: CHARTS,
  kpi: ["stat-card", "stat-card-strip", "delta"],
  trend: ["sparkline", "delta"],
  change: ["delta"],
  // Every chart answers to the words people type for one.
  graph: CHARTS,
  plot: CHARTS,
  viz: CHARTS,
  dataviz: CHARTS,
  allowance: ["meter"],
  bars: ["bar-list", "stacked-meter"],
  breakdown: ["stacked-meter"],
  compare: ["bar-list"],
  comparison: ["bar-list"],
  gauge: ["meter"],
  limit: ["meter"],
  meter: ["meter", "stacked-meter"],
  progress: ["progress", "meter", "stepper"],
  quota: ["meter"],
  ranking: ["bar-list"],
  usage: ["meter"],
  loading: ["skeleton", "button"],
  spinner: ["button"],
  busy: ["button"],
  skeleton: ["skeleton"],
  navigation: ["tabs", "drill-link", "pagination"],
  nav: ["tabs", "drill-link", "pagination"],
  header: ["list-head"],
  footer: ["form-footer", "sticky-action-bar"],
  copy: ["copy-field"],
  text: ["input", "textarea"],
  form: ["input", "amount-field", "select", "checkbox", "field-group"],
  cta: ["button"],
  submit: ["button", "form-footer"],
};
