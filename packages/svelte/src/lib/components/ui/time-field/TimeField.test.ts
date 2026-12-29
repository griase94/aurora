/**
 * TimeField in happy-dom: when `value` moves and when it waits, what a form
 * posts and resets, the keys, the offers, the list and the length after a
 * start. The grammar itself is time-reading.test.ts; the sheet on a phone and
 * the widths are the browser spec's.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { flushSync } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({ announce: (message: string) => void spoken.push(message) }));

import Harness from "./TimeField.test.svelte";
import { loadPopoverSurface } from "../popover/load-surface.svelte.js";
import { timeFieldMessagesEn } from "./messages.js";

// The line's crossfade runs on Web Animations; here each one ends on the next task.
Object.defineProperty(Element.prototype, "animate", {
  configurable: true,
  value() {
    const a = { onfinish: null as null | (() => void), currentTime: 0, finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {} };
    setTimeout(() => a.onfinish?.(), 0);
    return a;
  },
});

const input = () => screen.getByRole("textbox") as HTMLInputElement;
const value = () => document.querySelector("output")!.textContent;
const line = () => document.querySelector("[data-smart-line]")?.textContent ?? "";
const task = () => new Promise((r) => setTimeout(r, 10));

function type(text: string) {
  const el = input();
  el.focus();
  for (const data of text) {
    el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data, cancelable: true }));
    flushSync();
  }
}
function key(k: string, init: KeyboardEventInit = {}, on: Element = input()) {
  const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
  on.dispatchEvent(e);
  flushSync();
  return e;
}
/** The form's `input` and `change` events from here on. */
function events() {
  const heard: string[] = [];
  for (const type of ["input", "change"]) input().form!.addEventListener(type, () => heard.push(type));
  return heard;
}
async function leave() {
  screen.getByTestId("other").focus();
  await task();
  flushSync();
}
/** happy-dom fires no `formdata` for `new FormData(form)`; browsers do. */
function posted() {
  const form = input().form!;
  const formData = new FormData(form);
  form.dispatchEvent(Object.assign(new Event("formdata"), { formData }));
  return formData.getAll("time");
}

beforeAll(() => loadPopoverSurface());
beforeEach(() => void vi.spyOn(document, "hasFocus").mockReturnValue(true));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  spoken.length = 0;
});

