/**
 * The date order follows the context locale, also when it changes under a
 * field: the shown text is rewritten from what it means, never re-read in
 * the new order.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import Harness from "./DateFieldLocale.test.svelte";

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));

// Svelte's crossfade runs on Web Animations; an instant stand-in, as in
// SmartDateField.test.ts.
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

async function leave() {
  input().focus();
  flushSync();
  screen.getByTestId("other").focus();
  await settle();
  flushSync();
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

for (const engine of ["smart", "mask"] as const) {
  describe(`DateField (${engine}): the locale switches under a value`, () => {
    it("rewrites 03.04.2026 as 04/03/2026 and keeps the day", async () => {
      const { rerender } = render(Harness, {
        props: { locale: "de-DE", engine, value: "2026-04-03" },
      });
      await settle();
      flushSync();
      expect(input().value).toBe("03.04.2026");
      await rerender({ locale: "en-US", engine, value: "2026-04-03" });
      await tick();
      flushSync();
      expect(input().value).toBe("04/03/2026");
      await leave();
      expect(input().value).toBe("04/03/2026");
      expect(screen.getByTestId("iso").textContent).toBe("2026-04-03");
      expect(input().getAttribute("aria-invalid")).not.toBe("true");
    });
  });
}

describe("DateField (mask): en-US", () => {
  it("types month first and commits the day", async () => {
    render(Harness, { props: { locale: "en-US", engine: "mask" } });
    expect(input().getAttribute("placeholder")).toBe("MM/DD/YYYY");
    input().focus();
    await fireEvent.input(input(), { target: { value: "03152026" } });
    expect(input().value).toBe("03/15/2026");
    await leave();
    expect(input().value).toBe("03/15/2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-03-15");
  });
});
