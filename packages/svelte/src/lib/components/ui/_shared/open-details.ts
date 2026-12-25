/**
 * A jump into something closed. The target has to have its place on the page
 * before anything scrolls to it, so whatever opens or closes for a jump does
 * so at once.
 */

/** On `<html>` while a jump lands: `disclosure.css` leaves its transitions out. */
const JUMP = "data-au-jump";
/** Sent to each closed `<details>` around a jump's target: a Disclosure opens through its own state, a disabled one too. */
export const REVEAL_EVENT = "aurora-reveal";

let jumps = 0;

/** Takes the opening's transition away until the jump has been painted. */
export function openAtOnce(): void {
  const page = document.documentElement;
  jumps += 1;
  page.setAttribute(JUMP, "");
  // Styles are worked out after the first frame's callbacks, so the second one ends it.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      jumps -= 1;
      if (jumps === 0) page.removeAttribute(JUMP);
    }),
  );
}

/**
 * Opens every closed `<details>` around `el`, so a jump can reach it: the
 * browser neither focuses nor scrolls to what is not rendered.
 */
export function openDetailsAround(el: Element): void {
  const summary = el.closest("summary");
  const closed: HTMLDetailsElement[] = [];
  for (
    let box = el.closest("details");
    box;
    box = box.parentElement?.closest("details") ?? null
  )
    if (!box.open && box !== summary?.parentElement) closed.push(box);
  if (!closed.length) return;
  openAtOnce();
  for (const box of closed) {
    box.dispatchEvent(new CustomEvent(REVEAL_EVENT));
    // One that is no Disclosure.
    if (!box.open) box.open = true;
  }
}
