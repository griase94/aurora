/**
 * The FieldGroup line provider.
 *
 * A FieldGroup owns ONE line under its control, with ONE stable id that the
 * control points at through `aria-describedby`. A smart field inside it
 * claims that line through context and writes its voice into it (a refusal
 * reason, a chip, a problem, a confirmation). When the smart field has
 * nothing to say, the FieldGroup's static hint shows; the FieldGroup's own
 * `error` prop (the server's word) wins over everything.
 *
 * While a smart field has claimed the line:
 *  - the line keeps the id `${for}-hint` for every voice except the
 *    FieldGroup's `error` (`${for}-error`), so the describedby target is
 *    stable while someone types;
 *  - the line reserves its height (one chip row, or more rows on request)
 *    and keeps it while the field is focused, so nothing below moves under
 *    the thumb (doctrine 12): a longer sentence is clamped then, and only a
 *    problem the person asked for (`grow`) may make it taller;
 *  - a field error is NOT a `role="alert"`: the submit guard moves focus to
 *    the first problem field and aria-describedby reads it; alerts are for
 *    form-level messages only. A FieldGroup without a smart
 *    field keeps its alert until the form-fields family follows (handoff).
 */
import { getContext, setContext, type Snippet } from "svelte";

export type FieldLineTone = "critical" | "warn" | "idle" | "nudge" | "success";

export interface FieldLineContent {
  /** Changes whenever the visible content changes (drives the crossfade). */
  key: string;
  tone: FieldLineTone;
  text?: string;
  /** Rendered instead of `text` (an actionable chip row). */
  snippet?: Snippet;
  /**
   * May make the line taller while the field is focused: a problem the
   * person asked for (leave, submit) or the server's word. Everything else
   * keeps the height the line had when focus came (clamped, never shifting).
   */
  grow?: boolean;
  /**
   * For a `snippet` (a chip row): the plain sentence the field's description
   * reads („Meintest du max@gmail.com?"). Absent: the line derives it from the
   * row's visible text, buttons read by their text, not their names.
   */
  describe?: string;
  /**
   * A shorter sentence that says the same, shown when `text` does not fit
   * the held rows (a refusal in a narrow field): the line never cuts a
   * sentence before its negation. The description and the spoken words keep
   * `text`.
   */
  short?: string;
  /** The text is the field's payoff (a live sum): set one ink step and weight up. */
  emphasis?: boolean;
  /** The language of the words (the field's message pack), for a reader's voice (WCAG 3.1.2). */
  lang?: string;
  /**
   * The control draws the alert icon itself (a smart field's status slot, a
   * FIELD_CLASS control's in-field icon): the sentence carries none, so every
   * problem shows exactly one icon.
   */
  fieldMark?: boolean;
}

/** Marks the resting row among the contents of a line. */
export const REST_KEY = "rest";

/**
 * The line's content for a field's resting row: what the line shows while
 * nothing is said (a date field's quick picks). It is not a voice: no
 * sentence, no announcement, no part of the field's description.
 */
export const restContent = (rest: Snippet): FieldLineContent => ({
  key: REST_KEY,
  tone: "idle",
  snippet: rest,
  describe: "",
});

/**
 * Where the resting row stands beside what the line says now.
 *
 *  - `line`: in the line itself, while it is silent.
 *  - `after`: in a row of its own after the line: beside a hint, and after a
 *    problem, because the row is the way out of it.
 *  - `null`: nowhere, while the field says something else, or offers chips of
 *    its own: one row of chips under a field at a time.
 */
export function restPlace(
  voice: FieldLineContent | null,
  hasHint: boolean,
  rest: Snippet | null | undefined,
): "line" | "after" | null {
  if (!rest || voice?.snippet) return null;
  if (hasHint) return "after";
  if (!voice) return "line";
  return voice.tone === "critical" || voice.tone === "warn" ? "after" : null;
}

