// The Colour chapter's chips, by job, as data: Colour.svelte renders them and
// tests/unit/atlas-colour-proof.test.ts holds each one against the
// contrast table the guards measure (kit-contrast.json), so a renamed token
// or a renamed pair can no longer silence a chip's "tested" proof.
import type { Loc } from "../contract";
import type { Layer } from "../pages";

export interface ChipSpec {
  /** What the colour is for, in the chrome language. */
  job: Loc;
  fg: string;
  bg: string;
  /** text (floor 4.5), mark (3), surface (no text; shows the ground only) */
  kind: "text" | "mark" | "surface";
  /** Paint the ground with this CSS instead of var(bg) (gradients). */
  paint?: string;
  /** German sample copy; amounts come from `money` instead. */
  sample?: string;
  /** An amount in integer cents, set by formatMoney with the WS-1 gap. */
  money?: number;
  /** The job label is a German domain term (content, not chrome). */
  jobLang?: "de";
  span?: 1 | 2 | 3;
}

export type TrackId =
  | "c-ink"
  | "c-pink"
  | "c-sev"
  | "c-surf"
  | "c-money"
  | "c-sph";

export interface Track {
  id: TrackId;
  layer: Layer;
  chips: ChipSpec[];
}

const de = (s: string): Loc => ({ en: s });

