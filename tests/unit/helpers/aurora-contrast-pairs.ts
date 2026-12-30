/**
 * The contrast pair table — ONE list, read by two readers.
 *
 * It used to live inside `aurora-theme-contrast.test.ts`, which was fine while
 * the test was the only thing that cared. The Kit-Handbuch's Foundations/Color
 * page now shows the same pairs to a human, and a page that re-types a guarded
 * number is a page that will eventually disagree with the guard — silently, and
 * in the direction of looking better than the code is.
 *
 * So the table moved here and BOTH read it: the test measures and blocks,
 * `apps/docs/scripts/kit-gen.ts` measures and writes `kit-contrast.json` for the page.
 * Nothing about the rules changed in the move; every pin, floor and comment is
 * the one that was there.
 *
 * TWO HARDNESSES, deliberately (unchanged from the original):
 *  - WCAG 2 AA BLOCKS. That is the standard the Verein has to answer to.
 *  - APCA REPORTS AND RATCHETS. A hard APCA gate would have turned the whole
 *    Nacht palette red and been switched off inside a PR — the worst of all
 *    states. So each pair's measured Lc stands in the table: it may rise, never
 *    fall. Making a colour worse means writing the number down by hand and
 *    justifying it in the diff.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AVATAR_HUES } from "../../../packages/svelte/src/lib/components/ui/avatar/identity.js";
import {
  hexToOklch,
  mixOklab,
  mixSrgb,
  oklchToHex,
  overSurface,
  wcag,
} from "./color";
import {
  authored,
  percent,
  px,
  resolveValue,
  washStops,
  type Tokens,
} from "./aurora-tokens";
import { SPHERE_IDS, SPHERE_LC } from "./sphere-gates";

// ── The role ladder ───────────────────────────────────────────────────────
// "body" = running text · "nonbody" = bold or large · "ui" = a graphical
// object, an edge, a dot. The WCAG number blocks; the Lc number ratchets.
export type Role = "body" | "nonbody" | "ui";
export const WCAG_MIN: Record<Role, number> = {
  body: 4.5,
  nonbody: 4.5,
  ui: 3.0,
};

export type Pair = {
  name: string;
  fg: string;
  bg: string;
  role: Role;
  /** [light, Nacht] — the measured APCA ratchet. */
  lcPin: [number, number];
  /**
   * A floor that is NOT the role's WCAG bar. Two legitimate reasons, and the
   * comment on the line has to say which one it is: either a known gap the
   * table keeps measuring instead of dropping (then the value is today's
   * measurement, as a ratchet), or a pair whose ground is only ever worn by
   * components the standard exempts. Never „the number that happens to pass".
   */
  wcagFloor?: [number, number];
};

/** A dialog as it is painted: the overlay's colour under the film its elevation lays over it in Dark. */
const dialog = (m: Tokens): string =>
  overSurface(
    m["--au-elev-4-surface"]?.match(/rgb\([^)]*\)/)?.[0] ??
      "rgb(255 255 255 / 0)",
    px("--au-surface-overlay", m),
  );

/** A ground that may be a layer, or nothing, over the surface it lies on. */
function fieldGround(name: string, surface: string, m: Tokens): string {
  const value = authored(name, m);
  if (value === "transparent") return surface;
  const layer = value.match(
    /^color-mix\(in srgb, (.+) ([\d.]+%|var\(--[\w-]+\)), transparent\)$/,
  );
  if (!layer) return px(name, m);
  const channels = resolveValue(layer[1]!, m)
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16));
  return overSurface(
    `rgb(${channels.join(" ")} / ${percent(layer[2]!, m) / 100})`,
    surface,
  );
}

/** The ground of a hero-size field on a card. */
const heroWell = (m: Tokens): string =>
  fieldGround("--au-field-hero-well", px("--au-surface-raised", m), m);

// The APCA pins of the four Sphären live in ./sphere-gates (SPHERE_LC), so the
// a palette specimen reads the same numbers the ratchet holds.

/**
 * The Lc pins are measured against `origin/main`, not against this branch's
 * last intermediate state. The first attempt set the Nacht floor at Lc 75; on
 * recalibrating, the ratchet fired correctly and demanded that the lower
 * numbers be written in here by hand. They are all still ABOVE main
 * regardless: ink-500 44 -> 60, ink-300 23 -> 43, ink-700 and open-ink
 * unchanged. That is exactly what the ratchet is for — it does not
 * distinguish "got worse" from "deliberately set lower", it only forces
 * somebody to write it down.
 *
 * A PIN IS A MEASUREMENT, ALWAYS. Not "whatever value happens to pass". While
 * recalibrating, only the RED pins were pulled along and the green ones left
 * as they were — which left up to 15 Lc of slack on some pairs, and a ratchet
 * with slack does not ratchet: a real 10 Lc regression would have gone through
 * in silence. Changing a number here means entering the MEASURED
 * value, not the comfortable one.
 */
/**
 * RE-PIN (21.10.2026). The token layer moved on purpose, and the ratchet
 * was written down where it fell, by measurement, not by taste:
 *  - Nacht ink ladder (card L 0.21, ink-500 L 0.69, ink-300 L 0.545): the
 *    ladder now sits inside the WCAG bands the spec pins (ink-500 5.5 to 6.5,
 *    ink-300 3.0 to 3.6 on the card) instead of chasing APCA Lc 60, which had
 *    compressed the three text rungs. Nacht Lc numbers fall (ink-500 60 -> 47);
 *    every WCAG floor still clears.
 *  - One tint formula (13 % in Tag, 18 % in Nacht, mixed in oklab into
 *    --tint-ground): text-on-tint pairs move by 1 to 3 Lc in Tag.
 *  - The ink-300 Nacht floors drop from the old ratchets (5.57 / 5.01 / 6.4)
 *    to the 3:1 role bar they actually answer to.
 *  - One COMPONENT exemption stays until the chip moves to its -text role:
 *    the raw Einnahme accent as chip text on its tint (floor = today's
 *    measurement). The Ausgabe chip now clears 4.5:1 at the token level.
 */
