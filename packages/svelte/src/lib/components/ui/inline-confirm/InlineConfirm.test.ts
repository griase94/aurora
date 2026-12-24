/**
 * InlineConfirm — two-step armed destructive control.
 * Arms on first click, confirms on second, disarms on Esc/blur; never
 * auto-confirms.
 */
import { describe, it, expect, afterEach, vi, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushSync } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
const spokenFrom = vi.hoisted(() => [] as (Element | null | undefined)[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string, opts?: { from?: Element | null }) => {
    spoken.push(message);
    spokenFrom.push(opts?.from);
  },
}));

import InlineConfirm from "./InlineConfirm.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  spoken.length = 0;
  spokenFrom.length = 0;
});

/** happy-dom has no :focus-visible; stand in for the browser's verdict. */
function asKeyboardFocus(el: HTMLElement) {
  const real = el.matches.bind(el);
  vi.spyOn(el, "matches").mockImplementation((sel: string) => sel === ":focus-visible" || real(sel));
}

describe("InlineConfirm", () => {
  it("shows the resting label and is not armed initially", () => {
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} },
    });
    const btn = screen.getByTestId("inline-confirm");
    expect(btn.textContent).toMatch(/Stornieren/);
    expect(btn.getAttribute("data-armed")).toBeNull();
  });

  it("first click arms (label swap, data-armed) without confirming", async () => {
    const onConfirm = vi.fn();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.getAttribute("data-armed")).toBe("true");
    expect(btn.textContent).toMatch(/Wirklich stornieren\?/);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("second click confirms exactly once and disarms", async () => {
    const onConfirm = vi.fn();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    await fireEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(btn.getAttribute("data-armed")).toBeNull();
  });

  it("a double click takes one step: it arms, or it confirms once and does not arm again", async () => {
    const onConfirm = vi.fn();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm } });
    const btn = screen.getByTestId("inline-confirm");
    const tripleClick = async () => {
      for (const detail of [1, 2, 3]) await fireEvent.click(btn, { detail });
    };
    await tripleClick();
    expect(btn.getAttribute("data-armed")).toBe("true");
    expect(onConfirm).not.toHaveBeenCalled();
    await tripleClick();
    expect(btn.getAttribute("data-armed")).toBeNull();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("a double tap that reports two single clicks takes one step; a later tap confirms", async () => {
    const now = vi.spyOn(performance, "now");
    const onConfirm = vi.fn();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm } });
    const btn = screen.getByTestId("inline-confirm");
    const tapAt = async (ms: number, pointerType = "touch") => {
      now.mockReturnValue(ms);
      const down = new Event("pointerdown", { bubbles: true });
      Object.defineProperty(down, "pointerType", { value: pointerType });
      btn.dispatchEvent(down);
      await fireEvent.click(btn, { detail: 1 });
    };
    await tapAt(1000);
    // Each tap extends the gesture: a quick row of them never confirms.
    for (const ms of [1200, 1400, 1600]) await tapAt(ms);
    expect(btn.getAttribute("data-armed")).toBe("true");
    expect(onConfirm).not.toHaveBeenCalled();
    await tapAt(2200);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    // A mouse counts its clicks itself: two single clicks are two gestures.
    await tapAt(3000, "mouse");
    await tapAt(3100, "mouse");
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it("a held Enter counts as one press: its repeats are cancelled, armed or not", async () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    const btn = screen.getByTestId("inline-confirm");
    // fireEvent returns false when the default (the click) was prevented.
    expect(await fireEvent.keyDown(btn, { key: "Enter" })).toBe(true);
    expect(await fireEvent.keyDown(btn, { key: "Enter", repeat: true })).toBe(false);
    await fireEvent.click(btn);
    expect(await fireEvent.keyDown(btn, { key: "Enter", repeat: true })).toBe(false);
    expect(btn.getAttribute("data-armed")).toBe("true");
  });

  it("Esc disarms without confirming", async () => {
    const onConfirm = vi.fn();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Aufheben", onConfirm } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.getAttribute("data-armed")).toBe("true");
    await fireEvent.keyDown(btn, { key: "Escape" });
    expect(btn.getAttribute("data-armed")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("blur disarms", async () => {
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} },
    });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.getAttribute("data-armed")).toBe("true");
    await fireEvent.blur(btn);
    expect(btn.getAttribute("data-armed")).toBeNull();
  });

  it("a click that brings no focus (Safari) takes it, so moving on and Escape disarm", async () => {
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, armedTimeout: 4000 },
    });
    const btn = screen.getByTestId("inline-confirm");
    const elsewhere = document.body.appendChild(document.createElement("button"));
    expect(document.activeElement).not.toBe(btn);
    await fireEvent.click(btn, { detail: 1 });
    expect(btn.getAttribute("data-armed")).toBe("true");
    expect(document.activeElement).toBe(btn);
    // happy-dom calls every focused element :focus-visible; the window runs all the same.
    expect(btn.hasAttribute("data-held")).toBe(false);
    elsewhere.focus();
    flushSync();
    expect(btn.getAttribute("data-armed")).toBeNull();
    await fireEvent.click(btn, { detail: 1 });
    expect(btn.getAttribute("data-armed")).toBe("true");
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(btn.getAttribute("data-armed")).toBeNull();
    elsewhere.remove();
  });

  it("stays focusable by mouse in Safari, so the second click confirms instead of arming again", async () => {
    const onConfirm = vi.fn();
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm },
    });
    const btn = screen.getByTestId("inline-confirm");
    // WebKit's rule: a press focuses a button only when it carries a tabindex
    // of its own; without one the press takes focus off whatever has it.
    const press = async () => {
      if (btn.hasAttribute("tabindex")) btn.focus();
      else (document.activeElement as HTMLElement | null)?.blur();
      flushSync();
      await fireEvent.click(btn, { detail: 1 });
    };
    await press();
    expect(btn.getAttribute("data-armed")).toBe("true");
    await press();
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("custom confirmLabel overrides the default", async () => {
    render(InlineConfirm, {
      props: {
        "data-testid": "inline-confirm",
        label: "Aufheben",
        confirmLabel: "Befreiung wirklich aufheben?",
        onConfirm: () => {},
      },
    });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.textContent).toMatch(/Befreiung wirklich aufheben\?/);
  });

  it("arming speaks the armed label through the shared announcer, not a live span in the button", async () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    const btn = screen.getByTestId("inline-confirm");
    expect(btn.querySelector("[aria-live]")).toBeNull();
    await fireEvent.click(btn);
    expect(spoken).toEqual(["Wirklich stornieren?"]);
    // from the button itself, so inside a modal sheet the region is in the sheet
    expect(spokenFrom).toEqual([btn]);
  });

  it("the armed fill reads the on-critical role, not a literal white", async () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.className).toMatch(/\bbg-severity-critical text-severity-critical-foreground\b/);
  });

  it("uses the hit-area utility, not a hand-written coarse-pointer box", () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    const cls = screen.getByTestId("inline-confirm").className;
    expect(cls).toMatch(/\bhit-area\b/);
    expect(cls).not.toMatch(/pointer-coarse/);
  });

  it("disabled: click does nothing", async () => {
    const onConfirm = vi.fn();
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", disabled: true, onConfirm },
    });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.getAttribute("data-armed")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("InlineConfirm armedTimeout (self-disarm)", () => {
  it("0 (default) keeps today: armed until blur, no drain, no timer", async () => {
    vi.useFakeTimers();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    vi.advanceTimersByTime(60_000);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBe("true");
    expect(btn.querySelector("[data-slot=inline-confirm-drain]")).toBeNull();
    expect(btn.style.getPropertyValue("--confirm-window")).toBe("");
  });

  it("disarms itself after the timeout without confirming", async () => {
    vi.useFakeTimers();
    const onConfirm = vi.fn();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm, armedTimeout: 4000 } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.querySelector("[data-slot=inline-confirm-drain]")).not.toBeNull();
    expect(btn.style.getPropertyValue("--confirm-window")).toBe("4000ms");
    vi.advanceTimersByTime(3999);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBe("true");
    vi.advanceTimersByTime(1);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBeNull();
    expect(btn.querySelector("[data-slot=inline-confirm-drain]")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("holds the window while the pointer rests on the button, resumes with the time left", async () => {
    vi.useFakeTimers();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, armedTimeout: 4000 } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    vi.advanceTimersByTime(3000);
    await fireEvent.pointerEnter(btn);
    expect(btn.hasAttribute("data-held")).toBe(true);
    vi.advanceTimersByTime(10_000);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBe("true");
    await fireEvent.pointerLeave(btn);
    expect(btn.hasAttribute("data-held")).toBe(false);
    vi.advanceTimersByTime(999);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBe("true");
    vi.advanceTimersByTime(1);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBeNull();
  });

  it("holds the window while KEYBOARD focus is on the button; mouse focus does not hold", async () => {
    vi.useFakeTimers();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, armedTimeout: 4000 } });
    const btn = screen.getByTestId("inline-confirm");
    // Mouse: focus without :focus-visible, the window runs.
    await fireEvent.focus(btn);
    await fireEvent.click(btn);
    expect(btn.hasAttribute("data-held")).toBe(false);
    vi.advanceTimersByTime(4000);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBeNull();
    // Keyboard: the browser says :focus-visible, the window holds.
    asKeyboardFocus(btn);
    await fireEvent.focus(btn);
    await fireEvent.click(btn);
    expect(btn.hasAttribute("data-held")).toBe(true);
    vi.advanceTimersByTime(30_000);
    flushSync();
    expect(btn.getAttribute("data-armed")).toBe("true");
  });

  it("Escape and blur still disarm before the timeout", async () => {
    vi.useFakeTimers();
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, armedTimeout: 4000 } });
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    await fireEvent.keyDown(btn, { key: "Escape" });
    expect(btn.getAttribute("data-armed")).toBeNull();
    await fireEvent.click(btn);
    await fireEvent.blur(btn);
    expect(btn.getAttribute("data-armed")).toBeNull();
  });

  it("the drain is hidden under reduced motion while the timeout still applies", () => {
    // happy-dom does not evaluate @media, so assert the stylesheet contract.
    const src = readFileSync(resolve(__dirname, "InlineConfirm.svelte"), "utf8");
    expect(src).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.confirm-drain\s*\{\s*display: none;/);
  });
});

