/**
 * DateField's `value` is bindable on both engines: `bind:value` writes back on
 * a commit, an outside change updates the shown text, a one-way `value` still
 * seeds the field.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import Harness from "./DateFieldBind.test.svelte";

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));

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

const input = () =>
  screen.getByRole("textbox", { name: /^Datum/ }) as HTMLInputElement;
const settle = () => new Promise((r) => setTimeout(r, 10));

async function typeIn(engine: "smart" | "mask", text: string) {
  const el = input();
  el.focus();
  if (engine === "mask") {
    await fireEvent.input(el, { target: { value: text } });
    return;
  }
  for (const c of text) {
    el.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: c,
        cancelable: true,
      }),
    );
    flushSync();
  }
}

async function leave() {
  screen.getByTestId("other").focus();
  await settle();
  flushSync();
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

for (const engine of ["smart", "mask"] as const) {
  describe(`DateField (${engine}): bind:value`, () => {
    it("writes the committed date back to the bound variable", async () => {
      render(Harness, { props: { engine } });
      await settle();
      await typeIn(engine, "15.03.2026");
      await leave();
      expect(input().value).toBe("15.03.2026");
      expect(screen.getByTestId("bound").textContent).toBe("2026-03-15");
      expect(screen.getByTestId("changed").textContent).toBe("2026-03-15");
    });

    it("shows an outside change of the bound variable", async () => {
      render(Harness, { props: { engine, value: "2026-03-15" } });
      await settle();
      expect(input().value).toBe("15.03.2026");
      await fireEvent.click(screen.getByTestId("outside"));
      flushSync();
      await settle();
      expect(input().value).toBe("03.04.2026");
      expect(screen.getByTestId("bound").textContent).toBe("2026-04-03");
      // onValueChange is for the person's changes, never the caller's.
      expect(screen.getByTestId("changed").textContent).toBe("never");
    });

    it("keeps a one-way value working", async () => {
      const { rerender } = render(Harness, {
        props: { engine, value: "2026-03-15", oneWay: true },
      });
      await settle();
      expect(input().value).toBe("15.03.2026");
      await rerender({ engine, value: "2026-04-03", oneWay: true });
      await tick();
      flushSync();
      await settle();
      expect(input().value).toBe("03.04.2026");
    });
  });
}
