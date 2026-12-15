/**
 * announce — shared live regions for the whole document.
 *
 * Screen readers want few, stable live regions OUTSIDE the controls that
 * trigger them: a live span inside a button becomes part of the button's
 * accessible name ("Kopieren Kopiert"), and a region that changes inside a
 * focused element is announced unreliably across readers. This module owns
 * visually hidden live regions, and every caller speaks through them.
 *
 *   announce("Kopiert");
 *   announce("Wirklich stornieren?", { from: buttonEl });
 *   announce("Verbindung verloren", { politeness: "assertive" });
 *
 * Two regions per place, one per politeness: `polite` (the default) waits
 * until the reader is idle; `assertive` interrupts it, for a failure the user
 * must hear now and nothing else. Both carry `data-aurora-live-region` with
 * their politeness as its value, so a test or an app can find them.
 *
 * Where the message is spoken is decided at call time:
 *  - Inside an open modal (`[aria-modal="true"]`, or a `<dialog>` opened with
 *    showModal()), it goes to a region INSIDE that modal. VoiceOver and other
 *    readers ignore everything outside an aria-modal dialog, live regions
 *    included, so a body-level region would be silent exactly there (a bits-ui
 *    Sheet on a phone sets aria-modal).
 *  - Otherwise it goes to the one region at the end of <body>.
 * The modal is found from `from` when the caller passes its own node, else from
 * `document.activeElement`. Pass `from` whenever the caller has a node: Safari
 * does not focus a button on click, so activeElement can be <body> there.
 *
 * Readers often skip the FIRST change of a region that was only just inserted.
 * `ensureAnnouncer()` creates the body region ahead of time; call it once at
 * app start (the kit Toaster does on mount). A region that is created on
 * demand (the body one without that call, and every modal one) waits
 * `FRESH_DELAY_MS` before its first fill instead of `SET_DELAY_MS`.
 *
 * The message is cleared after `clearAfterMs` (1500 by default), so a stale
 * text is never re-read by a virtual cursor, and repeating the same message
 * announces it again (the region is emptied first). No-op during SSR.
 */
const CLEAR_MS = 1500;
/** Long enough for a reader to notice the region was emptied. */
export const SET_DELAY_MS = 40;
/** First fill of a region that was just inserted: time for the reader to register it. */
export const FRESH_DELAY_MS = 150;

const MODAL_SELECTOR = '[aria-modal="true"], dialog[open]';

/** How urgently a message is spoken. */
export type Politeness = "polite" | "assertive";

const bodyRegions: Record<Politeness, HTMLElement | null> = {
  polite: null,
  assertive: null,
};
const modalRegions = new WeakMap<
  Element,
  Partial<Record<Politeness, HTMLElement>>
>();
/**
 * Per politeness: the region last written to (so a message in another region
 * of the same politeness clears it) and its pending fill and clear. The two
 * politenesses never share a timer: a polite message must not cancel or wipe
 * an assertive one. An assertive message does preempt a polite one.
 */
const state: Record<
  Politeness,
  {
    current: HTMLElement | null;
    setTimer?: ReturnType<typeof setTimeout>;
    clearTimer?: ReturnType<typeof setTimeout>;
  }
> = { polite: { current: null }, assertive: { current: null } };

/** Cancel a politeness's pending fill and clear, and empty its region. */
function silence(politeness: Politeness): void {
  const s = state[politeness];
  clearTimeout(s.setTimer);
  clearTimeout(s.clearTimer);
  if (s.current) s.current.textContent = "";
}

function createRegion(politeness: Politeness): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("aria-live", politeness);
  el.setAttribute("data-aurora-live-region", politeness);
  el.setAttribute("aria-atomic", "true");
  el.setAttribute("data-slot", "announcer");
  // sr-only, inline so it works without any stylesheet
  Object.assign(el.style, {
    position: "absolute",
    width: "1px",
    height: "1px",
    margin: "-1px",
    padding: "0",
    border: "0",
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  });
  return el;
}

/** An open modal? A `<dialog open>` counts only when shown with showModal(). */
function isModal(el: Element): boolean {
  if (el.getAttribute("aria-modal") === "true") return true;
  try {
    return el.matches(":modal");
  } catch {
    return false; // an engine without :modal treats the dialog as non-modal
  }
}

function modalHost(from: Element | null | undefined): Element | null {
  let node = from?.closest(MODAL_SELECTOR) ?? null;
  while (node) {
    if (isModal(node)) return node;
    node = node.parentElement?.closest(MODAL_SELECTOR) ?? null;
  }
  return null;
}

/** The region for this origin, and whether it was created just now. */
function regionFor(
  from: Element | null | undefined,
  politeness: Politeness,
): [HTMLElement, boolean] {
  const host = modalHost(from);
  if (host) {
    const regions = modalRegions.get(host) ?? {};
    const existing = regions[politeness];
    if (existing?.isConnected && host.contains(existing))
      return [existing, false];
    const el = createRegion(politeness);
    el.setAttribute("data-announcer-host", "modal");
    host.append(el);
    modalRegions.set(host, { ...regions, [politeness]: el });
    return [el, true];
  }
  const existing = bodyRegions[politeness];
  if (existing?.isConnected) return [existing, false];
  ensureAnnouncer(politeness);
  return [bodyRegions[politeness]!, true];
}

/**
 * Create a body region now, so the first announcement of a session is not
 * lost to a reader that skips a just-inserted region: the polite one by
 * default, the assertive one when an app expects to need it. Idempotent;
 * SSR-safe.
 */
export function ensureAnnouncer(politeness: Politeness = "polite"): void {
  if (typeof document === "undefined") return;
  if (bodyRegions[politeness]?.isConnected) return;
  const el = createRegion(politeness);
  bodyRegions[politeness] = el;
  document.body.append(el);
}

export function announce(
  message: string,
  {
    clearAfterMs = CLEAR_MS,
    from,
    lang,
    politeness = "polite",
  }: {
    clearAfterMs?: number;
    /**
     * `polite` (default) waits for the reader to be idle; `assertive`
     * interrupts it. Assertive is for an error the user must hear at once.
     */
    politeness?: Politeness;
    /** The caller's own node; the message follows it into an open modal. */
    from?: Element | null;
    /**
     * The message's language when it may differ from the page's (a field's
     * English pack on a German page): the reader switches voice for it
     * (WCAG 3.1.2). Absent: the region speaks in the page's language.
     */
    lang?: string;
  } = {},
): void {
  if (typeof document === "undefined" || !message) return;
  const [el, fresh] = regionFor(from ?? document.activeElement, politeness);
  if (politeness === "assertive") silence("polite");
  silence(politeness);
  const s = state[politeness];
  s.current = el;
  el.textContent = "";
  s.setTimer = setTimeout(
    () => {
      if (lang) el.setAttribute("lang", lang);
      else el.removeAttribute("lang");
      el.textContent = message;
      s.clearTimer = setTimeout(() => (el.textContent = ""), clearAfterMs);
    },
    fresh ? FRESH_DELAY_MS : SET_DELAY_MS,
  );
}

/** Remove the shared regions (tests, hot reload). */
export function resetAnnouncer(): void {
  for (const p of ["polite", "assertive"] as const) {
    clearTimeout(state[p].setTimer);
    clearTimeout(state[p].clearTimer);
    state[p].current = null;
    bodyRegions[p]?.remove();
    bodyRegions[p] = null;
  }
  if (typeof document === "undefined") return;
  for (const el of document.querySelectorAll('[data-announcer-host="modal"]'))
    el.remove();
}