// ── The pressed Button ────────────────────────────────────────────────────
// button.css lays one step of an ink over the ground of a held button, under
// its label: the label's own colour, black on critical and success. A look
// whose label that step would push under 4.5:1 takes a smaller one, listed
// here and held equal to button.css by the contrast test (0: no layer, the
// press is the hover look). A pointer presses
// over the hover ground, a finger over the resting one: both are measured.
export const PRESS_MIX: Record<string, number> = {
  "critical-subtle": 12,
  "ghost-critical": 8,
  "warn-subtle": 0,
  link: 0,
  "link-critical": 0,
};

/** The measured APCA ratchet of each pressed pair, [light, Nacht]. */
const PRESS_LC: Record<string, [number, number]> = {
  "secondary, from rest on card": [92, 88],
  "secondary, from hover on card": [84, 86],
  "secondary, from rest on popover": [92, 85],
  "secondary, from hover on popover": [84, 83],
  "critical, from rest": [82, 84],
  "critical, from hover": [89, 88],
  "success, from rest": [87, 88],
  "success, from hover": [96, 96],
  "critical-subtle, from rest": [63, 48],
  "critical-subtle, from hover": [58, 45],
  "warn-subtle, from rest and hover": [68, 69],
  "ghost, from hover": [86, 92],
  "ghost, from rest on card": [87, 70],
  "ghost-critical, from rest on card": [71, 50],
  "ghost-critical, from hover on card": [66, 48],
  "link, on card": [75, 51],
  "link-critical, on card": [70, 49],
  "ghost, from rest on muted": [81, 68],
  "ghost-critical, from rest on muted": [65, 48],
  "ghost-critical, from hover on muted": [60, 47],
  "link, on muted": [68, 50],
  "link-critical, on muted": [64, 47],
  "ghost, from rest on popover": [87, 68],
  "ghost-critical, from rest on popover": [71, 48],
  "ghost-critical, from hover on popover": [66, 46],
  "link, on popover": [75, 50],
  "link-critical, on popover": [70, 47],
};

/**
 * A filled button while it waits (button.css, "Gated"): the shares of the
 * act's colour in the card (its ground) and in ink-900 (its label), as
 * [Light, Dark]. Held equal to button.css by the contrast test.
 */
export const WAITING = { ground: [14, 26], ink: [70, 45], hint: 40 } as const;

/** The measured APCA ratchet of a waiting label, [Light, Dark]. */
const WAITING_LC: Record<string, [number, number]> = {
  "primary, on its tint": [73, 58],
  "success, on its tint": [75, 56],
  "critical, on its tint": [72, 58],
  "primary, dashed on card": [85, 61],
  "success, dashed on card": [89, 59],
  "critical, dashed on card": [85, 61],
  "primary, dashed on muted": [78, 60],
  "success, dashed on muted": [81, 58],
  "critical, dashed on muted": [78, 60],
  "primary, dashed on popover": [85, 60],
  "success, dashed on popover": [89, 57],
  "critical, dashed on popover": [85, 60],
  "critical, bordered on card": [78, 46],
  "critical, bordered on popover": [78, 45],
  "warn, bordered on card": [76, 55],
  "warn, bordered on popover": [76, 53],
};

function waitingPairs(): Array<(m: Tokens) => Pair> {
  const acts = {
    primary: "--primary-strong",
    success: "--cta-success",
    critical: "--sev-critical",
  };
  return Object.entries(acts).flatMap(([look, act]) =>
    ["", "--card", "--muted", "--popover"].map((surface) => (m: Tokens) => {
      const i = hexToOklch(px("--card", m)).L < 0.5 ? 1 : 0;
      const on = surface ? `dashed on ${surface.slice(2)}` : "on its tint";
      return {
        name: `waiting ${look} button, ${on}`,
        fg: mixOklab(px(act, m), WAITING.ink[i], px("--ink-900", m)),
        bg: surface
          ? px(surface, m)
          : mixOklab(px(act, m), WAITING.ground[i], px("--card", m)),
        role: "body",
        lcPin: WAITING_LC[`${look}, ${on}`]!,
      };
    }),
  );
}

/** A bordered button with a tone waits on the neutral ground: a hint of the colour in the quiet label. */
function waitingBorderedPairs(): Array<(m: Tokens) => Pair> {
  const tones = { critical: "--au-critical-text", warn: "--au-warn-text" };
  return Object.entries(tones).flatMap(([look, tone]) =>
    ["--card", "--popover"].map((surface) => (m: Tokens) => {
      const on = `bordered on ${surface.slice(2)}`;
      return {
        name: `waiting ${look} button, ${on}`,
        fg: mixOklab(px(tone, m), WAITING.hint, px("--ink-500", m)),
        bg: layered("--au-button-secondary-ground", surface, 50)(m),
        role: "body",
        lcPin: WAITING_LC[`${look}, ${on}`]!,
      };
    }),
  );
}

type Press = {
  look: string;
  from: string;
  label: string;
  ground: (m: Tokens) => string;
  /** The step's ink; the label's own colour when left out. */
  ink?: string;
  /** In Light half a step in the label's colour, in Dark a whole one in black. */
  darkens?: boolean;
};

const token = (name: string) => (m: Tokens) => px(name, m);
/** A ground that may be a see-through layer of one colour, on the surface under it. */
const layered =
  (name: string, surface: string, share = 100) =>
  (m: Tokens) => {
    const layer = m[name]!.match(
      /^color-mix\(in srgb, var\((--[\w-]+)\) ([\d.]+)%, transparent\)$/,
    );
    return layer
      ? mixSrgb(
          px(layer[1]!, m),
          (Number(layer[2]) * share) / 100,
          px(surface, m),
        )
      : mixSrgb(px(name, m), share, px(surface, m));
  };
/** A hover fill in the label's own colour (`--au-state-hover-mix`). */
const toned = (label: string, surface: string) => (m: Tokens) =>
  mixSrgb(
    px(label, m),
    Number.parseFloat(m["--au-state-hover-mix"]!),
    px(surface, m),
  );

