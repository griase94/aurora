// The kit's ten type roles (src/app.css @theme), in the order of the
// ladder, with what each is for. The Type chapter's ramp and the Density
// chapter's maps both read this list and measure each role live from its
// token, so neither re-types a size the stylesheet owns.
import type { Loc } from "../contract";

export interface TypeRole {
  /** The token, e.g. `--text-meta`. Its `--line-height` and `--letter-spacing` sub-tokens ride along. */
  token: `--text-${string}`;
  /** The Tailwind utility a component writes. */
  utility: string;
  role: Loc;
  use: Loc;
  /** German sample copy; `money` samples are integer cents. */
  sample?: string;
  money?: number;
  /** Display weight the kit pairs with the role. */
  weight: 400 | 500 | 600 | 700;
}

export const TYPE_ROLES: TypeRole[] = [
  {
    token: "--text-micro",
    utility: "text-micro",
    role: { en: "Micro", de: "Mikro" },
    use: {
      en: "counters, badges, chart ticks",
      de: "Zähler, Badges, Achsenbeschriftung",
    },
    sample: "3 offen",
    weight: 600,
  },
  {
    token: "--text-meta",
    utility: "text-meta",
    role: { en: "Meta", de: "Meta" },
    use: {
      en: "row meta, captions, helper text",
      de: "Zeilen-Meta, Bildunterschriften, Hilfetext",
    },
    sample: "14.09.2026 · Bernd Kaltenbrunner",
    weight: 400,
  },
  {
    token: "--text-body",
    utility: "text-body",
    role: { en: "Body", de: "Text" },
    use: {
      en: "dense UI text, rows, table cells",
      de: "dichter UI-Text, Zeilen, Tabellenzellen",
    },
    sample: "Beleg liegt vor. Betrag passt zur Quittung.",
    weight: 400,
  },
  {
    token: "--text-lead",
    utility: "text-lead",
    role: { en: "Lead", de: "Lead" },
    use: {
      en: "running text, row titles, card intros",
      de: "Fließtext, Zeilentitel, Karteneinstiege",
    },
    sample: "Bahnticket Workshop",
    weight: 500,
  },
  {
    token: "--text-title-s",
    utility: "text-title-s",
    role: { en: "Title S", de: "Titel S" },
    use: { en: "card and section titles", de: "Karten- und Abschnittstitel" },
    sample: "Offene Auslagen",
    weight: 600,
  },
  {
    token: "--text-title",
    utility: "text-title",
    role: { en: "Title", de: "Titel" },
    use: { en: "page section heads", de: "Abschnittsköpfe einer Seite" },
    sample: "Mitgliedsbeiträge",
    weight: 600,
  },
  {
    token: "--text-display",
    utility: "text-display",
    role: { en: "Display", de: "Display" },
    use: { en: "page titles", de: "Seitentitel" },
    sample: "Auslagen",
    weight: 700,
  },
  {
    token: "--text-figure-s",
    utility: "text-figure-s",
    role: { en: "Figure S", de: "Zahl S" },
    use: { en: "KPI figures", de: "Kennzahlen" },
    money: 355045,
    weight: 700,
  },
  {
    token: "--text-figure",
    utility: "text-figure",
    role: { en: "Figure", de: "Zahl" },
    use: {
      en: "the amount of a detail page",
      de: "der Betrag einer Detailseite",
    },
    money: 2380,
    weight: 700,
  },
  {
    token: "--text-figure-xl",
    utility: "text-figure-xl",
    role: { en: "Figure XL", de: "Zahl XL" },
    use: {
      en: "the one hero figure of a screen",
      de: "die eine Heldenzahl eines Screens",
    },
    money: 1284000,
    weight: 700,
  },
];

/** A role measured from its token in the page: px, line height in px, tracking in em. */
export interface MeasuredRole {
  px: number;
  lh: number;
  track: number;
}

/** One rounding for every page that prints a measured size (Type, Density). */
export const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Measure every role by its utility, the class a component writes: the probe
 * takes `r.utility` and its computed font-size, line-height and
 * letter-spacing are read back. Reading the tokens instead printed "18 / 0 px"
 * for five roles: the theme's --line-height and --letter-spacing sub-tokens
 * are inlined into the utilities and never emitted as variables. A
 * clamp() role (Figure XL) reads at the current viewport.
 */
export function measureRoles(probe: HTMLElement): Record<string, MeasuredRole> {
  const out: Record<string, MeasuredRole> = {};
  const keep = probe.className;
  for (const r of TYPE_ROLES) {
    probe.className = `${keep} ${r.utility}`;
    out[r.token] = readType(probe);
  }
  probe.className = keep;
  return out;
}

/** Font size, line height (px) and tracking (em) as computed on `el`. */
export function readType(el: HTMLElement): MeasuredRole {
  const cs = getComputedStyle(el);
  const px = parseFloat(cs.fontSize);
  const lh = parseFloat(cs.lineHeight);
  const ls = parseFloat(cs.letterSpacing);
  return {
    px: round1(px),
    lh: Number.isFinite(lh) ? round1(lh) : 0,
    track: Number.isFinite(ls) && px ? Math.round((ls / px) * 1000) / 1000 : 0,
  };
}
