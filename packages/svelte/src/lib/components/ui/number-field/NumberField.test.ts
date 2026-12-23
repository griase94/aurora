import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { posted } from "../../../test-support/posted.test.helpers.js";
import Host from "./NumberField.test.svelte";
import { CLICK_AFTER_MS, HOLD_DELAY_MS, HOLD_REPEAT_MS } from "./timing.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(props: Record<string, unknown> = {}) {
  const onValueChange = vi.fn();
  const onCommit = vi.fn();
  const view = render(Host, { onValueChange, onCommit, ...props });
  const input = view.getByRole("spinbutton") as HTMLInputElement;
  const form = view.getByTestId("form") as HTMLFormElement;
  const frame = view.container.querySelector('[data-slot="number-field"]') as HTMLElement;
  return {
    onValueChange,
    onCommit,
    input,
    form,
    frame,
    set: (next: Record<string, unknown>) => view.rerender(next),
    value: () => JSON.parse(view.getByTestId("value").textContent ?? "null") as number | null,
    type: async (text: string) => {
      input.focus();
      await tick(); // `fireEvent` sets the text before it waits; no key comes in the same task as focus
      await fireEvent.input(input, { target: { value: text } });
    },
    leave: () => fireEvent.blur(input),
    key: (key: string, more: object = {}) => fireEvent.keyDown(input, { key, ...more }),
    up: () => frame.querySelector('[data-slot="number-field-increase"]') as HTMLButtonElement,
    down: () => frame.querySelector('[data-slot="number-field-decrease"]') as HTMLButtonElement,
  };
}

describe("when the value changes", () => {
  it("is on leaving the field, never while typing", async () => {
    const f = setup();
    await f.type("1,");
    expect(f.value()).toBeNull();
    await f.type("1234,5");
    expect(f.value()).toBeNull();
    expect(f.onValueChange).not.toHaveBeenCalled();
    await f.leave();
    expect(f.value()).toBe(1234.5);
    expect(f.input.value).toBe("1.234,5");
    expect(f.onValueChange).toHaveBeenCalledExactlyOnceWith(1234.5);
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(1234.5);
  });

  it("is on Enter, and leaving afterwards does not commit again", async () => {
    const f = setup();
    await f.type("3");
    await f.key("Enter");
    await f.leave();
    expect(f.value()).toBe(3);
    expect(f.onCommit).toHaveBeenCalledTimes(1);
  });

  it("says nothing when the same number is typed again", async () => {
    const f = setup({ start: 3 });
    await f.type("3,0");
    await f.leave();
    expect(f.input.value).toBe("3");
    expect(f.onValueChange).not.toHaveBeenCalled();
    expect(f.onCommit).not.toHaveBeenCalled();
  });

  it("is empty for a lone sign and for no text", async () => {
    const f = setup({ start: 3 });
    await f.type("-");
    await f.leave();
    expect(f.value()).toBeNull();
    expect(f.input.value).toBe("");
  });

  it("shows the old number when the caller refuses the new one", async () => {
    const f = setup({ start: 3, accept: (next: number | null, before: number | null) => ((next ?? 0) > 5 ? before : next) });
    await f.type("8");
    await f.leave();
    expect(f.value()).toBe(3);
    expect(f.input.value).toBe("3");
    expect(f.onValueChange).not.toHaveBeenCalled();
    expect(f.onCommit).not.toHaveBeenCalled();
  });
});

