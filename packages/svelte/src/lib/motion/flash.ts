import "./flash.css";

/**
 * flash — a one-time tint that says "this just changed", as an action.
 *
 * Put it on the row, cell, list item or card whose value changed and pass a
 * counter. Every increase injects one aria-hidden sweep (`data-slot=
 * "flash-sweep"`) that washes over the host and fades over `--dur-flash`
 * (900ms), then removes itself. 0 is quiet, so a page load never flashes.
 *
 *   <tr use:flash={paidBumps}>…</tr>
 *   <li use:flash={{ play: edits, tone: "attention" }}>…</li>
 *
 * REPLAY CONTRACT (shared with `use:bloom={count}`): a counter. Every
 * increase replays; 0 is quiet; a mount above 0 plays once.
 *
 * Because it is an action, it works on any element: `<tr>`, `<li>`, `<td>`,
 * where a wrapping `<div>` would be invalid. `<Flash>` is sugar over it for
 * block content. The host becomes `position: relative` at zero specificity
 * (class `flash-host`). A `<tr>` as the anchor works in current Chromium,
 * Firefox and Safari; where an older engine does not position rows, put the
 * action on the row's cells instead.
 *
 * The changed VALUE is the real channel; the sweep only points at it, so it
 * announces nothing. It is an opacity fade, so it also plays under reduced
 * motion, shorter (`--dur-flash-reduced`, 600ms).
 */
export const FLASH_TONES = ["success", "attention"] as const;
export type FlashTone = (typeof FLASH_TONES)[number];

export interface FlashOptions {
  /** A counter: every increase plays once more. 0 never flashes. */
  play: number;
  /** success (default, `--flash-success`) or attention (`--flash-attention`). */
  tone?: FlashTone;
}

export const FLASH_HOST_CLASS = "flash-host";

function norm(arg: number | FlashOptions | undefined): Required<FlashOptions> {
  if (typeof arg === "number" || arg === undefined) {
    return { play: arg ?? 0, tone: "success" };
  }
  return { play: arg.play ?? 0, tone: arg.tone ?? "success" };
}

export function flash(node: HTMLElement, arg?: number | FlashOptions) {
  let last = 0;
  let sweep: HTMLElement | null = null;
  node.classList.add(FLASH_HOST_CLASS);

  function clear() {
    sweep?.remove();
    sweep = null;
  }

  function run(next: Required<FlashOptions>) {
    if (!(next.play > 0)) {
      clear();
      node.removeAttribute("data-flash");
    } else if (next.play !== last) {
      // A fresh element restarts the animation from its first frame.
      clear();
      const s = document.createElement("span");
      s.setAttribute("data-slot", "flash-sweep");
      s.setAttribute("aria-hidden", "true");
      s.dataset["tone"] = next.tone;
      s.addEventListener("animationend", () => {
        if (sweep === s) clear();
      });
      node.appendChild(s);
      sweep = s;
      node.setAttribute("data-flash", String(next.play));
    } else if (sweep) {
      sweep.dataset["tone"] = next.tone;
    }
    last = next.play > 0 ? next.play : 0;
  }

  run(norm(arg));
  return {
    update(nextArg?: number | FlashOptions) {
      run(norm(nextArg));
    },
    destroy() {
      clear();
      node.classList.remove(FLASH_HOST_CLASS);
      node.removeAttribute("data-flash");
    },
  };
}
