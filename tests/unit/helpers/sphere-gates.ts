/**
 * The Sphären colour gates as data, read by two readers.
 *
 * `aurora-theme-contrast.test.ts` (the "Sphere identity" block) measures and
 * blocks; a design tool's palette specimen measures the same
 * gates live in a frame, so a palette option shows what the guard would say
 * about it. A table that lives in both places drifts; this one lives here.
 * The WHY of every number stays with the test that enforces it.
 *
 * Pure data, no imports: a specimen page runs it in the browser.
 */

export const SPHERE_IDS = [
  "ideeller",
  "zweckbetrieb",
  "vermoegen",
  "wirtschaftlich",
] as const;
export type SphereId = (typeof SPHERE_IDS)[number];

/** Every token whose job is a MEANING, a severity or the brand. */
export const SPHERE_FOREIGN = [
  "--type-einnahme",
  "--type-ausgabe",
  "--type-spende",
  "--sev-critical",
  "--sev-warn",
  "--primary",
] as const;

/** Marks a sphere must keep its distance from, both themes. */
export const SPHERE_NEIGHBOURS = [
  ...SPHERE_FOREIGN,
  "--sev-critical-accent",
  "--sev-warn-accent",
  "--sev-info",
  "--sev-success",
  "--selection",
  "--brand-vivid",
] as const;

/** The cool marks, the family where the round-1 collision happened. */
export const SPHERE_COOL = [
  "--type-spende",
  "--sev-info",
  "--selection",
] as const;

/**
 * Every floor of the guard's sphere block. ΔE values are ΔEok (0–1), ratios
 * WCAG 2, hues degrees. `[Light, Dark]` pairs where the themes differ.
 */
export const SPHERE_GATES = {
  /** The four spheres stay this many degrees apart in hue. */
  hueGap: 30,
  /** Sphere marks apart, normal vision / under protan, deutan, tritan. */
  mark: 0.15,
  markCvd: 0.12,
  /** Badge inks apart (they carry the name), normal / CVD. */
  ink: 0.12,
  inkCvd: 0.09,
  /**
   * Every sphere from every neighbour mark; from the cool marks under protan
   * and deutan.
   */
  neighbour: 0.1,
  neighbourCvd: 0.08,
  /** The one named exception: Vermögen beside the Light warn accent. */
  vermoegenWarnAccentLight: 0.06,
  /**
   * The info blue beside every sphere: dot, dot under CVD, text against ink.
   */
  info: 0.1,
  infoCvd: 0.07,
  infoText: 0.085,
  /** The info blue against Zweckbetrieb, the pair that shares a hue family. */
  infoVsZweck: {
    text: [0.12, 0.12],
    mark: [0.12, 0.12],
    tint: [0.01, 0.01],
  },
  infoZweckHue: 20,
  /**
   * WCAG: badge text on its tint and ink on the card (text), dot on card and
   * hover ground.
   */
  badgeText: 4.5,
  inkOnCard: 4.5,
  dot: 3,
} as const;

/** The neighbour floor of one sphere against one mark in one theme. */
export const neighbourFloor = (sphere: string, mark: string, dark: boolean) =>
  !dark && sphere === "vermoegen" && mark === "--sev-warn-accent"
    ? SPHERE_GATES.vermoegenWarnAccentLight
    : SPHERE_GATES.neighbour;

/**
 * The dataviz validator's chroma floor (docs/design/kit/dataviz.md): a
 * series under C 0.10 reads as grey beside its neighbours. The validator
 * gates it; the contrast guard does not restate it, so a specimen page measures it
 * here.
 */
export const SPHERE_CHROMA_FLOOR = 0.1;

/**
 * Clear of Signal Red (R3 Sphären palette): a sphere must not read
 * as the deficit and error red it shares a row with. Its dot keeps ΔEok 0.12
 * from the red mark `--sev-critical-accent` and its badge text 0.12 from
 * `--sev-critical-text`, each at least 20° of hue away. The mark, not the
 * fill: in Dark the red beside a dot (the pill's icon, a deficit amount) is
 * the light `#ff7777`, while `--sev-critical` there is the button fill behind
 * white text, which the neighbour chroma floor (0.10) keeps apart already.
 * Proposed with the palette pick; it joins the guard when the picked palette lands
 * in aurora.css (main's terracotta sits 16° from the red, so the guard cannot
 * carry it yet). Under colour-vision deficiency every warm sphere meets the
 * red (the guard's comment above its distance floor says why that is
 * accepted); a specimen page reports that distance, it does not gate it.
 */
