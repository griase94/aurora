/**
 * The looks the amount field can be set to while it carries a sum, one word
 * each. They are comparison knobs: a field ships with the default named on
 * each constant, and the matching prop exists to show the options side by
 * side (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; any of them may change or go away in a
 * 0.x minor.
 */

/**
 * While the field holds an expression ("12,50 + 3,20 + 8,90"), where the
 * currency sign and the hero sign sit.
 *
 *  - `stick`: the currency sign hugs the expression's end and the hero sign
 *    stays at full ink, so "... + 8,90 €" reads as if only the last term
 *    were in euros;
 *  - `edge`: the currency sign moves to the trailing edge (as it already
 *    does when the text does not fit) and the hero sign dims: both belong to
 *    the result, which the line says ("= 24,60 €"). In the hero the currency
 *    sign already sits at the figure's trailing edge, so only the sign
 *    changes there;
 *  - `edge-dim`: as `edge`, and the hero's currency sign dims with the sign
 *    while a sum is typed;
 *  - `line`: no currency sign and no sign in the field while composing; the
 *    line's live sum carries both, and the hero's currency sign collapses.
 */
export type MoneyComposingLook = "stick" | "edge" | "edge-dim" | "line";

/** Where the hero's sign stands: in its box at the leading edge, or beside the figure. */
export type MoneySignPlace = "box" | "hug";

/**
 * The shipped composing look of the amount field.
 * @default "edge"
 */
export const MONEY_COMPOSING: MoneyComposingLook = "edge";

/**
 * How far the hero sign steps back while a sum is typed (look `edge`), as an
 * opacity. 0.75 keeps the composited glyph above 3:1 on the field in Light,
 * the harder theme, with headroom for the anti-aliased stroke; the sign is
 * money's non-colour direction cue, so the floor is a contrast limit, not a
 * taste. Only while typing: a left field always shows its sign whole.
 * @default 0.75
 */
export const MONEY_SIGN_DIM = 0.75;

/**
 * The shipped place of the hero's sign.
 *  - `box`: in its 24 px box at the leading edge;
 *  - `hug`: beside the figure, sign and figure right-aligned as one unit.
 * @default "box"
 */
export const MONEY_SIGN_PLACE: MoneySignPlace = "box";

/**
 * How the live sum ("= 24,60 €") is set in the line while a sum is typed.
 *  - `quiet`: the line's own muted ink;
 *  - `strong`: one ink step and weight up, the sum being the field's payoff.
 */
export type MoneySumInk = "quiet" | "strong";

/**
 * The shipped ink of the live sum.
 * @default "strong"
 */
export const MONEY_SUM_INK: MoneySumInk = "strong";

/**
 * What a pointer that focuses a prefilled hero does.
 *  - `end`: the caret goes after the figure, so what is typed extends it (a
 *    press on the figure itself places the caret there);
 *  - `select`: the whole figure is selected, so the next key replaces it.
 */
export type MoneyHeroTap = "end" | "select";

/**
 * The shipped tap behaviour of a prefilled hero.
 * @default "end"
 */
export const MONEY_HERO_TAP: MoneyHeroTap = "end";

/**
 * Where the hero's live sum ("= 24,60 €") and, after leave, its working stand
 * in the line. The hero's figure sits at its trailing edge, so a line at the
 * leading edge reads far from it.
 *  - `start`: the line's own start, under the sign;
 *  - `end`: end-aligned, under the figure;
 *  - `end-body`: as `end`, the sum at body size in tabular figures.
 * The form size always keeps `start`.
 */
export type MoneySumPlace = "start" | "end" | "end-body";

/**
 * The shipped place of the hero's live sum.
 * @default "end"
 */
export const MONEY_SUM_PLACE: MoneySumPlace = "end";

/**
 * What the hero's money colour does while the field is invalid (red edge,
 * alert icon and message in red). The money roles sit close to the critical
 * red, so a pink figure inside a red edge can blur the error into the value.
 *  - `role`: sign, figure and currency sign keep the money colour;
 *  - `figure`: figure and currency sign turn ink, the sign keeps the money
 *    colour as the booking's direction;
 *  - `ink`: sign, figure and currency sign turn ink, so red is the one colour
 *    in the field while it is wrong, and the sign's shape still says the
 *    direction.
 * Disabled and read-only are unaffected; the colour comes back with a valid
 * value.
 */
export type MoneyInvalidFigure = "role" | "figure" | "ink";

/**
 * The shipped colour behaviour of an invalid hero.
 * @default "ink"
 */
export const MONEY_INVALID_FIGURE: MoneyInvalidFigure = "ink";
