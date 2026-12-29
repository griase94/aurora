/**
 * Whether a list's head stands in its phone form, for what script has to know:
 * which search opens, what Back closes, what the shell's bar is told. What is
 * drawn is the stylesheet's alone (`@max-[34rem]/list:`), on the server too.
 *
 * `probe` is an element inside the head that the same container query makes a
 * pixel wide from 34rem and nothing wide under it. So script has no number of
 * its own: it hears the stylesheet's answer when that changes, by the head's
 * width or by the text size, and never comes to another one.
 *
 * The probe's height answers for the window in the same way: a pixel from
 * 48rem of it, nothing under it, where a selection's bar is the window's foot.
 */
export function watchPhoneForm(
  probe: HTMLElement,
  report: (phone: boolean, handheld: boolean) => void,
): () => void {
  const read = () => {
    // Not drawn at all (a closed tab, a hidden pane): the last answer stands.
    if (probe.offsetWidth > 0 || probe.getClientRects().length > 0)
      report(probe.offsetWidth === 0, probe.offsetHeight === 0);
  };
  read();
  if (typeof ResizeObserver === "undefined") return () => {};
  const ro = new ResizeObserver(read);
  ro.observe(probe);
  return () => ro.disconnect();
}
