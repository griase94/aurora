/**
 * The list-query model: what a list declares (`ListQueryDef`), what a URL
 * holds (`ListQueryState`) and what a load answers (`ListQueryResult`).
 *
 * Core and domain-free. A product preset
 * declares a def; client lists run it through the matcher in `matcher.ts`,
 * server lists through a server-side SQL runner. Both parse the URL
 * with the same `parse` and fold text with the same `foldDe`, so a list that
 * flips `mode` behaves the same.
 */

/**
 * How much query UI a list shows, derived from `totalAll` by `tierFor` (a
 * preset may force one). Named apart from `ActionTier` in
 * `list-toolbar/tiers.ts`, which is about toolbar actions.
 */
export type QueryTier = "quiet" | "search" | "facets" | "full";

/** Client lists filter a fully loaded collection; server lists filter in SQL. */
export type ListQueryMode = "client" | "server";

/**
 * A field the search box looks in.
 *
 * - `text`: folded substring match (every token, AND across tokens).
 * - `id`: a business ID like `AUS-2026-014`, matched by its parts, so `14`,
 *   `014`, `AUS-14`, `aus14` and `2026-14` all find it.
 * - `money`: integer cents, matched exactly by a money token (`12,50`).
 * - `date`: an ISO date, matched by a date token (`31.10.`, `10/2026`, „Oktober“).
 */
export interface SearchFieldDef {
  key: string;
  /** German label, shown in the scope hint ("Name, E-Mail, Telefon"). */
  label: string;
  kind: "text" | "id" | "money" | "date";
  /**
   * `id` only: extra prefixes a person may type for this ID, mapped to the
   * stored prefix (an invoice is stored `INV-…` but people say `RE-14`).
   */
  prefixAliases?: Readonly<Record<string, string>>;
  /**
   * The placeholder's say: a shorter word („Person“ for „Bezahlt von“) and
   * a rank. By default the hint names IDs first, then amounts, dates and
   * text (what a field tells the person most); a person's
   * name field passes `rank: 10` to stand right after the ID.
   */
  hint?: { label?: string; rank?: number };
}

export interface FacetOption {
  /** URL value: an id or slug, never containing a comma (the list separator). */
  value: string;
  label: string;
  /**
   * Entity options: the quiet second line that tells two records with the
   * same name apart (a member's e-mail and Eintritt, a customer's town).
   * The suggestions and the EntityFacet show it under the name on one line
   * whose end truncates, so order the facts (`joinFacts`) short first:
   * „seit 2019 · anna.mueller@example.net“ keeps the year whole and lets a
   * long e-mail end in an ellipsis on a phone. Give it whenever two labels
   * can be equal: „Anna Mueller“ twice is a guess.
   */
  detail?: string;
}

/** Date presets a DateRangeFacet offers; resolved against the scope year. */
export type DatePresetId =
  | "this-month"
  | "last-month"
  | "quarter"
  | "year"
  | "last-30";

interface FacetBase {
  /** The URL key and the row field (or column-map key). */
  key: string;
  label: string;
  /**
   * Older URL keys that still parse into this facet (`?art=` before `?typ=`).
   * Serialization writes `key` only and drops these.
   */
  legacyKeys?: readonly string[];
}

export type FacetDef =
  | (FacetBase & {
      kind: "enum";
      /** `"runtime"`: options come with the data (Kategorien, Projekte). */
      options: readonly FacetOption[] | "runtime";
      /** Default true; a single-select facet keeps the first value only. */
      multiple?: boolean;
      /** Shown as the quick chip row under the search field. */
      quick?: boolean;
      /** Default true: show per-option counts (disjunctive). */
      counts?: boolean;
      /**
       * The facet's home value: what the list shows when the URL names the
       * facet not at all (the Inbox opens on „Offen“, as it always has).
       * Clearing the facet then writes its key empty (`status=`), which reads
       * as every option, so „Alle“ stays expressible; „Zurücksetzen“ and the
       * „Alle“ view tab return here, not to every option. Meant for the quick
       * row's facet: the phone sheet does not batch it.
       */
      default?: readonly string[];
    })
  | (FacetBase & {
      kind: "entity";
      source: "client" | { endpoint: string };
      multiple?: boolean;
      /** Accepted ID shape; default a UUID. */
      idPattern?: RegExp;
    })
  | (FacetBase & {
      kind: "date-range";
      presets?: readonly DatePresetId[];
      /**
       * Adds the 4×3 month grid of the Buchungsjahr (the ledgers' „Monat“);
       * a month is a range from its first to its last day.
       */
      months?: boolean;
    })
  | (FacetBase & { kind: "money-range" })
  | (FacetBase & { kind: "flag" });

