// Warms what a route will need before the reader gets there: the page's code
// and, for a component, its entry. Intent is the cue: a pointer over a link or
// a wall tile, a focus on one, a touch that starts. Idle time warms the
// component page, the one most routes lead to. A route warmed once costs
// nothing again (the loaders cache), and a failed warm is ignored: the real
// navigation tries again and shows its own error.
import { PAGES } from "./lazy";
import { CHAPTERS } from "../pages";
import { INTERNAL } from "../public";
import { META_BY_ID, loadEntry } from "../registry";
import { INDEX_BY_ID } from "../meta";

const FOUNDATION: Record<string, () => unknown> = {
  colour: PAGES.colour,
  duo: PAGES.duo,
  type: PAGES.type,
  shape: PAGES.shape,
  motion: PAGES.motion,
  density: PAGES.density,
};

/** Warm one route ("/c/button", "/all", "/f/colour"). */
export function warm(path: string): void {
  const segs = path.split("?")[0]!.split("/").filter(Boolean);
  try {
    if (segs.length === 0) return;
    if (segs[0] === "all") void PAGES.all();
    else if (segs[0] === "status") void PAGES.status();
    else if (segs[0] === "adopt") void PAGES.adopt();
    else if (segs[0] === "tour") void PAGES.tour();
    else if (segs[0] === "p" && segs[1] === "auslage-review")
      void PAGES.review();
    else if (segs[0] === "p" && segs[1] === "compose-kasse")
      void PAGES.compose();
    else if (segs[0] === "t")
      void (segs[1] ? PAGES.template() : PAGES.templates());
    else if (segs[0] === "f" && segs[1] && segs[1] in FOUNDATION)
      void FOUNDATION[segs[1]]!();
    else if (
      INTERNAL &&
      segs[0] === "f" &&
      CHAPTERS.some((c) => c.slug === segs[1] && !c.live)
    )
      void import("./PlannedChapter.svelte");
    else if (segs[0] === "c" && segs[1]) {
      const item = INDEX_BY_ID.get(segs[1]);
      if (item?.meta || item?.partOf) {
        void PAGES.component();
        const id = item.meta ? item.id : item.partOf!;
        if (META_BY_ID.has(id)) void loadEntry(id).catch(() => {});
      } else if (item) void PAGES.stub();
    }
  } catch {
    // Warming is a hint, never a failure.
  }
}

/** The route a link or tile points at, or undefined. */
function routeOf(el: Element | null): string | undefined {
  const a = el?.closest?.("a[href^='#/']");
  if (a) return a.getAttribute("href")!.slice(1);
  const tile = el?.closest?.("[data-tile]");
  if (tile) return `/c/${tile.getAttribute("data-tile")}`;
  return undefined;
}

/** Delegated intent listeners on the document, plus an idle warm of the component page. Returns the stop. */
export function startPrefetch(): () => void {
  const onIntent = (e: Event) => {
    const route = routeOf(e.target as Element | null);
    if (route) warm(route);
  };
  const opts = { passive: true, capture: true } as const;
  document.addEventListener("pointerover", onIntent, opts);
  document.addEventListener("focusin", onIntent, opts);
  document.addEventListener("touchstart", onIntent, opts);
  // Safari has no requestIdleCallback: a short timeout stands in for it.
  const ric = (
    window as {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (ric) ric.call(window, () => void PAGES.component(), { timeout: 4000 });
  else window.setTimeout(() => void PAGES.component(), 2000);
  return () => {
    document.removeEventListener("pointerover", onIntent, opts);
    document.removeEventListener("focusin", onIntent, opts);
    document.removeEventListener("touchstart", onIntent, opts);
  };
}
