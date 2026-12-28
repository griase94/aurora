/**
 * rowFit: the list-level measure behind the ledger band.
 *
 * Every EntityRow and TransactionRow is its own grid, so CSS alone can size
 * a column only from fixed numbers: a meta track of `clamp(…, 26%, …)`
 * truncated a Kategorie beside an empty name column on one list and broke a
 * customer name mid-word beside an empty meta column on the next. A list
 * knows what its rows hold, so the list sizes its columns from its content,
 * the way a table would, and every row of the list still starts its meta on
 * one edge.
 *
 * Each row registers its grid with the list it belongs to (its host, below).
 * The host measures each row ONCE, in a layout-independent state (every
 * name and fact on one line, `data-row-fit-measure`, rows-selection.css),
 * and keeps the result until that row's own content changes, the root font
 * size changes, a web font finishes loading, or a breakpoint or the row's
 * width class shows other responsive children. A row in a month the
 * browser skips (`content-visibility: auto`) is not laid out to be
 * measured: its widths are estimated from its text with the fonts the
 * laid-out rows use, so a 1 000-row feed costs what its visible months
 * cost. Once such a month
 * comes near the viewport its rows are measured for real and the list
 * re-decides (an IntersectionObserver per host).
 *
 * From the measured widths the host decides (`decideRowFit`, pure):
 * - `data-row-band="on" | "off"`: the one-line band (from 48rem). In the
 *   default mode (`wrap`) the band holds as long as at most a third of the
 *   rows need a second line (and always for one row, so a one- or two-row
 *   list is never stacked for a single outlier): an outlier row (one long
 *   Kategorie, one provenance chip) wraps its meta inside the meta column
 *   and grows to two lines, and every other row stays one 52–56px line on
 *   shared columns. A pill that takes the line under its name counts that
 *   row as two-line too. Otherwise the rows stay stacked (name over meta),
 *   where the meta wraps whole facts onto further lines instead of cutting
 *   any.
 * - `--row-title-fit`, `--row-title-floor`, `--row-meta-track`: the band's
 *   columns. The name column is as wide as the configuration that leaves
 *   the fewest rows on two lines needs; the meta column starts right after
 *   it and takes the rest, so the slack sits before the money, not inside
 *   the sentence.
 * - `data-sphere-names="full" | "short"`: ONE naming per list, at every
 *   width (a phone row included). The short name („Wirtsch. GB") only where
 *   it keeps more rows on one line, or where the full one would not fit on
 *   a line of its own (the explicit-sphere rule: the Sphäre itself is never dropped).
 * - `data-title-extra="beside" | "below"`: where a pill beside the name
 *   (Projekte's Saldo) goes when a name and its pill do not fit one line.
 *   Once per list: beside in every row (the name wraps beside it) when every
 *   name's longest word still fits there, else below in every row. Only a
 *   phone row may break a compound at its own hyphen to keep the pill
 *   beside it; in the band and the 30–48rem stack a compound stays whole.
 * - `--row-col-<name>`: a trail column marked `data-row-col="<name>"`
 *   (Projekte's Aktivität) is as wide as the widest content the list's rows
 *   put in it, so a column reserved for a 152px button does not take 40px
 *   from the facts of a list that shows none.
 * - `data-row-trail="both" | "status" | "amount"`, `--row-trail-status`,
 *   `--row-trail-amount`: the columns of the trail, from 30rem and without
 *   any markup. The amount is the trail's last part, the status the part
 *   before it (or a pill that is the last part itself). Each column is as
 *   wide as the widest one of the list (`decideTrail`): statuses start on one
 *   edge, amounts end on one. A list whose trail is laid out by the app
 *   (`trailOf` says how that shows) gets none and keeps what it has.
 * - `data-row-fact-tracks`, `--row-fact-<n>`, `--row-fact-end`: the columns
 *   of the facts, in a list that asks for them (`data-row-facts="columns"`,
 *   EntityList's `facts`) and only in its band. Fact n stands in track n, a
 *   named one (`data-row-fact`) in its name's, a flag (`data-row-fact-end`)
 *   in the last (`placeFacts`; `data-row-fact-at` on each fact says where).
 *   Each track is as wide as its widest fact and the name takes the rest;
 *   where that is less than the name's floor every row keeps its facts in a
 *   line (`decideFacts`).
 * - `--row-c`: the centre of a band row's first line, so a row whose meta
 *   wraps keeps its name, status, amount and kebab on that first line.
 * - `data-row-act`: a row of the list has an action, so every row keeps its
 *   column free. Only on a host that months share: a list, a
 *   `data-row-fit-host` and a ledger say it in CSS (rows-selection.css).
 * - `data-row-acted`: a row of the list has had an action, so the column
 *   stays while the list is in selection mode.
 *
 * The mode is a design knob, one custom property on the list or any
 * ancestor (`--row-fit-mode`, default `wrap`):
 * `stack` keeps a list stacked unless every meta fits on one line beside
 * a 16rem name column (the round-2 rule), and `narrow` does the same with a
 * 12rem name floor (long names wrap).
 *
 * After the first decision a change in the rows (a filter, a new row) is
 * re-decided once the rows have settled (150ms), so the columns do not
 * slide on every keystroke; a resize is re-decided in the next frame.
 *
 * A host with `data-row-fit-scope="<key>"` keeps its decision while its
 * rows change under the same key (a search narrowing one status), and
 * decides again when the key or the width changes, or when the rows grow
 * past the ones it decided on (a cleared search after a narrowed first
 * load, the next page). A new host under a key decided before, at the same
 * width, takes that decision over when it starts with fewer rows: Back
 * from a review restores the search, and the answer keeps the layout it
 * had when it was typed.
 *
 * Hosts: an explicit `[data-row-fit-host]` (sibling lists that share one
 * measure), else the EntityList, else the element holding a list's
 * MonthGroups (so every month shares one set of columns), else the
 * `data-ledger` box. A row outside any host (a story's lone row) keeps the
 * CSS defaults. A host it has decided carries `data-row-fit`; until then
 * its rows are held invisible from 30rem (rows-selection.css), so a first
 * load does not paint the CSS defaults and then re-column the list.
 *
 * Measured lengths are written in rem, so a larger root font (text zoom)
 * scales them with the type they were measured from.
 */

/**
 * The name column's floor (rem), per mode. `wrap`: a name may wrap between
 * its words where that keeps a row on fewer lines, but the column is never
 * narrower than its longest word (no name breaks inside a word) nor than
 * 10rem. `stack`: a name up to 16rem never wraps. `narrow`: 12rem, and never
 * narrower than the longest word.
 */
export const TITLE_FLOOR_REM = { wrap: 10, stack: 16, narrow: 12 } as const;
/** The band's gutter between the name column and the meta (rows-selection.css). */
export const BAND_GUTTER_REM = 1.5;
/** The band starts at this row width (rows-selection.css, `@container`). */
export const BAND_FROM_REM = 48;
/** Below this row width a row is a phone row (rows-selection.css). */
export const STACKED_FROM_REM = 30;
/**
 * The share of a list's rows that may take a second line in the band, and
 * at least one row: stacking a one- or two-row list to spare one row a
 * second line would put every row on two.
 */
export const WRAP_SHARE = 1 / 3;
/** A band row's meta takes at most this many lines; more and the list stacks. */
export const BAND_MAX_META_LINES = 2;
/** At most this many name-column widths are tried per decision. */
const MAX_CANDIDATES = 32;
/** The name column's slack over its widest name (px, sub-pixel layout). */
const SLACK = 1;
/** What a written length may lose to rounding (0.01rem steps, px). */
const ROUNDING = 0.5;
/** Rows settle this long after a change before the list re-decides (ms). */
const SETTLE_MS = 150;
/** The widest a shared status or amount column may be, of the row's width. */
export const TRAIL_SHARE = 1 / 4;
/** A trail with more parts than this is laid out by the app. */
const TRAIL_PARTS = 3;
/** The gap between two fact tracks (rows-selection.css). */
export const FACT_GAP_REM = 1.5;
/** A list whose facts need more tracks keeps them in a line (rows-selection.css). */
export const FACT_TRACKS = 6;

