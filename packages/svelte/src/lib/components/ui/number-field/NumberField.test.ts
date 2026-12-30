import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announce } from "../../../a11y/announce.js";
import { posted } from "../../../test-support/posted.test.helpers.js";
import { smartSubmitGuard } from "../smart-field/submit-guard.js";
import type { NumberFieldState } from "./NumberField.svelte";
import Host from "./NumberField.test.svelte";
import { CLICK_AFTER_MS, HOLD_DELAY_MS, HOLD_REPEAT_MS } from "./timing.js";

vi.mock("../../../a11y/announce", () => ({ announce: vi.fn() }));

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

describe("in a form that checks itself", () => {
  /** A form that never asks the browser, with 20 in the field and a check that reads the value. */
  function selfChecking(props: Record<string, unknown> = {}) {
    const submitted = vi.fn();
    const f = setup({ start: 20, min: 0, novalidate: true, onSubmitted: submitted, ...props });
    const reasons: string[] = [];
    document.addEventListener("fieldrefuse", (e) => reasons.push((e as CustomEvent<{ reason: string }>).detail.reason), {
      signal: ended.signal,
    });
    const button = (id: string) => f.form.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement;
    return {
      ...f,
      submitted,
      reasons,
      button,
      /** What a mouse does: the press leaves the field, the release clicks. A second later, unless told. */
      click: async (id = "save", after = 1000) => {
        clock += after;
        (document.activeElement as HTMLElement | null)?.blur();
        await tick();
        await fireEvent.click(button(id));
      },
    };
  }
  /** A smart field in the form: it installs the library's guard and never blocks here. */
  function guarded(form: HTMLFormElement) {
    const input = form.appendChild(document.createElement("input"));
    return smartSubmitGuard(form).register({
      input,
      label: () => "Code",
      settle: () => {},
      blocking: () => false,
      complete: () => true,
      showProblem: () => {},
      problemText: () => "",
      focus: () => input.focus(),
      speak: () => {},
    });
  }
  let ended = new AbortController();
  /** The page's clock, for the time between two clicks. */
  let clock = 0;
  beforeEach(() => {
    ended = new AbortController();
    clock = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
  });
  afterEach(() => {
    ended.abort();
    vi.restoreAllMocks();
  });

  it("holds the click that put the last number back, once", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    await f.click();
    expect(f.submitted).not.toHaveBeenCalled();
    expect(f.input.value).toBe("20");
    expect(document.activeElement).toBe(f.input);
    expect(f.reasons.at(-1)).toBe("Only numbers fit here.");
    await f.click();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(20);
  });

  it("holds it when the field was left long before", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    f.input.blur();
    await tick();
    await f.click();
    expect(f.submitted).not.toHaveBeenCalled();
    await f.click();
    expect(f.submitted).toHaveBeenCalledTimes(1);
  });

  it("holds the second half of a double click too", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    await f.click();
    await f.click("save", 200);
    expect(f.submitted).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(f.input);
    await f.click();
    expect(f.submitted).toHaveBeenCalledTimes(1);
  });

  it("answers two fields with one hold, and goes to the first on the page", async () => {
    const f = selfChecking();
    await f.set({ second: true }); // mounted last, stands first
    const breaks = f.form.querySelector('input[aria-label="Breaks"]') as HTMLInputElement;
    await f.type("22,,5");
    breaks.focus();
    await tick();
    await fireEvent.input(breaks, { target: { value: "3-4" } });
    await f.click();
    expect(f.submitted).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(breaks);
    expect(f.reasons).toHaveLength(4); // each on leaving, each again for the held press
    await f.click();
    expect(f.submitted).toHaveBeenCalledTimes(1);
  });

  it("shows the reason in a FieldGroup's line, which describes the field", async () => {
    const f = selfChecking({ inGroup: true });
    await f.type("22,,5");
    await f.click();
    await tick();
    const line = document.getElementById(f.input.getAttribute("aria-describedby") ?? "");
    expect(line?.textContent).toContain("Only numbers fit here.");
  });

  it("holds each entry anew", async () => {
    const f = selfChecking();
    for (const presses of [1, 2]) {
      await f.type("22,,5");
      await f.click();
      expect(f.submitted).toHaveBeenCalledTimes(presses - 1);
      await f.click();
      expect(f.submitted).toHaveBeenCalledTimes(presses);
    }
  });

  it("lets a number through on the first click", async () => {
    const f = selfChecking();
    await f.type("22,5");
    await f.click();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(22.5);
  });

  it("holds requestSubmit() from inside the field while the text is no number, and leaves the text alone", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    f.form.requestSubmit();
    await tick();
    expect(f.submitted).not.toHaveBeenCalled();
    expect(f.reasons).toEqual([]); // still being typed: held without a word
    expect(f.input.value).toBe("22,,5");
    await f.type("22,5");
    f.form.requestSubmit();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(22.5);
  });

  it("gives a form that saves on every key the number so far, and never touches the text", async () => {
    const f = selfChecking({ start: null, min: undefined, autosave: true });
    await f.type("1,");
    expect(f.submitted).toHaveBeenLastCalledWith(1);
    expect(f.input.value).toBe("1,");
    await f.type("1,5");
    expect(f.submitted).toHaveBeenLastCalledWith(1.5);
    const sent = f.submitted.mock.calls.length;
    await f.type("-");
    expect(f.input.value).toBe("-");
    expect(f.value()).toBe(1.5);
    expect(f.submitted).toHaveBeenCalledTimes(sent); // held: the old number is not what stands there
    await f.type("-2");
    expect(f.submitted).toHaveBeenLastCalledWith(-2);
    expect(f.onCommit).not.toHaveBeenCalled();
    f.input.blur();
    expect(f.onCommit).toHaveBeenCalledExactlyOnceWith(-2);
  });

  it("does not write the bound over a number that is still growing", async () => {
    const f = selfChecking({ min: 10, autosave: true });
    await f.type("1");
    expect(f.input.value).toBe("1");
    expect(f.submitted).toHaveBeenLastCalledWith(10); // what the form posts for it as well
    await f.type("15");
    expect(f.input.value).toBe("15");
    expect(f.submitted).toHaveBeenLastCalledWith(15);
  });

  it("says nothing while a form that saves on every key waits for the rest of a number", async () => {
    const f = selfChecking({ autosave: true, locale: "en-US" });
    const spoken = vi.mocked(announce);
    spoken.mockClear();
    await f.type("1,234,5");
    expect(f.submitted).not.toHaveBeenCalled();
    await f.type("1,234,567");
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(1234567);
    expect(f.reasons).toEqual([]);
    expect(spoken).not.toHaveBeenCalled();
  });

  it("leaves focus where the person types, and keeps the look for the next press", async () => {
    const f = selfChecking();
    await f.set({ second: true, autosave: true });
    const breaks = f.form.querySelector('input[aria-label="Breaks"]') as HTMLInputElement;
    await f.type("22,,5");
    breaks.focus();
    await tick();
    const spoken = vi.mocked(announce);
    spoken.mockClear();
    f.reasons.length = 0;
    await fireEvent.input(breaks, { target: { value: "1" } });
    expect(f.submitted).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(breaks);
    expect(f.reasons).toEqual(["Only numbers fit here."]); // in the line of the field they left
    expect(spoken).not.toHaveBeenCalled();
    await f.click();
    expect(f.submitted).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(f.input);
    await f.click();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(20);
  });

  it("lets a corrected entry through at once, however soon after the hold", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    await f.click();
    await f.type("22,5");
    await f.click("save", 200);
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(22.5);
  });

  it("marks and clears the native validity in the same task", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    f.input.blur();
    expect(f.input.validationMessage).toBe("Only numbers fit here.");
    f.input.focus();
    expect(f.input.validationMessage).toBe("");
  });

  it("does not hold again what Enter held", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    expect(await f.key("Enter")).toBe(false);
    await f.click();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(20);
  });

  it("holds a button that opts out of the library's guard", async () => {
    const f = selfChecking({ novalidate: false });
    const off = guarded(f.form);
    await f.type("22,,5");
    await f.click("save-off");
    expect(f.submitted).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(f.input);
    await f.click("save-off");
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(20);
    off();
  });

  it("leaves the word to the library's guard where it is active", async () => {
    const f = selfChecking({ novalidate: false });
    const off = guarded(f.form);
    const problems = vi.fn();
    f.form.addEventListener("fieldproblem", (e) => problems((e as CustomEvent<{ message: string }>).detail.message));
    await f.type("22,,5");
    await f.click();
    expect(f.submitted).not.toHaveBeenCalled();
    expect(problems).toHaveBeenCalledExactlyOnceWith("Only numbers fit here."); // not the guard's general sentence
    expect(f.reasons).toHaveLength(1); // on leaving, not once more for the held press
    expect(document.activeElement).toBe(f.input);
    await new Promise((done) => setTimeout(done));
    await f.click();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(20);
    off();
  });

  it("does not catch requestSubmit() in the guard for good", async () => {
    const f = selfChecking({ novalidate: false });
    const off = guarded(f.form);
    await f.type("22,,5");
    f.form.requestSubmit();
    expect(f.submitted).not.toHaveBeenCalled();
    await new Promise((done) => setTimeout(done));
    await f.type("22,5");
    f.form.requestSubmit();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(22.5);
    off();
  });

  // Passes without the hold as well: guards what must stay possible.
  it.each(["draft", "cancel"])("lets a %s button through (formnovalidate, formmethod dialog)", async (id) => {
    const f = selfChecking();
    await f.type("22,,5");
    await f.click(id);
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(20);
  });

  // Passes without the hold as well.
  it("does not hold for a field that was locked since", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    f.input.blur();
    await f.set({ readonly: true });
    await fireEvent.click(f.button("save"));
    expect(f.submitted).toHaveBeenCalledTimes(1);
  });

  it("holds the form the field names, and no other", async () => {
    const f = selfChecking({ outside: true });
    const other = document.body.appendChild(document.createElement("form"));
    const sent = vi.fn((e: Event) => e.preventDefault());
    other.addEventListener("submit", sent);
    await f.type("22,,5");
    f.input.blur();
    await tick();
    other.requestSubmit();
    expect(sent).toHaveBeenCalledTimes(1);
    await f.click();
    expect(f.submitted).not.toHaveBeenCalled();
    await f.click();
    expect(f.submitted).toHaveBeenCalledTimes(1);
    other.remove();
  });

  it("does not hold once another number came from outside", async () => {
    const f = selfChecking();
    await f.type("22,,5");
    f.input.blur();
    await f.set({ loaded: 7 });
    expect(f.input.validationMessage).toBe("");
    await f.click();
    expect(f.submitted).toHaveBeenCalledExactlyOnceWith(7);
  });

  it("holds in a form that was mounted before it joined the page", async () => {
    const submitted = vi.fn();
    const apart = document.createDocumentFragment();
    const props = { start: 20, novalidate: true, onSubmitted: submitted };
    render(Host, { props, target: apart } as never);
    const form = apart.querySelector("form") as HTMLFormElement;
    const input = form.querySelector("input") as HTMLInputElement;
    document.body.append(form);
    // No focus: the listener on the form alone has to hold it.
    await fireEvent.input(input, { target: { value: "22,,5" } });
    form.requestSubmit();
    expect(submitted).not.toHaveBeenCalled();
    form.remove();
  });

  it("takes its listeners along when it leaves", () => {
    const on = vi.spyOn(document, "addEventListener");
    const off = vi.spyOn(document, "removeEventListener");
    const submits = (calls: unknown[][]) => calls.filter(([type]) => type === "submit").map(([, listener]) => listener);
    selfChecking();
    const added = submits(on.mock.calls);
    expect(added).toHaveLength(1);
    cleanup();
    expect(submits(off.mock.calls)).toEqual(added);
  });
});