describe("a number the field does not take", () => {
  it("becomes the nearest one, with the reason", async () => {
    const f = setup({ min: 0, max: 24, step: 0.25, unit: "h" });
    const reason = vi.fn();
    f.form.addEventListener("fieldrefuse", (e) => reason((e as CustomEvent<{ reason: string }>).detail.reason));
    await f.type("30");
    await f.leave();
    expect(f.value()).toBe(24);
    expect(reason).toHaveBeenLastCalledWith("Set to 24\u00A0h, the nearest value allowed.");
    await f.type("1,3");
    await f.leave();
    expect(f.value()).toBe(1.25);
    expect(reason).toHaveBeenCalledTimes(2);
  });

  it("keeps any fraction when no step is set", async () => {
    const f = setup({ min: 0 });
    await f.type("1,5");
    await f.leave();
    expect(f.value()).toBe(1.5);
  });

  it("stays and marks the field with commitBehavior validate", async () => {
    const f = setup({ max: 24, commitBehavior: "validate" });
    await f.type("30");
    await f.leave();
    expect(f.value()).toBe(30);
    expect(f.input.getAttribute("aria-invalid")).toBe("true");
    expect(f.input.validationMessage).toBe("At most 24.");
    await f.type("12");
    await f.leave();
    expect(f.input.hasAttribute("aria-invalid")).toBe(false);
    expect(f.input.validationMessage).toBe("");
  });

  it("keeps every digit with validate", async () => {
    const f = setup({ step: 1, commitBehavior: "validate" });
    await f.type("1,5");
    await f.leave();
    expect(f.value()).toBe(1.5);
    expect(f.input.value).toBe("1,5");
    expect(f.input.validationMessage).toBe("In steps of 1.");
  });

  it("never wipes the last number for digits that are none", async () => {
    const f = setup({ start: 7 });
    const reason = vi.fn();
    f.form.addEventListener("fieldrefuse", (e) => reason((e as CustomEvent<{ reason: string }>).detail.reason));
    await f.type("3-4");
    await f.leave();
    expect(f.value()).toBe(7);
    expect(f.input.value).toBe("7");
    expect(reason).toHaveBeenCalledExactlyOnceWith("Only numbers fit here.");
    expect(f.onCommit).not.toHaveBeenCalled();
  });

  it("shows a value from outside as it is, off the step too", () => {
    expect(setup({ start: 7.5, step: 1 }).input.value).toBe("7,5");
  });
});

describe("editing a long number", () => {
  // One digit more or less must not leave a group mark in the wrong place.
  it.each([
    ["de-DE", 1234, "1.234"],
    ["en-US", 1234, "1,234"],
    ["fr-FR", 1234, "1\u202F234"],
    ["de-DE", 1234567, "1.234.567"],
    ["en-US", 1234567, "1,234,567"],
  ])("%s %d stands without groups while it is edited", async (locale, start, text) => {
    const f = setup({ locale, start });
    expect(f.input.value).toBe(text);
    f.input.focus();
    await tick();
    expect(f.input.value).toBe(String(start));
    await f.type(`${f.input.value}8`);
    await f.leave();
    expect(f.value()).toBe(start * 10 + 8);
    await f.type(String(start).slice(0, -1));
    await f.leave();
    expect(f.value()).toBe(Math.floor(start / 10));
  });

  it("keeps the caret on its digit", async () => {
    const f = setup({ start: 1234567.5 });
    f.input.setSelectionRange(5, 5); // 1.234|.567,5
    f.input.focus();
    await tick();
    expect(f.input.value).toBe("1234567,5");
    expect(f.input.selectionStart).toBe(4);
    f.input.blur();
  });
});

describe("text that is no number", () => {
  it("steps from the last number", async () => {
    const f = setup({ start: 7 });
    await f.type("3-4");
    await f.key("ArrowUp");
    expect(f.value()).toBe(8);
  });

  it("holds the first Enter, so no form posts the last number unseen", async () => {
    const f = setup({ start: 7 });
    await f.type("3-4");
    expect(await f.key("Enter")).toBe(false); // prevented
    expect(f.input.value).toBe("7");
    expect(f.input.validationMessage).toBe("Only numbers fit here.");
    expect(await f.key("Enter")).toBe(true);
    await tick();
    expect(f.input.validationMessage).toBe("");
  });

  it("never says a number was set that the caller refused", async () => {
    const f = setup({ start: 3, max: 24, accept: (_next: number | null, before: number | null) => before });
    const reason = vi.fn();
    f.form.addEventListener("fieldrefuse", reason);
    await f.type("30");
    await f.leave();
    expect(f.input.value).toBe("3");
    expect(reason).not.toHaveBeenCalled();
  });
});

