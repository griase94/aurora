/**
 * Public class helper: `@aurora/svelte/classes`.
 *
 * The Karten-Kanon (the card canon) as ONE string.
 *
 * `rounded-surface bg-card shadow-elev-1`: the surface radius role and the
 * first rung of the elevation ladder, whose drop carries the card's edge in
 * both themes (no border, no ring: the edge costs no box-model pixel, so a
 * card that lifts on hover shifts nothing). Padding is `--card-pad`: 24px
 * from `sm` (the card inset, an owner decision, 24.10.2026), 16px on phones and in the
 * compact variant, nothing in between. What this constant settles that a
 * convention could not:
 *
 * 1. **One dialect.** The `ring-1`-styled `ui/card` is gone; every framed
 *    surface reads this string, so a radius or elevation change is one edit.
 * 2. **Concentric wells.** The card publishes `--nest-outer` (its radius) and
 *    `--nest-pad` (its inset); WELL_SURFACE's `rounded-nested` derives its
 *    corner from them: parallel to the card's edge while the inset is smaller
 *    than the card's radius, the control radius further in.
 * 3. **Dark behaviour lives in the base, never at the callsite.** `--card` and
 *    `--elev-1` have Nacht values; a local `dark:` override is a second
 *    opinion about the same token.
 * 4. **A button on it is a button on a card.** In a dialog the surface names
 *    another ground for secondary buttons (`--au-button-ground`); the card
 *    gives it back.
 *
 * KARTE-IN-KARTE IS FORBIDDEN: a surface inside an already framed parent gets
 * a fill step (a Well: `bg-muted`, no edge), never its own frame. Two nested
 * edges read as a rendering artefact, not as hierarchy.
 */
export const CARD_SURFACE =
  "rounded-surface bg-card shadow-elev-1 [--nest-outer:var(--radius-surface)] [--nest-pad:var(--card-pad)] [--au-button-ground:initial]";
export const CARD_SURFACE_LIFT = "shadow-elev-2";

/**
 * The inner surface of a card: a Well, not a second card. Its corner is
 * `rounded-nested`, from the `--nest-outer` / `--nest-pad` that CARD_SURFACE
 * publishes: the card's radius minus its inset (floor 4px) while the inset is
 * smaller than that radius. A well further in, which every padded card has, is
 * not concentric with the corner and takes the control radius. A Well on the wash
 * outside any card falls back to the token defaults.
 */
export const WELL_SURFACE = "rounded-nested bg-muted";

// Padding companions to CARD_SURFACE: both read --card-pad
// (packages/svelte/src/lib/styles/surfaces-chrome.css), so the card inset is one token and a
// child reaching into its host's padding reads the same number. The compact
// host restates the token on itself (16px).
export const CARD_PAD = "p-(--card-pad)";
export const CARD_PAD_COMPACT = "[--card-pad:1rem] p-(--card-pad)";