export const SIGNAL_RED_GATES = { delta: 0.12, hue: 20 } as const;

/**
 * Clear of warn (R3 Sphären palette): the same promise against the
 * amber that means "needs a human", the status a Sphäre badge sits beside in
 * the Prüfung queue. Like Signal Red it is measured against the warn MARK,
 * `--sev-warn-accent` (the pill's own dot, packages/svelte/src/lib/styles/tone.ts), not the
 * Light `--sev-warn`, a fill that paints surfaces only; in Dark the two are
 * one colour. A sphere's dot keeps ΔEok 0.12 from the warn mark and from
 * `--sev-warn-text` and 15° of hue from the mark; its badge text keeps 0.12
 * from `--sev-warn-text`.
 *  - 15°, not Signal Red's 20°: warn sits 43° from the red, and both warm
 *    spheres live between the red's 20° and each other's 30° (the 2 × 2 law
 *    in docs/design/kit/dataviz.md puts one light-warm and one dark-warm
 *    sphere in every palette that holds the CVD floors). 15° is the gap that
 *    band leaves on both sides of the amber.
 *  - Vermögen keeps 0.06 in ΔE, the light-warm slot's own floor, as beside
 *    the Light warn accent in the chroma floor: a light warm colour on a dark card is the
 *    amber's neighbour by construction. It pays for that in hue: a Vermögen
 *    dot nearer the warn text than 0.12 keeps the 15° from the text as well,
 *    so in Dark, where `--sev-warn-text` is a light amber (`#fbbf24`, hue
 *    84), the gold has to sit at hue 99 or beyond.
 *  - Otherwise the text pair has no hue gate: Light's warn text is a deep
 *    orange (hue 49), and a dark-warm sphere's badge text may share that hue
 *    while sitting far darker; lightness is what keeps a brown from reading
 *    as amber.
 * Proposed with the palette pick, like Signal Red; it joins the guard when the
 * picked palette lands.
 */
export const WARN_GATES = { delta: 0.12, hue: 15, vermoegen: 0.06 } as const;

/**
 * The APCA pins of the four Sphären, lifted out so the pairs in
 * aurora-contrast-pairs.ts can be a loop: four identically built families,
 * which written out would be twelve near-identical blocks where a swapped
 * token would catch nobody's eye. Order per entry: [hell, Nacht]. All twelve
 * numbers were read off a FORCED RED probe (pins set to 200, value taken from
 * the failure message), not picked because they passed.
 */
export const SPHERE_LC: Record<
  SphereId,
  {
    ink: [number, number];
    dotRest: [number, number];
    dotHover: [number, number];
    inkOnCard: [number, number];
  }
> = {
  // RE-PIN. Every number below is the
  // measured value. Round 1 lifted Dark to about +0.2 L in Light's order,
  // which put the Dark Zweckbetrieb on the Spende violet (ΔEok 0.043, 0.006
  // under deuteranopia). Indigo is now the darkest sphere in both themes,
  // which drops its Dark dot to Lc 34 (WCAG 4.5:1, a pass for a mark) and its
  // Dark ink to Lc 44 on its tint (WCAG 5.1:1). Lowered on purpose: the
  // alternative is a sphere that reads as a money type. Light now runs
  // indigo 0.40 < olive 0.47 < petrol 0.61 < terracotta 0.63.
  // RE-PIN: Zweckbetrieb stepped darker in both
  // themes (Light L 0.43 to 0.40, Dark 0.61 to 0.58) so it clears the info
  // blue by ΔEok 0.12 in mark and text and olive by 0.12 under tritanopia.
  // Dark pays Lc 4: dot Lc 30 (WCAG 4.0:1), ink Lc 40 on its tint (4.7:1).
  ideeller: {
    ink: [73, 77],
    dotRest: [64, 76],
    dotHover: [56, 75],
    inkOnCard: [83, 82],
  },
  zweckbetrieb: {
    ink: [84, 40],
    dotRest: [91, 30],
    dotHover: [84, 29],
    inkOnCard: [100, 42],
  },
  vermoegen: {
    ink: [73, 72],
    dotRest: [64, 70],
    dotHover: [57, 69],
    inkOnCard: [83, 77],
  },
  wirtschaftlich: {
    ink: [82, 54],
    dotRest: [83, 47],
    dotHover: [76, 46],
    inkOnCard: [95, 58],
  },
};
