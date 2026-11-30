import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRefusalMemory,
  refuse,
  REFUSE_SHAKE_MS,
  REFUSE_TINT_MS,
} from "./refuse.js";

describe("createRefusalMemory (D1a C escalation)", () => {
  it("the same position refused again within 2 s is a repeat", () => {
    const m = createRefusalMemory(2000);
    expect(m.note(6, 0).repeat).toBe(false);
    expect(m.note(6, 700).repeat).toBe(true);
    expect(m.note(6, 3000).repeat).toBe(false);
  });

  it("another position is not a repeat", () => {
    const m = createRefusalMemory();
    m.note(6, 0);
    expect(m.note(7, 100).repeat).toBe(false);
  });
});

describe("use:refuse", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("0 is quiet; each increase tints for 650 ms", () => {
    const el = document.createElement("span");
    const a = refuse(el, 0);
    expect(el.hasAttribute("data-refusing")).toBe(false);
    a.update(1);
    expect(el.hasAttribute("data-refusing")).toBe(true);
    expect(el.classList.contains("refuse-host")).toBe(true);
    vi.advanceTimersByTime(REFUSE_TINT_MS);
    expect(el.hasAttribute("data-refusing")).toBe(false);
  });

  it("shakes only when asked, for 280 ms", () => {
    const el = document.createElement("span");
    const a = refuse(el, { play: 1 });
    expect(el.hasAttribute("data-refuse-shake")).toBe(false);
    a.update({ play: 2, shake: true });
    expect(el.hasAttribute("data-refuse-shake")).toBe(true);
    vi.advanceTimersByTime(REFUSE_SHAKE_MS);
    expect(el.hasAttribute("data-refuse-shake")).toBe(false);
  });

  it("hold keeps the tint on for a frozen still", () => {
    const el = document.createElement("span");
    const a = refuse(el, { play: 1, hold: true });
    vi.advanceTimersByTime(REFUSE_TINT_MS * 4);
    expect(el.hasAttribute("data-refusing")).toBe(true);
    // A still that freezes after the gesture started keeps it too.
    const b = document.createElement("span");
    const c = refuse(b, { play: 1 });
    c.update({ play: 1, hold: true });
    vi.advanceTimersByTime(REFUSE_TINT_MS * 4);
    expect(b.hasAttribute("data-refusing")).toBe(true);
    a.destroy();
    c.destroy();
  });

  it("the same counter does not replay; a mount above 0 plays once", () => {
    const el = document.createElement("span");
    const a = refuse(el, 3);
    expect(el.hasAttribute("data-refusing")).toBe(true);
    vi.advanceTimersByTime(REFUSE_TINT_MS);
    a.update(3);
    expect(el.hasAttribute("data-refusing")).toBe(false);
    a.destroy();
  });
});
