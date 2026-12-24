/**
 * timing — WHEN a smart field shows what it knows.
 *
 * The field's own validator returns a VERDICT for the current value; this
 * module decides what the person SEES, identically for every field. Pure: no
 * DOM, no timers. The component feeds it events with timestamps and asks
 * `wakeAt()` when it next needs a `tick`.
 *
 * Doctrine, in code:
 *  1. Never scold while typing: a growing value is `partial`, not wrong.
 *  2. Reward early, hold before bloom: a CLOSED value (fixed length: IBAN,
 *     postcode) blooms the moment it is valid; an OPEN value (email) blooms at
 *     rest (a pause of PAUSE_MS) or on leave, never mid-typing. A check that
 *     went away and comes back within BLOOM_HOLD_MS returns without replaying
 *     the bloom (hysteresis: no flicker).
 *  3. Punish late, forgive fast: problems appear at rest (opt-out with
 *     `problemAtRest: false`), on leave or on submit, and disappear on the
 *     very edit that fixes them.
 *  The pause timer only runs while the mask says the value is `atRest`.
 */

export type Verdict =
  | "empty"
  | "partial"
  | "valid"
  | "unusual"
  | "invalid"
  | "malformed";

/** Everything the timing machine needs to know about the current value. */
export interface Snapshot {
  verdict: Verdict;
  closure: "open" | "closed";
  atRest: boolean;
  required: boolean;
}

/** Where an edit came from. Only the person's own edits bloom. */
export type EditSource = "type" | "paste" | "autofill" | "prefill";

/** How a shown problem got there. `rest` does not set aria-invalid yet. */
export type ProblemVia = "rest" | "leave" | "submit";

export const PAUSE_MS = 900;
export const BLOOM_HOLD_MS = 450;
/** How long a refusal reason stays in the line (or until the next accepted keystroke). */
export const REFUSAL_LINE_MS = 3000;
/** Polite announcements: at most one per window; identical text is deduplicated inside it. */
export const ANNOUNCE_WINDOW_MS = 2000;
/** A loading spinner never flashes: it appears only after this long. */
export const SPINNER_DELAY_MS = 300;
/** The same position refused again within this window escalates the gesture (D1a C). */
export const REFUSAL_REPEAT_MS = 2000;

export interface TimingOptions {
  pauseMs: number;
  bloomHoldMs: number;
  /** `true` (default) shows a definitive problem after a pause; `false` only on leave. */
  problemAtRest: boolean;
  /**
   * inputs-accept-rest: A (true, default) taking a suggestion counts as rest, so an
   * open value blooms (or shows its rest problem) at once; B (false) waits for the pause.
   */
  acceptIsRest: boolean;
  /**
   * A handed value (`prefill`) that is only half there is judged at once, as
   * a definitive one is. Off (default): a restored half value waits for the
   * person's own leave or submit. On: a form that edits a stored record says
   * what the record lacks when it opens, so its gate line and the field say
   * the same thing before the first press (a stored „tim@example" was named by the gate while the field said nothing).
   */
  judgeStored: boolean;
}

export const DEFAULT_TIMING: TimingOptions = {
  pauseMs: PAUSE_MS,
  bloomHoldMs: BLOOM_HOLD_MS,
  problemAtRest: true,
  acceptIsRest: true,
  judgeStored: false,
};

/** `timing` for a field in a form that edits a stored record (see `judgeStored`). */
export const JUDGE_STORED: Partial<TimingOptions> = { judgeStored: true };

export interface TimingState {
  opts: TimingOptions;
  snap: Snapshot;
  focused: boolean;
  lastEditAt: number | null;
  lastSource: EditSource | null;
  /** A pause passed since the last edit while the value was at rest. */
  rested: boolean;
  /** The field was left after the last edit. */
  leftSinceEdit: boolean;
  /** Left at least once. */
  touched: boolean;
  /** The person edited (a prefill or autofill alone is not dirty). */
  dirty: boolean;
  problem: ProblemVia | null;
  check: boolean;
  /** The visible check arrived without a bloom (prefill, autofill, hysteresis). */
  checkQuiet: boolean;
  /** Replay counter for the bloom; goes up once per bloom that should play. */
  bloom: number;
  checkHiddenAt: number | null;
}