describe("InlineConfirm consequence", () => {
  it("reserves the line at rest and links it through aria-describedby while armed", async () => {
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, consequence: "Die Rechnung bekommt eine Storno-Gegenzeile." },
    });
    const btn = screen.getByTestId("inline-confirm");
    const line = document.querySelector("[data-slot=inline-confirm-consequence]")!;
    expect(line).not.toBeNull();
    expect(line.hasAttribute("data-shown")).toBe(false);
    expect(btn.getAttribute("aria-describedby")).toBeNull();
    await fireEvent.click(btn);
    expect(line.hasAttribute("data-shown")).toBe(true);
    expect(btn.getAttribute("aria-describedby")).toBe(line.id);
  });

  it("with armedTimeout: described while the window runs, hidden and undescribed when it closes", async () => {
    vi.useFakeTimers();
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, armedTimeout: 3000, consequence: "Bucht eine Gegenzeile." },
    });
    const btn = screen.getByTestId("inline-confirm");
    const line = document.querySelector("[data-slot=inline-confirm-consequence]")!;
    await fireEvent.click(btn);
    expect(spoken).toEqual(["Wirklich stornieren? Bucht eine Gegenzeile."]);
    vi.advanceTimersByTime(2999);
    flushSync();
    expect(btn.getAttribute("aria-describedby")).toBe(line.id);
    expect(line.hasAttribute("data-shown")).toBe(true);
    vi.advanceTimersByTime(1);
    flushSync();
    expect(btn.getAttribute("aria-describedby")).toBeNull();
    expect(line.hasAttribute("data-shown")).toBe(false);
  });

  it("placement reserve (default) is a grid that keeps the row; align end by default", () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, consequence: "x" } });
    const host = document.querySelector("[data-slot=inline-confirm]")!;
    expect(host.getAttribute("data-placement")).toBe("reserve");
    expect(host.className).toMatch(/inline-grid/);
    expect(host.className).toMatch(/justify-items-end/);
    const line = document.querySelector("[data-slot=inline-confirm-consequence]")!;
    expect(line.className).toMatch(/text-end/);
    expect(line.className).not.toMatch(/absolute/);
  });

  it("placement overlay reserves nothing: the line is absolute, start-aligned when asked", async () => {
    render(InlineConfirm, {
      props: {
        "data-testid": "inline-confirm",
        label: "Stornieren",
        onConfirm: () => {},
        consequence: "Bucht eine Gegenzeile.",
        consequencePlacement: "overlay",
        align: "start",
      },
    });
    const host = document.querySelector("[data-slot=inline-confirm]")!;
    expect(host.getAttribute("data-placement")).toBe("overlay");
    expect(host.className).not.toMatch(/inline-grid/);
    const line = document.querySelector("[data-slot=inline-confirm-consequence]")!;
    expect(line.className).toMatch(/\babsolute\b/);
    expect(line.className).toMatch(/\bstart-0\b/);
    expect(line.className).toMatch(/text-start/);
    const btn = screen.getByTestId("inline-confirm");
    await fireEvent.click(btn);
    expect(btn.getAttribute("aria-describedby")).toBe(line.id);
  });

  it("without a consequence the control renders bare, as today", () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    expect(document.querySelector("[data-slot=inline-confirm]")).toBeNull();
    expect(document.querySelector("[data-slot=inline-confirm-consequence]")).toBeNull();
  });
});

