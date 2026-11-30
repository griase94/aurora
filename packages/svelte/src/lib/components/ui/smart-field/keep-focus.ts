/**
 * keepFocus — for every button that belongs to a smart field and acts on its
 * value (an in-field `＋` key, a keyboard switch, a completion chip, a starter,
 * a correction chip): a pointer press never takes focus from the input, so
 * the phone keyboard stays open and the press is not a leave. Keyboard users still reach line chips with Tab (they stay in the tab
 * order); a keyboard-only in-field key can take `tabindex="-1"` when typing
 * has the same effect.
 *
 *   <button type="button" use:keepFocus onclick={plus}>＋</button>
 *
 * Touch and pen: a prevented `pointerdown` keeps the focus, but WebKit then
 * synthesises NO click, so the button would be dead on an iPhone. For a
 * non-mouse pointer the action therefore runs on `pointerup` over the button
 * (`node.click()`, so the consumer's `onclick` stays the one handler), and a
 * click the browser synthesises anyway (Chromium) is swallowed — wherever it
 * lands: the action often replaces the button (a taken chip becomes the undo
 * chip at the same spot), and that late click must not press the new one.
 * Mouse and keyboard keep the native click.
 */

// One late click to swallow, document-wide: when and where the tap acted.
let ghost: { at: number; x: number; y: number } | null = null;
const guarded = new WeakSet<Document>();
function swallowGhostClick(e: MouseEvent) {
  const g = ghost;
  if (!g || !e.isTrusted) return;
  if (performance.now() - g.at > 700) {
    ghost = null;
    return;
  }
  if (Math.abs(e.clientX - g.x) > 30 || Math.abs(e.clientY - g.y) > 30) return;
  ghost = null;
  e.preventDefault();
  e.stopImmediatePropagation();
}

export function keepFocus(node: HTMLElement) {
  let touchId: number | null = null;
  const doc = node.ownerDocument;
  if (!guarded.has(doc)) {
    guarded.add(doc);
    doc.addEventListener("click", swallowGhostClick, true);
  }

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    touchId = e.pointerType && e.pointerType !== "mouse" ? e.pointerId : null;
  };
  // Old WebKit focuses on mousedown even after a prevented pointerdown.
  const mouseDown = (e: MouseEvent) => {
    if (e.button === 0) e.preventDefault();
  };
  const up = (e: PointerEvent) => {
    if (touchId === null || e.pointerId !== touchId) return;
    touchId = null;
    // A finger that slid off the button (beyond its 8 px hit area) cancels.
    const r = node.getBoundingClientRect();
    const over =
      e.clientX >= r.left - 8 &&
      e.clientX <= r.right + 8 &&
      e.clientY >= r.top - 8 &&
      e.clientY <= r.bottom + 8;
    if (!over || (node as HTMLButtonElement).disabled) return;
    e.preventDefault();
    ghost = { at: performance.now(), x: e.clientX, y: e.clientY };
    // The click is ours (a touch take), not a keyboard activation: a consumer
    // that gives focus back for keyboard activations (detail 0) can tell.
    node.setAttribute("data-kf-touch", "");
    try {
      node.click();
    } finally {
      node.removeAttribute("data-kf-touch");
    }
  };
  const cancel = () => {
    touchId = null;
  };
  node.addEventListener("pointerdown", down);
  node.addEventListener("mousedown", mouseDown);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", cancel);
  return {
    destroy() {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("mousedown", mouseDown);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", cancel);
    },
  };
}
