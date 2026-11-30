/**
 * Internal class helper: the list query's own parts wear it; no entry exports it.
 *
 * The list query's one text link: ink-700 with a 1px underline in its own
 * colour, ink-900 and a 2px underline on hover. It is the recipe the
 * FilterChips reset has always worn, so a reset, an „Bearbeiten“ and a
 * „2 Treffer in 2025 ansehen“ read as one kind of link on one screen (polish
 * pass: four call sites had drifted into two looks, ink-900 over an ink-300
 * line beside ink-700 over its own). Pink belongs to four places only:
 * the focus ring, a selected quick chip, an active facet trigger, the phone
 * sheet's primary), so a link is ink.
 */
export const LQ_LINK =
  "hit-area rounded-control font-medium text-ink-700 underline decoration-1 underline-offset-2 hover:text-ink-900 hover:decoration-2 focus-visible:focus-ring";

/**
 * The same link standing on its own (not inside a sentence): a 24px box for
 * a fine pointer (WCAG 2.5.8 without the spacing exception), `hit-area`
 * grows it to 44px under touch. Its 4px side padding is ring room; a caller
 * that wants the word on the content edge spends it outside (`-ms-1`).
 */
export const LQ_LINK_BOX = `${LQ_LINK} inline-flex min-h-6 items-center px-1`;
