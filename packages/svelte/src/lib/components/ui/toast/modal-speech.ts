/**
 * How a toast is heard over an open modal. The toast list is a live region at
 * the end of the page, and VoiceOver ignores every live region outside an
 * `aria-modal` surface. So while one is open, the words of a toast are spoken
 * from inside it, and the list is silent: readers that hear both would say
 * every toast twice. Without a modal the list speaks for itself.
 */
import { announce, FRESH_DELAY_MS } from "../../../a11y/announce.js";
import { watchModals } from "../overlay/modal-stack.js";
import { pageModal } from "./modal-room.js";

const TOAST = '[data-sonner-toast]:not([data-removed="true"])';

/**
 * Words this young may not have been heard: a surface that opens silences the
 * list, one that closes takes its live region along. They are said again from
 * the new place; hearing "Saved" twice costs less than not hearing it.
 */
export const HEARD_MS = 400;

interface Words {
  text: string;
  /** A critical toast's: they interrupt the reader. */
  urgent: boolean;
  at: number;
}

/** What a toast says: its title and its description, not its buttons; all of a toast that is drawn by a component. */
function wordsOf(toast: Element): string {
  const parts = ["[data-title]", "[data-description]"]
    .map((part) => toast.querySelector(part)?.textContent?.trim() ?? "")
    .filter(Boolean);
  return parts.length > 0 ? parts.join(". ") : (toast.textContent?.trim() ?? "");
}

/** Watch the toaster's list; returns the way to stop, which gives the list its voice back. */
export function speakInModal(toaster: HTMLElement): () => void {
  /** The live regions of the list, with the politeness they had. */
  const muted = new Map<Element, string>();
  /** The words each toast has said, so a toast that stands is not read again. */
  const said = new WeakMap<Element, string>();
  let modal = pageModal();
  let recent: Words[] = [];
  let queue: Words[] = [];
  let spokenAt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function sync() {
    const before = modal;
    modal = pageModal();
    const moved = modal !== before;
    if (modal) mute();
    else unmute();
    const at = Date.now();
    const fresh: Words[] = [];
    for (const toast of toaster.querySelectorAll(TOAST)) {
      const text = wordsOf(toast);
      const urgent = (muted.get(toast) ?? toast.getAttribute("aria-live")) === "assertive";
      if (text && said.get(toast) !== text) fresh.push({ text, urgent, at });
      said.set(toast, text);
    }
    recent = recent.filter((words) => at - words.at < HEARD_MS);
    if (moved) queue = [...recent, ...fresh];
    else if (modal) queue.push(...fresh);
    recent.push(...fresh);
    speak();
  }

  /**
   * One announcement at a time: the announcer holds one message until its
   * region is ready, and the next would replace it unheard. Toasts of one
   * moment are one message, the urgent ones first.
   */
  function speak() {
    if (queue.length === 0) return;
    const wait = spokenAt + FRESH_DELAY_MS - Date.now();
    clearTimeout(timer);
    if (wait > 0) {
      timer = setTimeout(speak, wait);
      return;
    }
    const words = queue.sort((a, b) => Number(b.urgent) - Number(a.urgent));
    queue = [];
    spokenAt = Date.now();
    announce(words.map(({ text }) => text).join(". "), {
      from: modal ?? document.body,
      politeness: words[0]!.urgent ? "assertive" : "polite",
    });
  }

  /** Every time, not once: svelte-sonner writes a toast's politeness anew when its tone changes. */
  function mute() {
    for (const region of toaster.querySelectorAll("[aria-live]")) {
      const politeness = region.getAttribute("aria-live")!;
      if (politeness === "off") continue;
      muted.set(region, politeness);
      region.setAttribute("aria-live", "off");
    }
  }
  function unmute() {
    for (const [region, politeness] of muted) region.setAttribute("aria-live", politeness);
    muted.clear();
  }

  sync();
  const list = typeof MutationObserver === "undefined" ? null : new MutationObserver(sync);
  list?.observe(toaster, { childList: true, characterData: true, subtree: true, attributeFilter: ["aria-live"] });
  const stop = watchModals(sync);
  return () => {
    stop();
    list?.disconnect();
    clearTimeout(timer);
    unmute();
  };
}