export interface FieldLineHost {
  readonly forId: string;
  /** The id of the line as it stands now: what the control is described by. */
  readonly hintId: string;
  readonly errorId: string;
  /** What an empty press says, where the field has no words of its own. Optional for hosts. */
  readonly requiredMessage?: string | undefined;
  /** Take over the line; returns the release function. */
  claim(): () => void;
  set(content: FieldLineContent | null): void;
  /** The field is focused: the line holds its height. */
  hold(on: boolean): void;
  /**
   * The person edited: the group's `error` (the server's word about the old
   * value) steps back until the prop changes.
   */
  dismissError(): void;
  /** Reserve one chip row (default). Off for a field nobody can type in (disabled, readonly). */
  reserve(on: boolean): void;
  /**
   * Rows to reserve when reserving (default 1, one chip row): a one-value step
   * whose sentences need two lines at 390 px asks for 2. Optional for hosts.
   */
  rows?(n: number): void;
  /**
   * Rendered right AFTER the line (quick chips: „Heute", „Gestern"), so they
   * follow the line in tab order and never sit between the field and the
   * sentence that describes it. null removes it. Optional for hosts.
   */
  after?(content: Snippet | null): void;
  /**
   * The field's resting row (`restPlace` says where it stands); null removes
   * it. Optional for hosts: without it the row goes to `after`.
   */
  atRest?(content: Snippet | null): void;
  /** The line has a hint of its own, so a resting row stands after it. */
  readonly hinted?: boolean;
  /** The id of a hint that stays beside an error in a paragraph of its own (`keepHint`), for a control that shows its own error: it goes on pointing at the hint. */
  readonly keptHintId?: string | undefined;
  /**
   * Rendered at the end of the label's row; null removes it. Absent where the
   * row is taken (the group has an `aside` of its own).
   */
  aside?(content: Snippet | null): void;
}

const KEY = Symbol.for("aurora.field-line");

export function setFieldLineHost(host: FieldLineHost): void {
  setContext(KEY, host);
}

/** The nearest FieldGroup's line, or null outside any (the field renders its own). */
export function getFieldLineHost(): FieldLineHost | null {
  return getContext<FieldLineHost | undefined>(KEY) ?? null;
}

/**
 * what a held line does when its sentence
 * does not fit the held rows even in its short form (text spacing or large
 * text set by the reader, WCAG 1.4.12 / 1.4.4).
 *
 * - `grow` (recommended): the line takes the rows the sentence needs, only
 *   then; the page moves once, the sentence is whole.
 * - `clamp` (as built): the line keeps its height and cuts the sentence with
 *   an ellipsis (zero shift, doctrine 12); `data-clamped` and a dev warning.
 */
export type LineOverflow = "grow" | "clamp";
export const LINE_OVERFLOW: LineOverflow = "grow";

/**
 * Text metrics can change under a line that already measured itself: a web
 * font arrives late, or a reader applies text spacing (WCAG 1.4.12) through
 * a bookmarklet or an extension, which injects a stylesheet after load. One
 * observer per page (the stylesheets in <head> plus `document.fonts`) tells
 * every line to measure again. Returns the unsubscribe.
 */
const metricsListeners = new Set<() => void>();
let metricsWired = false;
export function onTextMetricsChange(cb: () => void): () => void {
  metricsListeners.add(cb);
  if (!metricsWired && typeof document !== "undefined") {
    metricsWired = true;
    let raf = 0;
    const fire = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        for (const l of metricsListeners) l();
      });
    };
    if (typeof MutationObserver !== "undefined") {
      const isStyle = (n: Node) =>
        n.nodeName === "STYLE" || (n.nodeName === "LINK" && (n as HTMLLinkElement).rel === "stylesheet");
      new MutationObserver((records) => {
        for (const r of records)
          if (r.type === "characterData" || [...r.addedNodes, ...r.removedNodes].some(isStyle))
            return fire();
      }).observe(document.head, { childList: true, subtree: true, characterData: true });
      // A style set on the root (text spacing applied to <html> or <body>).
      new MutationObserver(fire).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["style"],
      });
    }
    document.fonts?.addEventListener?.("loadingdone", () => {
      fontsGen++;
      fire();
    });
  }
  return () => metricsListeners.delete(cb);
}

let fontsGen = 0;
/**
 * What a line's fit depends on, as one string: its width, the computed text
 * metrics and how many font loads have finished. A line measures again only
 * when this changed, so an unrelated stylesheet never makes it flicker.
 */
export function lineMetrics(node: HTMLElement): string {
  const cs = getComputedStyle(node);
  return [
    Math.round(node.getBoundingClientRect().width * 2) / 2,
    cs.fontSize,
    cs.lineHeight,
    cs.letterSpacing,
    cs.wordSpacing,
    fontsGen,
  ].join("|");
}
