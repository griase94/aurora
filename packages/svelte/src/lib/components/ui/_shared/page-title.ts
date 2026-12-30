/**
 * How a page's title reaches the bar of the shell around it: the page's header
 * hands over its heading and its words, and the shell watches the heading leave
 * under its bar. Both happen in effects, so a server render says nothing but
 * whether the bar takes a title: a header that leaves its own out asks first.
 * The header's way back travels with it (backInBar), and the shell hears the
 * two apart: a list's heading may be the page's title under a header that has
 * only the way back.
 */
import { getContext, setContext } from "svelte";

/** The page's one link back: its element, which a press in the bar presses, and its address. */
export interface PageBack {
  el: HTMLElement;
  href: string;
}

/** The page's heading and its words. */
export interface PageHeading {
  el: HTMLElement;
  title: string;
  /** The page names itself in sight right now (a list's pinned line): the bar shows no title. */
  held?: boolean;
  /** The page does not draw it (titlePlacement="bar"): the bar shows the title at rest, and always. */
  barOnly?: boolean;
}

/** The page's way back, and what the shell watches for it: the header's heading, or without one the link itself. */
export interface PageWay extends PageBack {
  under: HTMLElement;
}

/**
 * What a page holds while its title is with the shell. A claim ends with its page: one that stays
 * mounted for an exit transition keeps its way back in the bar until then, beside the next page's title.
 */
export interface PageTitleClaim {
  /** New words, another way back or another place for the same heading: the bar goes from one title to the next, never through none. */
  rename: (title: string, back?: PageBack, barOnly?: boolean) => void;
  /** Holds the title out of the bar, or lets it back; its words and its place stay. */
  hold: (held: boolean) => void;
  /** Takes the title back. */
  leave: () => void;
}

/** Hands a heading to the shell. A header without a title hands over its back link as `el`, and no words. */
export interface HandPageTitle {
  (
    el: HTMLElement,
    title: string,
    back?: PageBack,
    barOnly?: boolean,
    /** Hears whether this title has the bar, at once and when it changes: one that lost it to another bar-only title draws itself. */
    onBar?: (has: boolean) => void,
  ): PageTitleClaim;
  /**
   * Whether the bar has a place for a title: only then may a page leave its own out. Reactive. A server can answer too,
   * but knows no width: a narrow `sidebar` shell with a scope says no once it has measured itself.
   */
  takesTitle: () => boolean;
}

const KEY = Symbol("aurora-page-title");

/**
 * The shell's side: `set` gets the heading that came last and, apart from it,
 * the way back that came last, each null when none is left. A title that stands
 * in the bar only goes before every drawn one, whichever came last, because
 * nothing else names its page; the arrow is then its page's own. During a page change
 * the next page may come before the last one leaves, so a page only ever takes
 * back its own. A header without a title hands over its back link alone, which
 * is no heading; a heading without a way back leaves the way of another one.
 */
export function providePageTitle(
  set: (heading: PageHeading | null, way: PageWay | null) => void,
  takesTitle: () => boolean = () => true,
): void {
  const claims: {
    heading: PageHeading;
    way: PageWay | null;
    onBar?: (has: boolean) => void;
    has?: boolean;
  }[] = [];
  /** A heading that is not drawn goes under nothing: there the link itself is watched. */
  const wayOf = (el: HTMLElement, back?: PageBack, barOnly?: boolean) =>
    back ? { ...back, under: barOnly ? back.el : el } : null;
  const untitled = ({ heading, way }: (typeof claims)[number]) =>
    heading.el === way?.el;
  const tell = () => {
    const only = claims.findLast(({ heading }) => heading.barOnly);
    // Beside a bar-only title the arrow is its own, or that of a header without a title, never another title's.
    const way = only
      ? (only.way ?? claims.findLast(untitled)?.way)
      : claims.findLast((claim) => claim.way)?.way;
    set(
      (only ?? claims.findLast((claim) => !untitled(claim)))?.heading ?? null,
      way ?? null,
    );
    for (const claim of claims) {
      const has = !claim.heading.barOnly || claim === only;
      if (claim.has === has) continue;
      claim.has = has;
      claim.onBar?.(has);
    }
  };
  const hand = (
    el: HTMLElement,
    title: string,
    back?: PageBack,
    barOnly = false,
    onBar?: (has: boolean) => void,
  ): PageTitleClaim => {
    const mine: (typeof claims)[number] = {
      heading: { el, title, barOnly },
      way: wayOf(el, back, barOnly),
      onBar,
    };
    claims.push(mine);
    tell();
    return {
      rename(next, way, only = false) {
        const old = mine.way;
        const samePlace = mine.heading.barOnly === only;
        const sameWay =
          samePlace && old?.el === way?.el && old?.href === way?.href;
        if (mine.heading.title === next && samePlace && sameWay) return;
        mine.heading = { ...mine.heading, title: next, barOnly: only };
        if (!sameWay) mine.way = wayOf(el, way, only);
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
  setContext<HandPageTitle>(KEY, Object.assign(hand, { takesTitle }));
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