describe("onStateChange", () => {
  it("tells what is typed while the value waits", async () => {
    const seen: NumberFieldState[] = [];
    const f = setup({ start: 20, onStateChange: (s: NumberFieldState) => seen.push(s) });
    await tick();
    expect(seen.at(-1)).toEqual({
      verdict: "valid",
      parsed: 20,
      canonical: "20",
      invalid: false,
      dirty: false,
      focused: false,
      dropped: false,
    });
    await f.type("22,5");
    expect(seen.at(-1)).toMatchObject({ verdict: "valid", parsed: 22.5, canonical: "22.5", dirty: true, focused: true });
    expect(f.value()).toBe(20);
    await f.type("-");
    expect(seen.at(-1)).toMatchObject({ verdict: "partial", parsed: null });
    await f.type("");
    expect(seen.at(-1)).toMatchObject({ verdict: "empty", parsed: null, canonical: "" });
    await f.type("22,,5");
    expect(seen.at(-1)).toMatchObject({ verdict: "malformed", parsed: null, canonical: "22,,5", dropped: false });
    f.input.blur();
    await tick();
    expect(seen.at(-1)).toMatchObject({ verdict: "valid", parsed: 20, focused: false, dropped: true });
  });

  it("is quiet while nothing in it changes, with the state fed back into a prop too", async () => {
    const seen: NumberFieldState[] = [];
    const f = setup({ start: 20, feedBack: true, onStateChange: (s: NumberFieldState) => seen.push(s) });
    await tick();
    expect(seen).toHaveLength(1);
    await f.type("22,,5");
    f.input.blur();
    await tick();
    expect(seen.at(-1)).toMatchObject({ dropped: true, invalid: true });
    const calls = seen.length;
    await f.set({ unit: "h" });
    expect(seen).toHaveLength(calls);
  });

  it("drops the mark as soon as something is typed again", async () => {
    const seen: NumberFieldState[] = [];
    const f = setup({ start: 20, onStateChange: (s: NumberFieldState) => seen.push(s) });
    await f.type("22,,5");
    await f.key("Enter");
    await tick();
    expect(seen.at(-1)).toMatchObject({ dropped: true });
    await f.type("3");
    expect(seen.at(-1)).toMatchObject({ dropped: false, parsed: 3 });
  });

  it("is clean again when another number comes from outside", async () => {
    const seen: NumberFieldState[] = [];
    const f = setup({ start: 20, onStateChange: (s: NumberFieldState) => seen.push(s) });
    await f.type("22");
    f.input.blur();
    await tick();
    expect(seen.at(-1)).toMatchObject({ dirty: true, parsed: 22 });
    await f.set({ loaded: 7 });
    expect(seen.at(-1)).toMatchObject({ dirty: false, parsed: 7 });
  });

  it("is invalid where its Field is", async () => {
    const seen: NumberFieldState[] = [];
    const watch = { onStateChange: (s: NumberFieldState) => seen.push(s) };
    setup({ inField: true, fieldProps: { invalid: true }, ...watch });
    await tick();
    expect(seen.at(-1)).toMatchObject({ invalid: true });
  });

  it("tells a number the field does not take", async () => {
    const seen: NumberFieldState[] = [];
    const f = setup({ max: 24, commitBehavior: "validate", onStateChange: (s: NumberFieldState) => seen.push(s) });
    await f.type("30");
    expect(seen.at(-1)).toMatchObject({ verdict: "invalid", parsed: 30, invalid: false });
    await f.leave();
    expect(seen.at(-1)).toMatchObject({ verdict: "invalid", parsed: 30, invalid: true });
  });
});

