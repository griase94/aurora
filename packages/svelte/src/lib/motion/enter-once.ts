/**
 * enterOnce — lets an `enter-stagger` container play its entrance once per
 * browser session.
 *
 * A page that greets you with a staggered entrance should not greet you again
 * every time you come back to it in the same visit. Give the container a key;
 * the first mount plays the entrance and records the key in sessionStorage,
 * every later mount sets `data-entered`, which the `enter-stagger` utility
 * reads as "skip it".
 *
 *   <section class="enter-stagger" use:enterOnce={"landing"}>…</section>
 *
 * Storage can be missing or throw (private mode, blocked site data): then the
 * entrance simply plays, which is the harmless side to fail on.
 *
 * Hydration: on a hard reload the server HTML paints first and the CSS
 * entrance starts before this action runs. If the key was already seen, the
 * old behaviour cut the children mid-fade and snapped them to rest. Now, when
 * the entrance is already running (it started before hydration), the action
 * lets it finish and only records the key; the skip applies to the next
 * client-side mount. A fresh client mount has no running frame yet, so it
 * skips as before.
 */
const PREFIX = "aurora:entered:";

/** An entrance that has already painted frames (it started before hydration). */
function alreadyPlaying(node: HTMLElement): boolean {
  if (typeof node.getAnimations !== "function") return false;
  return node
    .getAnimations({ subtree: true })
    .some(
      (a) =>
        a.playState === "running" &&
        typeof a.currentTime === "number" &&
        a.currentTime > 0,
    );
}

export function enterOnce(node: HTMLElement, key: string) {
  let k = key;
  function apply() {
    node.setAttribute("data-once", k);
    let seen: boolean;
    try {
      seen = sessionStorage.getItem(PREFIX + k) === "1";
      if (!seen) sessionStorage.setItem(PREFIX + k, "1");
    } catch {
      seen = false;
    }
    if (seen && !alreadyPlaying(node)) node.setAttribute("data-entered", "");
    else node.removeAttribute("data-entered");
  }
  apply();
  return {
    update(next: string) {
      if (next === k) return;
      k = next;
      apply();
    },
  };
}

/** Forget every enterOnce key, so the next mount plays again (docs, tests). */
export function resetEnterOnce(): void {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {
    /* no storage: nothing to forget */
  }
}
