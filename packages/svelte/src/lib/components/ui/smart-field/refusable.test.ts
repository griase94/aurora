/**
 * use:refusable on a plain control (owner decision, 08.10: the refusal for EVERY field
 * with validation): the character stays out, the gesture plays on the field,
 * the reason is spoken and shown in the FieldGroup's line until the next input.
 */
import { afterEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { applyRule } from "./plain-mask.js";
import Harness from "./refusable.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({ announce: (t: string) => spoken.push(t) }));
afterEach(() => {
  cleanup();
  spoken.length = 0;
  document.querySelectorAll("[data-slot=refusable-pop]").forEach((n) => n.remove());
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

const input = () => document.getElementById("nr") as HTMLInputElement;
function type(ch: string) {
  const el = input();
  el.focus();
  const e = new InputEvent("beforeinput", { inputType: "insertText", data: ch, cancelable: true, bubbles: true });
  if (el.dispatchEvent(e)) {
    el.value += ch;
    el.dispatchEvent(new InputEvent("input", { inputType: "insertText", data: ch, bubbles: true }));
  }
  flushSync();
}

describe("use:refusable (the shell's anatomy)", () => {
  it("refuses: the GLYPH pops at the caret, the field itself never moves; reason spoken and in the line", () => {
    render(Harness);
    type("1");
    type("x");
    expect(input().value).toBe("1");
    const pop = document.querySelector("[data-slot=refusable-pop]");
    expect(pop?.textContent).toBe("x");
    expect(input().hasAttribute("data-refusing")).toBe(false);
    expect(input().hasAttribute("data-refuse-shake")).toBe(false);
    expect(spoken).toEqual(["Hier gehen nur Ziffern."]);
    expect(document.getElementById("nr-hint")?.textContent).toContain("Hier gehen nur Ziffern.");
  });

  it("the reason goes with the next accepted keystroke; the hint comes back", async () => {
    render(Harness);
    type("x");
    type("2");
    expect(screen.getByTestId("value").textContent).toBe("2");
    // The line crossfades (the stand-in animation ends on the next task): wait
    // for the hint's cell instead of a fixed beat, which a loaded run outlasts.
    await vi.waitFor(() => {
      flushSync();
      const cells = [...document.querySelectorAll("[data-smart-for=nr] .smart-line-cell")];
      expect(cells.at(-1)?.textContent).toContain("Acht Ziffern.");
    });
  });

  it("escalate (default): a repeat at the same place within 2 s wiggles the glyph; pop mode never does", () => {
    render(Harness);
    type("x");
    type("x");
    expect(document.querySelectorAll("[data-slot=refusable-pop][data-shake]").length).toBe(1);
    cleanup();
    document.querySelectorAll("[data-slot=refusable-pop]").forEach((n) => n.remove());
    render(Harness, { props: { mode: "pop" } });
    type("x");
    type("x");
    expect(document.querySelectorAll("[data-slot=refusable-pop][data-shake]").length).toBe(0);
  });

  it("announcements go through the gate: a burst says one sentence now, not one per key", () => {
    render(Harness);
    type("x");
    type("y");
    type("z");
    expect(spoken.length).toBe(1);
  });

  it("the control is described by the line from the start (no hint needed), one row reserved", () => {
    render(Harness, { props: { hint: "" } });
    flushSync();
    expect(input().getAttribute("aria-describedby")).toBe("nr-hint");
  });

  it("a paste loses only the refused graphemes and says the first reason plus the count", () => {
    render(Harness);
    const el = input();
    el.focus();
    const e = new InputEvent("beforeinput", { inputType: "insertFromPaste", data: "Nr. 2026 0718", cancelable: true, bubbles: true });
    expect(el.dispatchEvent(e)).toBe(false);
    expect(el.value).toBe("20260718");
    expect(spoken).toEqual(["Hier gehen nur Ziffern. 5 Zeichen weggelassen."]);
  });

  it.each([
    ["a zero-width space", "2026\u200b0718"],
    ["bidi marks around the digits", "\u200f20260718\u200e"],
    ["full-width digits", "２０２６０７１８"],
    ["a bidi override", "2026\u202e0718"],
  ])("pure normalisation (%s) is applied: ASCII value, no pop, nothing said", (_n, payload) => {
    render(Harness);
    const el = input();
    el.focus();
    const e = new InputEvent("beforeinput", { inputType: "insertFromPaste", data: payload, cancelable: true, bubbles: true });
    expect(el.dispatchEvent(e)).toBe(false);
    expect(el.value).toMatch(/^[0-9]+$/);
    expect(el.value.startsWith("2026")).toBe(true);
    expect(document.querySelector("[data-slot=refusable-pop]")).toBeNull();
    expect(spoken).toEqual([]);
  });

  it("clean pasted text is left to the browser untouched", () => {
    render(Harness);
    const el = input();
    el.focus();
    const clean = new InputEvent("beforeinput", { inputType: "insertFromPaste", data: "2026", cancelable: true, bubbles: true });
    expect(el.dispatchEvent(clean)).toBe(true);
  });
});

describe("plainNormalize / applyRule normalise (Round 10: narrow clean-up on free text)", () => {
  const keep = (g: string) => (g ? null : "x");
  const run = (t: string) => applyRule(t, keep, (a) => a, { normalise: true }).allowed;
  it.each([
    ["50 m²", "50 m²"],
    ["–", "–"],
    ["…", "…"],
    ["½", "½"],
    ["👨‍👩‍👧", "👨‍👩‍👧"],
    ["a‌b", "a‌b"],
  ])("keeps %j unchanged", (t, want) => expect(run(t)).toBe(want));
  it.each([
    ["2026​0718", "20260718"],
    ["‏2026‎0718", "20260718"],
    ["２０２６", "2026"],
    ["2026‮0718", "20260718"],
    ["a b", "a b"],
    ["a⁠b﻿c", "abc"],
  ])("cleans %j to %j", (t, want) => expect(run(t)).toBe(want));
});