export const TRACKS: Track[] = [
  {
    id: "c-ink",
    layer: "core",
    chips: [
      {
        job: {
          en: "ink-900 · headings, amounts",
          de: "ink-900 · Überschriften, Beträge",
        },
        fg: "--ink-900",
        bg: "--card",
        kind: "text",
        money: 2380,
      },
      {
        job: { en: "ink-700 · body", de: "ink-700 · Fließtext" },
        fg: "--ink-700",
        bg: "--card",
        kind: "text",
        sample: "Beleg liegt vor",
      },
      {
        job: {
          en: "ink-500 · meta, captions",
          de: "ink-500 · Meta, Bildunterschriften",
        },
        fg: "--ink-500",
        bg: "--card",
        kind: "text",
        sample: "14.09.2026",
      },
      {
        job: {
          en: "ink-300 · steering glyphs only",
          de: "ink-300 · nur steuernde Glyphen",
        },
        fg: "--ink-300",
        bg: "--card",
        kind: "mark",
      },
    ],
  },
  {
    id: "c-pink",
    layer: "brand",
    chips: [
      {
        job: { en: "The action: the duo CTA", de: "Die Handlung: der Duo-CTA" },
        fg: "--primary-foreground",
        bg: "--primary-strong",
        paint: "var(--c-duo)",
        kind: "text",
        sample: "Freigeben",
        span: 2,
      },
      {
        job: { en: "Links", de: "Links" },
        fg: "--primary-text",
        bg: "--card",
        kind: "text",
        sample: "Beleg ansehen",
      },
      {
        job: { en: "Focus ring (kit)", de: "Fokusring (Kit)" },
        fg: "--ring",
        bg: "--card",
        kind: "mark",
      },
    ],
  },
  {
    id: "c-sev",
    layer: "core",
    chips: [
      {
        job: { en: "Critical", de: "Kritisch" },
        fg: "--sev-critical-text",
        bg: "--sev-critical-tint",
        kind: "text",
        sample: "Die IBAN fehlt",
      },
      {
        job: {
          en: "Warn, overdue included",
          de: "Warnung, überfällig eingeschlossen",
        },
        fg: "--sev-warn-text",
        bg: "--sev-warn-tint",
        kind: "text",
        sample: "Überfällig",
      },
      {
        job: {
          en: "Warn as a mark, on card",
          de: "Warnung als Markierung, auf der Karte",
        },
        fg: "--sev-warn-accent",
        bg: "--card",
        kind: "mark",
      },
      {
        job: {
          en: "Warn as a mark, on muted",
          de: "Warnung als Markierung, auf gedämpft",
        },
        fg: "--sev-warn-accent",
        bg: "--muted",
        kind: "mark",
      },
      {
        job: { en: "Success", de: "Erfolg" },
        fg: "--positive-text",
        bg: "--positive-tint",
        kind: "text",
        sample: "Bezahlt",
      },
      {
        job: {
          en: "Info, as text on its tint",
          de: "Info, als Text auf ihrem Ton",
        },
        fg: "--sev-info-on-tint",
        bg: "--sev-info-tint",
        kind: "text",
        sample: "Neu im Verein",
      },
      {
        job: { en: "Info as a mark", de: "Info als Markierung" },
        fg: "--sev-info",
        bg: "--card",
        kind: "mark",
      },
    ],
  },
  {
    id: "c-surf",
    layer: "core",
    chips: [
      {
        job: { en: "Page (--background)", de: "Seite (--background)" },
        fg: "--ink-900",
        bg: "--background",
        kind: "text",
        sample: "Aa",
      },
      {
        job: { en: "Card", de: "Karte" },
        fg: "--ink-900",
        bg: "--card",
        kind: "text",
        sample: "Aa",
      },
      {
        job: { en: "Popover", de: "Popover" },
        fg: "--ink-900",
        bg: "--popover",
        kind: "text",
        sample: "Aa",
      },
      {
        job: { en: "Secondary / muted", de: "Sekundär / gedämpft" },
        fg: "--ink-700",
        bg: "--secondary",
        kind: "text",
        sample: "Aa",
      },
      {
        job: {
          en: "The wash (brand ground, opt-in)",
          de: "Der Schleier (Markengrund, optional)",
        },
        fg: "--ink-900",
        bg: "--bg-wash",
        paint: "var(--bg-wash)",
        kind: "surface",
      },
    ],
  },
  {
    id: "c-money",
    layer: "product",
    chips: [
      {
        job: de("Einnahme"),
        jobLang: "de",
        fg: "--einnahme-text",
        bg: "--type-einnahme-tint",
        kind: "text",
        money: 6900,
      },
      {
        job: de("Ausgabe"),
        jobLang: "de",
        fg: "--money-expense-text",
        bg: "--money-expense-tint",
        kind: "text",
        money: -2380,
      },
      {
        job: de("Spende"),
        jobLang: "de",
        fg: "--spende-text",
        bg: "--type-spende-tint",
        kind: "text",
        money: 25000,
      },
      {
        job: {
          en: "Einnahme as running text, on card",
          de: "Einnahme als Fließtext, auf der Karte",
        },
        fg: "--positive-text",
        bg: "--card",
        kind: "text",
        money: 6900,
      },
      {
        job: { en: "Open: lavender text", de: "Offen: Lavendel als Text" },
        fg: "--ink-500",
        bg: "--open-tint",
        kind: "text",
        sample: "Offen",
      },
      {
        job: { en: "Open as a mark", de: "Offen als Markierung" },
        fg: "--neutral-open",
        bg: "--card",
        kind: "mark",
      },
    ],
  },
  {
    id: "c-sph",
    layer: "product",
    chips: [
      {
        job: de("Ideeller Bereich"),
        jobLang: "de",
        fg: "--sphere-ideeller-ink",
        bg: "--sphere-ideeller-tint",
        kind: "text",
        sample: "Ideell",
      },
      {
        job: de("Zweckbetrieb"),
        jobLang: "de",
        fg: "--sphere-zweckbetrieb-ink",
        bg: "--sphere-zweckbetrieb-tint",
        kind: "text",
        sample: "Zweck",
      },
      {
        job: de("Vermögensverwaltung"),
        jobLang: "de",
        fg: "--sphere-vermoegen-ink",
        bg: "--sphere-vermoegen-tint",
        kind: "text",
        sample: "Vermögen",
      },
      {
        job: de("Wirtschaftlicher Geschäftsbetrieb"),
        jobLang: "de",
        fg: "--sphere-wirtschaftlich-ink",
        bg: "--sphere-wirtschaftlich-tint",
        kind: "text",
        sample: "Wirtschaft",
      },
      {
        job: {
          en: "Ideeller Bereich · series mark",
          de: "Ideeller Bereich · Reihenmarke",
        },
        fg: "--sphere-ideeller",
        bg: "--card",
        kind: "mark",
      },
      {
        job: {
          en: "Zweckbetrieb · series mark",
          de: "Zweckbetrieb · Reihenmarke",
        },
        fg: "--sphere-zweckbetrieb",
        bg: "--card",
        kind: "mark",
      },
      {
        job: {
          en: "Vermögensverwaltung · series mark",
          de: "Vermögensverwaltung · Reihenmarke",
        },
        fg: "--sphere-vermoegen",
        bg: "--card",
        kind: "mark",
      },
      {
        job: {
          en: "Wirtschaftlicher Geschäftsbetrieb · series mark",
          de: "Wirtschaftlicher Geschäftsbetrieb · Reihenmarke",
        },
        fg: "--sphere-wirtschaftlich",
        bg: "--card",
        kind: "mark",
      },
    ],
  },
];

/**
 * Chips the contrast table does not pin today, with the reason. The unit test
 * fails when a chip outside this list finds no row, and when a listed chip
 * gains one (the entry is then stale). The list only shrinks.
 */
export const UNPINNED: Record<string, string> = {
  "--ink-900 on --background":
    "the table pins ink-500 on the page, the weaker ink; ink-900 clears it by construction",
  "--ink-900 on --popover":
    "the popover ground is not in the table; ink-900 on card is",
  "--ink-700 on --secondary":
    "the table pins ink-500 on secondary, the weaker ink",
};

/** Key of a chip in UNPINNED and in the test's messages. */
export const chipKey = (c: ChipSpec) => `${c.fg} on ${c.bg}`;
