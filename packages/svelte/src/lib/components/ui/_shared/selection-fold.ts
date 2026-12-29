/**
 * What a list's head gives up for a mode (search, selection) that takes the
 * title's place in its phone form, under 34rem of the head:
 *
 * - `form`: it does, whatever the window measures;
 * - `none`: it does not, the selection's bar says it all;
 * - `window`: not measured yet (the server, the first paint). In a window under
 *   48rem the bar is a phone's foot that leaves the controls to the head, in a
 *   wider one it holds them. A question to the window on purpose: the bar asks it too.
 */
export type SelectionFold = "form" | "window" | "none";

/**
 * `box` is away, `rows` folds a band, `words` hides what is folded, `line` is
 * the mode's own line, `joined` puts the list's card under a state band that is
 * its head.
 */
export const FOLD: Record<
  SelectionFold,
  { box: string; rows: string; words: string; line: string; joined: string }
> = {
  form: {
    box: "@max-[34rem]/list:hidden",
    rows: "@max-[34rem]/list:grid-rows-[0fr]",
    words: "@max-[34rem]/list:invisible",
    line: "",
    joined: "",
  },
  window: {
    box: "max-md:@max-[34rem]/list:hidden",
    rows: "max-md:@max-[34rem]/list:grid-rows-[0fr]",
    words: "max-md:@max-[34rem]/list:invisible",
    line: "md:hidden",
    joined:
      "md:@max-[34rem]/list:-mt-4 md:@max-[34rem]/list:[&>*:first-child]:rounded-t-none",
  },
  none: {
    box: "",
    rows: "",
    words: "",
    line: "",
    joined:
      "@max-[34rem]/list:-mt-4 @max-[34rem]/list:[&>*:first-child]:rounded-t-none",
  },
};

/**
 * For the parts that name a selection's scope (views, quick rows, the result
 * line). Under 34rem they step aside for the phone's foot; under a bar that says
 * the selection itself they stay, as in the wide form. ListHead writes its fold
 * on its root; a QueryRow without a head has no such root.
 */
export const STEPS_ASIDE =
  "@max-[34rem]/list:[&:not([data-selection-fold]_*)]:hidden @max-[34rem]/list:in-data-[selection-fold=form]:hidden max-md:@max-[34rem]/list:in-data-[selection-fold=window]:hidden";
