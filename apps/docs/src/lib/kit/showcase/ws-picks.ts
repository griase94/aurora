// The Atlas design options (WS-1 …), as data: the options each
// one has and the pick that ships. Kept free of imports so a test can hold
// it against the record of the owner's decisions. The runtime half is ws.ts.

export const WS_OPTIONS = {
  /** The gap before € and %: main's no-break space (A) or the hairline (B). */
  "WS-1": ["today", "A", "B"],
  /** The Auslage chip after Freigeben: the app's open tone (A), success (B), the 29.09 brand dot (C). */
  "WS-2": ["today", "A", "B", "C"],
  /** The Saldo's answer to Freigeben: none (A), a delta chip (B), the sparkline's end point pulses (C). */
  "WS-3": ["today", "A", "B", "C"],
  /** Where the duo loupe rests: at 100 % (A), at 0 % with the scroll link (B), one settle from 0 to 100 % (C). */
  "WS-4": ["today", "A", "B", "C"],
  /** Foundations 07 to 09 and the Tour: drop the stubs (A), build the Tour (B), honest stub rows (C). */
  "WS-5": ["today", "A", "B", "C"],
  /** The dusk seam on release: free (A), springs to the nearest place with no text and no card side, else home (B), snaps while dragging (C), always home (D), springs only within reach and otherwise stays (E). */
  "WS-6": ["today", "A", "B", "C", "D", "E"],
  /** How far hover moves the duo surface: Breathe 50 % (A) or Swap 100 % (B). */
  "WS-7": ["today", "A", "B"],
  /** The hero's line above the H1 ("Aurora · one design system, many apps"): keep it (A) or drop it (B). */
  "WS-8": ["today", "A", "B"],
  /** The dusk seam without a drag (WCAG 2.5.7): none (A), a tap on the plate lands it as a release there would (B), a tap on the knob cycles rest, Night, Day (C), step buttons under the plate (D), a tap by thirds: Night, rest, Day (E). */
  "WS-9": ["today", "A", "B", "C", "D", "E"],
  /** The wall on a phone: every tile (A), the first 24 and "Show all" (B), a sticky Wall | Register switch (C). */
  "WS-10": ["today", "A", "B", "C"],
  /** Theme names in the chrome: Light/Dark everywhere (A), Day/Night everywhere (B), Light/Dark with Day/Night kept inside the dusk scene (C). */
  "WS-11": ["today", "A", "B", "C"],
  /** The wall on a wide screen: three columns at most (A), up to four (B), up to five from about 2200 px (C). */
  "WS-12": ["today", "A", "B", "C"],
  /** A component page's controls on a phone: below the stage (A), docked from a Props button (B), the stage pinned while they scroll (C). */
  "WS-13": ["today", "A", "B", "C"],
  /** The ground under every tile (the wall, Home's doors, a chapter's emblem): the kit's wash (A), a neutral shade under the card (B), the hairline drafting grid (C). */
  "WS-14": ["today", "A", "B", "C"],
} as const;

export type WsId = keyof typeof WS_OPTIONS;
export type WsOption<I extends WsId> = (typeof WS_OPTIONS)[I][number];

/**
 * What ships: the recommended option of each entry until the owner picks. One
 * place, so a pick is a one-line follow-up.
 */
export const WS_PICKS: { [I in WsId]: Exclude<WsOption<I>, "today"> } = {
  "WS-1": "A",
  "WS-2": "A",
  "WS-3": "B",
  "WS-4": "B",
  "WS-5": "A",
  "WS-6": "B",
  "WS-7": "A",
  "WS-8": "B",
  "WS-9": "E",
  "WS-10": "B",
  "WS-11": "A",
  "WS-12": "C",
  "WS-13": "B",
  "WS-14": "B",
};

/**
 * `today` resolved to the option it equals, where one does: the 29.09 build
 * had the hairline before € and %, no answer to Freigeben in the Saldo, the
 * loupe at rest on the scroll link, a free dusk seam and the brand dot on the
 * Auslage chip. Its Foundations 07 to 09 are their own state: "soon" rows, no
 * Tour. The later entries came from the port's review (29.10): the 29.09
 * build breathed at 50 % on hover, kept the hero line, had no tap for the
 * seam, showed every tile on a phone, said Day/Night, capped the wall at
 * three columns and put a phone's controls under the stage. The ground under
 * the tiles came from the finish review (31.10): every tile sat on the kit's
 * wash.
 */
export const TODAY: { [I in WsId]: WsOption<I> } = {
  "WS-1": "B",
  "WS-2": "C",
  "WS-3": "A",
  "WS-4": "B",
  "WS-5": "today",
  "WS-6": "A",
  "WS-7": "A",
  "WS-8": "A",
  "WS-9": "A",
  "WS-10": "A",
  "WS-11": "B",
  "WS-12": "A",
  "WS-13": "A",
  "WS-14": "A",
};