export type TimingEvent =
  | { type: "focus"; now: number }
  /**
   * `settle`: the field normalised its own value (pad, collapse an
   * expression) on leave or submit — not the person changing it.
   */
  | { type: "edit"; snap: Snapshot; source: EditSource; now: number; settle?: boolean }
  | { type: "tick"; now: number }
  /** The verdict changed without an edit (an async resolver answered). */
  | { type: "revalidate"; snap: Snapshot; now: number }
  /** The edit just made was a taken suggestion (follows its `edit`). */
  /** `quiet`: back to what the person typed (an undo): settled, no bloom. */
  | { type: "accept"; now: number; quiet?: boolean }
  | { type: "leave"; now: number }
  | { type: "submit"; now: number };

const EMPTY_SNAP: Snapshot = {
  verdict: "empty",
  closure: "open",
  atRest: false,
  required: false,
};

export function initialTiming(
  opts: Partial<TimingOptions> = {},
  snap: Snapshot = EMPTY_SNAP,
): TimingState {
  return {
    opts: { ...DEFAULT_TIMING, ...opts },
    snap,
    focused: false,
    lastEditAt: null,
    lastSource: null,
    rested: false,
    leftSinceEdit: false,
    touched: false,
    dirty: false,
    problem: null,
    check: false,
    checkQuiet: false,
    bloom: 0,
    checkHiddenAt: null,
  };
}

/** Does this verdict count as a problem when shown this way? */
export function isProblem(snap: Snapshot, via: ProblemVia): boolean {
  const v = snap.verdict;
  if (v === "invalid" || v === "malformed") return true;
  if (via === "rest") return false;
  if (v === "partial") return true;
  return via === "submit" && v === "empty" && snap.required;
}

/** Would this value stop a submit? (`unusual` never does; doctrine 7.) */
export function isBlocking(snap: Snapshot): boolean {
  return isProblem(snap, "submit");
}

const RANK: Record<ProblemVia, number> = { rest: 0, leave: 1, submit: 2 };

function raise(cur: ProblemVia | null, next: ProblemVia): ProblemVia {
  return cur && RANK[cur] >= RANK[next] ? cur : next;
}

function showCheck(s: TimingState, now: number, play: boolean): TimingState {
  if (s.check) return s;
  const quiet =
    !play || (s.checkHiddenAt !== null && now - s.checkHiddenAt < s.opts.bloomHoldMs);
  return { ...s, check: true, checkQuiet: quiet, bloom: quiet ? s.bloom : s.bloom + 1 };
}

const personal = (src: EditSource | null) => src === "type" || src === "paste";
/**
 * A verdict that is final whatever comes next (a failed checksum, a country
 * not allowed): shown even on a value nobody has touched yet. A countdown
 * („noch 4 Stellen") on a prefill waits for the person's own leave or submit:
 * a restored half value is not an error before anyone looked at it.
 */
const definitive = (snap: Snapshot) => snap.verdict === "invalid" || snap.verdict === "malformed";
/**
 * May a problem show as if the field was left? A prefill only for a final
 * verdict, or for any verdict when the field judges what it was handed
 * (`judgeStored`).
 */
const leftProblem = (n: TimingState) =>
  isProblem(n.snap, "leave") &&
  (n.touched ||
    personal(n.lastSource) ||
    definitive(n.snap) ||
    (n.opts.judgeStored && n.lastSource === "prefill"));

