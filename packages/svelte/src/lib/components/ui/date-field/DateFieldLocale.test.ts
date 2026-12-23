/**
 * The date order follows the context locale, also when it changes under a
 * field: the shown text is rewritten from what it means, never re-read in
 * the new order.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import Harness from "./DateFieldLocale.test.svelte";
import { isoToDisplay } from "../../../engines/date/input.js";
import { dateOrderOf } from "../../../engines/date/order.js";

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

describe("DateField (smart): whose the date is when the locale switches", () => {
  const status = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");

  it("a typed date keeps its check, a stored one still has none", async () => {
    const { container, rerender } = render(Harness, {
      props: { locale: "de-DE", engine: "smart", value: "2026-04-03" },
    });
    await settle();
    flushSync();
    expect(status(container)).toBe("none");
    await rerender({ locale: "en-US", engine: "smart", value: "2026-04-03" });
    await settle();
    flushSync();
    expect(status(container)).toBe("none");
    input().focus();
    input().select();
    await typeIn("smart", "05/06/2026");
    await leave();
    expect(status(container)).toBe("check");
    await rerender({ locale: "de-DE", engine: "smart", value: "2026-04-03" });
    await settle();
    flushSync();
    expect(input().value).toBe("06.05.2026");
    expect(status(container)).toBe("check");
  });

  it("a typed date the field asks about is still asked about", async () => {
    const { container, rerender } = render(Harness, {
      props: { locale: "de-DE", engine: "smart", value: "" },
    });
    await typeIn("smart", "01.05.2023");
    await leave();
    expect(status(container)).toBe("q");
    await rerender({ locale: "en-US", engine: "smart", value: "" });
    await settle();
    flushSync();
    expect(input().value).toBe("05/01/2023");
    expect(status(container)).toBe("q");
  });
});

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

/** Type `text` as a person does: key by key (smart), one input event (mask). */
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

for (const engine of ["smart", "mask"] as const) {
  describe(`DateField (${engine}): a half-typed date when the locale switches`, () => {
    const cases = [
      { from: "de-DE", to: "en-US", typed: "03." },
      { from: "de-DE", to: "en-US", typed: "03.1" },
      { from: "en-US", to: "de-DE", typed: "03/" },
    ];
    for (const { from, to, typed } of cases) {
      it(`${from} „${typed}" is dropped, never re-read in ${to}`, async () => {
        const { rerender } = render(Harness, {
          props: { locale: from, engine, value: "" },
        });
        await typeIn(engine, typed);
        expect(input().value).toBe(typed);
        // The value the field holds before the switch (the smart engine
        // reports a day while typing, the mask engine only on leave).
        const before = screen.getByTestId("iso").textContent ?? "";
        await rerender({ locale: to, engine, value: "" });
        await tick();
        flushSync();
        expect(input().value).toBe(isoToDisplay(before, dateOrderOf(to)));
        await leave();
        expect(screen.getByTestId("iso").textContent).toBe(before);
        expect(input().getAttribute("aria-invalid")).not.toBe("true");
      });
    }

    it("a half-typed edit over a value goes back to the value", async () => {
      const { rerender } = render(Harness, {
        props: { locale: "de-DE", engine, value: "2026-04-03" },
      });
      await settle();
      flushSync();
      input().focus();
      input().setSelectionRange(0, input().value.length);
      if (engine === "mask") await typeIn(engine, "05.");
      else {
        input().dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "deleteContentBackward",
            cancelable: true,
          }),
        );
        flushSync();
        await typeIn(engine, "05.");
      }
      const before = screen.getByTestId("iso").textContent ?? "";
      await rerender({ locale: "en-US", engine, value: "2026-04-03" });
      await tick();
      flushSync();
      // The committed value again: the mask's 2026-04-03 (it commits on
      // leave); the smart engine's value went empty with the deletion.
      expect(before).toBe(engine === "mask" ? "2026-04-03" : "");
      expect(input().value).toBe(isoToDisplay(before, dateOrderOf("en-US")));
      expect(input().validationMessage).toBe("");
    });
  });
}

describe("DateField (smart): the switch is no undo step", () => {
  it("Ctrl+Z after a switch never brings back the old order's text", async () => {
    const { rerender } = render(Harness, {
      props: { locale: "de-DE", engine: "smart", value: "2026-04-03" },
    });
    await settle();
    flushSync();
    await rerender({ locale: "en-US", engine: "smart", value: "2026-04-03" });
    await tick();
    flushSync();
    input().focus();
    input().dispatchEvent(
      new InputEvent("beforeinput", { inputType: "historyUndo", cancelable: true }),
    );
    flushSync();
    expect(input().value).toBe("04/03/2026");
    await leave();
    expect(screen.getByTestId("iso").textContent).toBe("2026-04-03");
  });
});
