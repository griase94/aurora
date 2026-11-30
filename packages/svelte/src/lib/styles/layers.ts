/**
 * Aurora's cascade-layer contract (Aurora below the
 * utilities, plus a states layer after them).
 *
 * Every kit stylesheet puts its rules in one of the Aurora layers below and
 * starts with AURORA_LAYER_ORDER, the full order statement, so whichever
 * kit file reaches the page first fixes the same order. A layer is placed
 * where its name first appears: a component's CSS chunk that loaded before
 * app.css and named only `aurora.components` would put Aurora below
 * Tailwind's preflight. `tests/unit/kit-cascade-layers.test.ts` holds every
 * kit source to this file.
 *
 * From weakest to strongest:
 *
 *   properties         Tailwind's @property fallbacks (old Safari)
 *   theme              Tailwind's @theme variables
 *   base               Tailwind's preflight, and a consumer's own base
 *   aurora.tokens      Aurora's custom properties (colour, radius, motion)
 *   aurora.base        Aurora's document base: the kit fence (preflight
 *                      again inside every [data-slot] component, so a
 *                      consumer's element globals cannot reach in), focus
 *                      outline, selection, caret, body ground, figures
 *   aurora.components  every kit component rule and scoped <style> block
 *   components         a consumer's own component classes
 *   utilities          Tailwind utilities, the kit's and the consumer's, and
 *                      the kit's compositions: a component restyling a child
 *                      kit component it hosts (Callout's action Buttons)
 *                      with a selector heavier than one class, so it beats
 *                      the child's utilities
 *   aurora-states      the correctness states a caller class must never
 *                      undo (AURORA_STATE_HOOKS), and the user's
 *                      reduced-motion and forced-colours adaptations
 *
 * Unlayered CSS beats every layer, so a consumer's unlayered rule is the
 * escape hatch above everything, the states included. Under `!important`
 * the order reverses (an earlier layer's important declaration wins), which
 * is why the forced-colours focus outline keeps its `!important` in
 * aurora.base.
 *
 * `aurora-states` is a top-level layer, not `aurora.states`: a sublayer sits
 * inside its parent's slot, so `aurora.states` would land below utilities
 * with the rest of `aurora` whatever the statement lists after it.
 */

/** The layer names, weakest first. */
export const AURORA_LAYERS = [
  "properties",
  "theme",
  "base",
  "aurora.tokens",
  "aurora.base",
  "aurora.components",
  "components",
  "utilities",
  "aurora-states",
] as const;

export type AuroraLayer = (typeof AURORA_LAYERS)[number];

/** The statement every layered kit source starts with, character for character. */
export const AURORA_LAYER_ORDER = `@layer ${AURORA_LAYERS.join(", ")};`;

/** The layers a kit rule may live in. Tailwind's `base` and `components` belong to the consumer. */
export const AURORA_RULE_LAYERS = [
  "aurora.tokens",
  "aurora.base",
  "aurora.components",
  "utilities",
  "aurora-states",
] as const satisfies readonly AuroraLayer[];

/**
 * The documented correctness states: the hooks an `aurora-states` rule may
 * select on (or it sits in a reduced-motion or forced-colours query). Each is
 * a state a caller's utility must not be able to undo, because the look IS
 * the information: a gated or running button that looked ready would invite
 * a click the button refuses.
 *
 *   data-gate, .btn-gated    a gated commit (focusable, refuses, names why)
 *   aria-busy                running right now (the spinner takes the icon's place)
 *   data-done                the completion swap (label out, check in)
 *   data-charge, data-charge-pop   a commit charging until its threshold
 *   data-wrapped             a measured state: the label runs onto two lines
 *   aria-invalid             an invalid field (red edge, icon, message)
 *   data-refusing            a refused keystroke (use:refuse tints its host)
 *   :disabled, aria-disabled, data-disabled   not possible at all
 */
export const AURORA_STATE_HOOKS = [
  "data-gate",
  ".btn-gated",
  "aria-busy",
  "data-done",
  "data-charge",
  "data-charge-pop",
  "data-wrapped",
  "aria-invalid",
  "data-refusing",
  ":disabled",
  "aria-disabled",
  "data-disabled",
] as const;
