/**
 * Button `charge`: the completion moment plays only for a completion the
 * person made. Mounted already complete (a prefill), or completed quietly
 * (`chargeQuiet`: a late browser restore, an autofill), it shows full
 * without the moment.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { createRawSnippet, flushSync } from "svelte";
import Button from "./button.svelte";

const label = createRawSnippet(() => ({ render: () => "<span>Weiter</span>" }));
const frame = () => new Promise((r) => setTimeout(r, 40));
afterEach(cleanup);

describe("Button charge: the completion moment", () => {
  it("mounted already at 1 (a prefill): full, without the moment", async () => {
    render(Button, { props: { children: label, charge: 1 } });
    await frame();
    flushSync();
    const btn = screen.getByRole("button");
    expect(btn.getAttribute("data-charge")).toBe("full");
    expect(btn.hasAttribute("data-charge-pop")).toBe(false);
  });

  it("reaching 1 after the first frame plays the moment; chargeQuiet does not", async () => {
    const r = render(Button, { props: { children: label, charge: 0.5 } });
    await frame();
    await r.rerender({ children: label, charge: 1 });
    flushSync();
    expect(screen.getByRole("button").getAttribute("data-charge-pop")).not.toBe(null);
    cleanup();
    const q = render(Button, { props: { children: label, charge: 0.5 } });
    await frame();
    await q.rerender({ children: label, charge: 1, chargeQuiet: true });
    flushSync();
    expect(screen.getByRole("button").hasAttribute("data-charge-pop")).toBe(false);
  });

  it("reduced motion still marks the moment, so the CSS can play the 150 ms flash", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("prefers-reduced-motion: reduce"),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      const r = render(Button, { props: { children: label, charge: 0.5 } });
      await frame();
      await r.rerender({ children: label, charge: 1 });
      flushSync();
      expect(screen.getByRole("button").hasAttribute("data-charge-pop")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("only the pop's own animationend on the button clears it, never a child's", async () => {
    const r = render(Button, { props: { children: label, charge: 0.5 } });
    await frame();
    await r.rerender({ children: label, charge: 1 });
    flushSync();
    const btn = screen.getByRole("button");
    const child = btn.querySelector("span")!;
    const end = (target: Element, animationName: string) => {
      const e = new Event("animationend", { bubbles: true }) as Event & { animationName: string };
      Object.defineProperty(e, "animationName", { value: animationName });
      target.dispatchEvent(e);
    };
    end(child, "done-bloom");
    end(btn, "spin");
    expect(btn.hasAttribute("data-charge-pop")).toBe(true);
    end(btn, "done-bloom");
    expect(btn.hasAttribute("data-charge-pop")).toBe(false);
  });

  it("plays the done knobs: under a pick that names none (A) there is nothing to mark", async () => {
    const style = "--done-moment: none; --done-moment-mark: none";
    const r = render(Button, { props: { children: label, charge: 0.5, style } });
    await frame();
    await r.rerender({ children: label, charge: 1, style });
    flushSync();
    const btn = screen.getByRole("button");
    expect(btn.getAttribute("data-charge")).toBe("full");
    expect(btn.hasAttribute("data-charge-pop")).toBe(false);
  });

  it("under a pick with a host and a mark (B), the pop clears once both have ended", async () => {
    const style = "--done-moment: done-bloom; --done-moment-mark: done-glow";
    const r = render(Button, { props: { children: label, charge: 0.5, style } });
    await frame();
    await r.rerender({ children: label, charge: 1, style });
    flushSync();
    const btn = screen.getByRole("button");
    const end = (animationName: string) => {
      const e = new Event("animationend", { bubbles: true }) as Event & { animationName: string };
      Object.defineProperty(e, "animationName", { value: animationName });
      btn.dispatchEvent(e);
    };
    expect(btn.hasAttribute("data-charge-pop")).toBe(true);
    end("done-bloom");
    expect(btn.hasAttribute("data-charge-pop")).toBe(true);
    end("done-glow");
    expect(btn.hasAttribute("data-charge-pop")).toBe(false);
  });

  it("a moment that never ends (cancelled while hidden) still clears", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const r = render(Button, { props: { children: label, charge: 0.5 } });
      await vi.advanceTimersByTimeAsync(40);
      await r.rerender({ children: label, charge: 1 });
      flushSync();
      const btn = screen.getByRole("button");
      expect(btn.hasAttribute("data-charge-pop")).toBe(true);
      await vi.advanceTimersByTimeAsync(1300);
      expect(btn.hasAttribute("data-charge-pop")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Button charge from several fields", () => {
  it("is as far as the least complete one, and quiet only when every one is", async () => {
    const { registerChargeSource } = await import("./charge-source.js");
    const a = ({ value: 1, quiet: false, from: null });
    const b = ({ value: 0.5, quiet: true, from: null });
    const offA = registerChargeSource("datum", a);
    const offB = registerChargeSource("betrag", b);
    render(Button, { props: { children: label, chargeFor: ["datum", "betrag"] } });
    await frame();
    flushSync();
    const btn = screen.getByRole("button");
    expect(btn.getAttribute("data-charge")).toBe("charging");
    const wash = btn.querySelector<HTMLElement>("[data-slot=button-charge]")!;
    expect(Number(wash.style.getPropertyValue("--charge"))).toBeCloseTo(0.45);
    offB();
    const offB2 = registerChargeSource("betrag", { value: 1, quiet: true, from: null });
    flushSync();
    expect(btn.getAttribute("data-charge")).toBe("full");
    // The date was typed: not every source is quiet, so the moment plays.
    expect(btn.hasAttribute("data-charge-pop")).toBe(true);
    offA();
    offB2();
  });
});

describe("Button charge: a binding that cannot work says so in dev", () => {
  const settle = () => new Promise((r) => setTimeout(r, 700));
  const errors = () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    return { spy, text: () => spy.mock.calls.map((c) => String(c[0])).join("\n") };
  };

  it("chargeFor an id no field has: names the id and the fix", async () => {
    const e = errors();
    render(Button, { props: { children: label, chargeFor: "iban" } });
    await settle();
    expect(e.text()).toMatch(/chargeFor="iban": no smart field with id="iban"/);
    expect(e.text()).toMatch(/Give the field that id, or pass charge=/);
    e.spy.mockRestore();
  });

  it("a field that mounts LATER (a wizard step) raises no false alarm", async () => {
    const e = errors();
    render(Button, { props: { children: label, chargeFor: "late" } });
    await new Promise((r) => setTimeout(r, 300));
    const { registerChargeSource } = await import("./charge-source.js");
    const release = registerChargeSource("late", { value: 0.5, quiet: false, from: null });
    await settle();
    expect(e.spy).not.toHaveBeenCalled();
    release();
    e.spy.mockRestore();
  });

  it("both chargeFor and charge: pick one", async () => {
    const e = errors();
    // @ts-expect-error charge and chargeFor together are a type error; the dev error is the second net
    render(Button, { props: { children: label, chargeFor: "iban", charge: 0.5 } });
    await settle();
    expect(e.text()).toMatch(/pick one/);
    e.spy.mockRestore();
  });

  it("a charge that is not a progress (NaN): names chargeFor as the fix", async () => {
    const e = errors();
    render(Button, { props: { children: label, charge: Number.NaN } });
    await settle();
    expect(e.text()).toMatch(/is not a progress 0\.\.1.*chargeFor/s);
    e.spy.mockRestore();
  });

  it("a moment with nothing to charge from", async () => {
    const e = errors();
    // @ts-expect-error a moment without a source is a type error; the dev error is the second net
    render(Button, { props: { children: label, chargeMoment: "fly" } });
    await settle();
    expect(e.text()).toMatch(/nothing to charge from/);
    e.spy.mockRestore();
  });

  it("a correct number binding is silent", async () => {
    const e = errors();
    render(Button, { props: { children: label, charge: 0.4 } });
    await settle();
    expect(e.spy).not.toHaveBeenCalled();
    e.spy.mockRestore();
  });
});