describe("the sign key", () => {
  it("turns a long number negative and back", async () => {
    const f = setup({ start: 1234 });
    const sign = f.frame.querySelector('[data-slot="number-field-sign"]') as HTMLButtonElement;
    await fireEvent.click(sign);
    expect(f.input.value).toBe("-1234");
    await f.type(`${f.input.value}5`);
    await f.leave();
    expect(f.value()).toBe(-12345);
    await fireEvent.click(sign);
    await f.leave();
    expect(f.value()).toBe(12345);
  });

  it("is not there where a negative number is not allowed", () => {
    expect(setup({ min: 0 }).frame.querySelector('[data-slot="number-field-sign"]')).toBeNull();
  });
});

describe("a paste", () => {
  /** What a browser does: ask, and insert the text unless the field said no. */
  const paste = async (el: HTMLInputElement, text: string) => {
    const asked = { bubbles: true, cancelable: true, inputType: "insertFromPaste", data: text };
    if (!(await fireEvent(el, new InputEvent("beforeinput", asked)))) return;
    el.setRangeText(text, el.selectionStart ?? 0, el.selectionEnd ?? 0, "end");
    await fireEvent(el, new InputEvent("input", { ...asked, cancelable: false }));
  };

  it.each([
    ["1.234,5", 1234.5],
    ["1,234.50", 1234.5],
    [" 12 ", 12],
    ["1,5 h", 1.5],
  ])("of %j goes in whole", async (text, value) => {
    const f = setup({ unit: "h" });
    f.input.focus();
    await paste(f.input, text);
    await f.leave();
    expect(f.value()).toBe(value);
  });

  it.each(["10-12", "2026-12-23", "1e5", "12 m2"])("of %j changes nothing", async (text) => {
    const f = setup({ start: 3, min: 0, unit: "h" });
    f.input.focus();
    await paste(f.input, text);
    expect(f.input.value).toBe("3");
    await f.leave();
    expect(f.value()).toBe(3);
  });

  it.each(["12.5.2026", "+49 89 123"])("of %j never becomes a number", async (text) => {
    const f = setup({ start: 3, min: 0 });
    f.input.focus();
    f.input.select();
    await paste(f.input, text);
    await f.leave();
    expect(f.value()).toBe(3);
    expect(f.input.value).toBe("3");
  });

  it("of a price into whole numbers is rounded with the reason, not joined", async () => {
    const f = setup({ min: 0, step: 1 });
    f.input.focus();
    await paste(f.input, "12,50");
    await f.leave();
    expect(f.value()).toBe(13);
  });
});

describe("keys", () => {
  it("step by one, by ten and to the bounds", async () => {
    const f = setup({ start: 5, min: 0, max: 100 });
    await f.key("ArrowUp");
    expect(f.value()).toBe(6);
    await f.key("ArrowDown", { shiftKey: true });
    expect(f.value()).toBe(0);
    await f.key("PageUp");
    expect(f.value()).toBe(10);
    await f.key("End");
    expect(f.value()).toBe(100);
    await f.key("Home");
    expect(f.value()).toBe(0);
  });

  it("step from what is typed", async () => {
    const f = setup({ start: 1 });
    await f.type("7,5");
    await f.key("ArrowUp");
    expect(f.value()).toBe(8.5);
    expect(f.input.value).toBe("8,5");
  });

  it("commit once per run of an arrow key", async () => {
    const f = setup({ start: 0 });
    const change = vi.fn();
    f.form.addEventListener("change", change);
    await f.key("ArrowUp");
    await f.key("ArrowUp");
    await f.key("ArrowUp");
    expect(f.onValueChange).toHaveBeenCalledTimes(3);
    expect(f.onCommit).not.toHaveBeenCalled();
    await fireEvent.keyUp(f.input, { key: "ArrowUp" });
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(3);
    expect(change).toHaveBeenCalledTimes(1);
  });

  it("leave a caller's handled key alone", async () => {
    const f = setup({ start: 1, onkeydown: (e: KeyboardEvent) => e.preventDefault() });
    await f.key("ArrowUp");
    expect(f.value()).toBe(1);
  });

  it("do nothing in a read-only or disabled field", async () => {
    const f = setup({ start: 1, readonly: true });
    await f.key("ArrowUp");
    expect(f.value()).toBe(1);
    expect(f.up().getAttribute("aria-disabled")).toBe("true");
  });
});