const pressPair =
  ({ look, from, label, ground, ink = label, darkens }: Press) =>
  (m: Tokens): Pair => {
    const mix =
      PRESS_MIX[look] ?? Number.parseFloat(m["--au-state-press-mix"]!);
    const dark = hexToOklch(px("--card", m)).L < 0.5;
    const step = darkens && dark ? "#000000" : ink;
    return {
      name: `pressed ${look} button, ${from}`,
      fg: px(label, m),
      bg: mixSrgb(
        step.startsWith("#") ? step : px(step, m),
        darkens && !dark ? mix / 2 : mix,
        ground(m),
      ),
      role: "body",
      lcPin: PRESS_LC[`${look}, ${from}`]!,
    };
  };

const PRESSED: Press[] = [
  // The neutral button is a layer in Dark, so its ground is measured on what it
  // stands on; the popover is the lightest of them.
  ...["--card", "--popover"].flatMap((surface) => [
    {
      look: "secondary",
      from: `from rest on ${surface.slice(2)}`,
      label: "--ink-900",
      ground: layered("--au-button-secondary-ground", surface),
    },
    {
      look: "secondary",
      from: `from hover on ${surface.slice(2)}`,
      label: "--ink-900",
      ground: layered("--au-button-secondary-ground-hover", surface),
    },
  ]),
  ...(
    [
      [
        "critical",
        "--au-critical-on-fill",
        "--sev-critical",
        "--sev-critical-hover",
      ],
      [
        "success",
        "--au-success-on-fill",
        "--cta-success",
        "--cta-success-hover",
      ],
    ] as const
  ).flatMap(([look, label, rest, hover]) =>
    (
      [
        ["from rest", rest],
        ["from hover", hover],
      ] as const
    ).map(([from, fill]) => ({
      look,
      from,
      label,
      ground: token(fill),
      ink: "#000000",
    })),
  ),
  {
    look: "critical-subtle",
    from: "from rest",
    darkens: true,
    label: "--au-critical-on-tint",
    ground: token("--au-critical-tint"),
  },
  {
    look: "critical-subtle",
    from: "from hover",
    darkens: true,
    label: "--au-critical-on-tint",
    ground: token("--destructive-tint-hover"),
  },
  // The hover of warn-subtle is a ring; its ground is the resting one.
  {
    look: "warn-subtle",
    from: "from rest and hover",
    label: "--au-warn-on-tint",
    ground: token("--au-warn-tint"),
  },
  {
    look: "ghost",
    from: "from hover",
    label: "--ink-900",
    ground: token("--muted"),
  },
  ...["--card", "--muted", "--popover"].flatMap((surface) => {
    const on = surface.slice(2);
    return [
      {
        look: "ghost",
        from: `from rest on ${on}`,
        label: "--ink-700",
        ground: token(surface),
      },
      {
        look: "ghost-critical",
        from: `from rest on ${on}`,
        label: "--sev-critical-text",
        ground: token(surface),
      },
      {
        look: "ghost-critical",
        from: `from hover on ${on}`,
        label: "--sev-critical-text",
        ground: toned("--sev-critical-text", surface),
      },
      {
        look: "link",
        from: `on ${on}`,
        label: "--primary-text",
        ground: token(surface),
      },
      {
        look: "link-critical",
        from: `on ${on}`,
        label: "--sev-critical-text",
        ground: token(surface),
      },
    ];
  }),
];

