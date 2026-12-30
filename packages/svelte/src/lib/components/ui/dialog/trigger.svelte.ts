/**
 * What Dialog.Trigger and Sheet.Trigger share: they name themselves to the
 * Root, and the one that is pressed says so, because focus goes back to it.
 * Internal.
 */
import { isMenuRow, pressRow, refuseRow } from "../overlay/menu-row.js";
import { getDialogContext } from "./context.js";

type Handler<E extends Event> = ((e: E & { currentTarget: EventTarget & HTMLButtonElement }) => unknown) | null | undefined;

/** Call during component initialisation; returns the two handlers of the button. */
export function dialogTrigger(
  ref: () => HTMLElement | null,
  own: () => { onclick: Handler<MouseEvent>; onkeydown: Handler<KeyboardEvent> },
) {
  const ctx = getDialogContext();
  $effect(() => {
    // Read once: by the time of the teardown the ref is empty already.
    const el = ref();
    // A menu's row comes and goes; it counts once it is pressed.
    if (!ctx || !el || isMenuRow(el)) return;
    ctx.trigger = el;
    return () => {
      if (ctx.trigger === el) ctx.trigger = null;
    };
  });
  // It stays where the app refuses to open: `open` may be granted later, after an answer.
  const press = () => {
    if (ctx) ctx.opener = ref();
  };
  return {
    onclick(e: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
      if (refuseRow(e)) return;
      own().onclick?.(e);
      if (!e.defaultPrevented) press();
    },
    onkeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
      own().onkeydown?.(e);
      if (pressRow(e) || e.defaultPrevented) return;
      // bits-ui opens on the key itself, there is no click.
      if (e.key === "Enter" || e.key === " ") press();
    },
  };
}