export type FacetKind = FacetDef["kind"];

export interface SortDef {
  key: string;
  label: string;
  /** Direction when the sort is first chosen. Default `asc`. */
  dir?: "asc" | "desc";
  /**
   * What the order does, per direction („Neueste zuerst“, „Name A–Z“): the
   * sort pill shows it, so it never reads as the facet of the same name.
   */
  effect?: { asc?: string; desc?: string };
}

/**
 * A built-in view: a name for a set of URL params in this grammar
 * (`"status=offen&belegFehlt=true"`). Custom views from storage use the same
 * shape, so a stored view is just a query string.
 */
export interface ViewDef {
  id: string;
  label: string;
  params: string;
}

/**
 * What the result line sums: one money field, or plus and minus apart. A row
 * the sum must leave out reads `null` in that field (the client getter, or a
 * `CASE` in the server's `columns.sum`): rejected Auslagen count in no sum,
 * so an Inbox sums `zuErstattenCents`, not `betragCents`.
 */
export type SumDef =
  | { field: string; label?: string }
  | {
      split: "kind";
      field: string;
      /** The row field holding the kind (default `kind`). */
      kindKey?: string;
      /** Kind values that count as plus ("einnahme", "spende"). */
      plus: readonly string[];
      /**
       * Two named debts instead of a signed pair: each side is a positive
       * figure in ink with its own noun („warten auf Freigabe“ beside „zu
       * erstatten“ on the Inbox), shown when it is not zero. Without it the
       * sides are Einnahmen and Ausgaben in their money roles.
       */
      labels?: { plus: string; minus: string };
    };

export interface ListQueryDef {
  /** Stable list key: "mitglieder", "inbox", … (storage, testids). */
  key: string;
  mode: ListQueryMode;
  search?: {
    fields: readonly SearchFieldDef[];
    /** Default 1 on the client, 2 on the server. */
    minChars?: number;
    /**
     * Client lists: while typed words narrow and the URL names no sort,
     * the best matches lead („Beste Treffer“) and the default order breaks
     * ties. A match as typed beats a folded one and a word start beats the
     * middle of a word, so „Anna Mül“ puts Müller, Anna above two
     * Mueller, Anna (tf2 finish review). The result says so (`ranked`), so
     * the sort control can name the order. Off by default: a list whose
     * order is its meaning (newest first) keeps it while typing.
     */
    rank?: boolean;
  };
  facets: readonly FacetDef[];
  /**
   * The words a date range writes after its key: `<key>From` / `<key>To` by
   * default. Set `{ from: "Von", to: "Bis" }` to keep writing the German
   * words. Reading always accepts these words, the defaults and the legacy
   * German `Von` / `Bis`, so links written earlier stay valid.
   */
  urlWords?: { from?: string; to?: string };
  /** Facet keys shown inline, at most 4, in this fixed order. */
  primary?: readonly string[];
  sort?: readonly SortDef[];
  /** Default sort key when the URL names none. */
  defaultSort?: { key: string; dir: "asc" | "desc" };
  views?: readonly ViewDef[];
  /** Rows per page (A) or per continuation step (B, C), the default. Default 50. */
  pageSize?: number;
  /**
   * The page sizes the setter offers („Einträge pro Seite“), the default
   * always among them. Default 25 · 50 · 100 (`paging.ts`).
   */
  pageSizes?: readonly number[];
  sum?: SumDef;
  /** Enables the "In 2025: n Treffer" offer. */
  scope?: { key: "year" };
  /**
   * What the rows are called, in every plural form the language has:
   * `{ one: "member", other: "members" }` (Polish adds `few` and `many`).
   * The two-form `{ one, many }` of earlier versions still works and is
   * deprecated (remove in 0.2).
   */
  noun:
    | ({ other: string } & Partial<
        Record<"zero" | "one" | "two" | "few" | "many", string>
      >)
    | { one: string; many: string; other?: undefined };
  /**
   * The view strip's name for the list's home (no view): Default: the `list` family's `viewHome`
   * ("All" in English).
   * A list whose home is narrowed by a facet `default` names it for what it
   * shows (the Inbox opens on Offen: „Zu prüfen“), so the strip never says
   * „Alle“ above a queue that is not all.
   */
  homeLabel?: string;
  /** Force a tier instead of deriving it from `totalAll`. */
  tier?: QueryTier;
  /**
   * Rewrites a legacy URL into this grammar before parsing (FilterBar tabs,
   * `?filter=`). Returns a new params object; never mutates its input.
   */
  migrate?: (params: URLSearchParams) => URLSearchParams;
}