export const PAIRS: Array<(m: Tokens) => Pair> = [
  // ── The ink ladder on the surfaces it really stands on ──
  (m) => ({
    name: "ink-900 on card",
    fg: px("--ink-900", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [105, 98],
  }),
  (m) => ({
    name: "ink-700 on card",
    fg: px("--ink-700", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [98, 73],
  }),
  (m) => ({
    name: "ink-700 on secondary",
    fg: px("--ink-700", m),
    bg: px("--secondary", m),
    role: "body",
    lcPin: [91, 72],
  }),
  (m) => ({
    name: "ink-500 on card",
    fg: px("--ink-500", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [77, 47],
  }),
  (m) => ({
    name: "ink-500 on muted",
    fg: px("--ink-500", m),
    bg: px("--muted", m),
    role: "body",
    lcPin: [70, 46],
  }),
  (m) => ({
    // Deliberate alias of the pair above: --secondary and --muted are the same
    // value today in both modes, but they are different roles, and the neutral
    // StatusPill paints on --secondary. The owner's rule makes it the quiet pill of
    // every list row with a status column, so its text gets its own pin — if
    // the two tokens ever part, this line notices.
    name: "ink-500 on secondary (neutral StatusPill)",
    fg: px("--ink-500", m),
    bg: px("--secondary", m),
    role: "body",
    lcPin: [70, 46],
  }),
  (m) => ({
    name: "ink-500 on background",
    fg: px("--ink-500", m),
    bg: px("--background", m),
    role: "body",
    lcPin: [77, 47],
  }),
  (m) => ({
    // CLOSED. This line used to carry the floor 2.94 with the note „not
    // repairable here" — the token contract froze the light rung at #9c92ae and the
    // ruling to move it did not exist. The owner gave it on 14.09, the rung went
    // one L step darker (#968ca8), and the pair now answers to the real
    // WCAG 1.4.11 bar for a control glyph rather than to a photograph of its
    // own defect. Measured light 3.18:1 (Lc 59), night 5.57:1 (Lc 43, the
    // rung there is untouched — it never had the gap).
    //
    // Why 3.0 and not the measured 3.18: the WCAG column is the STANDARD, the
    // Lc column is the ratchet. Pinning the exact measurement in both places
    // would just be the same number guarding itself twice.
    name: "ink-300 on card (control glyph)",
    fg: px("--ink-300", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [59, 26],
  }),
  (m) => ({
    // Held at the role's 3:1 since the review (26.10.2026). It
    // used to carry a 2.85 floor, when Tag ink-300 sat under 3:1
    // here and every caller was an inactive control or an aria-hidden
    // decoration; the ink stepped to 3.09:1, so the gap closed and the
    // floor would only have let the rung slide back under WCAG unseen.
    name: "ink-300 on muted",
    fg: px("--ink-300", m),
    bg: px("--muted", m),
    role: "ui",
    lcPin: [52, 25],
  }),
  (m) => ({
    // The hero field's well on a card, where the „TT.MM.JJJJ" / „0,00" ghost
    // lives. A placeholder is text (1.4.3), so it wears --placeholder (>= 4.5)
    // since round 1; before, ink-300 measured 2.99 (Tag) and 3.33
    // (Nacht) here, pinned as a known gap.
    name: "placeholder in the hero well (hero placeholder on a card)",
    fg: px("--placeholder", m),
    bg: heroWell(m),
    role: "body",
    lcPin: [73, 51],
  }),
  (m) => ({
    name: "type-ausgabe in the hero well (hero figure on a card)",
    fg: px("--type-ausgabe", m),
    bg: heroWell(m),
    role: "nonbody",
    lcPin: [72, 48],
  }),
  (m) => ({
    name: "type-spende in the hero well (hero figure on a card)",
    fg: px("--type-spende", m),
    bg: heroWell(m),
    role: "nonbody",
    lcPin: [73, 47],
  }),
  (m) => ({
    name: "einnahme-ink-aa in the hero well (hero figure on a card)",
    fg: px("--einnahme-ink-aa", m),
    bg: heroWell(m),
    role: "nonbody",
    lcPin: [73, 65],
  }),
  (m) => ({
    // The ground of every field, and of a hero field that stands on no card.
    name: "placeholder on card (field placeholder, hero off a card)",
    fg: px("--placeholder", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [77, 53],
  }),
  (m) => ({
    // The hero figure in its role's colour on that ground; the income figure
    // is "einnahme-ink-aa on card" below.
    name: "type-ausgabe on card (hero figure)",
    fg: px("--type-ausgabe", m),
    bg: px("--card", m),
    role: "nonbody",
    lcPin: [76, 50],
  }),
  (m) => ({
    name: "type-spende on card (hero figure)",
    fg: px("--type-spende", m),
    bg: px("--card", m),
    role: "nonbody",
    lcPin: [77, 48],
  }),
  (m) => {
    // The rung's REAL floor, and the table missed it until a review found it.
    //
    // --bg-wash is a gradient, so its computed `backgroundColor` is
    // rgba(0,0,0,0): a probe that composites background COLOURS up the
    // ancestor chain falls straight through it and reports the page ground as
    // white. That is how the token comment came to call --muted „the worst
    // ground" while the middle wash stop sat 0.055 below it. The fix for a
    // probe is a real screenshot pixel; the fix for the table is this row.
    //
    // Pinned against the WORST of the three stops rather than a fixed index,
    // because which stop is lowest is a property of the palette, not a
    // constant — and the test below names it so a repaint that moves the floor
    // to a different stop is visible rather than silently still green.
    const ink = px("--ink-300", m);
    const worst = washStops(m).reduce((a, b) =>
      wcag(ink, a) < wcag(ink, b) ? a : b,
    );
    return {
      name: "ink-300 on the worst bg-wash stop",
      fg: ink,
      bg: worst,
      role: "ui",
      lcPin: [50, 27],
    };
  },

  // ── Marke ──
  (m) => ({
    name: "primary-text on card (Link)",
    fg: px("--primary-text", m),
    bg: px("--card", m),
    role: "nonbody",
    lcPin: [75, 51],
  }),
  (m) => ({
    name: "white on primary-strong (CTA)",
    fg: "#ffffff",
    bg: px("--primary-strong", m),
    role: "nonbody",
    lcPin: [78, 78],
  }),

  // ── Severity, each on the surface the tone ACTUALLY sits on ──
  (m) => ({
    name: "sev-critical-text on critical-tint",
    fg: px("--sev-critical-text", m),
    bg: px("--sev-critical-tint", m),
    role: "body",
    lcPin: [68, 47],
  }),
  // ── The destructive TINT (Button and Badge `destructive`) ──
  // It used to be the fill at an alpha step with the fill as text: 4.13:1 in
  // Light and 3.03:1 in Dark (2.71:1 on hover). Both states now wear the
  // critical text on a mixed tint, rest and hover measured.
  (m) => ({
    name: "destructive-text on destructive-tint (destructive button, rest)",
    fg: px("--destructive-text", m),
    bg: px("--destructive-tint", m),
    role: "body",
    lcPin: [69, 47],
  }),
  (m) => ({
    name: "destructive-text on destructive-tint-hover (destructive button, hover)",
    fg: px("--destructive-text", m),
    bg: px("--destructive-tint-hover", m),
    role: "body",
    lcPin: [63, 45],
  }),
  (m) => ({
    name: "brand-on-tint on brand-tint-hover (InstallPrompt, hover)",
    fg: px("--brand-on-tint", m),
    bg: px("--brand-tint-hover", m),
    role: "body",
    lcPin: [63, 47],
  }),
  // ── The critical family as INK on the card — rest AND hover ──
  // Every form error in the app is one FieldGroup, and it used to paint with
  // the FILL token: 4.83:1 on the light card and 3.37:1 in the night, i.e.
  // under AA for 12 px text, app-wide and unmeasured — the table only ever
  // asked how the tone reads on its own tint. Both surfaces stand here because
  // an error line sits on the card in a form and on --muted in a hovered row
  // or a well, and a pair that pins only one of them is blind to the other
  //. --muted is the WORST of the surfaces this ink lands on
  // (5.82 / 5.87 vs 6.47 / 6.52 on the card and 6.47 / 6.15 on --popover), so
  // the two together bound every one of them.
  (m) => ({
    name: "sev-critical-text on card (field error, rest)",
    fg: px("--sev-critical-text", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [80, 50],
  }),
  (m) => ({
    name: "sev-critical-text on muted (field error, hovered/well)",
    fg: px("--sev-critical-text", m),
    bg: px("--muted", m),
    role: "body",
    lcPin: [73, 49],
  }),
  (m) => ({
    name: "white on sev-critical (fill)",
    fg: "#ffffff",
    bg: px("--sev-critical", m),
    role: "nonbody",
    lcPin: [77, 78],
  }),
  (m) => ({
    // The HOVER of the fill needs the same bar as the resting state, and that
    // is exactly the one that was missing. Consumers used to carry
    // `hover:bg-severity-critical/90` — no token at all, but an opacity step:
    // it mixes with the surface and lightened on the light card (measured on
    // the rendered button: 4.83:1 → 4.35:1). A pair that only measures the
    // resting state cannot see that, which is why the hover now sits in this
    // table as a token of its own.
    name: "white on sev-critical-hover (hover fill)",
    fg: "#ffffff",
    bg: px("--sev-critical-hover", m),
    role: "nonbody",
    lcPin: [85, 83],
  }),
  (m) => ({
    name: "sev-warn-text on warn-tint",
    fg: px("--sev-warn-text", m),
    bg: px("--sev-warn-tint", m),
    role: "body",
    lcPin: [67, 66],
  }),
  (m) => ({
    name: "sev-warn-accent on card (dot)",
    fg: px("--sev-warn-accent", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [62, 59],
  }),
  (m) => ({
    // The hovered row: a warn dot or tick on --muted. The Light mark was
    // 2.71:1 here until 26.10.2026; the amber
    // stepped darker so the row's hover ground holds 3:1 like every mark.
    name: "sev-warn-accent on muted (hovered row)",
    fg: px("--sev-warn-accent", m),
    bg: px("--muted", m),
    role: "ui",
    lcPin: [55, 58],
  }),
  (m) => ({
    // Pin lowered 68 -> 65 (Tag) on purpose: the success tint
    // is now mixed from the one green (#0d7654) instead of the old grass
    // green, a hair darker; WCAG stays above 4.5.
    name: "sev-success-text on success-tint",
    fg: px("--sev-success-text", m),
    bg: px("--sev-success-tint", m),
    role: "body",
    lcPin: [65, 62],
  }),
  (m) => ({
    // The info family (its Colour chips read "measured
    // live" because nothing pinned them). Pins read off a forced red probe.
    name: "sev-info-on-tint on info-tint",
    fg: px("--sev-info-on-tint", m),
    bg: px("--sev-info-tint", m),
    role: "body",
    lcPin: [65, 60],
  }),
  (m) => ({
    name: "sev-info on card (dot)",
    fg: px("--sev-info", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [77, 63],
  }),
  (m) => ({
    // The open mark (a 3:1 graphical object); the table already pins its tint.
    name: "neutral-open on card (mark)",
    fg: px("--neutral-open", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [61, 39],
  }),
  (m) => ({
    name: "white on cta-success",
    fg: "#ffffff",
    bg: px("--cta-success", m),
    role: "nonbody",
    lcPin: [82, 82],
  }),
  (m) => ({
    // Twin of the critical hover: `bg-cta-success/90` landed at 4.49:1
    // on the light card — close, but under AA.
    name: "white on cta-success-hover (hover fill)",
    fg: "#ffffff",
    bg: px("--cta-success-hover", m),
    role: "nonbody",
    lcPin: [90, 90],
  }),

  // ── Figures: a balance as data, the same in every set of status tones ──
  (m) => ({
    name: "figure-negative on card",
    fg: px("--au-figure-negative", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [79, 49],
  }),
  (m) => ({
    name: "figure-negative on its tint (a chip)",
    fg: px("--au-figure-negative", m),
    bg: px("--au-figure-negative-tint", m),
    role: "body",
    lcPin: [68, 45],
  }),
  (m) => ({
    name: "figure-negative-mark on card (curve, dot)",
    fg: px("--au-figure-negative-mark", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [71, 40],
  }),
  (m) => ({
    name: "figure-positive-mark on card (curve, dot)",
    fg: px("--au-figure-positive-mark", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [61, 66],
  }),
  (m) => {
    // A known gap in Light: 2.98:1 on the darkest stop of the wash. A curve
    // belongs on a card or the plain page, where it holds 3:1.
    const mark = px("--au-figure-positive-mark", m);
    return {
      name: "figure-positive-mark on the worst bg-wash stop",
      fg: mark,
      bg: washStops(m).reduce((a, b) =>
        wcag(mark, a) < wcag(mark, b) ? a : b,
      ),
      role: "ui",
      lcPin: [52, 67],
      wcagFloor: [2.98, 3],
    };
  },

  // ── Open money — the case that forced measuring against the tint ──
  (m) => ({
    name: "open-ink on card",
    fg: px("--open-ink", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [77, 47],
  }),
  (m) => ({
    name: "open-ink on open-tint",
    fg: px("--open-ink", m),
    bg: px("--open-tint", m),
    role: "body",
    lcPin: [65, 43],
  }),

  // ── Type identities on their own tints ──
  (m) => ({
    name: "ausgabe-text on ausgabe-tint",
    fg: px("--ausgabe-text", m),
    bg: px("--type-ausgabe-tint", m),
    role: "body",
    lcPin: [69, 46],
  }),
  (m) => ({
    name: "einnahme-text on einnahme-tint",
    fg: px("--einnahme-text", m),
    bg: px("--type-einnahme-tint", m),
    role: "body",
    lcPin: [69, 61],
  }),
  (m) => ({
    name: "spende-text on spende-tint",
    fg: px("--spende-text", m),
    bg: px("--type-spende-tint", m),
    role: "body",
    lcPin: [67, 44],
  }),
  (m) => ({
    // The raw accent ON its own tint — TransactionRow renders exactly that
    // (`bg-type-ausgabe-tint text-type-ausgabe`). Without this pair, nobody
    // measures the combination that actually appears on screen.
    name: "type-ausgabe on ausgabe-tint (Chip)",
    fg: px("--type-ausgabe", m),
    bg: px("--type-ausgabe-tint", m),
    role: "nonbody",
    lcPin: [61, 46],
  }),
  (m) => ({
    // 3.04:1 since the Tag money tints went to 10 % (2.98:1 at 12 %
    // before, 2.94:1 at 13 %): it passes 3:1 for marks. The pair is the chip
    // ICON on its tint (StatusMedallion, AuslageStatusChip, PayoutBlock,
    // InvoiceListRow, EntryFormShell, AufgabenCard, create-entries), so its
    // role is "ui"; their TEXT wears --einnahme-ink-aa (the pair below, and
    // TransactionRow measured on the rendered glyph at 4.66:1 / 6.7:1). The
    // Nacht floor stays at 4.5 as a ratchet: it measures far above it.
    name: "type-einnahme on einnahme-tint (chip icon)",
    fg: px("--type-einnahme", m),
    bg: px("--type-einnahme-tint", m),
    role: "ui",
    lcPin: [53, 61],
    wcagFloor: [3, 4.5],
  }),
  (m) => ({
    name: "type-spende on spende-tint (Chip)",
    fg: px("--type-spende", m),
    bg: px("--type-spende-tint", m),
    role: "nonbody",
    lcPin: [62, 44],
  }),
  (m) => ({
    name: "einnahme-ink-aa on einnahme-tint",
    fg: px("--einnahme-ink-aa", m),
    bg: px("--type-einnahme-tint", m),
    role: "body",
    lcPin: [66, 61],
  }),
  // ── The green as TEXT — REST AND HOVER as a pair ──
  // The rows that carry the green (Rechnungen, Kunden, Hub, Mitglieder) sit on
  // --card at rest and on --muted while hovered. Only BOTH numbers together are
  // an assurance; that is also why --einnahme-ink-aa stands here and not the
  // --einnahme-strong that was proposed: that one holds the rest state (4.90:1) and
  // falls to 4.41:1 on hover, i.e. under AA. Change the token value and THIS
  // pair is where you find out.
  (m) => ({
    name: "einnahme-ink-aa on card (money as text, rest)",
    fg: px("--einnahme-ink-aa", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [76, 65],
  }),
  (m) => ({
    name: "einnahme-ink-aa on muted (money as text, hover)",
    fg: px("--einnahme-ink-aa", m),
    bg: px("--muted", m),
    role: "body",
    lcPin: [69, 64],
  }),
  // The counter-check to that same pair: the raw accent that left TEXT.
  // It stays valid as a MARK (bars, dots, fills) and is therefore still
  // measured — here against the 3:1 bar for graphical objects, which it holds
  // at 3.38:1. If it fell below that, the marks would be broken too.
  (m) => ({
    name: "type-einnahme on card (mark, not text)",
    fg: px("--type-einnahme", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [61, 65],
  }),

  // ── The PAPER has its own ladder, the same one in BOTH modes ──
  // The invoice preview stays white when the theme flips. It used to carry
  // Tailwind's `neutral-400` and measured 2.58:1 — in light AND dark, because
  // the theme never helped there. These three pairs are therefore identical in
  // both columns; if they were not, somebody would have written --paper-* into
  // the .dark block.
  (m) => ({
    name: "paper-ink-500 on paper",
    fg: px("--paper-ink-500", m),
    bg: px("--paper", m),
    role: "body",
    lcPin: [78, 78],
  }),
  (m) => ({
    name: "paper-ink-700 on paper",
    fg: px("--paper-ink-700", m),
    bg: px("--paper", m),
    role: "body",
    lcPin: [98, 98],
  }),
  (m) => ({
    name: "paper-ink-900 on paper",
    fg: px("--paper-ink-900", m),
    bg: px("--paper", m),
    role: "body",
    lcPin: [105, 105],
  }),
  (m) => ({
    name: "paper-accent on paper",
    fg: px("--paper-accent", m),
    bg: px("--paper", m),
    role: "body",
    lcPin: [77, 77],
  }),

  // ── „one sphere, one colour": the four Sphären as chrome ───────────
  // Before the ruling, badge and chart painted the same Sphäre differently;
  // they now share one token, which puts the series palette on a surface as
  // TEXT and as a DOT for the first time. Both want measuring:
  //
  //  · The badge wears --sphere-*-ink on --sphere-*-tint. The bare accent is
  //    a MARK colour; the lighter spheres measure under AA as text on
  //    their own tint. That is precisely why the
  //    -ink rung exists, and these four pairs are its justification.
  //  · The dot wears the accent itself, REST AND HOVER: a row
  //    carrying a sphere dot sits on --card and, while hovered, on --muted. A
  //    table that pins only the resting state is blind to the hover. 3:1 is
  //    the right bar here — a dot is a graphical object, not text.
  ...SPHERE_IDS.flatMap(
    (s): Array<(m: Tokens) => Pair> => [
      (m) => ({
        name: `sphere-${s}-ink on sphere-${s}-tint (badge text)`,
        fg: px(`--sphere-${s}-ink`, m),
        bg: px(`--sphere-${s}-tint`, m),
        role: "body",
        lcPin: SPHERE_LC[s].ink,
      }),
      (m) => ({
        name: `sphere-${s} on card (dot, rest)`,
        fg: px(`--sphere-${s}`, m),
        bg: px("--card", m),
        role: "ui",
        lcPin: SPHERE_LC[s].dotRest,
      }),
      (m) => ({
        name: `sphere-${s} on muted (dot, hover)`,
        fg: px(`--sphere-${s}`, m),
        bg: px("--muted", m),
        role: "ui",
        lcPin: SPHERE_LC[s].dotHover,
      }),
      (m) => ({
        // The -ink rung has a SECOND ground: the § 64 AO calculator sentence in the
        // Jahresabschluss highlights „Einnahmen" in the wirtschaftlich hue
        // straight on the card. A number written into a comment is not a
        // measurement, so that use stands in the ratchet too.
        name: `sphere-${s}-ink on card (running-text accent)`,
        fg: px(`--sphere-${s}-ink`, m),
        bg: px("--card", m),
        role: "body",
        lcPin: SPHERE_LC[s].inkOnCard,
      }),
    ],
  ),

  // ── Weiß-Label-CTAs: in BEIDEN Modi derselbe dunkle Fill ──
  (m) => ({
    name: "white on cta-ausgabe",
    fg: "#ffffff",
    bg: px("--cta-ausgabe", m),
    role: "nonbody",
    lcPin: [81, 81],
  }),
  (m) => ({
    name: "white on cta-einnahme",
    fg: "#ffffff",
    bg: px("--cta-einnahme", m),
    role: "nonbody",
    lcPin: [81, 81],
  }),
  (m) => ({
    name: "white on cta-spende",
    fg: "#ffffff",
    bg: px("--cta-spende", m),
    role: "nonbody",
    lcPin: [83, 83],
  }),
  // ── The keyboard cursor in an aria-activedescendant list ──
  // A suggestion list (SearchField) and an EntityFacet keep DOM focus in
  // their input, so the active option's 2px ring IS the focus indicator
  // (WCAG 2.4.7 / 1.4.11). It draws inset over the --muted well and borders
  // the --popover around the option: both edges must clear 3:1. The well
  // alone measures about 1.1:1 and was the only cue before.
  (m) => ({
    name: "ring on popover (active option)",
    fg: px("--ring", m),
    bg: px("--popover", m),
    role: "ui",
    lcPin: [75, 50],
  }),
  (m) => ({
    name: "ring on muted (active option well)",
    fg: px("--ring", m),
    bg: px("--muted", m),
    role: "ui",
    lcPin: [68, 50],
  }),
  // ── The match mark's underline (Highlight) ──
  // Beside a 500 to 600 weight step, the 1px rule is the mark's only
  // non-colour cue (WCAG 1.4.1 / 1.4.11): full --selection over the mark's
  // own tint (the one tint formula) and over the card around it.
  (m) => ({
    name: "selection rule on its mark tint (Highlight)",
    fg: px("--selection", m),
    bg: mixOklab(
      px("--selection", m),
      Number.parseFloat(m["--tint-mix"]!),
      px("--tint-ground", m),
    ),
    role: "ui",
    lcPin: [67, 51],
  }),
  (m) => ({
    name: "selection rule on card (Highlight)",
    fg: px("--selection", m),
    bg: px("--card", m),
    role: "ui",
    lcPin: [79, 54],
  }),
  // ── Selected and current ──
  // Both are drawn from the brand, so colour alone cannot tell them apart:
  // selected also carries a check, a fill or a weight change, current a pill
  // or an underline. Each mark must still clear the non-text bar on the card
  // (WCAG 1.4.11), and the text on each ground the text bar.
  (m) => ({
    name: "selected fill on card (checked box, switch on)",
    fg: px("--au-selected", m),
    bg: px("--au-surface-raised", m),
    role: "ui",
    lcPin: [73, 28],
  }),
  (m) => ({
    name: "on-selected on selected fill",
    fg: px("--au-on-selected", m),
    bg: px("--au-selected", m),
    role: "nonbody",
    lcPin: [78, 78],
  }),
  (m) => ({
    name: "on-selected on selected hover",
    fg: px("--au-on-selected", m),
    bg: px("--au-selected-hover", m),
    role: "nonbody",
    lcPin: [84, 87],
  }),
  (m) => ({
    name: "selected text on card",
    fg: px("--au-selected-text", m),
    bg: px("--au-surface-raised", m),
    role: "body",
    lcPin: [75, 51],
  }),
  (m) => ({
    name: "chosen label on the chip of a segment (Dark: the overlay surface)",
    fg: px("--au-selected-text", m),
    bg: px("--au-surface-overlay", m),
    role: "body",
    lcPin: [75, 50],
  }),
  (m) => ({
    name: "selected text on selected tint",
    fg: px("--au-selected-text", m),
    bg: px("--au-selected-tint", m),
    role: "body",
    lcPin: [64, 49],
  }),
  (m) => {
    // The recipe of DateQuickPicks and the calendar's picks: a fifth of ink-900 in the word.
    const word = mixOklab(px("--au-selected-text", m), 80, px("--ink-900", m));
    return {
      name: "chosen quick pick's word on its ground",
      fg: word,
      bg: mixOklab(word, 16, px("--au-surface-raised", m)),
      role: "body",
      lcPin: [66, 56],
    };
  },
  (m) => ({
    // Flat in Dark: the value stands on the surface itself, the lightest one
    // here. A dialog's film takes it to 4.35, under a rule that does not bind a
    // disabled value (1.4.3); on the page and on a card it holds 4.5.
    name: "disabled field value on the disabled field ground (Dark: on a dialog)",
    fg: px("--au-ink-3", m),
    bg: fieldGround("--au-field-disabled-ground", dialog(m), m),
    role: "body",
    lcPin: [70, 41],
    wcagFloor: [4.5, 4.3],
  }),
  // In Dark a layer over the surface. A dialog is the lightest a field stands
  // on, so its text is measured there; the invalid mark too.
  (m) => ({
    name: "field value on the field ground, on a dialog",
    fg: px("--foreground", m),
    bg: fieldGround("--au-field-ground", dialog(m), m),
    role: "body",
    lcPin: [105, 92],
  }),
  (m) => ({
    name: "placeholder on the field ground, on a dialog",
    fg: px("--placeholder", m),
    bg: fieldGround("--au-field-ground", dialog(m), m),
    role: "body",
    lcPin: [77, 46],
  }),
  (m) => ({
    name: "invalid mark on the field ground, on a dialog",
    fg: px("--sev-critical-accent", m),
    bg: fieldGround("--au-field-ground", dialog(m), m),
    role: "ui",
    lcPin: [72, 44],
  }),
  (m) => ({
    name: "selected edge on card (option card ring)",
    fg: px("--au-selected-edge", m),
    bg: px("--au-surface-raised", m),
    role: "ui",
    lcPin: [75, 51],
  }),
  (m) => ({
    name: "current indicator on card (tab underline, nav pill)",
    fg: px("--au-current-indicator", m),
    bg: px("--au-surface-raised", m),
    role: "ui",
    lcPin: [73, 51],
  }),
  (m) => ({
    name: "current indicator on current fill",
    fg: px("--au-current-indicator", m),
    bg: px("--au-current-fill", m),
    role: "ui",
    lcPin: [61, 49],
  }),
  (m) => ({
    name: "chosen ink on sunken (the icon of navMark=ink)",
    fg: px("--au-selected-text", m),
    bg: px("--au-surface-sunken", m),
    role: "ui",
    lcPin: [68, 50],
  }),
  (m) => ({
    name: "current ink on current fill",
    fg: px("--au-current-ink", m),
    bg: px("--au-current-fill", m),
    role: "body",
    lcPin: [64, 49],
  }),
  // ── Tooltip and Toggletip ──
  // The tooltip bubble inverts the page: in Light the card surface on ink-1,
  // in Dark ink-1 on the overlay surface (tooltip.css, light-dark()). Each
  // pair is the bubble of one mode; the other mode measures the same tokens
  // as they resolve there, which stays a readable inverse.
  (m) => ({
    name: "tooltip ink on tooltip surface (Light: card on ink-1)",
    fg: px("--au-surface-raised", m),
    bg: px("--au-ink-1", m),
    role: "body",
    lcPin: [107, 97],
  }),
  (m) => ({
    name: "tooltip ink on tooltip surface (Dark: ink-1 on overlay)",
    fg: px("--au-ink-1", m),
    bg: px("--au-surface-overlay", m),
    role: "body",
    lcPin: [105, 97],
  }),
  // The toggletip mark's glyph is its graphical object (WCAG 1.4.11): on the
  // card inside its ring, on the solid disc, the card surface on ink-1 when open.
  (m) => ({
    name: "toggletip glyph in its ring (rest)",
    fg: px("--au-ink-1", m),
    bg: px("--au-surface-raised", m),
    role: "ui",
    lcPin: [105, 98],
  }),
  (m) => ({
    name: "toggletip glyph on the solid disc (rest)",
    fg: px("--au-surface-raised", m),
    bg: px("--au-ink-3", m),
    role: "ui",
    lcPin: [82, 48],
  }),
  (m) => ({
    name: "toggletip glyph on its fill (open)",
    fg: px("--au-surface-raised", m),
    bg: px("--au-ink-1", m),
    role: "ui",
    lcPin: [107, 97],
  }),
  // ── Switch and RadioGroup ──
  // The knobs --au-switch-on and --au-radio-on default to --au-selected, so
  // the on track, the chosen disc and the card ring are measured on that
  // default; the card ring is the selected edge (--au-selected on the tint
  // measures 2.99:1 in Dark). The on track and the disc alias "selected fill on card" on
  // purpose: each component's mark gets its own pin, so a change of the
  // default that one of them cannot carry is noticed here.
  (m) => ({
    name: "switch off-track edge on card (control-border)",
    fg: overSurface(m["--control-border"]!, px("--card", m)),
    bg: px("--card", m),
    role: "ui",
    lcPin: [60, 34],
  }),
  (m) => ({
    name: "switch on-track on card",
    fg: px("--au-selected", m),
    bg: px("--au-surface-raised", m),
    role: "ui",
    lcPin: [73, 28],
  }),
  (m) => ({
    name: "switch thumb check on the on thumb",
    fg: px("--au-selected", m),
    bg: px("--au-on-selected", m),
    role: "ui",
    lcPin: [73, 73],
  }),
  // The `marks` thumb look: the I sits on the on track, the O on the off
  // track; the thumb covers the other one. The O is the quiet mark (ink-500
  // against the off track), still a graphical object that clears 3:1.
  (m) => ({
    name: "switch I mark on the on track (marks look)",
    fg: px("--au-on-selected", m),
    bg: px("--au-selected", m),
    role: "ui",
    lcPin: [78, 78],
  }),
  (m) => ({
    name: "switch O mark on the off track (marks look)",
    fg: px("--ink-500", m),
    bg: px("--secondary", m),
    role: "ui",
    lcPin: [70, 46],
  }),
  (m) => ({
    name: "radio fill on card (chosen disc)",
    fg: px("--au-selected", m),
    bg: px("--au-surface-raised", m),
    role: "ui",
    lcPin: [73, 28],
  }),
  (m) => ({
    name: "radio card ring on selected tint (selected edge)",
    fg: px("--au-selected-edge", m),
    bg: px("--au-selected-tint", m),
    role: "ui",
    lcPin: [64, 49],
  }),
  // ── Every Button look while held (the primary has a press of its own) ──
  ...PRESSED.map(pressPair),
  // ── A filled button that waits: on its tint, and as a dashed outline ──
  ...waitingPairs(),
  ...waitingBorderedPairs(),
  // The figures' own red, as a Delta wears it: beside a figure on a card, and
  // on a tint of itself (the one tint formula) where it stands alone.
  (m) => ({
    name: "chart-negative-strong on card",
    fg: px("--au-chart-negative-strong", m),
    bg: px("--card", m),
    role: "body",
    lcPin: [79, 49],
  }),
  (m) => ({
    name: "chart-negative-strong on its tint",
    fg: px("--au-chart-negative-strong", m),
    bg: mixOklab(
      px("--au-chart-negative-strong", m),
      Number.parseFloat(m["--tint-mix"]!),
      px("--tint-ground", m),
    ),
    role: "body",
    lcPin: [66, 46],
  }),
  ...avatarPairs(),
];

/**
 * The letters of an Avatar on its fill, once per hue a name can get. The hue
 * is the only thing that changes: lightness and chroma are one formula per
 * mode, read here from the component's own style block, so the table cannot
 * drift from what is drawn. The neutral Avatar wears the neutral tone's tint
 * and its text, which the tone guard holds.
 */
function avatarPairs(): Array<(m: Tokens) => Pair> {
  const css = readFileSync(
    resolve(
      dirname(fileURLToPath(import.meta.url)),
      "../../../packages/svelte/src/lib/components/ui/avatar/Avatar.svelte",
    ),
    "utf8",
  );
  const formula = (part: "fill" | "ink") => {
    const n = String.raw`oklch\(([\d.]+) ([\d.]+) var\(--_hue\)\)`;
    const m = new RegExp(`--_${part}: light-dark\\(${n}, ${n}\\);`).exec(css);
    if (!m) throw new Error(`Avatar.svelte: no --_${part} formula`);
    return (hue: number, dark: boolean) =>
      oklchToHex({ L: +m[dark ? 3 : 1]!, C: +m[dark ? 4 : 2]!, H: hue });
  };
  const fill = formula("fill");
  const ink = formula("ink");
  /** Measured, [Light, Dark], in the order of AVATAR_HUES. */
  const LC: Array<[number, number]> = [
    [78, 80],
    [78, 81],
    [79, 82],
    [79, 82],
    [79, 82],
    [78, 83],
    [78, 82],
    [78, 82],
    [79, 82],
    [79, 81],
    [79, 81],
    [79, 81],
  ];
  return AVATAR_HUES.map((hue, i) => (m: Tokens) => {
    const dark = hexToOklch(px("--card", m)).L < 0.5;
    return {
      name: `avatar letters on their fill (hue ${hue})`,
      fg: ink(hue, dark),
      bg: fill(hue, dark),
      role: "body",
      lcPin: LC[i]!,
    };
  });
}

/** Every pair, resolved against one palette. */
export const build = (m: Tokens) => PAIRS.map((f) => f(m));
