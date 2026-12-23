/**
 * How a PageShell with a custom width tells the shell around it. The named
 * widths need no script: page-column.css reads them from `data-width`. A
 * custom one stands inline on the PageShell, where the shell's bars cannot
 * inherit it, so the page reports it and the shell sets it on its own column.
 */
import { getContext, setContext } from "svelte";

/** Reports a custom cap; the returned function takes it back. */
export type ClaimPageWidth = (width: string) => () => void;

const KEY = Symbol("aurora-page-column");

/**
 * The shell's side: `set` gets the latest claimed width, or undefined when
 * none is left. During a page change the next page may claim before the last
 * one leaves, so a page only ever takes back its own claim.
 */
export function providePageColumn(
  set: (width: string | undefined) => void,
): void {
  const claims: { width: string }[] = [];
  const claim: ClaimPageWidth = (width) => {
    const mine = { width };
    claims.push(mine);
    set(width);
    return () => {
      claims.splice(claims.indexOf(mine), 1);
      set(claims.at(-1)?.width);
    };
  };
  setContext(KEY, claim);
}

/** The page's side: the claim function of the shell around it, if any. */
export function pageColumn(): ClaimPageWidth | undefined {
  return getContext<ClaimPageWidth | undefined>(KEY);
}
