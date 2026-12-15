/**
 * German literals the core may keep, because they are locale data, not copy:
 * what a German user types and the parser has to understand, or a German
 * regional rule. Each entry names its file (relative to `src/lib`), the exact
 * literal or literals, and why. Only a pure data list may leave `text` out to
 * allow its whole file (the top-level domains, the keyboard rows): anywhere
 * else a German string added later must fail the guard.
 *
 * Read by `no-german-in-core.test.ts`; an entry whose literal is gone fails
 * that test, so the list cannot rot.
 */
export interface AllowedGerman {
  file: string;
  text?: string | readonly string[];
  why: string;
}

const QUICK_KEY =
  "the quick-pick key `heute` (`DateQuickPick`, test ids `date-field-quick-heute`): an identifier the app passes, never shown; the words come from the date chrome pack";

const FOLD =
  "phrase matching folds umlauts and `ß` (`/ä/g` to `ae`) so a typed `maerz` finds `März`: a spelling rule of the matcher";

export const ALLOWED: AllowedGerman[] = [
  {
    file: "components/ui/date-field/quick-picks.ts",
    text: "heute",
    why: QUICK_KEY,
  },
  {
    file: "components/ui/date-field/DateCalendar.svelte",
    text: "heute",
    why: QUICK_KEY,
  },
  {
    file: "components/ui/date-field/DateField.svelte",
    text: "heute",
    why: QUICK_KEY,
  },
  {
    file: "components/ui/date-field/DateFieldCore.svelte",
    text: "heute",
    why: QUICK_KEY,
  },
  {
    file: "components/ui/date-field/SmartDateField.svelte",
    text: "heute",
    why: QUICK_KEY,
  },
  {
    file: "components/ui/email-field/email-suggest.ts",
    why: "keyboard rows of the QWERTZ layout, to find neighbouring-key typos in addresses typed on a German keyboard",
  },
  {
    file: "components/ui/email-field/iana-tld-list.ts",
    why: "the IANA list of top-level domains (`ist`, `mit` are domains, not words)",
  },
  {
    file: "components/ui/postcode-city/postcode.ts",
    text: [
      String.raw`/[\s,;]+(?:Deutschland|Germany|BRD|Österreich|Oesterreich|Austria|Schweiz|Switzerland|Suisse|Svizzera|Liechtenstein)\.?$/i`,
      "/ß/g",
      "/ä/g",
      "/ö/g",
      "/ü/g",
      "der",
      "den",
      "dem",
      "des",
      "auf",
    ],
    why: "the country names a pasted address ends with, the umlaut folding and the qualifier words of German town names („Rothenburg o. d. T.“): a regional rule for comparing towns",
  },
  {
    file: "engines/query/fold.ts",
    text: "ß",
    why: "search folding: `ß` matches `ss`, a rule of German spelling the matcher applies to every query",
  },
  {
    file: "engines/query/fold-table.ts",
    text: ["ßss", "‚,", "„,,"],
    why: "the folding table: `ß` to `ss` and the low quotes („ ‚) to their plain forms",
  },
  {
    file: "engines/query/codec.ts",
    text: ["alle", "Von", "Bis"],
    why: "read-only legacy URL words of the list query (`<key>Von`/`<key>Bis`, the old view id `alle`): links already written still parse; the codec writes the neutral `From`/`To` and `all`",
  },
  {
    file: "components/ui/email-field/EmailField.svelte",
    text: "/[äöüßÄÖÜẞ]/",
    why: "the marks that pick the umlaut wording over the accent wording for an address's local part: a character class, not copy",
  },
  {
    file: "components/ui/list-query/prefs.ts",
    text: "/ß/g",
    why: "storage-key slugs fold `ß` to `ss`, a spelling rule, never shown",
  },
  {
    file: "components/ui/money-field/money-paste.ts",
    text: [
      String.raw`/^[(„"'[]+|[)“"'\].;:!?]+$/g`,
      String.raw`/(=|summe|gesamt|total|betrag|endbetrag|brutto|zu zahlen|rechnungsbetrag|amount|sum)[^\p{L}\d]*$/iu`,
    ],
    why: "the paste reader's receipt vocabulary: the German and English words that name a total or a part of it on a pasted receipt, and the low quotes it strips around a figure; locale data the parser has to understand",
  },
  {
    file: "engines/date/phrases.ts",
    text: "/ä/g",
    why: FOLD,
  },
  {
    file: "engines/date/phrases.ts",
    text: "/ö/g",
    why: FOLD,
  },
  {
    file: "engines/date/phrases.ts",
    text: "/ü/g",
    why: FOLD,
  },
  {
    file: "engines/date/phrases.ts",
    text: "/ß/g",
    why: FOLD,
  },
  {
    file: "engines/query/tokens.ts",
    text: String.raw`/^[,;:!?()[\]{}"'„“”‚‘’«»‹›…]+|[,;:!?()[\]{}"'„“”‚‘’«»‹›…]+$/g`,
    why: "the quote marks a search token is trimmed of, the low German ones among them: punctuation data, not copy",
  },
  {
    file: "components/ui/FilterChips.svelte",
    text: "alle",
    why: "the test-id suffix of the empty option (`filter-chip-alle`), never shown",
  },
  {
    file: "components/ui/empty-state/empty-state.svelte",
    text: "suche",
    why: 'the illustration\'s pose key (`<EmptyState pose="suche">`), never shown',
  },
];

/**
 * German literals still waiting for their family, per file: a shrink-only
 * ratchet. A file may hold at most this many; when a change moves some into
 * a pack, the count here must come down with it (the guard says which), and
 * a file that reaches zero leaves the list. Nothing new may be added. Empty:
 * every family has moved.
 */
export const PENDING: Record<string, number> = {};