export function reduceTiming(s: TimingState, e: TimingEvent): TimingState {
  switch (e.type) {
    case "focus":
      return { ...s, focused: true };

    case "edit": {
      let n: TimingState = {
        ...s,
        snap: e.snap,
        lastEditAt: e.now,
        lastSource: e.source,
        rested: false,
        leftSinceEdit: false,
        dirty: s.dirty || personal(e.source),
      };
      // A shown problem belongs to the value it was shown for (team-lead
      // 08.10): the person's first change puts it back to pending, and the
      // ring returns, so fixing a value shows progress again. Still true at
      // the next rest, leave or submit, it shows again. A settle keeps it
      // only while the value still has it (forgive fast).
      if (n.problem && personal(e.source) && !e.settle) n.problem = null;
      else if (n.problem && !isProblem(n.snap, n.problem)) n.problem = null;
      const valid = n.snap.verdict === "valid";
      if (!valid && n.check) n = { ...n, check: false, checkHiddenAt: e.now };
      if (e.source === "autofill" || e.source === "prefill") {
        // Treated as paste + leave: validate at once, check without a bloom.
        n.leftSinceEdit = true;
        if (valid) n = showCheck(n, e.now, false);
        // The check a person earned was for their value: on one put back by
        // the page it stays without its moment, as at load.
        if (e.source === "prefill" && n.check) n.checkQuiet = true;
        if (leftProblem(n)) n.problem = raise(n.problem, "leave");
        return n;
      }
      if (valid && n.snap.closure === "closed") n = showCheck(n, e.now, true);
      return n;
    }

    case "revalidate": {
      let n: TimingState = { ...s, snap: e.snap };
      if (n.problem && !isProblem(n.snap, n.problem)) n.problem = null;
      const valid = n.snap.verdict === "valid";
      if (!valid && n.check) n = { ...n, check: false, checkHiddenAt: e.now };
      if (valid && (n.snap.closure === "closed" || n.rested || n.leftSinceEdit)) {
        n = showCheck(n, e.now, personal(n.lastSource));
      }
      if (n.leftSinceEdit && leftProblem(n)) n.problem = raise(n.problem, "leave");
      else if (n.rested && n.opts.problemAtRest && isProblem(n.snap, "rest"))
        n.problem = raise(n.problem, "rest");
      return n;
    }

    case "tick": {
      const at = wakeAt(s);
      if (at === null || e.now < at) return s;
      let n: TimingState = { ...s, rested: true };
      if (n.snap.verdict === "valid")
        n = showCheck(n, e.now, personal(n.lastSource));
      if (n.opts.problemAtRest && isProblem(n.snap, "rest"))
        n.problem = raise(n.problem, "rest");
      return n;
    }

    case "accept": {
      // A taken suggestion is a decision, not typing: nothing more is coming.
      if (!s.opts.acceptIsRest || s.rested || !s.snap.atRest) return s;
      let n: TimingState = { ...s, rested: true };
      if (n.snap.verdict === "valid") n = showCheck(n, e.now, !e.quiet);
      if (n.opts.problemAtRest && isProblem(n.snap, "rest"))
        n.problem = raise(n.problem, "rest");
      return n;
    }

    case "leave": {
      let n: TimingState = {
        ...s,
        focused: false,
        touched: true,
        leftSinceEdit: true,
      };
      if (n.snap.verdict === "valid")
        n = showCheck(n, e.now, personal(n.lastSource));
      if (isProblem(n.snap, "leave")) n.problem = raise(n.problem, "leave");
      return n;
    }

    case "submit": {
      if (!isProblem(s.snap, "submit")) return s;
      return { ...s, problem: raise(s.problem, "submit") };
    }
  }
}

/** When the component should send the next `tick`, or null for never. */
export function wakeAt(s: TimingState): number | null {
  if (s.rested || s.lastEditAt === null || !s.snap.atRest) return null;
  return s.lastEditAt + s.opts.pauseMs;
}

export type StatusMark = "none" | "ring" | "check" | "q";

