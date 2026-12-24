/**
 * A value that goes back with its form.
 *
 * The reset event fires before the browser puts each input back to its own
 * default, which Svelte never sets, so a control writes its value after that.
 * A microtask comes too early: after a person's click it runs between the event
 * and the browser's part (only a script's `form.reset()` has it behind both).
 * A timer runs after either, and knows by then whether a listener cancelled.
 *
 * Heard in the document's capture phase, before any listener of the caller:
 * `read` gives the value as it stood, so `restore` can leave alone what a
 * caller wrote in its own reset listener. Returns what an effect cleans up with;
 * a restore already on its way still runs, so a dialog that closes with the reset
 * leaves the caller's bound value as it was at the start.
 *
 * `over` runs at the end of every reset heard, before `restore`, and after a
 * cancelled one too: from `read` to `over` the input may stand emptied by the
 * browser, and nothing it shows is a person's.
 */
export function onFormReset<T>(
  owner: HTMLFormElement,
  read: () => T,
  restore: (before: T) => void,
  over?: () => void,
): () => void {
  const doc = owner.ownerDocument;
  const heard = (e: Event) => {
    if (e.target !== owner) return;
    const before = read();
    setTimeout(() => {
      over?.();
      if (!e.defaultPrevented) restore(before);
    });
  };
  doc.addEventListener("reset", heard, true);
  return () => doc.removeEventListener("reset", heard, true);
}
