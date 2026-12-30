/**
 * Whether a list's head stands in its phone form, for what script has to know:
 * which search opens, what Back closes, what the shell's bar is told. What is
 * drawn is the stylesheet's alone (`list-phone:`), on the server too.
 *
 * `probe` is an element inside the head that the same variant makes two
 * pixels wide in the wide form and one pixel wide in the phone form. So script has no width of
 * its own: it hears the stylesheet's answer when that changes, by the window's
 * width, the head's or the text size, and never comes to another one.
 *
 * The probe's height answers for the window in the same way: two pixels from
 * 48rem of it, one under it, where a selection's bar is the window's foot.
 *
 * No answer is a size of nothing: that is what a hidden head measures, and an
 * observer does not report a head that is shown again with the size it had
 * hidden, though the form may have changed meanwhile.
 */
export function watchPhoneForm(
  probe: HTMLElement,
  report: (phone: boolean, handheld: boolean) => void,
): () => void {
  const read = () => {
    // Not drawn at all (a closed tab, a hidden pane): the last answer stands.
    if (probe.offsetWidth > 0 || probe.getClientRects().length > 0)
      report(probe.offsetWidth < 2, probe.offsetHeight < 2);
  };
  read();
  if (typeof ResizeObserver === "undefined") return () => {};
  const ro = new ResizeObserver(read);
  ro.observe(probe);
  return () => ro.disconnect();
}
