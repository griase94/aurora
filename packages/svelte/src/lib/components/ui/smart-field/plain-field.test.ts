/**
 * The general progress-capable field (owner decision, 08.10): no Mask, only `validate`
 * (and `refuse`). It gets the ring, the check, the refusal gesture and line,
 * and a Button that charges from it by id.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import SmartField from "./SmartField.svelte";
import type { Validation } from "./index.js";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({ announce: (t: string) => spoken.push(t) }));
afterEach(() => {
  cleanup();
  spoken.length = 0;
});
// Svelte's crossfade in the line runs on Web Animations. happy-dom 21 ships
// real ones that take their full duration; the tests want each fade to end
// on the next task, so every file installs the same instant stand-in.
if (typeof Element !== "undefined") {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value() {
      const a = { onfinish: null as null | (() => void), currentTime: 0, finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {} };
      setTimeout(() => a.onfinish?.(), 0);
      return a;
    },
  });
}

// A six-digit voucher code: progress per digit, valid at six.
const validate = (raw: string): Validation =>
  !raw
    ? { verdict: "empty", progress: 0 }
    : raw.length < 6
      ? { verdict: "partial", progress: raw.length / 6, problem: `Noch ${6 - raw.length} Ziffern.` }
      : { verdict: "valid", progress: 1, canonical: raw };
const refuse = (ch: string) => (/\d/.test(ch) ? null : "Gutscheincodes haben nur Ziffern.");

/** Light mode: the browser edits natively; the binding reconciles on `input`. */
function typeNative(input: HTMLInputElement, text: string) {
  input.focus();
  for (const ch of text) {
    input.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertText", data: ch, cancelable: true }));
    input.value += ch;
    input.dispatchEvent(new InputEvent("input", { inputType: "insertText", data: ch }));
    flushSync();
  }
}

describe("a smart field without a mask", () => {
  it("validate alone gives the ring with honest progress and, after the pause (an open value), the check", async () => {
    const { container } = render(SmartField, { props: { id: "code", name: "code", label: "Code", validate } });
    const input = container.querySelector("input")!;
    typeNative(input, "123");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("ring");
    typeNative(input, "456");
    await new Promise((r) => setTimeout(r, 1000));
    flushSync();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
  });

  it("validate can say the value is closed: a six-digit code blooms at once, no pause", () => {
    const closedAtSix = (raw: string): Validation => ({ ...validate(raw), closed: raw.length === 6 });
    const { container } = render(SmartField, { props: { id: "code", name: "code", label: "Code", validate: closedAtSix } });
    typeNative(container.querySelector("input")!, "123456");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
  });

  it("refuse refuses a character with its reason, shown and spoken, and keeps the value", () => {
    const { container } = render(SmartField, { props: { id: "code", name: "code", label: "Code", validate, refuse } });
    const input = container.querySelector("input")!;
    typeNative(input, "12x");
    expect(input.value).toBe("12");
    expect(container.querySelector("[data-smart-line]")?.textContent).toContain("Gutscheincodes haben nur Ziffern.");
    expect(spoken).toContain("Gutscheincodes haben nur Ziffern.");
  });
});
