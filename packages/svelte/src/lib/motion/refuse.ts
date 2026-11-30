import "./refuse.css";

/**
 * refuse — the playful "no" of a smart field, as an action.
 *
 * Put it on the part that gestures (an affix like `AUS-` or `€`, or the
 * popped glyph) and pass a counter. Every increase tints the host with
 * `--refuse-tint` (default `--smart-accent`, the brand's primary text) for
 * `--dur-refuse` (650 ms, the AusIdField pulse); when `shake` is true it also
 * gives a 2 px micro-shake (280 ms). It never animates a whole field: a
 * whole-field shake is the iOS "wrong password", punitive. Ours is a raised
 * eyebrow.
 *
 *   <span class="affix" use:refuse={{ play: refusals, shake: repeated }}>€</span>
 *
 * REPLAY CONTRACT (shared with `use:bloom` / `use:flash`): a counter. Every
 * increase replays; 0 is quiet; a mount above 0 plays once.
 *
 * REDUCED MOTION: the tint stays (colour is not motion), the shake goes
 * (refuse.css).
 *
 * Escalation (D1a C, "shake on a repeat") is decided by `createRefusalMemory`:
 * the same position refused again within 2 s is a repeat.
 */
export interface RefuseOptions {
  play: number;
  shake?: boolean;
  /**
   * Keep the tint on (no removal timer): a frozen still shows the moment it
   * names („The lead tints"), never the frame after it.
   */
  hold?: boolean;
}

export const REFUSE_TINT_MS = 650;
export const REFUSE_SHAKE_MS = 280;

export function refuse(node: HTMLElement, arg: number | RefuseOptions = 0) {
  let last = 0;
  let tintTimer: ReturnType<typeof setTimeout> | undefined;
  let shakeTimer: ReturnType<typeof setTimeout> | undefined;

  function run(a: number | RefuseOptions) {
    const { play, shake, hold } =
      typeof a === "number" ? { play: a, shake: false, hold: false } : a;
    if (!(play > 0)) {
      node.removeAttribute("data-refusing");
      node.removeAttribute("data-refuse-shake");
      last = 0;
      return;
    }
    if (play === last) {
      // A still that freezes after the gesture started keeps its tint.
      if (hold) {
        clearTimeout(tintTimer);
        node.setAttribute("data-refusing", "");
      }
      return;
    }
    last = play;
    node.classList.add("refuse-host");
    node.setAttribute("data-refusing", "");
    clearTimeout(tintTimer);
    if (!hold)
      tintTimer = setTimeout(
        () => node.removeAttribute("data-refusing"),
        REFUSE_TINT_MS,
      );
    if (shake) {
      node.removeAttribute("data-refuse-shake");
      // Flush so a shake that is still running restarts from its first frame.
      void node.offsetWidth;
      node.setAttribute("data-refuse-shake", "");
      clearTimeout(shakeTimer);
      shakeTimer = setTimeout(
        () => node.removeAttribute("data-refuse-shake"),
        REFUSE_SHAKE_MS,
      );
    }
  }

  run(arg);
  return {
    update(next: number | RefuseOptions = 0) {
      run(next);
    },
    destroy() {
      clearTimeout(tintTimer);
      clearTimeout(shakeTimer);
      node.classList.remove("refuse-host");
    },
  };
}

/** Per-field memory of the last refusal, for escalation. */
export interface RefusalMemory {
  /** Record a refusal at `at` (a position) at `now`; `repeat` = same place within the window. */
  note(at: number, now: number): { repeat: boolean };
  reset(): void;
}

export function createRefusalMemory(windowMs = 2000): RefusalMemory {
  let lastAt = -1;
  let lastTime = -Infinity;
  return {
    note(at, now) {
      const repeat = at === lastAt && now - lastTime <= windowMs;
      lastAt = at;
      lastTime = now;
      return { repeat };
    },
    reset() {
      lastAt = -1;
      lastTime = -Infinity;
    },
  };
}
