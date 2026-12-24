/**
 * Switch: role and state, the value contract (C-CHECKED-1: write, read back,
 * fire once from the handler), the pending and read-only blocks, the refusal
 * of a bound revert, the unchecked form value and joining a Field.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { Switch, type SwitchThumbGlyph } from "./index.js";
import { AURORA_CONTEXT_KEY, createAuroraContext, setAuroraFallback } from "../_shared/aurora-context.js";
import Harness from "./SwitchHarness.test.svelte";
import ResetHarness from "./SwitchResetHarness.test.svelte";

afterEach(() => cleanup());

const input = () => screen.getByRole("switch") as HTMLInputElement;
const thumb = (c: HTMLElement) => c.querySelector('[data-slot="switch-thumb"]')!;

/** The control writes in a timer, after the browser's own reset. */
async function reset(form: HTMLFormElement) {
  form.reset();
  await new Promise((r) => setTimeout(r));
  flushSync();
}

describe("Switch", () => {
  it("is a native checkbox with role switch, named by its label", () => {
    render(Switch, { props: { "aria-label": "Weekly digest" } });
    expect(input().type).toBe("checkbox");
    expect(input().checked).toBe(false);
    expect(screen.getByRole("switch", { name: "Weekly digest" })).toBeTruthy();
  });

  it("writes, reads back and fires once on a person's change", async () => {
    const onCheckedChange = vi.fn();
    render(Harness, { props: { onCheckedChange } });
    await fireEvent.click(input());
    expect(input().checked).toBe(true);
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("read-only and off does not stop the form, though it is required", () => {
    render(Switch, { props: { "aria-label": "x", required: true, readonly: true } });
    expect(input().checkValidity()).toBe(true);
    cleanup();
    render(Switch, { props: { "aria-label": "x", required: true } });
    expect(input().checkValidity()).toBe(false);
  });

  it("a function binding that refuses sees no callback and the input stays off", async () => {
    const onCheckedChange = vi.fn();
    const { container } = render(Harness, { props: { mode: "function", refuse: true, onCheckedChange } });
    await fireEvent.click(input());
    expect(input().checked).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(thumb(container).hasAttribute("data-refusing")).toBe(true);
  });

  it("ignores activation while pending or read-only, and Enter never toggles", async () => {
    render(Switch, { props: { "aria-label": "x", pending: true } });
    await fireEvent.click(input());
    expect(input().checked).toBe(false);
    expect(input().getAttribute("aria-busy")).toBe("true");
    cleanup();
    render(Switch, { props: { "aria-label": "x", readonly: true, checked: true } });
    await fireEvent.click(input());
    expect(input().checked).toBe(true);
    expect(input().getAttribute("aria-readonly")).toBe("true");
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    input().dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
  });

  it("a bound revert during pending travels back and plays the refusal", async () => {
    const { container, component } = render(Harness);
    await fireEvent.click(input());
    component.start();
    flushSync();
    expect(thumb(container).hasAttribute("data-refusing")).toBe(false);
    component.fail();
    flushSync();
    await tick();
    expect(input().checked).toBe(false);
    expect(thumb(container).hasAttribute("data-refusing")).toBe(true);
  });

  it("a one-way 'revert' leaves the switch flipped (documented: bind it)", async () => {
    const { component } = render(Harness, { props: { mode: "oneway" } });
    await fireEvent.click(input());
    component.start();
    component.fail();
    flushSync();
    expect(component.read()).toBe(true);
    expect(input().checked).toBe(true);
  });

  it("submits uncheckedValue under its name only while off", async () => {
    const { container } = render(Switch, {
      props: { "aria-label": "x", name: "digest", uncheckedValue: "no" },
    });
    const hidden = () => container.querySelector<HTMLInputElement>('input[type="hidden"]');
    expect(hidden()?.name).toBe("digest");
    expect(hidden()?.value).toBe("no");
    await fireEvent.click(input());
    expect(hidden()).toBeNull();
  });

  it("joins a Field: label, description and error reach the input", () => {
    render(Harness, { props: { inField: true } });
    const el = input();
    expect(el.id).toBe("sw");
    expect(screen.getByRole("switch", { name: "Weekly digest" })).toBe(el);
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(el.getAttribute("aria-describedby")).toBeTruthy();
  });

  it("is named by its label alone; the description is only its description", () => {
    render(Harness, { props: { description: "Sent every Monday." } });
    expect(screen.getByRole("switch", { name: "Weekly digest", description: "Sent every Monday." })).toBe(input());
  });

  it("with a description, a caller's aria-label and a Field's label still name it", () => {
    render(Switch, { props: { "aria-label": "Digest", description: "Sent every Monday." } });
    expect(screen.getByRole("switch", { name: "Digest", description: "Sent every Monday." })).toBe(input());
    cleanup();
    render(Harness, { props: { inField: true, description: "Sent every Monday." } });
    expect(screen.getByRole("switch", { name: "Weekly digest" })).toBe(input());
  });

  it("shows the state words beside the track", async () => {
    const { container } = render(Switch, { props: { "aria-label": "x", stateLabel: true } });
    const state = container.querySelector('[data-slot="switch-state"]')!;
    expect(state.textContent).toBe("Off");
    await fireEvent.click(input());
    expect(state.textContent).toBe("On");
  });

  it("form reset brings the input back to the initial state, even when it is already there", async () => {
    const form = document.body.appendChild(document.createElement("form"));
    const { container } = render(Switch, { props: { "aria-label": "x", checked: true }, target: form });
    await reset(form);
    expect(input().checked).toBe(true);
    expect(container.querySelector('[data-slot="switch"]')!.getAttribute("data-state")).toBe("checked");
    await fireEvent.click(input());
    expect(input().checked).toBe(false);
    await reset(form);
    expect(input().checked).toBe(true);
    form.remove();
  });

  it("a caller that writes in its own reset listener keeps its value, and the input shows it", async () => {
    const { container } = render(ResetHarness);
    await reset(container.querySelector("form")!);
    expect(input().checked).toBe(false);
    expect(container.querySelector('[data-slot="switch"]')!.getAttribute("data-state")).toBe("unchecked");
  });
});

describe("Switch thumbGlyph", () => {
  const look = (c: HTMLElement) => ({
    check: !!c.querySelector('[data-slot="switch-glyph"]'),
    marks: !!c.querySelector('[data-slot="switch-marks"]'),
  });
  const withLook = (switchThumbGlyph: SwitchThumbGlyph) =>
    new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ switchThumbGlyph })]]);
  afterEach(() => setAuroraFallback());

  it("draws check by default: a check on the thumb while on, no marks", () => {
    const { container } = render(Switch, { props: { "aria-label": "x", checked: true } });
    expect(look(container)).toEqual({ check: true, marks: false });
  });

  it("each value per use: check, plain, marks", () => {
    const seen = (["check", "plain", "marks"] as const).map((thumbGlyph) => {
      const { container } = render(Switch, { props: { "aria-label": "x", checked: true, thumbGlyph } });
      const out = look(container);
      cleanup();
      return out;
    });
    expect(seen).toEqual([
      { check: true, marks: false },
      { check: false, marks: false },
      { check: false, marks: true },
    ]);
  });

  it("takes the app-wide default from the context, and from a host fallback", () => {
    const { container } = render(Switch, { props: { "aria-label": "x", checked: true }, context: withLook("marks") });
    expect(look(container)).toEqual({ check: false, marks: true });
    cleanup();
    setAuroraFallback({ switchThumbGlyph: "plain" });
    const other = render(Switch, { props: { "aria-label": "x", checked: true } });
    expect(look(other.container)).toEqual({ check: false, marks: false });
  });

  it("the prop wins over the app-wide default", () => {
    const { container } = render(Switch, {
      props: { "aria-label": "x", checked: true, thumbGlyph: "check" },
      context: withLook("marks"),
    });
    expect(look(container)).toEqual({ check: true, marks: false });
  });

  it("a provider beats the host fallback, and a provider without the field draws check", () => {
    setAuroraFallback({ switchThumbGlyph: "plain" });
    const { container } = render(Switch, { props: { "aria-label": "x", checked: true }, context: withLook("marks") });
    expect(look(container)).toEqual({ check: false, marks: true });
    cleanup();
    const bare = render(Switch, {
      props: { "aria-label": "x", checked: true },
      context: new Map([[AURORA_CONTEXT_KEY, createAuroraContext({})]]),
    });
    expect(look(bare.container)).toEqual({ check: true, marks: false });
  });
});