export type RowFitMode = "wrap" | "stack" | "narrow";
type Naming = "full" | "short";

/** One fact of a meta line, without its separator strip (px). */
export interface FitFact {
  full: number;
  /** The same fact with the Sphäre's short name; equal to `full` elsewhere. */
  short: number;
  sphere: boolean;
  /** The track it claims in a list with fact columns (`data-row-fact`). */
  name?: string | undefined;
  /** A flag, in the last track (`data-row-fact-end`). */
  end?: boolean;
}

/** What one row holds, each at its natural one-line width (px). */
export interface FitRow {
  /** The name and any pill beside it, with the gap between them. */
  title: number;
  /** The pills beside the name, with their gaps (0: none). */
  extras: number;
  /** The name's longest word (no band name column is narrower). */
  segment: number;
  /**
   * The longest piece the name cannot break inside, a compound split at its
   * hyphen (a phone row may break „Vereinsheim-/Renovierung" there).
   */
  piece?: number;
  /** The meta's inline facts, in order. */
  facts: FitFact[];
  /** Full-width meta lines (an activity line), each its own line. */
  lines: number[];
  /** What the trail holds; `own`: the app lays it out. Unset without one. */
  trail?: FitTrail | "own";
}

/** A trail's two columns, each part at its own width (px, 0: none). */
export interface FitTrail {
  status: number;
  amount: number;
}

/** The list's trail columns (px); null where no row has such a part. */
export interface TrailColumns {
  status: number | null;
  amount: number | null;
}

/** The list's fact tracks and the name column that goes with them (px). */
export interface FactColumns {
  /** The name that claimed each track; null: none did. */
  names: (string | null)[];
  widths: number[];
  /** The flags' track; null where no row has one. */
  end: number | null;
  /** The Sphäre naming, the name column and its pills in this layout. */
  naming: Naming;
  titleFit: number;
  extra: FitDecision["extra"];
}

export interface FitInput {
  rows: FitRow[];
  /** The width a row gives its name and meta together (the narrowest row). */
  avail: number;
  /** The row's own width (the size container). */
  rowWidth: number;
  /** The root font size (px). */
  root: number;
  /** The separator strip each fact carries at its start (px). */
  sep: number;
  mode: RowFitMode;
  /**
   * Compact phone rows: the trail stands beside the name, so a pill that does
   * not fit goes under its name instead of between the name and the status.
   */
  trailBeside?: boolean;
}

export interface FitDecision {
  band: "on" | "off";
  names: Naming;
  /** The band's name column (px); null when stacked. */
  titleFit: number | null;
  /** The name's floor (px). */
  titleFloor: number;
  extra: "beside" | "below" | null;
}

/**
 * How many lines a meta line takes in a box this wide (greedy, like
 * flex-wrap). The caller's box already carries its rounding margin.
 */
export function metaLines(
  row: FitRow,
  naming: Naming,
  box: number,
  sep: number,
): number {
  let lines = row.facts.length ? 1 : 0;
  let x = 0;
  for (const f of row.facts) {
    const w = sep + f[naming];
    if (x > 0 && x + w > box) {
      lines++;
      x = w;
    } else {
      x += w;
    }
    // A fact wider than the whole line wraps inside itself.
    if (w > box) lines += Math.ceil(w / box) - 1;
  }
  for (const l of row.lines) lines += Math.max(1, Math.ceil((sep + l) / box));
  return lines;
}

/** The widest single fact of a naming (in the band it must fit a line whole). */
function widestFact(rows: FitRow[], naming: Naming, spheresOnly = false) {
  let w = 0;
  for (const r of rows) {
    for (const f of r.facts) {
      if (!spheresOnly || f.sphere) w = Math.max(w, f[naming]);
    }
  }
  return w;
}

/**
 * Where the pills beside the names go, once for the whole list. `pieces`:
 * a phone row, where a compound may break at its own hyphen („Vereinsheim-/
 * Renovierung") to keep its pill beside it; elsewhere a word stays whole.
 */
function decideExtra(
  rows: FitRow[],
  titleWidth: number,
  pieces: boolean,
): FitDecision["extra"] {
  const withExtras = rows.filter((r) => r.extras > 0);
  if (withExtras.every((r) => r.title <= titleWidth - ROUNDING)) return null;
  // The name wraps beside its pill only where its longest word still fits
  // there; otherwise every pill takes the line under its name.
  const beside = withExtras.every(
    (r) =>
      (pieces ? (r.piece ?? r.segment) : r.segment) + r.extras <=
      titleWidth - ROUNDING,
  );
  return beside ? "beside" : "below";
}

/** The lines a row's name (and the pill beside it) takes in a column this wide. */
function titleLines(
  r: FitRow,
  fit: number,
  extra: FitDecision["extra"],
): number {
  const over = (w: number, box: number) =>
    w > box + ROUNDING ? Math.ceil(w / Math.max(box, 1)) : 1;
  if (r.extras === 0 || extra === null) return over(r.title, fit);
  const name = r.title - r.extras;
  // Beside: the name wraps in what its pill leaves; below: the pill takes
  // a line of its own under the name, in every row that has one.
  return extra === "beside" ? over(name, fit - r.extras) : over(name, fit) + 1;
}

/** The width-candidates for the band's name column, ascending. */
function candidates(rows: FitRow[], floor: number, max: number): number[] {
  const set = new Set<number>([floor]);
  for (const r of rows) {
    const t = Math.ceil(r.title);
    if (t > floor && t <= max) set.add(t);
  }
  const all = [...set].sort((a, b) => a - b);
  if (all.length <= MAX_CANDIDATES) return all;
  // Keep the floor, the widest and an even spread between them.
  const out: number[] = [];
  for (let i = 0; i < MAX_CANDIDATES; i++) {
    out.push(all[Math.round((i * (all.length - 1)) / (MAX_CANDIDATES - 1))]!);
  }
  return [...new Set(out)];
}

/**
 * The list's layout from its measured rows. Pure: every input is a number,
 * so the thresholds are pinned by a unit test (row-fit.test.ts).
 */
export function decideRowFit(input: FitInput): FitDecision {
  const { rows, avail, rowWidth, root, sep, mode } = input;
  const maxTitle = rows.reduce((m, r) => Math.max(m, r.title), 0);
  const floor = TITLE_FLOOR_REM[mode] * root;
  const word = rows.reduce((m, r) => Math.max(m, r.segment), 0);
  const titleFloor = Math.min(
    maxTitle,
    mode === "stack" ? floor : Math.max(floor, word),
  );
  const gutter = BAND_GUTTER_REM * root - sep;

  // A stacked row (and a phone row) gives the meta the name's whole width,
  // and its facts wrap whole: the full Sphäre name wherever it fits on a
  // line of its own, in every row.
  const stacked = (): FitDecision => {
    const box = avail + sep - ROUNDING;
    const names: Naming =
      sep + widestFact(rows, "full", true) <= box ? "full" : "short";
    const extra = decideExtra(rows, avail, rowWidth < STACKED_FROM_REM * root);
    return {
      band: "off",
      names,
      titleFit: null,
      titleFloor,
      extra: input.trailBeside && extra ? "below" : extra,
    };
  };

  if (rowWidth < BAND_FROM_REM * root) return stacked();

  const allowed =
    mode === "wrap" ? Math.max(1, Math.floor(rows.length * WRAP_SHARE)) : 0;
  // Fewest rows on two lines, then fewest names wrapped (a name is the
  // row's identity; a wrapped fact is not), then fewest extra lines, then
  // the full Sphäre names, then the narrowest name column (slack before the
  // money, not inside the sentence).
  type Score = [number, number, number, number, number];
  let best: {
    score: Score;
    names: Naming;
    fit: number;
    extra: FitDecision["extra"];
  } | null = null;
  const better = (a: Score, b: Score) => {
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return a[i]! < b[i]!;
    }
    return false;
  };

  for (const names of ["full", "short"] as const) {
    const factNeed = sep + widestFact(rows, names);
    for (const fit of candidates(rows, Math.ceil(titleFloor), avail)) {
      const box = avail - fit - SLACK - gutter - ROUNDING;
      // Every fact must fit the meta column whole; a wider name column only
      // narrows it further.
      if (box < factNeed) break;
      // Where this column puts the pills: below puts every pill row on two
      // lines, which the share below has to count.
      const extraAt = decideExtra(rows, fit + SLACK, false);
      let twoLine = 0;
      let titleWraps = 0;
      let extra = 0;
      let metaWraps = 0;
      let ok = true;
      for (const r of rows) {
        const ml = metaLines(r, names, box, sep);
        const tl = titleLines(r, fit + SLACK, extraAt);
        if (ml > BAND_MAX_META_LINES) {
          ok = false;
          break;
        }
        if (ml > 1) metaWraps++;
        if (tl > 1) titleWraps++;
        if (ml > 1 || tl > 1) {
          twoLine++;
          extra += Math.max(ml, tl) - 1;
        }
      }
      if (!ok) continue;
      // `stack` and `narrow`: the band only where every meta is one line.
      if (mode !== "wrap" && metaWraps > 0) continue;
      const score: Score = [
        twoLine,
        titleWraps,
        extra,
        names === "short" ? 1 : 0,
        fit,
      ];
      if (!best || better(score, best.score)) {
        best = { score, names, fit, extra: extraAt };
      }
    }
  }

  if (!best || (mode === "wrap" && best.score[0] > allowed)) return stacked();
  return {
    band: "on",
    names: best.names,
    titleFit: best.fit + SLACK,
    titleFloor,
    extra: best.extra,
  };
}

