// Emphasis by capitals ("exactly ONE Auslage", "two PEER acts") is how the
// kit's sources stress a rule to their maintainers; on Atlas's pages it
// reads as shouting. The reader's copy gets the word in lower case;
// acronyms (IBAN, EÜR, WCAG, AA) are never touched: only these words are.
const EMPHASIS =
  /\b(ONE|TWO|THREE|NOT|NO|NEVER|ALWAYS|ONLY|EVERY|ALL|BOTH|NONE|SAME|OWN|EXACTLY|MUST|PEER|NUMBER|FIRST|LAST|ANY|EACH)\b/g;

/** The sentence with its emphasis capitals in lower case. */
export function calm(s: string): string;
export function calm(s: string | undefined): string | undefined;
export function calm(s: string | undefined): string | undefined {
  // A word at the start of the sentence keeps its capital: „ONE stop for
  // the group“ reads „One stop…“, not „one stop…“ (keymap effects
  // started lower case beside ones that start upper case).
  return s?.replace(EMPHASIS, (w, _m, at: number) => {
    const low = w.toLowerCase();
    return at === 0 || /[.!?:]\s+$/.test(s.slice(0, at))
      ? low[0]!.toUpperCase() + low.slice(1)
      : low;
  });
}
