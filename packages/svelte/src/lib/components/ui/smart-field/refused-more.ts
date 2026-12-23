/**
 * The one sentence a refusal needs of its own: how many characters a paste
 * lost. Apart from the smart fields' words, so a plain field with
 * `refusal` does not load them all.
 */

/**
 * How a paste that lost characters says the count after its reason (row
 * refusedMore): `dash` chains it with a dash
 * („… passt nicht – 3 Zeichen weggelassen."), which doubles up after a reason
 * that has its own dash; `sentence` (recommended) makes it a second sentence;
 * `brackets` puts it in brackets. The one place the pick lands.
 */
export type RefusedMoreForm = "dash" | "sentence" | "brackets";
export const REFUSED_MORE_FORM: RefusedMoreForm = "sentence";

/**
 * The refusedMore sentence in one form, for every pack and every specimen row.
 * `leftOut` is the pack's count phrase ("3 characters left out").
 */
export function refusedMoreIn(
  form: RefusedMoreForm,
  leftOut: (n: number) => string,
): (reason: string, count: number) => string {
  return (reason, n) => {
    const bare = reason.replace(/[.!]$/, "");
    const left = leftOut(n);
    if (form === "dash") return `${bare} – ${left}.`;
    if (form === "brackets") return `${bare} (${left}).`;
    return `${bare}. ${left[0]!.toUpperCase()}${left.slice(1)}.`;
  };
}

/** The English sentence. */
export const refusedMoreEn = /* @__PURE__ */ refusedMoreIn(
  REFUSED_MORE_FORM,
  (n) => `${n} characters left out`,
);