describe("typing", () => {
  it("930 and a Tab is all it takes", async () => {
    const onValueChange = vi.fn();
    render(Harness, { onValueChange });
    type("930");
    expect(value()).toBe("09:30");
    expect(input().value).toBe("930");
    expect(line()).toContain("09:30");
    await leave();
    expect(input().value).toBe("09:30");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("09:30");
    expect(input().getAttribute("aria-invalid")).toBe("false");
  });

  it("finishes an hour alone when the field is left, and draws how before that", async () => {
    render(Harness);
    type("9");
    expect(document.querySelector("[data-slot=smart-ghost]")?.textContent).toBe(":00");
    expect(value()).toBe("");
    await leave();
    expect(input().value).toBe("09:00");
    expect(value()).toBe("09:00");
  });

  it("End takes the completion, Tab does not", () => {
    render(Harness);
    type("9");
    expect(key("Tab").defaultPrevented).toBe(false);
    expect(input().value).toBe("9");
    key("End");
    expect(input().value).toBe("09:00");
    expect(value()).toBe("09:00");
  });

  it("hears a half that was composed, and one that a key brought back", async () => {
    render(Harness, { locale: "en-US" });
    type("9:30");
    const el = input();
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.value = "9:30a";
    el.dispatchEvent(new CompositionEvent("compositionend", { data: "a", bubbles: true }));
    await task();
    expect(value()).toBe("09:30");
    cleanup();
    render(Harness, { locale: "en-US" });
    type("9:30");
    type("a");
    while (input().value) key("z", { ctrlKey: true });
    expect(value()).toBe("");
    for (let i = 0; i < 6 && input().value !== "9:30a"; i++) key("y", { ctrlKey: true });
    expect(input().value).toBe("9:30a");
    expect(value()).toBe("09:30");
  });

  it("waits while another digit could still change the time", async () => {
    const seen: string[] = [];
    render(Harness, { onValueChange: (v: string) => seen.push(v) });
    type("1030");
    expect(seen).toEqual(["10:30"]);
    await leave();
    expect(seen).toEqual(["10:30"]);
  });

  it("does not scold while typing, and says on leave what it could not read", async () => {
    render(Harness, { start: "08:00" });
    input().focus();
    input().select();
    type("25");
    expect(input().getAttribute("aria-invalid")).toBe("false");
    await leave();
    expect(line()).toContain(timeFieldMessagesEn.noSuchTime);
    expect(input().getAttribute("aria-invalid")).toBe("true");
    expect(input().value).toBe("25");
    expect(value()).toBe("");
  });

  it("reads and writes the 12-hour clock of the locale", async () => {
    render(Harness, { locale: "en-US" });
    type("9:30");
    expect(value(), "AM is only a reading so far").toBe("");
    type("p");
    expect(value()).toBe("21:30");
    await leave();
    expect(input().value).toBe("9:30 PM");
  });

  it("takes the half that was only a reading once it is typed, with one input event", async () => {
    render(Harness, { locale: "en-US" });
    type("9:30");
    await task();
    let heard = 0;
    input().form!.addEventListener("input", () => heard++);
    type("a");
    await task();
    expect(value()).toBe("09:30");
    expect(heard).toBe(1);
    expect(input().value).toBe("9:30a");
  });

  it("leaves a stored value alone, a database's seconds included", async () => {
    const onValueChange = vi.fn();
    render(Harness, { start: "09:30:00", onValueChange });
    expect(input().value).toBe("09:30");
    input().focus();
    await leave();
    expect(value()).toBe("09:30:00");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("shows what a refusing caller kept", async () => {
    render(Harness, { start: "08:00", accept: (_next: string, before: string) => before });
    key("ArrowUp");
    await task();
    expect(input().value).toBe("08:00");
  });

  it("follows a value from outside", async () => {
    const { component } = render(Harness, { start: "08:00" });
    (component as unknown as { set(v: string): void }).set("10:15");
    flushSync();
    expect(input().value).toBe("10:15");
  });
});

describe("events and forms", () => {
  it("sends input while typing and change once the entry is finished", async () => {
    const oninput = vi.fn();
    const onchange = vi.fn();
    render(Harness, { oninput, onchange });
    type("930");
    await task();
    expect(oninput).toHaveBeenCalled();
    expect(onchange).not.toHaveBeenCalled();
    await leave();
    expect(onchange).toHaveBeenCalledOnce();
  });

  it("sends one input, then change, however the time is finished", async () => {
    const seen: string[] = [];
    const spy = { oninput: () => seen.push("input"), onchange: () => seen.push("change") };
    const start = (props = {}) => {
      cleanup();
      render(Harness, { ...spy, ...props });
    };
    const settled = async () => {
      await task();
      return seen.splice(0);
    };

    start();
    type("9");
    expect(await settled()).toEqual(["input"]);
    await leave();
    expect(await settled(), "9 and Tab").toEqual(["input", "change"]);

    start();
    type("9");
    await settled();
    key("End");
    expect(await settled(), "End").toEqual(["input", "change"]);

    start({ step: 15 });
    type("0907");
    await leave();
    await settled();
    document.querySelector<HTMLElement>("[data-slot=time-field-offers] button")!.click();
    expect(await settled(), "an offer").toEqual(["input", "change"]);

    start({ start: "09:30" });
    key("ArrowDown", { altKey: true });
    const list = await screen.findByRole("listbox");
    key("ArrowDown", {}, list);
    key("Enter", {}, list);
    expect(await settled(), "the list").toEqual(["input", "change"]);
  });

  it("adds no second input to the browser's own", async () => {
    const oninput = vi.fn();
    render(Harness, { oninput });
    input().focus();
    input().value = "09:30";
    input().dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
    await task();
    expect(value()).toBe("09:30");
    expect(oninput).toHaveBeenCalledOnce();
  });

  it("posts HH:mm once a time is read", async () => {
    render(Harness, { locale: "en-US" });
    type("9:30p");
    expect(posted()).toEqual(["21:30"]);
    cleanup();
    render(Harness, { max: "18:00" });
    type("1900");
    expect(posted(), "a refused entry goes as it stands, as a date's does").toEqual(["1900"]);
    cleanup();
    render(Harness);
    expect(posted()).toEqual([""]);
  });

  it("goes back with its form", async () => {
    render(Harness, { start: "08:00" });
    key("ArrowUp");
    expect(value()).toBe("08:15");
    // The key's own `input` event is out before anybody can press reset.
    await task();
    screen.getByText("reset").click();
    await task();
    flushSync();
    expect(value()).toBe("08:00");
    expect(input().value).toBe("08:00");
  });

  it("a script's reset during an entry goes back to the start, and is no edit", async () => {
    const onValueChange = vi.fn();
    const { component } = render(Harness, { start: "07:00", min: "08:00", onValueChange });
    key("ArrowUp");
    expect(value()).toBe("08:00");
    await task();
    onValueChange.mockClear();
    const heard = events();
    component.reset();
    await task();
    flushSync();
    expect(value()).toBe("07:00");
    expect(input().value).toBe("07:00");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(heard).toEqual([]);
  });

  it("another clock during an entry is no edit", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(Harness, { locale: "en-US", onValueChange });
    type("9:30");
    await task();
    const heard = events();
    await rerender({ hourCycle: 24 });
    await task();
    expect(input().value).toBe("09:30");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(heard).toEqual([]);
    await leave();
    expect(value()).toBe("09:30");
  });

  it("finishes the entry before a submit reads the value", () => {
    render(Harness);
    type("9");
    input().form!.requestSubmit();
    flushSync();
    expect(value()).toBe("09:00");
  });

  it("joins a Field, and stands alone with aria-label", () => {
    render(Harness, { wrap: "field", required: true });
    expect(screen.getByLabelText("Beginn")).toBe(input());
    expect(input().name).toBe("time");
    expect(input().required).toBe(true);
    cleanup();
    render(Harness, { wrap: "none", hint: "Ortszeit" });
    expect(screen.getByRole("textbox", { name: "Beginn" })).toBe(input());
    expect(line()).toContain("Ortszeit");
  });
});

describe("rules", () => {
  it("offers both neighbours of a time between two steps, and takes the pressed one", async () => {
    render(Harness, { step: 15 });
    type("0907");
    await leave();
    expect(input().value, "never rounded by itself").toBe("09:07");
    expect(value()).toBe("");
    expect(input().getAttribute("aria-invalid")).toBe("true");
    const offers = document.querySelector("[data-slot=time-field-offers]")!;
    const chips = [...offers.querySelectorAll("button")];
    expect(chips.map((b) => b.textContent?.trim())).toEqual(["09:00", "09:15"]);
    chips[1]!.click();
    flushSync();
    expect(value()).toBe("09:15");
  });

  it("names the field by its aria-label in what it says", async () => {
    render(Harness, { wrap: "none", min: "08:00" });
    type("730");
    await leave();
    await waitFor(() => expect(spoken).toContain(`Beginn: ${timeFieldMessagesEn.notBefore("08:00")}`));
  });

  it("a stored time stays when a bound moves past it", async () => {
    const { rerender } = render(Harness, { start: "08:00" });
    await rerender({ min: "09:00" });
    flushSync();
    expect(value()).toBe("08:00");
    expect(posted()).toEqual(["08:00"]);
  });

  it.each([
    ["min", { min: "08:00" }, { min: "07:00" }],
    ["max", { max: "07:00" }, { max: "08:00" }],
    ["step", { step: 60 }, { step: 15 }],
  ])("a time refused by %s is taken once the rule allows it", async (_rule, before, after) => {
    const onValueChange = vi.fn();
    const { rerender } = render(Harness, { ...before, onValueChange });
    type("0730");
    await task();
    const heard = events();
    await leave();
    expect(value()).toBe("");
    expect(heard, "leaving writes 07:30 for 0730, which is no edit").toEqual([]);
    await rerender(after);
    flushSync();
    expect(value()).toBe("07:30");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("07:30");
    expect(heard).toEqual(["input", "change"]);
    expect(posted()).toEqual(["07:30"]);
  });

  it("also after Enter, with the focus still in the field", async () => {
    const { rerender } = render(Harness, { min: "08:00" });
    type("730");
    key("Enter");
    input().form!.requestSubmit();
    await task();
    await rerender({ min: "07:00" });
    flushSync();
    expect(value()).toBe("07:30");
  });

  it("a field that was locked meanwhile waits until it is open again", async () => {
    const { rerender } = render(Harness, { min: "08:00" });
    type("0730");
    await leave();
    await rerender({ min: "07:00", readonly: true });
    flushSync();
    expect(value()).toBe("");
    await rerender({ readonly: false });
    flushSync();
    expect(value()).toBe("07:30");
  });

  it("a caller that takes another time instead is shown, and heard once", async () => {
    const { rerender } = render(Harness, { min: "08:00", accept: (next: string) => next && "09:00" });
    type("0730");
    await leave();
    const heard = events();
    await rerender({ min: "07:00" });
    await task();
    expect(value()).toBe("09:00");
    expect(input().value).toBe("09:00");
    input().focus();
    await leave();
    expect(heard).toEqual(["input", "change"]);
  });

  it("then posts HH:mm on the 12-hour clock too", async () => {
    const { rerender } = render(Harness, { locale: "en-US", min: "08:00" });
    type("7:30a");
    await leave();
    expect(input().value).toBe("7:30 AM");
    await rerender({ min: "07:00" });
    flushSync();
    expect(value()).toBe("07:30");
    expect(input().value).toBe("7:30 AM");
    expect(posted()).toEqual(["07:30"]);
  });

  it("a rule that moves under an unfinished entry leaves the text alone until the field is left", async () => {
    const { rerender } = render(Harness, { min: "10:00" });
    type("730");
    await rerender({ min: "07:00" });
    flushSync();
    expect(input().value).toBe("730");
    await task();
    const heard = events();
    await leave();
    expect(heard).toEqual(["input", "change"]);
    expect(input().value).toBe("07:30");
    expect(value()).toBe("07:30");
  });

  it("a time the field holds is posted as HH:mm, however it came to stand there while a rule refuses it", async () => {
    // A reset puts it back first, and the bound follows a render later.
    const { component, rerender } = render(Harness, { locale: "en-US", start: "09:00", max: "10:00" });
    component.set("07:00");
    await rerender({ max: "08:00" });
    await task();
    component.reset();
    await task();
    flushSync();
    expect(value()).toBe("09:00");
    expect(input().value).toBe("9:00 AM");
    expect(posted(), "refused").toEqual(["09:00"]);
    await rerender({ max: "10:00" });
    await task();
    expect(posted(), "and allowed again").toEqual(["09:00"]);
    // From outside.
    await rerender({ max: "08:00" });
    component.set("09:30");
    await task();
    expect(input().value).toBe("9:30 AM");
    expect(posted()).toEqual(["09:30"]);
    // Another clock.
    await rerender({ hourCycle: 24 });
    await task();
    await rerender({ hourCycle: 12 });
    await task();
    expect(input().value).toBe("9:30 AM");
    expect(posted()).toEqual(["09:30"]);
  });

  it("a time typed in full is posted as HH:mm when its rule moved before the field was left", async () => {
    const { rerender } = render(Harness, { locale: "en-US", min: "08:00" });
    type("7:30 AM");
    await rerender({ min: "07:00" });
    flushSync();
    await leave();
    expect(value()).toBe("07:30");
    expect(posted()).toEqual(["07:30"]);
  });

  it("Enter posts it as HH:mm too, before the field has rewritten the text", async () => {
    const { rerender } = render(Harness, { min: "08:00" });
    type("730");
    await rerender({ min: "07:00" });
    flushSync();
    let atChange: unknown[] = [];
    input().addEventListener("change", () => queueMicrotask(() => (atChange = posted())));
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await task();
    expect(value()).toBe("07:30");
    expect(atChange).toEqual(["07:30"]);
  });

  it("so does a caller that keeps its value while the rule refuses the entry", async () => {
    const accept = (next: string, before: string) => next || before;
    const { rerender } = render(Harness, { locale: "en-US", start: "09:00", accept });
    await rerender({ max: "08:00" });
    type("9 am");
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await leave();
    await rerender({ max: "10:00" });
    await task();
    expect(value()).toBe("09:00");
    expect(posted()).toEqual(["09:00"]);
  });

  it("says its own sentence when it is required and empty", async () => {
    render(Harness, { required: true, requiredMessage: "When does it begin?" });
    input().form!.requestSubmit();
    await task();
    expect(line()).toContain("When does it begin?");
  });

  it("names the bound", async () => {
    render(Harness, { min: "08:00" });
    type("730");
    await leave();
    expect(line()).toContain(timeFieldMessagesEn.notBefore("08:00"));
  });
});

describe("keys", () => {
  it("steps to the next quarter, an hour with Shift, and says it once", async () => {
    render(Harness, { start: "09:07" });
    input().focus();
    key("ArrowUp");
    expect(value()).toBe("09:15");
    key("ArrowUp", { shiftKey: true });
    expect(value()).toBe("10:15");
    key("PageDown");
    key("ArrowDown");
    expect(value()).toBe("09:00");
    await new Promise((r) => setTimeout(r, 300));
    expect(spoken.filter((s) => s === "09:00")).toHaveLength(1);
    expect(spoken).not.toContain("10:15");
  });

  it("stops at a bound and says so", () => {
    render(Harness, { start: "18:00", max: "18:00" });
    input().focus();
    key("ArrowUp");
    expect(value()).toBe("18:00");
    expect(line()).toContain(timeFieldMessagesEn.notAfter("18:00"));
  });

  it("leaves the arrow keys alone with stepKeys off, and a read-only value too", () => {
    render(Harness, { start: "09:00", stepKeys: false });
    expect(key("ArrowUp").defaultPrevented).toBe(false);
    cleanup();
    render(Harness, { start: "09:00", readonly: true });
    key("ArrowUp");
    expect(value()).toBe("09:00");
    expect(screen.queryByRole("button", { name: timeFieldMessagesEn.chooseTime })).toBeNull();
  });
});

describe("the list", () => {
  const listbox = () => screen.findByRole("listbox", { name: "Beginn" });
  const active = (el: HTMLElement) => document.getElementById(el.getAttribute("aria-activedescendant")!);

  it("never opens by typing, opens with Alt and the arrow at the value, and picks with Enter", async () => {
    render(Harness, { start: "09:30" });
    type("");
    expect(screen.queryByRole("listbox")).toBeNull();
    key("ArrowDown", { altKey: true });
    const list = await listbox();
    expect(active(list)?.textContent?.trim()).toBe("09:30");
    expect(active(list)?.getAttribute("aria-selected")).toBe("true");
    key("ArrowDown", {}, list);
    key("PageDown", {}, list);
    expect(active(list)?.textContent?.trim()).toBe("11:00");
    key("Enter", {}, list);
    expect(value()).toBe("11:00");
    expect(input().value).toBe("11:00");
    await waitFor(() => expect(document.activeElement).toBe(input()));
  });

  it("finds a time by its digits", async () => {
    render(Harness);
    await fireEvent.click(screen.getByRole("button", { name: timeFieldMessagesEn.chooseTime }));
    const list = await listbox();
    expect(active(list)?.textContent?.trim(), "now, 14:20").toBe("14:00");
    for (const digit of "163") key(digit, {}, list);
    expect(active(list)?.textContent?.trim()).toBe("16:30");
  });

  it("says so where there is no time to offer", async () => {
    render(Harness, { durationFrom: "23:30" });
    key("ArrowDown", { altKey: true });
    const empty = await screen.findByText(timeFieldMessagesEn.noTimes);
    expect(screen.queryByRole("listbox")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(empty));
  });

  it("is gone with choices none", () => {
    render(Harness, { choices: "none" });
    expect(screen.queryByRole("button", { name: timeFieldMessagesEn.chooseTime })).toBeNull();
    expect(key("ArrowDown", { altKey: true }).defaultPrevented).toBe(false);
  });
});

describe("the end of something", () => {
  it("says how long it takes, in the line and beside each time", async () => {
    render(Harness, { durationFrom: "09:00", locale: "en-GB" });
    type("1030");
    expect(line()).toMatch(/1\Whr 30\Wmin/);
    key("ArrowDown", { altKey: true });
    await screen.findByRole("listbox");
    expect(screen.getAllByRole("option")[0]!.getAttribute("aria-label")).toMatch(/^09:30, 30\Wmin/);
  });

  it("an end before its start is a problem in words", async () => {
    render(Harness, { durationFrom: "09:00" });
    type("0800");
    await leave();
    expect(line()).toContain(timeFieldMessagesEn.afterStart("09:00"));
    expect(value()).toBe("");
    expect(input().value).toBe("08:00");
  });

  it("a refused end is taken once the start moves out of its way", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(Harness, { durationFrom: "09:00", onValueChange });
    type("0800");
    await leave();
    await rerender({ durationFrom: "07:00" });
    flushSync();
    expect(value()).toBe("08:00");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("08:00");
    expect(posted()).toEqual(["08:00"]);
  });

  it("a stored end stays when the start moves past it", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(Harness, { start: "10:00", durationFrom: "09:00", onValueChange });
    await rerender({ durationFrom: "11:00" });
    flushSync();
    expect(value()).toBe("10:00");
    expect(posted()).toEqual(["10:00"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("or the next day, where that is allowed", async () => {
    render(Harness, { durationFrom: "23:00", allowNextDay: true, locale: "en-GB" });
    type("0600");
    expect(line()).toMatch(/7\Whrs?, next day/);
    await leave();
    expect(input().getAttribute("aria-invalid")).toBe("false");
  });
});