/**
 * The width a column shares: its widest part. A part wider than a quarter of
 * the row (`TRAIL_SHARE`) is an outlier and does not count, so one long status
 * does not take room from every name: its own row's column grows for it,
 * towards the start, and nothing is cut. Only outliers: the quarter itself.
 */
function shared(widths: number[], cap: number): number | null {
  const parts = widths.filter((w) => w > 0);
  if (parts.length === 0) return null;
  const usual = parts.filter((w) => w <= cap);
  return usual.length ? Math.max(...usual) : cap;
}

/**
 * The columns of a list's trails, or null where the list has none or one of
 * its trails is the app's own. Pure, as `decideRowFit` is. `head`: a column
 * head's labels, which count for a column the rows fill.
 */
export function decideTrail(
  trails: readonly (FitTrail | "own" | undefined)[],
  rowWidth: number,
  head?: FitTrail,
): TrailColumns | null {
  const own: FitTrail[] = [];
  for (const t of trails) {
    if (t === "own") return null;
    if (t) own.push(t);
  }
  const cap = rowWidth * TRAIL_SHARE;
  const column = (part: keyof FitTrail, label = 0) => {
    const w = shared(
      own.map((t) => t[part]),
      cap,
    );
    return w === null || label > cap ? w : Math.max(w, label);
  };
  const amount = column("amount", head?.amount);
  // A head names a lone status column with its last label.
  const status = column("status", amount === null ? head?.amount : head?.status);
  return status === null && amount === null ? null : { status, amount };
}

/**
 * The track of each fact of one row, from 0, or `end` for its flag. A named
 * fact stands in the track its name has claimed; a new name claims the first
 * unclaimed track from the fact's own position on, so names stand in the order
 * they first appear. A fact without a name stands in the track of its position,
 * or in the next one its row leaves free. `names` grows with the row.
 */
export function placeFacts(
  facts: readonly Pick<FitFact, "name" | "end">[],
  names: (string | null)[],
): (number | "end")[] {
  const flag = facts.findIndex((f) => f.end);
  const places: (number | "end" | null)[] = facts.map((_, i) =>
    i === flag ? "end" : null,
  );
  const position = (i: number) => (flag >= 0 && flag < i ? i - 1 : i);
  const taken = new Set<number>();
  const take = (i: number, track: number) => {
    while (names.length <= track) names.push(null);
    taken.add(track);
    places[i] = track;
  };
  facts.forEach((f, i) => {
    if (!f.name || i === flag) return;
    let track = names.indexOf(f.name);
    // A second fact of the same name is placed like one without a name.
    if (taken.has(track)) return;
    if (track < 0) {
      track = position(i);
      while (names[track] != null || taken.has(track)) track++;
    }
    take(i, track);
    names[track] = f.name;
  });
  return places.map((place, i) => {
    if (place !== null) return place;
    let track = position(i);
    while (taken.has(track)) track++;
    take(i, track);
    return track;
  });
}

/**
 * The tracks of a list's facts, or null where they stay in a line: outside the
 * band, with a full-width line in a row, with more than `FACT_TRACKS` tracks,
 * or where the tracks leave the name less than its floor. One answer for the
 * list. Pure, as `decideRowFit` is, whose decision for the same rows is
 * `line`. `head`: a column head's labels, which count for a track the rows
 * fill.
 */
export function decideFacts(
  input: FitInput,
  line: FitDecision,
  head: readonly FitFact[] = [],
): FactColumns | null {
  const { rows, avail, root } = input;
  if (line.band === "off" || rows.some((r) => r.lines.length > 0)) return null;
  const names: (string | null)[] = [];
  const placed = rows.map((r) => ({
    facts: r.facts,
    places: placeFacts(r.facts, names),
  }));
  const flags = placed.some(({ places }) => places.includes("end"));
  if (names.length > FACT_TRACKS || (names.length === 0 && !flags)) return null;
  placed.push({ facts: [...head], places: placeFacts(head, [...names]) });

  // The short Sphäre name where the line needs it or the full one has no room.
  const namings: Naming[] =
    line.names === "full" ? ["full", "short"] : ["short"];
  for (const naming of namings) {
    const widths = names.map(() => 0);
    let end = 0;
    for (const { facts, places } of placed) {
      facts.forEach((f, i) => {
        const at = places[i];
        if (at === "end") end = Math.max(end, f[naming]);
        else if (at !== undefined && at < widths.length) {
          widths[at] = Math.max(widths[at]!, f[naming]);
        }
      });
    }
    const tracks = flags ? [...widths, end] : widths;
    // Before each track a gap (the first one's is the band's gutter), and what
    // writing the lengths rounds up: each track's and the name's.
    const titleFit =
      avail -
      tracks.reduce((sum, w) => sum + w, 0) -
      tracks.length * FACT_GAP_REM * root -
      (tracks.length + 1) * 0.01 * root -
      ROUNDING;
    if (titleFit < line.titleFloor + SLACK) continue;
    return {
      names,
      widths,
      end: flags ? end : null,
      naming,
      titleFit,
      extra: decideExtra(rows, titleFit, false),
    };
  }
  return null;
}

// ── Measuring ────────────────────────────────────────────────────────────

interface Cached {
  row: FitRow;
  /** Estimated from its text (a skipped month), not laid out. */
  estimated: boolean;
}

interface Host {
  el: HTMLElement;
  rows: Set<HTMLElement>;
  frame: number;
  timer: ReturnType<typeof setTimeout> | 0;
  decided: boolean;
  lastWidth: number;
  root: number;
  widthClass: string;
  resize: ResizeObserver;
  mutation: MutationObserver;
  /** Months whose rows were estimated: measured for real once near. */
  near: IntersectionObserver | null;
  /** The trail columns the host sizes (`data-row-col`), by name. */
  cols: Set<string>;
  /** The fact tracks last decided, and the frame that places new rows in them. */
  facts: FactColumns | null;
  placing: number;
  /**
   * The `data-row-fit-scope` the last real decision was made for. While the
   * host still carries it, a change in its rows keeps that decision.
   */
  pinned: string | undefined;
  /** How many rows the pinned decision was made on. */
  pinnedRows: number;
}

interface ScopeDecision {
  rowWidth: number;
  root: number;
  rows: number;
  decision: FitDecision;
  trail: TrailColumns | null;
  facts: FactColumns | null;
}
/**
 * The last decision per `data-row-fit-scope` key, across hosts. Back from
 * the Inbox review mounts a new host on the restored search's one hit,
 * which decided the one-line band where the typed search had kept the
 * stacked rows.
 */
const scopeDecisions = new Map<string, ScopeDecision>();

const hosts = new Map<HTMLElement, Host>();
/** Months the near-observer has reported (watchEstimated). */
const shownMonths = new WeakSet<Element>();
const cache = new WeakMap<HTMLElement, Cached>();

