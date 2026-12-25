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

  it("does not hear the rest of the press that closed", () => {
    // The field closes on `keydown`: focus is home before the `keypress`.
    field.addEventListener("keydown", () => void returnFocus(trigger), { once: true });
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    const on = (type: string) =>
      trigger.dispatchEvent(new KeyboardEvent(type, { key: "Enter", bubbles: true, cancelable: true }));
    expect(on("keypress")).toBe(false);
    expect(on("keyup")).toBe(false);
    expect(on("keypress")).toBe(true);
  });

  it("forgets a key whose way up went to another window", () => {
    press(field, " ");
    returnFocus(trigger);
    press(trigger, " ");
    vi.advanceTimersByTime(2000);
    expect(press(trigger, " ")).toBe(true);
    expect(
      trigger.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true })),
    ).toBe(true);
  });

  it("lets a row of quick presses through once the pause since the close is over", () => {
    press(field, "Enter");
    returnFocus(trigger);
    vi.advanceTimersByTime(400);
    expect(press(trigger, "Enter")).toBe(false);
    vi.advanceTimersByTime(400);
    expect(press(trigger, "Enter")).toBe(true);
  });

  it("takes nothing a person types: a space, a new line", () => {
    const area = document.body.appendChild(document.createElement("textarea"));
    for (const [on, key] of [
      [area, "Enter"],
      [area, " "],
      [field, " "],
    ] as const) {
      press(trigger, key);
      returnFocus(on);
      expect(press(on, key), `${on.tagName} ${key}`).toBe(true);
      vi.advanceTimersByTime(1000);
    }
    // An Enter in a one-line field sends its form.
    press(trigger, "Enter");
    returnFocus(field);
    expect(press(field, "Enter")).toBe(false);
  });

  it("counts from the close: a save of two seconds, then Enter once more", () => {
    press(field, "Enter");
    vi.advanceTimersByTime(2000);
    returnFocus(trigger);
    vi.advanceTimersByTime(100);
    expect(press(trigger, "Enter")).toBe(false);
  });

  it("leaves the first Enter alone after a pointer has closed", () => {
    press(field, "Enter");
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    returnFocus(trigger);
    expect(press(trigger, "Enter")).toBe(true);
  });

  it("leaves the first Enter alone after a pointer has pressed since the close", () => {
    press(field, "Enter");
    returnFocus(trigger);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    vi.advanceTimersByTime(200);
    expect(press(trigger, "Enter")).toBe(true);
  });

  it("does not blame a key of long ago when a timer closes", () => {
    press(field, "Enter");
    vi.advanceTimersByTime(30_000);
    returnFocus(trigger);
    expect(press(trigger, "Enter")).toBe(true);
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
