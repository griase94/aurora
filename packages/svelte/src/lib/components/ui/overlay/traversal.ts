/**
 * The `history.back()` calls of the library, kept track of: one entry is gone
 * over once, whoever asks (a surface that closes, one mounted anew in its
 * place, a link out of it), and a link waits until the last has landed.
 */
import type { AuroraRouter } from "../_shared/aurora-router.js";

/**
 * How long (ms) after `history.back()` the entry's disappearance is still that
 * traversal landing. Later, a host cancelled it and the person went Back.
 */
export const TRAVERSAL_MS = 1000;

/** A Back over the entry at index `from`, which `key` stands for. */
export type Traversal = { from: number; at: number; key?: string };
const latest = new WeakMap<AuroraRouter, Traversal>();

/** The Back that has yet to land. */
export function underWay(router: AuroraRouter): Traversal | null {
  const last = latest.get(router);
  const pending = last && performance.now() - last.at < TRAVERSAL_MS && router.historyIndex() === last.from;
  return pending ? last : null;
}

export function goBack(router: AuroraRouter, from: number, key?: string): Traversal {
  const traversal = { from, at: performance.now(), key };
  latest.set(router, traversal);
  // Landed, it is over: the next entry may get the same index.
  window.addEventListener("popstate", () => latest.get(router) === traversal && latest.delete(router), { once: true });
  history.back();
  return traversal;
}

/** Go Back over the entry on top, once: not again while that is under way. */
export function popEntry(router: AuroraRouter): void {
  const from = router.historyIndex();
  if (from === null) history.back();
  else if (!underWay(router)) goBack(router, from);
}

/** An entry is about to be added: a Back from before is not one over it. */
export const pushing = (router: AuroraRouter): void => void latest.delete(router);

/** Run `next` once every Back under way has landed, or the host has cancelled it. */
export function onceLanded(router: AuroraRouter, next: () => void): void {
  // A task later, when the host's router has read the entry it landed on.
  const arrived = () => void setTimeout(run);
  // A host that cancelled the traversal sends no popstate.
  const timer = setTimeout(run, TRAVERSAL_MS + 50);
  function run(): void {
    clearTimeout(timer);
    window.removeEventListener("popstate", arrived);
    // Closed by the first, a surface may go over one more entry (one from before a reload, its parent's).
    if (underWay(router)) onceLanded(router, next);
    else next();
  }
  window.addEventListener("popstate", arrived, { once: true });
}

/** The entries open surfaces own: each answers with the index of its own, or null. */
export const owners = new Set<(router: AuroraRouter) => number | null>();
/**
 * Whether the entry on top belongs to an open surface. State alone does not say so: a page that has called
 * `replaceState` with state carries some in its own entry, and Back over that one leaves the page.
 */
const owned = (router: AuroraRouter): boolean => [...owners].some((own) => own(router) === router.historyIndex());

/** The page a link leads to, until its surface's entry has gone. */
const links = new WeakMap<AuroraRouter, string>();
/** Whether a link is on its way out of the page: a surface that refuses to close is left all the same. */
export const leaving = (router: AuroraRouter): boolean => links.has(router);

/**
 * Follow `href` out of an open surface. The entry it owns on top goes first,
 * by a Back that closes the surface, and the page is added after the one the
 * surface stood on. `mine` says that the caller pushed the entry on top itself
 * (a sheet that opens by a router flag). Any other entry stays. Replaced by the page instead, that entry would leave
 * SvelteKit with two pages it takes for one: Back would change the address
 * alone. Pressed twice, the last link counts.
 */
export function leaveSurface(router: AuroraRouter, href: string, mine = false): void {
  // On its way already: the entry has gone or is going, one more Back would leave the page.
  if (links.has(router)) return void links.set(router, href);
  const goes = underWay(router) || (router.hasShallowEntry() && (mine || owned(router)));
  if (router.historyIndex() === null || !goes) return void router.goto(href);
  links.set(router, href);
  onceLanded(router, () => {
    const to = links.get(router)!;
    links.delete(router);
    void router.goto(to);
  });
  popEntry(router);
}