export interface TimingView {
  /** What the status slot shows. `ring` only when the field shows its charge. */
  status: StatusMark;
  /** Bloom replay counter (hand to the check's replay). */
  bloom: number;
  problem: ProblemVia | null;
  /** aria-invalid: only once a problem was shown on leave or submit. */
  invalid: boolean;
  /** An `unusual` value's suggestion or soft hint may show (at rest or after leave). */
  suggest: boolean;
  /** Edits within the last pause. */
  typing: boolean;
  blocking: boolean;
}

export function viewTiming(
  s: TimingState,
  now: number,
  opts: { ring: boolean } = { ring: true },
): TimingView {
  const v = s.snap.verdict;
  let status: StatusMark = "none";
  if (s.check) status = "check";
  // A complete value that is wrong drains the charge and shows NO glyph: the
  // „?" is reserved for `unusual` (never blocks) and for an error the field
  // did not produce (server / group). The problem is the line and the edge.
  else if (v === "invalid" && s.snap.closure === "closed") status = "none";
  else if (opts.ring && (s.focused || v !== "empty")) status = "ring";
  return {
    status,
    bloom: s.bloom,
    problem: s.problem,
    invalid: s.problem === "leave" || s.problem === "submit",
    // problemAtRest:false holds the correction chip like the sentence: until leave.
    suggest:
      v === "unusual" &&
      (s.leftSinceEdit || (s.rested && s.opts.problemAtRest)),
    typing:
      s.lastEditAt !== null && now - s.lastEditAt < s.opts.pauseMs && !s.rested,
    blocking: isBlocking(s.snap),
  };
}

// ---------------------------------------------------------------------------
// The one live line
// ---------------------------------------------------------------------------

export type LineVoice =
  | "server"
  | "problem"
  | "chip"
  | "refusal"
  | "confirmation"
  | "progress"
  | "hint";
export type LineTone = "critical" | "warn" | "idle" | "nudge" | "success";

/** Every voice that wants the line right now. Absent / null / "" = silent. */
export interface LineVoices {
  server?: string | null;
  problem?: string | null;
  /** An actionable chip (suggestion, completion, starters, undo) is up. */
  chip?: boolean;
  refusal?: string | null;
  /**
   * The person is typing in the field: a refusal then speaks over a problem
   * already on the line, for its moment. On leave the problem wins again.
   */
  typing?: boolean;
  confirmation?: string | null;
  progress?: string | null;
  hint?: string | null;
}

export interface LineChoice {
  voice: LineVoice | null;
  text: string;
  tone: LineTone;
  /**
   * A refusal that arrived while a chip is visible: it never hides the chip,
   * so it goes to the status region only (plus the gesture).
   */
  refusalStatusOnly: boolean;
}

const TONE: Record<LineVoice, LineTone> = {
  server: "critical",
  problem: "warn",
  chip: "idle",
  refusal: "nudge",
  confirmation: "success",
  progress: "idle",
  hint: "idle",
};

/** The precedence table: the highest voice that has something to say wins. */
export function lineFor(v: LineVoices): LineChoice {
  const refusalStatusOnly = !!v.refusal && !!v.chip && !v.server && !v.problem;
  // A refusal is about the key just pressed: while the person types, it
  // speaks over a problem already on the line for its moment; the problem
  // comes back after it. Otherwise a key
  // refused under a shown problem said nothing about why it did nothing („Eine
  // zu viel" under „Stimmt so nicht").
  const order: [LineVoice, string | boolean | null | undefined][] = [
    ["server", v.server],
    // …while typing, and never over a chip (a refusal never hides a chip).
    ["refusal", v.typing && !v.chip ? v.refusal : null],
    ["problem", v.problem],
    ["chip", v.chip],
    ["refusal", v.refusal],
    ["confirmation", v.confirmation],
    ["progress", v.progress],
    ["hint", v.hint],
  ];
  for (const [voice, val] of order) {
    if (val)
      return {
        voice,
        text: typeof val === "string" ? val : "",
        tone: TONE[voice],
        refusalStatusOnly,
      };
  }
  return { voice: null, text: "", tone: "idle", refusalStatusOnly };
}