describe("buttons", () => {
  beforeEach(() => vi.useFakeTimers());

  const down = (el: HTMLElement, pointerType: string) =>
    fireEvent(el, new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType }));

  it("step at once under a mouse, and the click is not a second step", async () => {
    const f = setup({ start: 1 });
    await down(f.up(), "mouse");
    expect(f.value()).toBe(2);
    await fireEvent.pointerUp(f.up());
    await fireEvent.click(f.up());
    expect(f.value()).toBe(2);
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("step on release under a finger, and not when the finger scrolls", async () => {
    const f = setup({ start: 1 });
    await down(f.up(), "touch");
    expect(f.value()).toBe(1);
    await fireEvent.pointerCancel(f.up());
    vi.advanceTimersByTime(HOLD_DELAY_MS * 2);
    expect(f.value()).toBe(1);
    await down(f.up(), "touch");
    await fireEvent.pointerUp(f.up());
    await fireEvent.click(f.up());
    expect(f.value()).toBe(2);
    expect(f.onCommit).toHaveBeenCalledTimes(1);
  });

  it("repeat while held, stop at the bound and commit once", async () => {
    const f = setup({ start: 0, max: 5 });
    await down(f.up(), "mouse");
    vi.advanceTimersByTime(HOLD_DELAY_MS + HOLD_REPEAT_MS * 20);
    await tick();
    expect(f.value()).toBe(5);
    expect(f.onCommit).not.toHaveBeenCalled();
    await fireEvent.pointerUp(f.up());
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(5);
    expect(f.up().getAttribute("aria-disabled")).toBe("true");
    expect(f.down().hasAttribute("aria-disabled")).toBe(false);
  });

  it("take one step for a press that slides off and back", async () => {
    const f = setup({ start: 1 });
    await down(f.up(), "mouse");
    await fireEvent.pointerLeave(f.up());
    vi.advanceTimersByTime(HOLD_DELAY_MS * 2);
    await fireEvent.pointerUp(f.up());
    await fireEvent.click(f.up());
    expect(f.value()).toBe(2);
    expect(f.onCommit).toHaveBeenCalledTimes(1);
  });

  it("commit a press released elsewhere, and answer the next click", async () => {
    const f = setup({ start: 1 });
    await down(f.up(), "mouse");
    await fireEvent.pointerLeave(f.up());
    await fireEvent.pointerUp(document.body);
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(2);
    vi.advanceTimersByTime(CLICK_AFTER_MS);
    await fireEvent.click(f.up());
    expect(f.value()).toBe(3);
  });

  it("stop when the field is disabled while they are held", async () => {
    let calls = 0;
    const f = setup({ start: 0, onValueChange: () => void (++calls === 3 && f.set({ disabled: true })) });
    await down(f.up(), "mouse");
    await vi.advanceTimersByTimeAsync(HOLD_DELAY_MS + HOLD_REPEAT_MS * 20);
    expect(f.value()).toBe(3);
  });

  it("answer a click without a pointer (a screen reader)", async () => {
    const f = setup({ start: 1 });
    await fireEvent.click(f.down());
    expect(f.value()).toBe(0);
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("are out of the tab order and named, with the field's label inside a Field", () => {
    const f = setup({ inField: true, start: 1 });
    expect(f.up().tabIndex).toBe(-1);
    const names = (f.up().getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id));
    expect(names.map((el) => el?.getAttribute("aria-label") ?? el?.textContent?.trim())).toEqual(["Increase", "Hours"]);
  });

  it("are gone with steppers none", () => {
    expect(setup({ steppers: "none" }).up()).toBeNull();
  });

  it("stand where the app names them, unless the field says so itself", () => {
    expect(setup({ appSteppers: "none" }).up()).toBeNull();
    cleanup();
    expect(setup({ appSteppers: "none", steppers: "split" }).up()).not.toBeNull();
  });
});

describe("what it says and posts", () => {
  it("is a spinbutton with its range and its unit", () => {
    const f = setup({ start: 1.5, min: 0, max: 24, step: 0.25, unit: "h" });
    expect(f.input.getAttribute("aria-valuenow")).toBe("1.5");
    expect(f.input.getAttribute("aria-valuemin")).toBe("0");
    expect(f.input.getAttribute("aria-valuemax")).toBe("24");
    expect(f.input.getAttribute("aria-valuetext")).toBe("1,5\u00A0h");
    expect(f.input.value).toBe("1,5");
  });

  it("offers the plain number pad only where no mark and no sign can be typed", () => {
    expect(setup({ min: 0, step: 1 }).input.inputMode).toBe("numeric");
    cleanup();
    expect(setup({ min: 0 }).input.inputMode).toBe("decimal");
    cleanup();
    expect(setup({ step: 1 }).input.inputMode).toBe("decimal");
  });

  it("shows a percentage and keeps its fraction", async () => {
    const f = setup({ start: 0.07, format: { style: "percent" }, max: 1 });
    expect(f.input.value).toBe("7");
    expect(f.frame.textContent).toContain("%");
    await f.key("ArrowUp");
    expect(f.value()).toBe(0.08);
    await f.type("42");
    await f.leave();
    expect(f.value()).toBe(0.42);
  });

  it("posts the plain number, half-typed too", async () => {
    const f = setup({ start: 1234.5, name: "hours" });
    expect(posted(f.form).get("hours")).toBe("1234.5");
    await f.type("2.000,25");
    expect(posted(f.form).get("hours")).toBe("2000.25");
  });

  it("posts what a commit would keep", async () => {
    const f = setup({ max: 24, name: "hours" });
    await f.type("30");
    expect(posted(f.form).get("hours")).toBe("24");
  });

  it("goes back to its first number with the form", async () => {
    vi.useFakeTimers();
    const f = setup({ start: 3, name: "hours" });
    await f.type("8");
    await f.leave();
    expect(f.value()).toBe(8);
    f.form.reset();
    await vi.runAllTimersAsync();
    expect(f.value()).toBe(3);
    expect(f.input.value).toBe("3");
  });

  it("stays when the reset is cancelled", async () => {
    vi.useFakeTimers();
    const f = setup({ start: 3 });
    await f.type("8");
    await f.leave();
    f.form.addEventListener("reset", (e) => e.preventDefault());
    f.form.dispatchEvent(new Event("reset", { cancelable: true, bubbles: true }));
    await vi.runAllTimersAsync();
    expect(f.value()).toBe(8);
  });

  it("follows the locale", () => {
    expect(setup({ start: 1234.5, locale: "en-US" }).input.value).toBe("1,234.5");
  });

  it("takes disabled from its Field", () => {
    const f = setup({ inField: true, fieldProps: { disabled: true }, start: 1 });
    expect(f.input.disabled).toBe(true);
    expect(f.up().getAttribute("aria-disabled")).toBe("true");
  });
});

describe("its width", () => {
  /** The two classes foundations.css asks for before it fills a phone's column. */
  const OWN = ["w-(--_own)", "max-w-full"];
  const own = (props: object) => {
    const { frame } = setup({ inField: true, ...props });
    cleanup();
    return OWN.map((name) => frame.classList.contains(name));
  };

  it("is the number's own, unless a class or `width` names another", () => {
    expect(own({})).toEqual([true, true]);
    expect(own({ class: "w-24" })).toEqual([false, true]);
    expect(own({ class: "max-w-32" })).toEqual([true, false]);
    expect(own({ class: "mt-2" })).toEqual([true, true]);
  });
});