function findHost(grid: HTMLElement): HTMLElement | null {
  const explicit = grid.closest<HTMLElement>("[data-row-fit-host]");
  if (explicit) return explicit;
  const list = grid.closest<HTMLElement>('[data-slot="entity-list"]');
  if (list) return list;
  const month = grid.closest<HTMLElement>("[data-month-group]");
  if (month?.parentElement) return month.parentElement;
  return grid.closest<HTMLElement>("[data-ledger]");
}

function rootPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

function px(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

/** A cell of the row's grid; EntityRow holds name, meta and trail in a body. */
const cell = (slot: string) =>
  `:scope > [data-slot="${slot}"], :scope > [data-slot="entity-row-body"] > [data-slot="${slot}"]`;
const TITLE = cell("entity-row-title");
const META = cell("entity-row-meta");
const TRAIL = cell("entity-row-trail");
/** A part that is a status by itself, and so never an amount (row-phone.css). */
const PILL = '[data-slot="status-pill"], [data-slot="badge"]';
const CONTROL = "a[href], button, input, select, textarea";
/**
 * A word, up to a space. A compound („Vereinsheim-Renovierung") counts as
 * one: a name column narrower than it would break the name at its hyphen.
 */
const SEGMENT = /\S+/g;
/** A piece of a word up to (and with) its hyphen. */
const PIECE = /[^\s-]+-?/g;

/** Displayed at all (a `display: none` responsive twin is not). */
function shown(el: Element): boolean {
  return el.getClientRects().length > 0;
}

/** The widest run of a text matching `pattern` (words, or their pieces). */
function longestSegment(el: Element, pattern: RegExp = SEGMENT): number {
  let widest = 0;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const value = n.textContent ?? "";
    for (const m of value.matchAll(pattern)) {
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      widest = Math.max(widest, range.getBoundingClientRect().width);
    }
  }
  return widest;
}

/**
 * What a row's trail holds, by the convention EntityRow documents: status,
 * then amount. `own` where the app lays the trail out itself: marked columns
 * (`data-row-col`), another direction or display than Aurora's flex row, bare
 * text, a pill inside the last part, a control or a hidden responsive twin
 * among the last two. A column head's labels may be sort buttons.
 * Asked while the host has no `data-row-trail`, whose grid would hide the
 * trail's own display. `laidOut`: false for a skipped row, whose styles must
 * not be asked. Exported for its test.
 */
export function trailOf(
  grid: HTMLElement,
  width: (part: Element) => number | null,
  laidOut: boolean,
): FitTrail | "own" | undefined {
  const trail = grid.querySelector<HTMLElement>(TRAIL);
  if (!trail) return undefined;
  if (laidOut) {
    const { display, flexDirection } = getComputedStyle(trail);
    if (display === "none") return undefined;
    if (display !== "flex" || flexDirection !== "row") return "own";
  }
  for (const n of trail.childNodes) {
    if (n.nodeType === 3 && n.textContent?.trim()) return "own";
  }
  const parts = [...trail.children];
  const last = parts[parts.length - 1];
  if (!last) return undefined;
  const before = parts[parts.length - 2];
  const head = grid.hasAttribute("data-row-head");
  if (
    parts.length > TRAIL_PARTS ||
    trail.querySelector("[data-row-col]") ||
    last.querySelector(PILL) ||
    [last, before].some(
      (p) =>
        p &&
        ((!head && (p.matches(CONTROL) || p.querySelector(CONTROL))) ||
          (laidOut && !shown(p))),
    )
  ) {
    return "own";
  }
  const pill = last.matches(PILL);
  const status = pill ? last : before;
  const widths = {
    status: status ? width(status) : 0,
    amount: pill ? 0 : width(last),
  };
  // A skipped row of a kind no laid-out row shows says nothing yet.
  if (widths.status === null || widths.amount === null) return undefined;
  return { status: widths.status, amount: widths.amount };
}

/** What a fact says about its track (`placeFacts`). */
const factMarks = (el: Element): Pick<FitFact, "name" | "end"> => ({
  name: el.getAttribute("data-row-fact") || undefined,
  end: el.hasAttribute("data-row-fact-end"),
});

const boxWidth = (el: Element) => el.getBoundingClientRect().width;

/**
 * A laid-out row's widths. Called while its grid carries
 * `data-row-fit-measure`, which sets every name and fact on one line at its
 * own width (no separator strips, both Sphäre names shown), so what is read
 * does not depend on the row's current width or on its resize history.
 */
function readRow(grid: HTMLElement): FitRow {
  let title = 0;
  let extras = 0;
  let segment = 0;
  let piece = 0;
  const t = grid.querySelector<HTMLElement>(TITLE);
  if (t) {
    const kids = [...t.children].filter(shown);
    const gap = kids.length > 1 ? px(getComputedStyle(t).columnGap) : 0;
    kids.forEach((k, i) => {
      const w = k.getBoundingClientRect().width;
      title += w + (i > 0 ? gap : 0);
      if (i > 0) extras += w + gap;
    });
    if (kids[0]) {
      segment = longestSegment(kids[0]);
      if (extras > 0) piece = longestSegment(kids[0], PIECE);
    }
  }
  const facts: FitFact[] = [];
  const lines: number[] = [];
  const m = grid.querySelector<HTMLElement>(META);
  if (m) {
    for (const child of m.children) {
      if (!shown(child)) continue;
      const w = child.getBoundingClientRect().width;
      if (child.classList.contains("w-full")) {
        lines.push(w);
      } else if (child.matches("[data-meta-sphere]")) {
        const full = child.querySelector("[data-sphere-full]");
        const short = child.querySelector("[data-sphere-short]");
        const fw = full?.getBoundingClientRect().width ?? w;
        facts.push({
          full: fw,
          short: short?.getBoundingClientRect().width ?? fw,
          sphere: true,
          ...factMarks(child),
        });
      } else {
        facts.push({ full: w, short: w, sphere: false, ...factMarks(child) });
      }
    }
  }
  const trail = trailOf(grid, boxWidth, true);
  return { title, extras, segment, piece, facts, lines, trail };
}

// Estimating a row the browser has not laid out (a skipped month): its text
// in the font of the same kind of element in a laid-out row, plus that
// element's own chrome (padding, border, an icon) learned from it.

let ctx2d: CanvasRenderingContext2D | null | undefined;
interface Font {
  font: string;
  spacing: string;
  /**
   * `font-variant-numeric: tabular-nums` (a date, a Kennung): the canvas
   * draws proportional digits, so every digit is drawn as the font's widest
   * one, which a tabular digit's advance is close to.
   */
  tabular?: boolean;
}
interface Kind extends Font {
  chrome: number;
}

let lastFont = "";
/** Per font: its widest digit (tabular text is drawn with it). */
const widestDigit = new Map<string, string>();
const DIGITS = /\d/g;
const HAS_DIGIT = /\d/;
function canvasWidth(value: string, font: Font): number | null {
  ctx2d ??= document.createElement("canvas").getContext("2d");
  if (!ctx2d) return null;
  // Parsing a font is the expensive part: set it only when it changes.
  const key = font.font + "|" + font.spacing;
  if (key !== lastFont) {
    ctx2d.font = font.font;
    if ("letterSpacing" in ctx2d) {
      (ctx2d as { letterSpacing: string }).letterSpacing = font.spacing;
    }
    lastFont = key;
  }
  if (font.tabular && HAS_DIGIT.test(value)) {
    let digit = widestDigit.get(key);
    if (!digit) {
      digit = "0";
      let w = 0;
      for (const d of "0123456789") {
        const dw = ctx2d.measureText(d).width;
        if (dw > w) [w, digit] = [dw, d];
      }
      widestDigit.set(key, digit);
    }
    value = value.replace(DIGITS, digit);
  }
  return ctx2d.measureText(value).width;
}

type Part = "title" | "extra" | "meta" | "trail";

