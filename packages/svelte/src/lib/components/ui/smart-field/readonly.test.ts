/**
 * Read-only smart fields (owner decision, 02.11.2026: a read-only field runs
 * no smart check and takes no focus when clicked). For each kind, with a
 * value that would make an editable field speak (a typo, a bank, a weekday,
 * a PLZ whose Ort does not match):
 *
 *  - no verdict (the status slot holds the lock), no chip and no line, at rest, after a keyboard focus and
 *    after the leave;
 *  - a pointer press neither focuses the field nor places a caret, and a
 *    label click's focus is given back at once;
 *  - Tab still reaches it (read-only is announced, the value is copyable by
 *    keyboard), and a double-click selects the whole value to copy.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));

import Harness from "./readonly.test.svelte";
import MoneyField from "../money-field/MoneyField.svelte";

if (typeof Element !== "undefined") {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value() {
      const a = {
        onfinish: null as null | (() => void),
        currentTime: 0,
        finished: Promise.resolve(),
        cancel() {},
        finish() {},
        play() {},
        pause() {},
      };
      setTimeout(() => a.onfinish?.(), 0);
      return a;
    },
  });
}

type Kind = "email" | "iban" | "money" | "date" | "postcode";
const KINDS: Kind[] = ["email", "iban", "money", "date", "postcode"];

const flush = async (ms = 10) => {
  await tick();
  await new Promise((r) => setTimeout(r, ms));
  flushSync();
};

function inputsOf(c: HTMLElement, kind: Kind): HTMLInputElement[] {
  return kind === "postcode"
    ? [
        c.querySelector<HTMLInputElement>("#ro-postcode")!,
        c.querySelector<HTMLInputElement>("#ro-city")!,
      ]
    : [c.querySelector<HTMLInputElement>("#ro")!];
}

/** What the field says: its lines' text, its chips, its status marks. The lock says nothing about the value. */
function voice(c: HTMLElement) {
  return {
    line: [...c.querySelectorAll("[data-smart-line]")]
      .map((l) => l.textContent?.trim() ?? "")
      .join(""),
    chips: c.querySelectorAll("[data-smart-chip]").length,
    status: [...c.querySelectorAll("[data-slot=smart-status]")]
      .map((s) => s.getAttribute("data-s"))
      .filter((s) => s && s !== "none" && s !== "lock"),
  };
}

function keyboardFocus(input: HTMLInputElement) {
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
  );
  input.focus();
}

afterEach(() => cleanup());

// The engines check after a real debounce, so these tests wait real time
// (up to about 4.5 s for PLZ and Ort together). A busy CI runner stretched
// that past vitest's 5 s default, hence the wider per-test timeout.
describe("read-only smart fields", { timeout: 20_000 }, () => {
  it.each(["email", "iban", "postcode"] as const)(
    "an editable %s field with the same values speaks (the control)",
    async (kind) => {
      const { container } = render(Harness, {
        props: { kind, readonly: false },
      });
      const [first] = inputsOf(container, kind);
      keyboardFocus(first!);
      await flush(1200);
      first!.blur();
      await flush(400);
      const v = voice(container);
      expect(
        v.line.length + v.chips + v.status.length,
        `${kind}: an editable field says something about its value`,
      ).toBeGreaterThan(0);
    },
  );

  for (const kind of KINDS) {
    describe(kind, () => {
      it("shows no status, no chip and no line, at rest, focused by keyboard and after the leave", async () => {
        const { container } = render(Harness, { props: { kind } });
        await flush(1200);
        expect(voice(container)).toEqual({ line: "", chips: 0, status: [] });
        for (const input of inputsOf(container, kind)) {
          keyboardFocus(input);
          await flush(1200);
          expect(document.activeElement, "Tab reaches it").toBe(input);
          expect(voice(container)).toEqual({ line: "", chips: 0, status: [] });
          input.blur();
          await flush(400);
          expect(voice(container)).toEqual({ line: "", chips: 0, status: [] });
        }
      });

      it("a pointer press neither focuses it nor places a caret; a label's focus is given back", async () => {
        const { container } = render(Harness, { props: { kind } });
        await flush();
        for (const input of inputsOf(container, kind)) {
          const press = new MouseEvent("mousedown", {
            bubbles: true,
            cancelable: true,
          });
          input.dispatchEvent(press);
          expect(press.defaultPrevented, "the press places no caret").toBe(
            true,
          );
          // A label click: the press lands on the label, its activation
          // focuses the input.
          const label = container.querySelector(`label[for="${input.id}"]`)!;
          label.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
          );
          input.focus();
          await flush();
          expect(document.activeElement).not.toBe(input);
          expect(voice(container)).toEqual({ line: "", chips: 0, status: [] });
        }
      });

      it("a double-click selects the whole value to copy", async () => {
        const { container } = render(Harness, { props: { kind } });
        await flush();
        const [input] = inputsOf(container, kind);
        input!.dispatchEvent(
          new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
        );
        input!.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        await flush();
        expect(document.activeElement).toBe(input);
        expect(input!.selectionStart).toBe(0);
        expect(input!.selectionEnd).toBe(input!.value.length);
        expect(input!.value.length).toBeGreaterThan(0);
        expect(voice(container)).toEqual({ line: "", chips: 0, status: [] });
      });
    });
  }
});

describe("a read-only amount", () => {
  // the space before the currency is held by a word joiner, which has no width
  const drawn = (c: HTMLElement) =>
    c
      .querySelector(".smart-overlay")!
      .textContent!.replace(/\u2060/gu, "")
      .replace(/\s/g, " ")
      .trim();
  const show = (props: object) =>
    render(MoneyField, {
      props: { id: "m", locale: "de-DE", currency: "EUR", readonly: true, ...props },
    }).container;

  it("keeps its currency after the figure, where an editable one has it", async () => {
    const c = show({ cents: 1250 });
    await flush();
    expect(drawn(c)).toBe("12,50 €");
  });

  it("draws no example of an amount while it is empty", async () => {
    const c = show({ cents: null });
    await flush();
    expect(drawn(c)).toBe("");
  });
});
