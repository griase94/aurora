/** The rest of the key press that closed a surface: `key-run.ts`. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { returnFocus } from "./focus.js";
import { trackKeys } from "./key-run.js";

let trigger: HTMLButtonElement;
let field: HTMLInputElement;
const pressed = vi.fn();

/** What a browser does with Enter on a button: a click, unless the key was refused. */
function press(on: HTMLElement, key: string, init: KeyboardEventInit = {}): boolean {
  const went = on.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
  );
  if (went) on.click();
  return went;
}

beforeEach(() => {
  vi.useFakeTimers();
  trackKeys();
  document.body.innerHTML = `<button>New customer</button><input />`;
  trigger = document.querySelector("button")!;
  field = document.querySelector("input")!;
  trigger.addEventListener("click", pressed);
});
afterEach(() => {
  // Past every run, so no test hears the key of the one before it.
  vi.advanceTimersByTime(5000);
  vi.useRealTimers();
  pressed.mockReset();
  document.body.innerHTML = "";
});

describe("the key press that closed a surface", () => {
  it("does not press what gets the focus back when it comes twice", () => {
    press(field, "Enter");
    vi.advanceTimersByTime(150);
    returnFocus(trigger);
    vi.advanceTimersByTime(60);
    expect(press(trigger, "Enter")).toBe(false);
    expect(pressed).not.toHaveBeenCalled();
  });

  it("does not while the key is held, however long", () => {
    press(field, "Enter");
    returnFocus(trigger);
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(400);
      press(trigger, "Enter", { repeat: true });
    }
    vi.advanceTimersByTime(900);
    press(trigger, "Enter", { repeat: true });
    expect(pressed).not.toHaveBeenCalled();
  });

  it("refuses the way up of a Space it refused, and no other", () => {
    press(field, " ");
    returnFocus(trigger);
    press(trigger, " ");
    const up = () =>
      trigger.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true }));
    expect(up()).toBe(false);
    expect(up()).toBe(true);
  });

  it("is over after a pause", () => {
    press(field, "Enter");
    returnFocus(trigger);
    vi.advanceTimersByTime(501);
    expect(press(trigger, "Enter")).toBe(true);
    expect(press(trigger, "Enter")).toBe(true);
    expect(pressed).toHaveBeenCalledTimes(2);
  });

  it("leaves another key alone: Escape closes, Enter opens again at once", () => {
    press(field, "Escape");
    returnFocus(trigger);
    vi.advanceTimersByTime(20);
    expect(press(trigger, "Enter")).toBe(true);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it("leaves every other control alone", () => {
    press(field, "Enter");
    returnFocus(trigger);
    expect(press(field, "Enter")).toBe(true);
  });
});