function kindKey(el: Element, part: Part): string {
  const slot =
    el.getAttribute("data-slot") ??
    el.querySelector("[data-slot]")?.getAttribute("data-slot") ??
    "";
  // A pill's mark (a dot, a ring, an icon) is part of its chrome.
  const mark =
    part === "trail" ? el.querySelector('[data-slot^="status-pill-"]') : null;
  const chip =
    el.getAttribute("data-meta-chip") ??
    (mark ? `${mark.getAttribute("data-slot")} ${mark.getAttribute("data-shape")}` : "");
  return `${part}|${slot}|${chip}|${el.getAttribute("class") ?? ""}`;
}

/** The font of an element's text: its first text-bearing descendant's. */
function fontOf(el: Element): Font {
  let target: Element = el;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.textContent?.trim() && n.parentElement) {
      target = n.parentElement;
      break;
    }
  }
  const cs = getComputedStyle(target);
  return {
    font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
    spacing: cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing,
    tabular: cs.fontVariantNumeric.includes("tabular-nums"),
  };
}

function textOf(el: Element): string {
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Learns each kind's font and chrome from a row in the measuring state. */
function learn(kinds: Map<string, Kind>, grid: HTMLElement) {
  const add = (el: Element, part: Part) => {
    const key = kindKey(el, part);
    const known = kinds.get(key);
    // A trail part may have a minimum width: its widest text says how much of
    // its box is really chrome.
    if (known && part !== "trail") return;
    const font = known ?? fontOf(el);
    const cw = canvasWidth(textOf(el), font);
    if (cw === null) return;
    const chrome = boxWidth(el) - cw;
    if (!known) kinds.set(key, { ...font, chrome });
    else if (chrome < known.chrome) known.chrome = chrome;
  };
  const t = grid.querySelector<HTMLElement>(TITLE);
  if (t) {
    const kids = [...t.children].filter(shown);
    kids.forEach((k, i) => add(k, i === 0 ? "title" : "extra"));
    const gapKey = `gap|${t.getAttribute("class") ?? ""}`;
    if (!kinds.has(gapKey)) {
      const gap = px(getComputedStyle(t).columnGap);
      kinds.set(gapKey, { font: "", spacing: "", chrome: gap });
    }
  }
  const trail = grid.querySelector<HTMLElement>(TRAIL);
  for (const part of trail ? [...trail.children].slice(-2) : []) {
    if (shown(part)) add(part, "trail");
  }
  const m = grid.querySelector<HTMLElement>(META);
  if (m) {
    for (const child of m.children) {
      if (!shown(child) || child.classList.contains("w-full")) continue;
      if (child.matches("[data-meta-sphere]")) {
        const full = child.querySelector("[data-sphere-full]");
        if (full) add(full, "meta");
      } else {
        add(child, "meta");
      }
    }
  }
}

/** A skipped row's widths from its text; null where a kind is unknown. */
function estimateRow(
  grid: HTMLElement,
  kinds: Map<string, Kind>,
): FitRow | null {
  const width = (el: Element, part: Part) => {
    const k = kinds.get(kindKey(el, part));
    if (!k) return null;
    const cw = canvasWidth(textOf(el), k);
    return cw === null ? null : cw + k.chrome;
  };
  // A skipped month has no computed style yet, and asking for it (even
  // `display`) computes it row by row: a skipped row's children count as
  // shown. Responsive twins live in EntityLists, which are never skipped.
  const displayed = (el: Element) => !el.hasAttribute("hidden");
  let title = 0;
  let extras = 0;
  let segment = 0;
  let piece = 0;
  const t = grid.querySelector<HTMLElement>(TITLE);
  if (t) {
    const kids = [...t.children].filter(displayed);
    const gapKind = kinds.get(`gap|${t.getAttribute("class") ?? ""}`);
    if (kids.length > 1 && !gapKind) return null;
    const gap = kids.length > 1 ? (gapKind?.chrome ?? 0) : 0;
    for (const [i, k] of kids.entries()) {
      const w = width(k, i === 0 ? "title" : "extra");
      if (w === null) return null;
      title += w + (i > 0 ? gap : 0);
      if (i > 0) extras += w + gap;
    }
    const kind = kids[0] && kinds.get(kindKey(kids[0], "title"));
    if (kids[0] && kind) {
      for (const word of textOf(kids[0]).match(SEGMENT) ?? []) {
        segment = Math.max(segment, canvasWidth(word, kind) ?? 0);
      }
      for (const p of textOf(kids[0]).match(PIECE) ?? []) {
        piece = Math.max(piece, canvasWidth(p, kind) ?? 0);
      }
    }
  }
  const facts: FitFact[] = [];
  const lines: number[] = [];
  const m = grid.querySelector<HTMLElement>(META);
  if (m) {
    for (const child of m.children) {
      if (!displayed(child)) continue;
      if (child.classList.contains("w-full")) {
        // A full-width line wraps inside itself; it never sizes a column.
        lines.push(0);
      } else if (child.matches("[data-meta-sphere]")) {
        const full = child.querySelector("[data-sphere-full]");
        const short = child.querySelector("[data-sphere-short]");
        const kind = full ? kinds.get(kindKey(full, "meta")) : undefined;
        const fw = full ? width(full, "meta") : null;
        if (fw === null || !kind) return null;
        const sw = short ? canvasWidth(textOf(short), kind) : null;
        facts.push({
          full: fw,
          short: sw ?? fw,
          sphere: true,
          ...factMarks(child),
        });
      } else {
        const w = width(child, "meta");
        if (w === null) return null;
        facts.push({ full: w, short: w, sphere: false, ...factMarks(child) });
      }
    }
  }
  const trail = trailOf(grid, (part) => width(part, "trail"), false);
  return { title, extras, segment, piece, facts, lines, trail };
}

/**
 * The host's rendered rows, split into laid-out and skipped ones. A month
 * (`content-visibility: auto`) far from the viewport is skipped by the
 * browser; its own box is laid out (its intrinsic size), so reading it
 * costs nothing, while asking a row inside it (`checkVisibility`) lays the
 * month out. A month within a screen of the viewport counts as laid out
 * (measuring a row there that the browser did skip only costs that
 * month's layout); a row outside a month is laid out unless hidden.
 */
function partition(rows: HTMLElement[]) {
  const laid: HTMLElement[] = [];
  const skipped: HTMLElement[] = [];
  const near = new Map<Element, boolean | null>();
  const vh = window.innerHeight || 800;
  for (const g of rows) {
    const month = g.closest("[data-month-group]");
    if (!month) {
      // `display: none` (a responsive twin of the list): not part of it.
      if (shown(g)) laid.push(g);
      continue;
    }
    let state = near.get(month);
    if (state === undefined) {
      const r = month.getBoundingClientRect();
      state = r.width === 0 ? null : r.bottom > -vh && r.top < 2 * vh;
      near.set(month, state);
    }
    if (state === true) laid.push(g);
    else if (state === false) skipped.push(g);
  }
  // A list entirely off screen: its first row is measured for real (one
  // month's layout), so the others have fonts to be estimated from.
  const first = skipped.shift();
  if (laid.length === 0 && first) laid.push(first);
  else if (first) skipped.unshift(first);
  return { laid, skipped };
}

const MEASURE = "data-row-fit-measure";

/** What one pass did: rows laid out to be measured, rows estimated. */
interface MeasureCount {
  measured: number;
  estimated: number;
}

/**
 * Measures every row without a cached entry: the laid-out ones in one
 * write-then-read pass, the skipped ones from their text. Returns how many
 * rows it laid out (a skipped row of a kind no laid-out row shows is laid
 * out too) and how many it estimated.
 */
function measure(laid: HTMLElement[], skipped: HTMLElement[]): MeasureCount {
  const fresh = laid.filter((g) => cache.get(g)?.estimated !== false);
  const pending = skipped.filter((g) => !cache.get(g));
  // Rows the fonts are learned from (only needed for skipped rows).
  const teachers = pending.length ? laid.slice(0, 24) : [];
  const marked = [...new Set([...fresh, ...teachers])];
  if (marked.length === 0) return { measured: 0, estimated: 0 };
  for (const g of marked) g.setAttribute(MEASURE, "");
  for (const g of fresh) cache.set(g, { row: readRow(g), estimated: false });
  const kinds = new Map<string, Kind>();
  for (const g of teachers) learn(kinds, g);
  for (const g of marked) g.removeAttribute(MEASURE);

  const unknown: HTMLElement[] = [];
  for (const g of pending) {
    const row = estimateRow(g, kinds);
    if (row) cache.set(g, { row, estimated: true });
    else unknown.push(g);
  }
  const count = {
    measured: fresh.length + unknown.length,
    estimated: pending.length - unknown.length,
  };
  // A kind no laid-out row shows: lay that row out once and measure it.
  if (unknown.length === 0) return count;
  for (const g of unknown) g.setAttribute(MEASURE, "");
  for (const g of unknown) cache.set(g, { row: readRow(g), estimated: false });
  for (const g of unknown) g.removeAttribute(MEASURE);
  return count;
}

/**
 * The width a row gives its name and meta together: from the name's start
 * to the trail's (or the action's, or the grid's) inner edge. The same in
 * the band and in the stacked row, so switching between them cannot flip
 * the decision back.
 */
function available(grid: HTMLElement): number | null {
  const title = grid.querySelector<HTMLElement>(TITLE);
  if (!title) return null;
  const box = title.getBoundingClientRect();
  // Distances along the line, so a right-to-left row reads the same.
  const rtl = getComputedStyle(grid).direction === "rtl";
  const start = rtl ? -box.right : box.left;
  for (const slot of ["entity-row-trail", "entity-row-act"]) {
    let el = grid.querySelector<HTMLElement>(cell(slot));
    if (!el) continue;
    let cs = getComputedStyle(el);
    let gap = 0;
    // A compact phone row's trail has no box: its last part, the amount,
    // stands beside the name.
    if (cs.display === "contents" && el.lastElementChild) {
      gap =
        px(getComputedStyle(el.parentElement!).columnGap) +
        px(getComputedStyle(title).marginInlineEnd);
      el = el.lastElementChild as HTMLElement;
      cs = getComputedStyle(el);
    }
    if (cs.display === "none" || cs.display === "contents") continue;
    const b = el.getBoundingClientRect();
    // A regular phone row's trail is a line of its own under the meta: it
    // takes nothing from the name's width. A compact one stands beside it.
    if (b.top >= box.bottom - 1) continue;
    return (rtl ? -b.right : b.left) - px(cs.marginInlineStart) - gap - start;
  }
  const cs = getComputedStyle(grid);
  const g = grid.getBoundingClientRect();
  // The action's column kept free in a row without one (rows-selection.css).
  const free = getComputedStyle(grid, "::after");
  const act = free.display === "block" ? px(free.width) : 0;
  return (rtl ? -g.left : g.right) - px(cs.paddingInlineEnd) - act - start;
}

/** The amount of a `compact` or `status-first` phone row stands beside its name (row-phone.css). */
function trailBeside(grid: HTMLElement): boolean {
  const layout = grid.dataset.phoneLayout;
  if (layout !== "compact" && layout !== "status-first") return false;
  const title = grid.querySelector<HTMLElement>(TITLE);
  const trail = grid.querySelector<HTMLElement>(cell("entity-row-trail"));
  if (!title || !trail) return false;
  const boxless = getComputedStyle(trail).display === "contents";
  const end = boxless ? (trail.lastElementChild as HTMLElement | null) : trail;
  if (!end || !shown(end)) return false;
  return (
    end.getBoundingClientRect().top < title.getBoundingClientRect().bottom - 1
  );
}

/** Half the height of a one-line band row's tallest cell (the kebab, 40px). */
function lineCentre(grid: HTMLElement): number {
  const cs = getComputedStyle(grid);
  let h = px(cs.minHeight) - px(cs.paddingTop) - px(cs.paddingBottom);
  for (const slot of ["entity-row-act", "entity-row-lead"]) {
    const el = grid.querySelector<HTMLElement>(
      `:scope > [data-slot="${slot}"]`,
    );
    if (el && shown(el)) h = Math.max(h, el.getBoundingClientRect().height);
  }
  // The action's column kept free in a row without one (rows-selection.css).
  const free = getComputedStyle(grid, "::after");
  if (free.display === "block") h = Math.max(h, px(free.height));
  return h / 2;
}

function readMode(el: HTMLElement): RowFitMode {
  const v = getComputedStyle(el).getPropertyValue("--row-fit-mode").trim();
  return v === "stack" || v === "narrow" ? v : "wrap";
}

/** The hosts whose stylesheet sees by itself that a row has an action. */
const LISTS = '[data-slot="entity-list"], [data-row-fit-host], [data-ledger]';
const ACT = ':scope > [data-slot="entity-row-act"]';
/**
 * On a host one of whose rows has ever had an action. In selection mode the
 * chevrons go, and the rows keep the column all the same (rows-selection.css).
 * It outlives the host: entering the mode replaces every row, so the host here
 * ends and a new one begins on the same element. Rows with neither an action
 * nor a leading checkbox take it away: the element shows another list now.
 */
const ACTED = "data-row-acted";
/** What leads a row in selection mode (rows-selection.css asks the same). */
const PICK = '[data-slot="entity-row-lead"] input[type="checkbox"]';

/** On a host whose facts stand in tracks; on a fact, its track (from 1) or `end`. */
const FACTS = "data-row-fact-tracks";
const FACT_AT = "data-row-fact-at";
const factProp = (track: number | "end") =>
  `--row-fact-${track === "end" ? track : track + 1}`;

const ATTRS = [
  "data-row-fit",
  "data-row-band",
  "data-sphere-names",
  "data-title-extra",
  "data-row-act",
  "data-row-trail",
  FACTS,
] as const;
const BAND_PROPS = ["--row-title-fit", "--row-meta-track", "--row-c"] as const;
const TRAIL_PROPS = {
  status: "--row-trail-status",
  amount: "--row-trail-amount",
} as const;

function clear(el: HTMLElement): void {
  for (const a of ATTRS) el.removeAttribute(a);
  for (const p of [
    ...BAND_PROPS,
    ...Object.values(TRAIL_PROPS),
    "--row-title-floor",
  ]) {
    el.style.removeProperty(p);
  }
  // By index: a CSSStyleDeclaration is not iterable everywhere (happy-dom).
  for (let i = el.style.length - 1; i >= 0; i--) {
    const p = el.style.item(i);
    if (p.startsWith("--row-col-") || p.startsWith("--row-fact-")) {
      el.style.removeProperty(p);
    }
  }
}

function setAttr(el: HTMLElement, name: string, value: string | null) {
  if (value === null) el.removeAttribute(name);
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function widthClass(rowWidth: number, root: number): string {
  if (rowWidth < STACKED_FROM_REM * root) return "phone";
  return rowWidth < BAND_FROM_REM * root ? "stacked" : "band";
}

/** The row stands in a list that asks for fact columns. */
function wantsFacts(grid: HTMLElement): boolean {
  const list = grid.closest<HTMLElement>(
    '[data-row-facts], [data-slot="entity-list"]',
  );
  return list?.dataset.rowFacts === "columns";
}

function invalidate(host: Host) {
  for (const g of host.rows) cache.delete(g);
}

/**
 * Keeps a list's height while it is measured, and gives the app's own back.
 * Rows are read without the last decision, and some of them on one line: the
 * list is shorter for that moment, and the browser would move a page scrolled
 * to its end up by the difference and leave it there. A list that scrolls by
 * itself keeps its height and still loses its place, so that is set back. The
 * 1px is for what `offsetHeight` rounds away.
 */
function hold(el: HTMLElement): () => void {
  const { scrollTop } = el;
  const { minHeight } = el.style;
  const priority = el.style.getPropertyPriority("min-height");
  el.style.setProperty("min-height", `${el.offsetHeight + 1}px`, "important");
  return () => {
    if (minHeight) el.style.setProperty("min-height", minHeight, priority);
    else el.style.removeProperty("min-height");
    if (scrollTop > 0 && el.scrollTop !== scrollTop) el.scrollTop = scrollTop;
  };
}

function run(host: Host): void {
  host.frame = 0;
  // Before the hold: it lays the list out, which is part of the cost.
  const started = performance.now();
  // Before the first decision too: a search or selection mode that replaces
  // every row makes a new host on a list the reader has scrolled, and Back
  // restores a scroll place before the rows are measured.
  const release = hold(host.el);
  try {
    decide(host, started);
  } finally {
    release();
  }
}

/** `started`: when the pass began, for its User Timing. */
function decide(host: Host, started: number): void {
  const el = host.el;
  const all = [...host.rows].filter((g) => g.isConnected);
  const { laid, skipped } = partition(all);
  const done = () => {
    // Decided, even with nothing to decide (a hidden twin): never hold a
    // list's rows back.
    setAttr(el, "data-row-fit", "");
    host.decided = true;
  };
  const lead = laid[0];
  if (!lead) {
    clear(el);
    if (all.length) done();
    return;
  }
  const root = rootPx();
  const rowWidth = lead.parentElement?.clientWidth ?? 0;
  const wc = widthClass(rowWidth, root);
  if (root !== host.root || wc !== host.widthClass) {
    // A new text size, or a row width at which container queries show
    // other children: what was measured no longer holds.
    invalidate(host);
    host.root = root;
    host.widthClass = wc;
  }

  // Months share this host, and no selector names it: say for them that a
  // row has an action, so that every row keeps its column free.
  const acts = all.some((g) => g.querySelector(ACT));
  if (acts) setAttr(el, ACTED, "");
  else if (!all.some((g) => g.querySelector(PICK))) setAttr(el, ACTED, null);
  if (!el.matches(LISTS)) setAttr(el, "data-row-act", acts ? "" : null);

  fitColumns(host, laid, skipped.length > 0, root);

  const scope = el.dataset.rowFitScope;
  const earlier =
    scope !== undefined && !host.decided ? scopeDecisions.get(scope) : undefined;
  const inherit =
    earlier !== undefined &&
    earlier.rowWidth === rowWidth &&
    earlier.root === root &&
    earlier.rows > all.length;

  // The trails are read as the app wrote them: without the grid of the last
  // decision, and without an outer host's, which a host that says
  // `data-row-fit` and no `data-row-trail` keeps out (rows-selection.css).
  setAttr(el, "data-row-trail", null);
  setAttr(el, "data-row-fit", "");
  // The facts too: in their tracks they show no separator to measure.
  setAttr(el, FACTS, null);
  const wants = all.every(wantsFacts);
  // A column head's labels count too, or its columns would drift from the
  // rows'. A stacked list hides its head; without the last decision's band it
  // shows wherever the band may come, so that what the labels say never
  // depends on what was decided before.
  const band = el.getAttribute("data-row-band");
  const headGrid = el.querySelector<HTMLElement>("[data-row-head]");
  if (headGrid) setAttr(el, "data-row-band", null);
  const headTrail = headGrid ? trailOf(headGrid, boxWidth, true) : undefined;

  let headFacts: FitFact[] = [];
  if (headGrid && wants && shown(headGrid)) {
    headGrid.setAttribute(MEASURE, "");
    headFacts = readRow(headGrid).facts;
    headGrid.removeAttribute(MEASURE);
  }

  const count = measure(laid, skipped);
  if (headGrid) setAttr(el, "data-row-band", band);
  const rows: FitRow[] = [];
  const read = [...laid, ...skipped];
  // Names claim their tracks in the order of the page, not of registration.
  if (wants) {
    read.sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
  }
  for (const g of read) {
    const c = cache.get(g);
    if (c) rows.push(c.row);
  }
  watchEstimated(host, skipped);

  // The trail's columns come first: what they leave is what the name and the
  // meta share. A phone row has none (row-phone.css).
  const rem = (n: number) => `${Math.ceil((n / root) * 100) / 100}rem`;
  let trail: TrailColumns | null = null;
  if (inherit) trail = earlier.trail;
  else if (wc !== "phone") {
    trail = decideTrail(
      rows.map((r) => r.trail),
      rowWidth,
      headTrail === "own" ? undefined : headTrail,
    );
  }
  writeTrail(el, trail, rem);

  // Read phase: the narrowest laid-out row decides (a wider amount or a
  // rank column takes room); any laid-out row answers the same, so a
  // sample keeps a 1 000-row list cheap. Fact tracks are never wrapped, so a
  // list that asks for them reads every row.
  let avail = Infinity;
  for (const grid of wants ? laid : laid.slice(0, 40)) {
    const a = available(grid);
    if (a !== null) avail = Math.min(avail, a);
  }
  if (!Number.isFinite(avail)) {
    clear(el);
    done();
    return;
  }
  const centre = lineCentre(lead);
  const first = lead.querySelector(META)?.firstElementChild;
  const sep =
    (first && px(getComputedStyle(first, "::before").width)) || 0.875 * root;

  const input: FitInput = {
    rows,
    avail,
    rowWidth,
    root,
    sep,
    mode: readMode(el),
    trailBeside: wc === "phone" && laid.slice(0, 40).some(trailBeside),
  };
  const d = inherit ? earlier.decision : decideRowFit(input);
  let facts: FactColumns | null = null;
  if (wants) facts = inherit ? earlier.facts : decideFacts(input, d, headFacts);
  host.pinned = scope;
  host.pinnedRows = inherit ? earlier.rows : all.length;
  if (scope !== undefined && !inherit) {
    scopeDecisions.set(scope, {
      rowWidth,
      root,
      rows: all.length,
      decision: d,
      trail,
      facts,
    });
  }

  setAttr(el, "data-row-band", d.band);
  setAttr(el, "data-sphere-names", facts?.naming ?? d.names);
  setAttr(el, "data-title-extra", facts ? facts.extra : d.extra);
  el.style.setProperty("--row-title-floor", rem(d.titleFloor));
  if (d.titleFit !== null) {
    const fit = facts?.titleFit ?? d.titleFit;
    el.style.setProperty("--row-title-fit", rem(fit));
    el.style.setProperty("--row-meta-track", "minmax(0, 1fr)");
    el.style.setProperty("--row-c", rem(centre));
  } else {
    for (const p of BAND_PROPS) el.style.removeProperty(p);
  }
  writeFacts(host, facts, rem);
  done();
  // User Timing, so a profile can see what one decision costs and the
  // kit's long-feed check can see how many rows this pass laid out to be
  // measured and how many it estimated from their text (`rows`: every row
  // the decision read, cached ones included).
  performance.measure?.("row-fit", {
    start: started,
    detail: { ...count, rows: rows.length },
  });
}

/** Writes the trail's columns, or takes them away (`null`). */
function writeTrail(
  el: HTMLElement,
  trail: TrailColumns | null,
  rem: (px: number) => string,
) {
  const both = trail?.status != null && trail.amount != null;
  setAttr(
    el,
    "data-row-trail",
    trail && (both ? "both" : trail.amount === null ? "status" : "amount"),
  );
  for (const part of ["status", "amount"] as const) {
    const w = trail?.[part] ?? null;
    if (w === null) el.style.removeProperty(TRAIL_PROPS[part]);
    else el.style.setProperty(TRAIL_PROPS[part], rem(w));
  }
}

/** Writes the facts' tracks, or takes them away (`null`). */
function writeFacts(
  host: Host,
  facts: FactColumns | null,
  rem: (px: number) => string,
) {
  const { el } = host;
  host.facts = facts;
  if (facts) placeRows(host);
  for (let i = 0; i < FACT_TRACKS; i++) {
    const w = facts?.widths[i];
    if (w === undefined) el.style.removeProperty(factProp(i));
    else el.style.setProperty(factProp(i), rem(w));
  }
  if (facts?.end == null) el.style.removeProperty(factProp("end"));
  else el.style.setProperty(factProp("end"), rem(facts.end));
  setAttr(el, FACTS, facts ? "" : null);
}

/** Says on every fact which track it stands in, its column head's labels too. */
function placeRows(host: Host) {
  const { facts, el } = host;
  if (!facts) return;
  const head = el.querySelector<HTMLElement>("[data-row-head]");
  const grids = [...host.rows].filter((g) => g.isConnected);
  if (head) grids.push(head);
  // Read first, then write.
  const placed = grids.map((g) => {
    // Asking a skipped row whether it shows would lay it out (`estimateRow`).
    const skipped = cache.get(g)?.estimated;
    const kids = [...(g.querySelector(META)?.children ?? [])].filter((k) =>
      skipped ? !k.hasAttribute("hidden") : shown(k),
    );
    return { kids, at: placeFacts(kids.map(factMarks), [...facts.names]) };
  });
  for (const { kids, at } of placed) {
    kids.forEach((kid, i) => {
      const track = at[i]!;
      // A track the list does not have: the next free cell of the row.
      const known =
        track === "end" ? facts.end !== null : track < facts.names.length;
      const value = track === "end" ? track : `${track + 1}`;
      setAttr(kid as HTMLElement, FACT_AT, known ? value : null);
    });
  }
}

/**
 * Sizes each trail column marked `data-row-col="<name>"` to the widest
 * content the list's rows put in it (`--row-col-<name>` on the host, read
 * by the column and by its head). Only while every row is laid out: a
 * skipped month's content is unknown, so such a list keeps the column's
 * own width.
 */
function fitColumns(
  host: Host,
  laid: HTMLElement[],
  anySkipped: boolean,
  root: number,
) {
  const widths = new Map<string, number>();
  if (!anySkipped) {
    for (const g of laid) {
      for (const col of g.querySelectorAll<HTMLElement>("[data-row-col]")) {
        if (!shown(col)) continue;
        const name = col.dataset.rowCol!;
        let w = widths.get(name) ?? 0;
        for (const child of col.children) {
          w = Math.max(w, child.getBoundingClientRect().width);
        }
        widths.set(name, w);
      }
    }
  }
  for (const name of host.cols) {
    if (!widths.has(name)) host.el.style.removeProperty(`--row-col-${name}`);
  }
  host.cols = new Set(widths.keys());
  for (const [name, w] of widths) {
    host.el.style.setProperty(
      `--row-col-${name}`,
      `${Math.ceil((w / root) * 100) / 100}rem`,
    );
  }
}

/**
 * A month the browser skipped was estimated from its text. Once it comes
 * within a screen of the viewport (where `partition` lays a month out) its
 * rows are measured for real: `measure` re-reads estimated rows that are
 * laid out, so the list only has to re-decide.
 */
function watchEstimated(host: Host, skipped: HTMLElement[]) {
  if (typeof IntersectionObserver === "undefined") return;
  if (!host.near) {
    if (skipped.length === 0) return;
    host.near = new IntersectionObserver(
      (entries) => {
        let due = false;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          host.near!.unobserve(e.target);
          // Once per month: should the list still find it skipped, it keeps
          // the estimate instead of re-deciding in a loop.
          shownMonths.add(e.target);
          due = true;
        }
        if (due) schedule(host, "settle");
      },
      { rootMargin: "100% 0px 100% 0px" },
    );
  }
  const months = new Set<Element>();
  for (const g of skipped) {
    const month = g.closest("[data-month-group]");
    if (month && !shownMonths.has(month) && cache.get(g)?.estimated) {
      months.add(month);
    }
  }
  for (const m of months) host.near.observe(m);
}

/**
 * `now`: the next frame (a resize, new fonts, a list's first rows).
 * `settle`: once the rows have stopped changing (a filter, a new row), so a
 * decided list does not re-column on every keystroke.
 */
function schedule(host: Host, when: "now" | "settle"): void {
  // A scoped list (`data-row-fit-scope`) keeps its layout while a question
  // narrows its rows: the Inbox flipped from stacked rows to the one-line
  // band as a search left one hit. Another scope (a status
  // chip) or another width decides again.
  if (
    when === "settle" &&
    host.decided &&
    host.pinned !== undefined &&
    host.el.dataset.rowFitScope === host.pinned &&
    host.rows.size <= host.pinnedRows
  ) {
    // The tracks stay; the facts of a new row still have to find theirs.
    if (host.facts && !host.placing) {
      host.placing = requestAnimationFrame(() => {
        host.placing = 0;
        placeRows(host);
      });
    }
    return;
  }
  if (when === "settle" && host.decided) {
    if (host.timer) clearTimeout(host.timer);
    host.timer = setTimeout(() => {
      host.timer = 0;
      schedule(host, "now");
    }, SETTLE_MS);
    return;
  }
  if (host.frame) return;
  host.frame = requestAnimationFrame(() => run(host));
}

/** The row grid a mutation happened in, if it is one of this host's rows. */
function rowOf(host: Host, node: Node): HTMLElement | null {
  const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
  const grid = el?.closest<HTMLElement>('[data-slot="entity-row-grid"]');
  return grid && host.rows.has(grid) ? grid : null;
}

function createHost(el: HTMLElement): Host {
  const host: Host = {
    el,
    rows: new Set(),
    frame: 0,
    timer: 0,
    decided: false,
    lastWidth: -1,
    root: 0,
    widthClass: "",
    near: null,
    cols: new Set(),
    facts: null,
    placing: 0,
    pinned: undefined,
    pinnedRows: 0,
    resize: new ResizeObserver(() => {
      // Only a width change moves a column; a row growing taller does not.
      const w = el.clientWidth;
      if (w === host.lastWidth) return;
      host.lastWidth = w;
      schedule(host, "now");
    }),
    mutation: new MutationObserver((records) => {
      // Only a change inside a row re-measures (that row). Rows that come
      // and go register themselves; a toast or a menu elsewhere in the
      // host changes nothing.
      let changed = false;
      for (const r of records) {
        const grid = rowOf(host, r.target);
        // Another phone layout: the same content, another width for it. The
        // list's own attribute asks for fact columns or no longer does.
        if (
          r.attributeName === "data-row-facts" ||
          (grid && r.attributeName === "data-phone-layout")
        ) {
          schedule(host, "now");
        } else if (grid) {
          cache.delete(grid);
          changed = true;
        }
      }
      if (changed) schedule(host, "settle");
    }),
  };
  host.resize.observe(el);
  host.mutation.observe(el, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "data-phone-layout",
      "data-row-facts",
      "data-row-fact",
      "data-row-fact-end",
    ],
  });
  document.fonts?.ready.then(() => {
    // The host may have been disposed (and a new one made on the same
    // element) while the fonts loaded.
    if (hosts.get(el) !== host) return;
    invalidate(host);
    schedule(host, "now");
  });
  return host;
}