/**
 * Should a line change be spoken (polite)? Which line changes are spoken:
 * server errors and leave/submit problems are read through focus and
 * aria-describedby; progress and the static hint are never announced;
 * chips and confirmations once per transition; refusals every time (the
 * announce gate throttles); a problem shown at rest once.
 */
export function shouldAnnounce(
  prev: LineChoice | null,
  next: LineChoice,
  problemVia: ProblemVia | null,
): boolean {
  const same = prev?.voice === next.voice && prev?.text === next.text;
  switch (next.voice) {
    case "refusal":
      return true;
    case "chip":
    case "confirmation":
      return !same;
    case "problem":
      // At rest the field still has focus; on leave focus is elsewhere and the
      // field names itself (SmartField prefixes its label).
      return (problemVia === "rest" || problemVia === "leave") && !same;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Announce gate, soft stop, progress
// ---------------------------------------------------------------------------

export interface AnnounceGate {
  /**
   * Offer a message at `now`. Returns when to speak it, or null when it is a
   * repeat of the message spoken inside the current window. A different
   * message inside the window is postponed to the window's end and replaces
   * any message still waiting there (`replaces`), so the reader hears the
   * latest, never a backlog. The same sentence minutes later is spoken again.
   */
  offer(
    text: string,
    now: number,
    o?: { now?: boolean },
  ): { at: number; replaces: boolean } | null;
}

export function createAnnounceGate(
  windowMs = ANNOUNCE_WINDOW_MS,
): AnnounceGate {
  let lastAt = -Infinity;
  let lastText = "";
  let pendingAt: number | null = null;
  return {
    offer(text, now, o = {}) {
      // An answer that resolves what was just said (the check after a fixed
      // problem) is spoken at once, not at the window's end: the reader hears
      // the fix with the key that made it.
      if (o.now) {
        const replaces = pendingAt !== null;
        pendingAt = null;
        lastAt = now;
        lastText = text;
        return { at: now, replaces };
      }
      // A timer armed for `pendingAt` can fire a hair early (Chromium, up to ~0.5 ms):
      // that slot is already being spoken, so a message offered from inside it
      // (a displaced one, re-offered right after) takes the NEXT slot instead of
      // sharing this one, which would overwrite the live region in the same tick.
      if (pendingAt !== null && now >= pendingAt - 2) pendingAt = null;
      if (text === lastText && now - lastAt < windowMs) return null;
      if (now - lastAt >= windowMs && pendingAt === null) {
        lastAt = now;
        lastText = text;
        return { at: now, replaces: false };
      }
      const replaces = pendingAt !== null;
      const at = pendingAt ?? lastAt + windowMs;
      pendingAt = at;
      lastAt = at;
      lastText = text;
      return { at, replaces };
    },
  };
}

/** Doctrine 7's soft stop: the first submit with an unanswered confident suggestion stops ONCE per value. */
export interface SoftStop {
  /** True the first time this value is seen (stop now); false forever after. */
  shouldStop(valueKey: string): boolean;
  reset(): void;
}

export function createSoftStop(): SoftStop {
  const seen = new Set<string>();
  return {
    shouldStop(key) {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
    reset() {
      seen.clear();
    },
  };
}

/**
 * Honest progress: only what the person has done, and monotonic. It
 * never goes backwards unless the person deleted; a path switch (a restarted
 * country, a different branch of an open value) keeps the maximum so far.
 */
export function monotonicProgress(
  prev: number,
  next: number,
  deleted: boolean,
): number {
  if (Number.isNaN(next)) return NaN;
  const n = Math.max(0, Math.min(1, next));
  if (deleted || Number.isNaN(prev)) return n;
  return Math.max(prev, n);
}
