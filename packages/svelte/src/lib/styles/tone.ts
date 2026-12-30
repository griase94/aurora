/**
 * Tone: the one status vocabulary of the Aurora core.
 *
 * Seven words for how a thing STANDS, never what it IS. An identity
 * (Einnahme, Ausgabe, a Sphäre) has its own tokens and never lends its hue to
 * a tone.
 *
 *   neutral   the resting state and every normal lifecycle end (Entwurf,
 *             festgeschrieben, archiviert)
 *   open      merely open: in the pipeline, waiting on someone else, never
 *             overdue (Offen, In Prüfung, Freigegeben). „Offen" wears
 *             this everywhere, so it never reads as a warning
 *   info      a fact worth naming that asks for nothing
 *   success   settled good, nothing left to do
 *   warn      needs a human to act (amber is rationed to this)
 *   critical  a real failure or refusal
 *   brand     the product's own voice: a tip, a new feature; never a status
 *
 * Every tone ships an icon as well as a colour, so colour is never the only
 * channel (WCAG 1.4.1); the icon map lives in ui/_shared/tone.ts, so this
 * module has no dependency and domain code can name a tone. StatusPill,
 * Callout, Toast and the timeline collapse onto this map; `toneTokens`
 * names the custom properties each part of a toned element reads, so a
 * component never spells a palette. tests/unit/aurora-token-roles.test.ts
 * walks every tone and part in both themes.
 */
export type Tone =
  | "neutral"
  | "open"
  | "info"
  | "success"
  | "warn"
  | "critical"
  | "brand";

export const TONES = [
  "neutral",
  "open",
  "info",
  "success",
  "warn",
  "critical",
  "brand",
] as const satisfies readonly Tone[];

/** The custom properties one toned element reads, per part. */
export interface ToneTokens {
  /** A dot, an icon, a bar: a mark at >= 3:1 on the card. */
  dot: `--${string}`;
  /** Text in the tone on the card or the hover ground (>= 4.5:1). */
  text: `--${string}`;
  /** A tinted surface: chip, callout, banner ground. */
  tint: `--${string}`;
  /** A hairline edge around a tinted surface. */
  edge: `--${string}`;
  /** Text on the tint (>= 4.5:1, guarded in aurora-theme-contrast.test.ts). */
  onTint: `--${string}`;
}

export const toneTokens: Record<Tone, ToneTokens> = {
  neutral: {
    // ink-500, not ink-300: the mark sits on the neutral tint as often as on
    // the card, and ink-300 measured 2.86:1 there (Light). ink-500 holds
    // 4.5:1 on both.
    dot: "--ink-500",
    text: "--ink-700",
    tint: "--neutral-tint",
    edge: "--neutral-edge",
    onTint: "--neutral-on-tint",
  },
  open: {
    // The base of the open mark. --neutral-open alone measured 2.96:1 on the
    // open tint (Light), so the mark every reader gets is OPEN_MARK below,
    // through toneVar() and toneStyle(); the name here is its base.
    dot: "--neutral-open",
    // ink-700, as neutral's text: an open record is live, so its word must
    // never read dimmer than a settled one beside it („Offen"
    // drew greyer than „Entwurf" in the Tone chapter).
    text: "--ink-700",
    tint: "--open-tint",
    // No --open-edge role exists yet (token layer: lead's, noted for a small
    // PR on main); toneVar() and toneStyle() mix the edge from the BASE
    // --neutral-open, 40 % into the card (the edge formula, toneMix below),
    // not from the 75 % mark. This name is only the fallback for a reader
    // that bypasses toneVar().
    edge: "--neutral-edge",
    // ink-700, as neutral: an open record is live, so its word must not read
    // dimmer than a settled one beside it.
    onTint: "--neutral-on-tint",
  },
  info: {
    dot: "--sev-info",
    text: "--sev-info-text",
    tint: "--sev-info-tint",
    edge: "--sev-info-edge",
    onTint: "--sev-info-on-tint",
  },
  success: {
    dot: "--sev-success",
    text: "--positive-text",
    tint: "--positive-tint",
    edge: "--sev-success-edge",
    onTint: "--sev-success-on-tint",
  },
  warn: {
    dot: "--sev-warn-accent",
    text: "--sev-warn-text",
    tint: "--sev-warn-tint",
    edge: "--sev-warn-edge",
    onTint: "--sev-warn-on-tint",
  },
  critical: {
    dot: "--sev-critical-accent",
    text: "--sev-critical-text",
    tint: "--sev-critical-tint",
    edge: "--sev-critical-edge",
    onTint: "--sev-critical-on-tint",
  },
  brand: {
    dot: "--au-primary-mix-source",
    text: "--primary-text",
    tint: "--brand-tint",
    edge: "--brand-edge",
    onTint: "--brand-on-tint",
  },
};