// A breakpoint shows or hides responsive children (`lg:hidden`): every
// cached width may be stale.
let watching = false;
function watchBreakpoints() {
  if (watching || typeof matchMedia !== "function") return;
  watching = true;
  for (const rem of [40, 48, 64, 80, 96]) {
    matchMedia(`(min-width: ${rem}rem)`).addEventListener("change", () => {
      for (const host of hosts.values()) {
        invalidate(host);
        schedule(host, "now");
      }
    });
  }
  // A web font that finishes loading after the first measure (`fonts.ready`
  // resolves at once when nothing was loading yet) changes every width: a
  // list measured in the fallback face kept 242.7px for a 245.2px name and
  // wrapped it in the band.
  document.fonts?.addEventListener?.("loadingdone", () => {
    for (const host of hosts.values()) {
      invalidate(host);
      schedule(host, "now");
    }
  });
}

/**
 * Registers a row's grid (`[data-slot="entity-row-grid"]`) with its list.
 * Returns the cleanup. Call it from the row's mount effect; it does nothing
 * outside a browser or outside a list.
 */
export function registerRowFit(grid: HTMLElement): () => void {
  if (
    typeof window === "undefined" ||
    typeof ResizeObserver === "undefined" ||
    typeof MutationObserver === "undefined"
  ) {
    return () => {};
  }
  const el = findHost(grid);
  if (!el) return () => {};
  watchBreakpoints();
  let host = hosts.get(el);
  if (!host) {
    host = createHost(el);
    hosts.set(el, host);
  }
  const h = host;
  h.rows.add(grid);
  schedule(h, "settle");
  return () => {
    h.rows.delete(grid);
    cache.delete(grid);
    if (h.rows.size === 0) {
      if (h.frame) cancelAnimationFrame(h.frame);
      if (h.placing) cancelAnimationFrame(h.placing);
      if (h.timer) clearTimeout(h.timer);
      h.resize.disconnect();
      h.mutation.disconnect();
      h.near?.disconnect();
      hosts.delete(el);
      clear(el);
    } else {
      schedule(h, "settle");
    }
  };
}
