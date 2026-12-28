/**
 * Which way the money of an amount goes. AmountField and SignCaption share these
 * words; the old ones of `type` still work and are translated here, in one place.
 */

/**
 * `out`: money going out (an expense). `in`: money coming in (income). `gift`: a donation.
 * `neutral`: an amount that is none of these, in ink, without an accent of its own.
 */
export type AmountDirection = "out" | "in" | "gift" | "neutral";

/** @deprecated Use `AmountDirection`: `ausgabe` is `out`, `einnahme` is `in`, `spende` is `gift`. */
export type AmountType = "ausgabe" | "einnahme" | "spende" | "neutral";

/** A direction the sign caption has words for. */
export type SignCaptionDirection = Exclude<AmountDirection, "neutral">;

/** @deprecated Use `SignCaptionDirection`. */
export type SignCaptionType = Exclude<AmountType, "neutral">;

const FROM_TYPE = { ausgabe: "out", einnahme: "in", spende: "gift" } as const;

/** The direction an old or a new word names. */
export function directionOf(word: SignCaptionDirection | SignCaptionType): SignCaptionDirection;
export function directionOf(word: AmountDirection | AmountType): AmountDirection;
export function directionOf(word: AmountDirection | AmountType): AmountDirection {
  return word in FROM_TYPE ? FROM_TYPE[word as keyof typeof FROM_TYPE] : (word as AmountDirection);
}

/** The old word of a direction, for a message pack that still reads `type`. */
export const TYPE_OF: Readonly<Record<SignCaptionDirection, SignCaptionType>> = {
  out: "ausgabe",
  in: "einnahme",
  gift: "spende",
};
