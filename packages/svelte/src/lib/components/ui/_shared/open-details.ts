/**
 * Opens every closed `<details>` around `el`, so a jump can reach it: the
 * browser neither focuses nor scrolls to what is not rendered. A Disclosure
 * follows its native element.
 */
export function openDetailsAround(el: Element): void {
  const summary = el.closest("summary");
  for (
    let box = el.closest("details");
    box;
    box = box.parentElement?.closest("details") ?? null
  )
    if (!box.open && box !== summary?.parentElement) box.open = true;
}