describe("a negative number", () => {
  it("is read with the true minus and typed with the key's", async () => {
    const f = setup({ start: -1234.5 });
    expect(f.input.value).toBe("\u22121.234,5");
    expect(f.input.getAttribute("aria-valuetext")).toBe("\u22121.234,5");
    f.input.focus();
    f.input.setSelectionRange(4, 4); // −1.2|34,5
    await tick();
    await tick();
    expect(f.input.value).toBe("-1234,5");
    expect(f.input.selectionStart).toBe(3);
    await f.leave();
    expect(f.input.value).toBe("\u22121.234,5");
    expect(f.onValueChange).not.toHaveBeenCalled();
  });

  it.each(["-7", "\u22127"])("is taken from %j", async (text) => {
    const f = setup();
    await f.type(text);
    await f.leave();
    expect(f.value()).toBe(-7);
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

  it("keeps what the page wrote in its own reset listener", async () => {
    vi.useFakeTimers();
    const f = setup({ start: 3 });
    await f.type("8");
    await f.leave();
    f.form.addEventListener("reset", () => void f.set({ loaded: 5 }));
    f.form.reset();
    await vi.runAllTimersAsync();
    expect(f.value()).toBe(5);
    expect(f.input.value).toBe("5");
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
  /** The two classes foundations.css asks for before it fills a column. */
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
