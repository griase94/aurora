/**
 * A control inside a Field refuses a key, or changes a number: the Field says
 * why where its description stands, a key's reason until the next edit or for
 * three seconds, a number's until the next edit.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import Harness from "./field-refusal.test.svelte";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../a11y/announce", () => ({ announce }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  announce.mockClear();
  vi.useRealTimers();
});

const REASON = "Digits only.";
const HELP = "On the card.";

function setup(props: Record<string, unknown> = {}) {
  const { container, rerender } = render(Harness, { props });
  const input = container.querySelector("input")!;
  const field = container.querySelector('[data-slot="field"]')!;
  return {
    input,
    field,
    rerender,
    reason: () => field.querySelector('[data-slot="field-refusal"]')?.textContent?.trim(),
    /** The sentences that describe the control, as a screen reader joins them. */
    described: () =>
      (input.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
        .join(" "),
    key(ch: string) {
      input.focus();
      const kept = input.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data: ch,
          cancelable: true,
          bubbles: true,
        }),
      );
      if (kept) {
        input.value += ch;
        input.dispatchEvent(
          new InputEvent("input", { inputType: "insertText", data: ch, bubbles: true }),
        );
      }
      flushSync();
    },
  };
}

describe("a key the control refuses", () => {
  it("is explained where the description stands, and the field stays valid", () => {
    const f = setup({ description: HELP });
    f.key("x");
    expect(f.reason()).toBe(REASON);
    expect(f.described()).toBe(REASON);
    expect(f.field.textContent).not.toContain(HELP);
    expect(f.input.getAttribute("aria-invalid")).toBeNull();
    expect(f.field.hasAttribute("data-invalid")).toBe(false);
  });

  it("is spoken once, by the control: the sentence stands in no live region", () => {
    const f = setup();
    f.key("x");
    expect(announce).toHaveBeenCalledExactlyOnceWith(REASON, expect.anything());
    for (const region of f.field.querySelectorAll("[aria-live]"))
      expect(region.textContent!.trim()).toBe("");
  });

  it("gives the place back with the next key that is taken", () => {
    const f = setup({ description: HELP });
    f.key("x");
    f.key("4");
    expect(f.reason()).toBeUndefined();
    expect(f.described()).toBe(HELP);
  });

  it("gives it back after three seconds, counted from the last refusal", () => {
    const f = setup({ description: HELP });
    f.key("x");
    vi.advanceTimersByTime(2000);
    f.key("y");
    vi.advanceTimersByTime(2000);
    flushSync();
    expect(f.reason()).toBe(REASON);
    vi.advanceTimersByTime(1000);
    flushSync();
    expect(f.reason()).toBeUndefined();
    expect(f.described()).toBe(HELP);
  });

  it("stands beside a description that is kept", () => {
    const f = setup({ description: HELP, keepDescription: true });
    f.key("x");
    expect(f.described()).toBe(`${HELP} ${REASON}`);
  });

  it("uses the room a form keeps under a field with nothing to say", () => {
    // `data-line` is what the form's rhythm reads.
    const f = setup();
    expect(f.field.getAttribute("data-line")).toBe("empty");
    f.key("x");
    expect(f.field.getAttribute("data-line")).toBe("text");
    f.key("4");
    expect(f.field.getAttribute("data-line")).toBe("empty");
  });

  it("stays quiet under an error of the field, and under the submit guard's sentence", async () => {
    const f = setup({ error: "Unknown number." });
    f.key("x");
    expect(f.reason()).toBeUndefined();
    expect(f.described()).toBe("Unknown number.");

    await f.rerender({ error: undefined });
    f.key("x");
    f.input.dispatchEvent(
      new CustomEvent("fieldproblem", {
        bubbles: true,
        cancelable: true,
        detail: { message: "We still need this." },
      }),
    );
    flushSync();
    expect(f.reason()).toBeUndefined();
    expect(f.described()).toBe("We still need this.");
  });

  it("is said by the innermost field only, a FieldGroup or a Field", () => {
    const outer = setup({ kind: "group" });
    outer.key("x");
    expect(outer.reason()).toBeUndefined();
    expect(outer.field.querySelector('[data-slot="field-group"]')!.textContent).toContain(REASON);
    cleanup();

    const inner = setup({ kind: "grouped" });
    inner.key("x");
    expect(inner.reason()).toBe(REASON);
    const group = inner.field.closest('[data-slot="field-group"]')!;
    expect(group.textContent!.split(REASON)).toHaveLength(2);
  });

  it.each(["input", "group"])(
    "is explained for a text that arrives at once, a password manager's (%s)",
    (kind) => {
      const f = setup({ kind });
      f.input.value = "12x";
      f.input.dispatchEvent(new InputEvent("input", { bubbles: true }));
      flushSync();
      expect(f.input.value).toBe("12");
      expect(f.field.textContent).toContain(REASON);
    },
  );
});

describe("a number the control changes", () => {
  const SET = "Set to 24, the nearest value allowed.";
  async function typed(kind = "number") {
    const f = setup({ kind, description: HELP });
    f.input.focus();
    await tick();
    await fireEvent.input(f.input, { target: { value: "30" } });
    return f;
  }

  it("is explained by the Field too", async () => {
    const f = await typed();
    await fireEvent.blur(f.input);
    expect(f.input.value).toBe("24");
    expect(f.reason()).toBe(SET);
  });

  // Whoever tabs on looks at the next field: three seconds would pass unseen.
  describe.each(["number", "number-group"])("stands (%s)", (kind) => {
    async function changed() {
      const f = await typed(kind);
      await fireEvent.blur(f.input);
      vi.advanceTimersByTime(60_000);
      flushSync();
      expect(f.field.textContent).toContain(SET);
      return f;
    }

    it("until the next edit, typed or a step", async () => {
      const f = await changed();
      await fireEvent.input(f.input, { target: { value: "2" } });
      expect(f.field.textContent).not.toContain(SET);
      cleanup();
      const g = await changed();
      await fireEvent.keyDown(g.input, { key: "ArrowDown" });
      expect(g.input.value).toBe("23");
      expect(g.field.textContent).not.toContain(SET);
    });

    it("until the value moves on by itself: a new one from outside, a reset", async () => {
      const f = await changed();
      await f.rerender({ hours: 5 });
      expect(f.field.textContent).not.toContain(SET);
      cleanup();
      const g = await changed();
      g.input.form!.reset();
      vi.advanceTimersByTime(0);
      flushSync();
      expect(g.input.value).toBe("");
      expect(g.field.textContent).not.toContain(SET);
    });
  });

  it("waits for the press that left the field, so nothing moves under the pointer", async () => {
    const f = await typed();
    document.dispatchEvent(new Event("pointerdown"));
    await fireEvent.blur(f.input);
    expect(f.input.value).toBe("24");
    expect(f.reason()).toBeUndefined();
    document.dispatchEvent(new Event("pointerup"));
    vi.advanceTimersByTime(0);
    flushSync();
    expect(f.reason()).toBe(SET);
  });
});
