// Whether a ToastSpecimen (which draws its own Toaster) is in the document.
// One observer for the page and for a frame, settled once per animation frame:
// the wall mounts a tile per frame, so a check per mutation record was a
// document query for every node a tile added.
export function watchToastSpecimen(
  set: (present: boolean) => void,
): () => void {
  let raf = 0;
  const check = () => {
    raf = 0;
    set(document.querySelector("[data-toast-specimen]") !== null);
  };
  const mo = new MutationObserver(() => {
    if (!raf) raf = requestAnimationFrame(check);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  check();
  return () => {
    cancelAnimationFrame(raf);
    mo.disconnect();
  };
}