/** One facet's committed value. */
export type FacetValue =
  | { kind: "enum"; values: string[] }
  | { kind: "entity"; ids: string[] }
  | { kind: "date-range"; von?: string; bis?: string }
  | { kind: "money-range"; min?: number; max?: number }
  | { kind: "flag"; on: true };

/** Everything a list URL can say, normalised. */
export interface ListQueryState {
  /** Trimmed, at most `Q_MAX` characters; "" when absent. */
  q: string;
  /** Only active facets; keyed by facet key. */
  filters: Record<string, FacetValue>;
  /** `?ansicht=`: the active view id. */
  view?: string;
  sort?: string;
  dir?: "asc" | "desc";
  /** Continuation depth (B, C) or the last page shown (A), 1-based. */
  page: number;
  /**
   * A: the first page of a run appended with „Mehr anzeigen“ (`page=4-6`),
   * only when it is before `page`.
   */
  from?: number;
  /** `?pro=`: rows per page, only when it differs from the def's default. */
  size?: number;
}

/** Context a parse or a match needs from the page, never from the clock. */
export interface ListQueryContext {
  /** The page's Buchungsjahr; dates typed without a year land in it. */
  scopeYear?: number;
  /**
   * Today as an ISO day in the Verein's time zone, passed in by the page
   * (`berlinYmd()`), never read from the clock here. Resolves the relative
   * date presets („Dieser Monat“, „Letzte 30 Tage“).
   */
  today?: string;
}

export interface ListQueryResult<T> {
  rows: T[];
  /** Rows matching the state, across all pages. */
  total: number;
  /** Rows in scope before any filter; drives the tier. */
  totalAll: number;
  /**
   * Rows the quick row alone lets through (no search, no other facet): the
   * „von“ of the result line, so „1 von 65“ counts against the Offen queue
   * the chips show, not every status. Absent: `totalAll`.
   */
  totalScope?: number;
  sumCents?: number | { plus: number; minus: number };
  /** Disjunctive: each facet counted with its own selection removed. */
  facetCounts?: Record<string, Record<string, number>>;
  /** Only when `total === 0`: what dropping one facet would give. */
  relax?: { facetKey: string; count: number }[];
  /**
   * Only when `total === 0` and a search is set: `alone` rows match the
   * search with every facet dropped (0 means the words themselves find
   * nothing, a typo), `without` rows match the facets with the search
   * dropped (the „Suche leeren“ offer).
   */
  search?: { alone: number; without: number };
  /** Hits in adjacent Buchungsjahre (server lists with a year scope). */
  scopeElsewhere?: { year: number; count: number }[];
  /** The rows stand best match first (`search.rank`), not in the sort's order. */
  ranked?: boolean;
  /** The last page the rows reach (A: clamped to the pages there are). */
  page: number;
  /** A: the first page shown, when a run of pages is (`page=4-6`). */
  from?: number;
  /**
   * Index of `rows[0]` in the whole answer: 0 for a depth (B, C), the
   * window's start for a page (A).
   */
  offset?: number;
  hasMore: boolean;
}
