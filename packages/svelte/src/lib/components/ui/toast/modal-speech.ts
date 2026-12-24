/**
 * How a toast is heard over an open modal. The toast list is a live region at
 * the end of the page, and VoiceOver ignores every live region outside an
 * `aria-modal` surface. So while one is open, the words of a toast are spoken
 * from inside it, and the list is silent: readers that hear both would say
 * every toast twice. Without a modal the list speaks for itself.
 */
import { announce, type Politeness } from "../../../a11y/announce.js";
import { topModal, watchModals } from "../overlay/modal-stack.js";

const TOAST = '[data-sonner-toast]:not([data-removed="true"])';

/** What a toast says: its title and its description, not its buttons. */
function wordsOf(toast: Element): string {
  return ["[data-title]", "[data-description]"]
    .map((part) => toast.querySelector(part)?.textContent?.trim() ?? "")
    .filter(Boolean)
    .join(". ");
}

/** Watch the toaster's list; returns the way to stop, which gives the list its voice back. */
export function speakInModal(toaster: HTMLElement): () => void {
  /** The live regions of the list, with the politeness they had. */
  const muted = new Map<Element, string>();
  /** The words each toast has said, so a toast that stands is not read again. */
  const said = new WeakMap<Element, string>();

  function sync() {
    const top = topModal();
    const modal = top?.getAttribute("aria-modal") === "true" ? top : null;
    if (modal)
      for (const region of toaster.querySelectorAll("[aria-live]")) {
        if (muted.has(region)) continue;
        muted.set(region, region.getAttribute("aria-live")!);
        region.setAttribute("aria-live", "off");
      }
    else unmute();
    const words: Record<Politeness, string[]> = { polite: [], assertive: [] };
    for (const toast of toaster.querySelectorAll(TOAST)) {
      const text = wordsOf(toast);
      if (modal && text && said.get(toast) !== text)
        words[muted.get(toast) === "assertive" ? "assertive" : "polite"].push(text);
      said.set(toast, text);
    }
    if (!modal) return;
    for (const politeness of ["polite", "assertive"] as const)
      if (words[politeness].length > 0) announce(words[politeness].join(". "), { from: modal, politeness });
  }
  function unmute() {
    for (const [region, politeness] of muted) region.setAttribute("aria-live", politeness);
    muted.clear();
  }

  sync();
  const list = typeof MutationObserver === "undefined" ? null : new MutationObserver(sync);
  list?.observe(toaster, { childList: true, characterData: true, subtree: true });
  const stop = watchModals(sync);
  return () => {
    stop();
    list?.disconnect();
    unmute();
  };
}
