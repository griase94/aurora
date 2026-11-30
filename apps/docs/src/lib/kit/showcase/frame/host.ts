// What a frame does for the page that holds it: say it booted, hand back an
// Esc nothing in it used, keep a quiet frame a picture, tell the page when a
// live overlay closed, and forward the page's hotkeys. The frame has no shell
// and runs no hotkey itself.
import { ui } from "../route.svelte";
import { framePageKey } from "./hotkeys";
import { onFromParent, sendToParent } from "./channel";

const LAYER =
  '[data-state="open"]:is([role=dialog], [role=alertdialog], [role=menu], [data-slot=sheet-content], [data-slot=popover-content])';
const LAYER_ANY =
  "[role=dialog], [role=alertdialog], [role=menu], [data-slot=sheet-content], [data-slot=popover-content]";
const FIRST_CONTROL =
  "input:not([disabled]), button:not([disabled]), a[href], select, textarea, [tabindex]:not([tabindex='-1'])";

export function startFrameHost(): () => void {
  sendToParent({ type: "sc:ready" });
  // A key pressed inside a frame never reaches the page around it. An Esc that
  // nothing in the frame used (no open dialog of its own) is handed up, so the
  // quick look around a frame closes like any other sheet. An Esc an open
  // overlay used is the frame's; one it did not close anything with (a confirm
  // that ignores Esc) is handed up too, so the page is never more than two
  // presses away.
  const layers = () => document.querySelectorAll(LAYER).length;
  // The layers open when the Esc began (capture), per event: the bubbling
  // listener below decides after every handler of the frame has run, so no
  // timer stands in for "the overlay has had its turn".
  const openAtEsc = new WeakMap<Event, number>();
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      openAtEsc.set(e, layers());
      return;
    }
    // A page hotkey is the page's: forwarded, never run here (a frame that ran
    // N flipped its own theme and persisted it as the whole Atlas's).
    if (framePageKey(e, ui.singleKeys)) {
      e.preventDefault();
      sendToParent({
        type: "sc:key",
        key: e.key,
        code: e.code,
        meta: e.metaKey,
        ctrl: e.ctrlKey,
      });
    }
  };
  // A quiet frame is a picture until the page says "live": a dialog that
  // focuses itself on mount gets that focus taken back and the page is told,
  // so it can keep focus where the reader was.
  let live = false;
  const quiet = () => ui.query["quiet"] === "1";
  // While quiet the whole document is inert: a dialog that focuses itself on
  // mount cannot, so the page around never sees focus jump into the frame.
  // The guard below stays for a document that turns quiet late.
  const still = () => (document.body.inert = quiet() && !live);
  still();
  const steal = (e: FocusEvent) => {
    still();
    if (live || !quiet()) return;
    (e.target as HTMLElement | null)?.blur?.();
    sendToParent({ type: "sc:steal" });
  };
  // While live, the overlay closing hands the reader back: the page leaves the
  // frame, puts focus on "Try it here" and remounts the picture open.
  let closedWatch: MutationObserver | null = null;
  const watchClose = () => {
    closedWatch?.disconnect();
    if (layers() === 0) return;
    closedWatch = new MutationObserver(() => {
      if (!live || layers() > 0) return;
      closedWatch?.disconnect();
      closedWatch = null;
      sendToParent({ type: "sc:closed" });
    });
    closedWatch.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
  };
  const offParent = onFromParent((msg) => {
    if (msg.type === "sc:still") {
      live = false;
      closedWatch?.disconnect();
      closedWatch = null;
      still();
      // A dialog that took focus while the frame was still live (the picture
      // remounting open after Esc) is handed back like any other.
      const held = document.activeElement as HTMLElement | null;
      if (document.hasFocus() && held && held !== document.body) {
        held.blur();
        sendToParent({ type: "sc:steal" });
      }
    } else if (msg.type === "sc:live") {
      live = true;
      still();
      watchClose();
      const layer = document.querySelector<HTMLElement>(LAYER_ANY);
      const first = (layer ?? document.body).querySelector<HTMLElement>(
        FIRST_CONTROL,
      );
      (first ?? layer)?.focus();
    }
  });
  // Bubbling, last: the frame's own handlers (an overlay's Esc) have run. An
  // Esc nobody used is handed up now; one an overlay used is the frame's,
  // unless the overlay is still open once the frame has rendered (a confirm
  // that ignores Esc), then it is handed up too.
  const onEscape = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    const before = openAtEsc.get(e) ?? 0;
    if (!e.defaultPrevented) return sendToParent({ type: "sc:escape" });
    if (before === 0) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (layers() >= before) sendToParent({ type: "sc:escape" });
      }),
    );
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keydown", onEscape);
  window.addEventListener("focusin", steal, true);
  return () => {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("keydown", onEscape);
    window.removeEventListener("focusin", steal, true);
    offParent();
    closedWatch?.disconnect();
  };
}