/** Place the button and give the overlay line a width, as layout would. */
function placeOverlay(btn: HTMLElement, rect: { left: number; right: number }, lineWidth: number) {
  vi.spyOn(btn, "getBoundingClientRect").mockReturnValue({
    ...rect,
    top: 0,
    bottom: 36,
    width: rect.right - rect.left,
    height: 36,
    x: rect.left,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect);
  const line = document.querySelector<HTMLElement>("[data-slot=inline-confirm-consequence]")!;
  Object.defineProperty(line, "offsetWidth", { configurable: true, value: lineWidth });
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(390);
  return line;
}

describe("InlineConfirm overlay flip", () => {
  const props = {
    "data-testid": "inline-confirm",
    label: "Stornieren",
    onConfirm: () => {},
    consequence: "Bucht eine Gegenzeile und hebt den Beitrag auf.",
    consequencePlacement: "overlay" as const,
  };

  it("an end-aligned line that would leave the viewport on the left flips to start", async () => {
    render(InlineConfirm, { props });
    const btn = screen.getByTestId("inline-confirm");
    const line = placeOverlay(btn, { left: 16, right: 101 }, 240);
    await fireEvent.click(btn);
    const host = document.querySelector("[data-slot=inline-confirm]")!;
    expect(host.getAttribute("data-align")).toBe("start");
    expect(line.className).toMatch(/\bstart-0\b/);
  });

  it("keeps the asked side when it fits, and when neither side fits", async () => {
    render(InlineConfirm, { props });
    const btn = screen.getByTestId("inline-confirm");
    const host = document.querySelector("[data-slot=inline-confirm]")!;
    placeOverlay(btn, { left: 280, right: 365 }, 240);
    await fireEvent.click(btn);
    expect(host.getAttribute("data-align")).toBe("end");
    btn.blur();
    await fireEvent.blur(btn);
    // a line wider than either side's room: no flip, the cap handles width
    placeOverlay(btn, { left: 150, right: 235 }, 358);
    await fireEvent.click(btn);
    expect(host.getAttribute("data-align")).toBe("end");
  });

  it("reserve placement never flips", async () => {
    render(InlineConfirm, { props: { ...props, consequencePlacement: "reserve" } });
    const btn = screen.getByTestId("inline-confirm");
    placeOverlay(btn, { left: 16, right: 101 }, 240);
    await fireEvent.click(btn);
    expect(document.querySelector("[data-slot=inline-confirm]")!.getAttribute("data-align")).toBe("end");
  });
});

describe("InlineConfirm reserveArmedWidth", () => {
  it("off (default): one label, today's markup", () => {
    render(InlineConfirm, { props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {} } });
    expect(document.querySelector("[data-slot=inline-confirm-label-stack]")).toBeNull();
  });

  it("stacks both labels in one cell; only the active one is named", async () => {
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, reserveArmedWidth: true },
    });
    const stack = document.querySelector<HTMLElement>("[data-slot=inline-confirm-label-stack]")!;
    expect(stack.className).toMatch(/inline-grid/);
    expect(stack.className).toMatch(/\[&>\*\]:\[grid-area:1\/1\]/);
    const [rest, armedLayer] = [...stack.children] as HTMLElement[];
    expect(rest!.textContent).toBe("Stornieren");
    expect(armedLayer!.textContent).toBe("Wirklich stornieren?");
    expect(screen.getByRole("button", { name: "Stornieren" })).toBeTruthy();
    expect(armedLayer!.getAttribute("aria-hidden")).toBe("true");
    expect(armedLayer!.className).toMatch(/\binvisible\b/);

    await fireEvent.click(screen.getByTestId("inline-confirm"));
    expect(screen.getByRole("button", { name: "Wirklich stornieren?" })).toBeTruthy();
    expect(rest!.getAttribute("aria-hidden")).toBe("true");
    expect(rest!.className).toMatch(/\binvisible\b/);
    expect(armedLayer!.getAttribute("aria-hidden")).toBeNull();
  });

  it("fades the arriving label in; the leaving one is gone at once", async () => {
    render(InlineConfirm, {
      props: { "data-testid": "inline-confirm", label: "Stornieren", onConfirm: () => {}, reserveArmedWidth: true },
    });
    const button = screen.getByTestId("inline-confirm");
    // It presses like every other control, and the press eases.
    expect(button.classList.contains("press-scale")).toBe(true);
    expect(button.className).toMatch(/transition-\[[^\]]*\bscale\b[^\]]*\]/);
    const [rest, armedLayer] = [...document.querySelector("[data-slot=inline-confirm-label-stack]")!.children] as HTMLElement[];
    await fireEvent.click(button);
    expect(armedLayer!.className).toMatch(/transition-opacity/);
    expect(armedLayer!.className).not.toMatch(/\binvisible\b|opacity-0/);
    expect(rest!.className).toMatch(/\binvisible opacity-0\b/);
    expect(rest!.className).not.toMatch(/transition-opacity/);
  });
});