/**
 * A tone part mixed in OKLab from two tokens: `pct` % of `base`, the rest
 * `toward` (CSS `color-mix(in oklab, var(base) pct%, var(toward))`).
 */
export interface ToneMix {
  base: `--${string}`;
  pct: number;
  toward: `--${string}`;
}

/**
 * The parts that are mixed rather than named, until the token layer has
 * roles for them (`--open-mark`, `--open-edge`). Every
 * reader goes through this map: toneVar() and toneStyle() on the web, and
 * `pnpm mail:tokens`, which resolves the same mix to hex for the mail theme
 * (mail clients drop `color-mix()`). So a chart, a chip and a mail panel
 * that draw the open mark can never disagree.
 *
 * The open mark is --neutral-open moved a quarter of the way to ink-700:
 * the same lilac grey, 4.0:1 on the open tint in Light (was 2.96) and 5.1:1
 * in Dark, guarded in feedback-tokens.test.ts.
 */
export const toneMix: Partial<
  Record<Tone, Partial<Record<keyof ToneTokens, ToneMix>>>
> = {
  open: {
    dot: { base: "--neutral-open", pct: 75, toward: "--ink-700" },
    edge: { base: "--neutral-open", pct: 40, toward: "--card" },
  },
};

/** The CSS value of a tone part, for inline styles and SVG attributes. */
export function toneVar(tone: Tone, part: keyof ToneTokens): string {
  const mix = toneMix[tone]?.[part];
  return mix
    ? `color-mix(in oklab, var(${mix.base}) ${mix.pct}%, var(${mix.toward}))`
    : `var(${toneTokens[tone][part]})`;
}

/**
 * The five parts of a tone as `--tone-*` custom properties, for a `style`
 * attribute. Every toned component (StatusPill, Callout, StatusMedallion,
 * TimelineItem, ProblemFlag, Skeleton-free states) sets these once and paints
 * with `bg-(--tone-tint)`, `text-(--tone-on-tint)`, … so the tone → token map
 * has exactly one home: this file.
 */
export function toneStyle(tone: Tone): string {
  return [
    `--tone-dot: ${toneVar(tone, "dot")}`,
    `--tone-text: ${toneVar(tone, "text")}`,
    `--tone-tint: ${toneVar(tone, "tint")}`,
    `--tone-edge: ${toneVar(tone, "edge")}`,
    `--tone-on-tint: ${toneVar(tone, "onTint")}`,
  ].join("; ");
}

/**
 * The tones a record's status may take: every Tone except `brand`, which is
 * the product's voice and never a record's state. An app's status maps
 * (which may re-export this half) return these; this module has no
 * dependency, so a server-side map can name one without pulling an icon into
 * its bundle.
 */
export type StatusTone = Exclude<Tone, "brand">;

/**
 * A history step (Timeline, StatusTimeline): done is settled-good, `now` is
 * the open step the record waits at, a refused step is critical, a step not
 * reached yet is neutral.
 */
export type StepState = "done" | "now" | "rejected" | "pending";

export const STEP_STATE_TONE = {
  done: "success",
  now: "open",
  rejected: "critical",
  pending: "neutral",
} as const satisfies Record<StepState, StatusTone>;

/**
 * The lifecycle words the kit once accepted as tones, and the tone
 * each one means now. Kept so every existing caller renders unchanged in
 * meaning; the next major version removes them once no caller is left. They live in core
 * because core components (Callout, ProblemFlag, TimelineItem) still accept
 * them (tone split).
 *
 * @deprecated pass a Tone (or a state prop) instead.
 */
export const LEGACY_TONE = {
  // Callout, ProblemFlag, AuslageStatusChip, TimelineItem
  crit: "critical",
  ok: "success",
  done: "success",
  now: "open",
  // StatusMedallion: the pipeline is open, a found-nothing is neutral.
  pruef: "open",
  frei: "open",
  reject: "critical",
  s404: "neutral",
} as const satisfies Record<string, Tone>;

export type LegacyToneWord = keyof typeof LEGACY_TONE;

/** A Tone, or a deprecated lifecycle word resolved to its Tone. */
export function legacyTone<T extends Tone>(
  tone: T | LegacyToneWord,
): T | (typeof LEGACY_TONE)[LegacyToneWord] {
  return tone in LEGACY_TONE
    ? LEGACY_TONE[tone as LegacyToneWord]
    : (tone as T);
}
