/**
 * How a page's title reaches the bar of the shell around it: the page's header
 * hands over its heading and its words, and the shell watches the heading leave
 * under its bar. Both happen in effects, so a server render says nothing.
 * The header's way back travels with it (backInBar).
 */
import { getContext, setContext } from "svelte";

/** The page's one link back: its element, which a press in the bar presses, and its address. */
export interface PageBack {
  el: HTMLElement;
  href: string;
}

/** The page's heading and its words. A header without a title hands over its back link as `el`, and no words. */
export interface PageHeading {
  el: HTMLElement;
  title: string;
  /** The page names itself in sight right now (a list's pinned line): the bar shows no title. */
  held?: boolean;
  back?: PageBack;
}

/** What a page holds while its title is with the shell. */
export interface PageTitleClaim {
  /** New words, or another way back, for the same heading: the bar goes from one title to the next, never through none. */
  rename: (title: string, back?: PageBack) => void;
  /** Holds the title out of the bar, or lets it back; its words and its place stay. */
  hold: (held: boolean) => void;
  /** Takes the title back. */
  leave: () => void;
}

/** Hands a heading to the shell. */
export type HandPageTitle = (
  el: HTMLElement,
  title: string,
  back?: PageBack,
) => PageTitleClaim;

const KEY = Symbol("aurora-page-title");

/**
 * The shell's side: `set` gets the heading that came last, or null when none is
 * left. During a page change the next page may come before the last one leaves,
 * so a page only ever takes back its own. A header without a title, which hands
 * over its back link alone, never takes the place of one that has a title.
 */
export function providePageTitle(
  set: (heading: PageHeading | null) => void,
): void {
  const claims: { heading: PageHeading }[] = [];
  const titled = ({ heading }: { heading: PageHeading }) =>
    heading.el !== heading.back?.el;
  const tell = () =>
    set((claims.findLast(titled) ?? claims.at(-1))?.heading ?? null);
  const hand: HandPageTitle = (el, title, back) => {
    const mine: { heading: PageHeading } = { heading: { el, title, back } };
    claims.push(mine);
    tell();
    return {
      rename(next, way) {
        const { title: words, back: old } = mine.heading;
        if (words === next && old?.el === way?.el && old?.href === way?.href)
          return;
        mine.heading = { ...mine.heading, title: next, back: way };
        tell();
      },
      hold(held) {
        if (!!mine.heading.held === held) return;
        mine.heading = { ...mine.heading, held };
        tell();
      },
      leave() {
        claims.splice(claims.indexOf(mine), 1);
        tell();
      },
    };
  };
  setContext(KEY, hand);
}

/** The page's side: the shell's hand-over function, if there is a shell. */
export function handPageTitle(): HandPageTitle | undefined {
  return getContext<HandPageTitle | undefined>(KEY);
}

/**
 * Reports whether the whole of `el` has gone under the top edge of its scroller
 * (null: the page), `inset` px of which a bar covers. A heading that is not
 * drawn, or does not lie in the scroller, never counts as gone under.
 */
export function watchUnder(
  el: HTMLElement,
  scroller: HTMLElement | null,
  inset: number,
  report: (under: boolean) => void,
): () => void {
  // A heading beside the scroller never goes under its edge.
  if (scroller && !scroller.contains(el)) {
    report(false);
    return () => {};
  }
  if (typeof IntersectionObserver === "undefined") return () => {};
  const observer = new IntersectionObserver(
    (entries) => {
      // A fast scroll queues several entries: the last one is how it stands now.
      const last = entries.at(-1);
      if (!last) return;
      const top = last.rootBounds?.top ?? inset;
      const box = last.boundingClientRect;
      // Without a height it is not drawn, and reports an empty box at the window's top.
      report(!last.isIntersecting && box.height > 0 && box.bottom <= top + 1);
    },
    // The document, not the default root: inside a frame that would be the outermost window.
    {
      root: scroller ?? document,
      rootMargin: `${-Math.round(inset)}px 0px 0px 0px`,
    },
  );
  observer.observe(el);
  return () => observer.disconnect();
}
