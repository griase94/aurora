/**
 * A navigation label may say where a long word breaks: a soft hyphen (U+00AD)
 * in it. The mark is for the eye alone, so names, tooltips and messages leave
 * it out: a screen reader would read the word in pieces.
 */
const SOFT_HYPHEN = "\u00AD";

/** Whether the label carries a break of its own. */
export const hasSoftHyphen = (label: string): boolean => label.includes(SOFT_HYPHEN);

/** The label as it is said: without its soft hyphens. */
export const spokenLabel = (label: string): string => label.replaceAll(SOFT_HYPHEN, "");
