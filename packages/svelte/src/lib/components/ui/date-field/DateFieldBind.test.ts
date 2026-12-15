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

/** Replace the whole text in one input (a paste on the smart engine). */
async function pasteIn(engine: "smart" | "mask", text: string) {
  const el = input();
  el.focus();
  el.setSelectionRange(0, el.value.length);
  if (engine === "mask") {
    await fireEvent.input(el, { target: { value: text } });
    return;
  }
  el.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "insertText",
      data: text,
      cancelable: true,
    }),
  );
  flushSync();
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

    it("a one-way value re-run by its parent with the same date resets an unsent edit (use bind:value to keep it)", async () => {
      const { rerender } = render(Harness, {
        props: { engine, value: "2026-03-15", oneWay: true },
      });
      await settle();
      await pasteIn(engine, "20.03.2026");
      await leave();
      expect(input().value).toBe("20.03.2026");
      // The parent recomputes its source (an invalidate, a poll): same date.
      await rerender({ engine, value: "2026-03-15", oneWay: true });
      await tick();
      flushSync();
      await settle();
      expect(input().value).toBe("15.03.2026");
    });

    it("fires onchange and onValueChange together, once, with the same value", async () => {
      render(Harness, { props: { engine } });
      await settle();
      // One insert: the smart engine reports each day a keystroke completes
      // (`15.03.2` reads as 2027), so the whole date goes in at once.
      await pasteIn(engine, "15.03.2026");
      await leave();
      expect(screen.getByTestId("calls").textContent).toBe(
        "change:2026-03-15 value:2026-03-15",
      );
    });

    it("a controlled binding that refuses the write gets no call and shows its own day", async () => {
      render(Harness, { props: { engine, value: "2026-03-15", refuse: true } });
      await settle();
      await pasteIn(engine, "20.03.2026");
      await leave();
      await settle();
      flushSync();
      expect(screen.getByTestId("calls").textContent).toBe("");
      expect(screen.getByTestId("bound").textContent).toBe("2026-03-15");
      expect(input().value).toBe("15.03.2026");
    });

    it("a rejected date stays visible with its error", async () => {
      render(Harness, { props: { engine, value: "2026-03-15" } });
      await settle();
      await pasteIn(engine, "30.02.2026");
      await leave();
      expect(input().value).toBe("30.02.2026");
      expect(input().getAttribute("aria-invalid")).toBe("true");
      expect(screen.getByTestId("bound").textContent).toBe("");
    });

    it("a caller's date beyond max stays, unreported, shown with its error", async () => {
      render(Harness, { props: { engine, value: "2026-03-15", max: "2026-12-31" } });
      await settle();
      await fireEvent.click(screen.getByTestId("outside-late"));
      flushSync();
      await settle();
      expect(screen.getByTestId("bound").textContent).toBe("2027-06-01");
      expect(input().value).toBe("01.06.2027");
      expect(screen.getByTestId("calls").textContent).toBe("");
    });

    it("rewrites a bound value in the new locale's order without reporting it", async () => {
      const { rerender } = render(Harness, {
        props: { engine, value: "2026-04-03" },
      });
      await settle();
      await rerender({ engine, value: "2026-04-03", locale: "en-US" });
      await tick();
      flushSync();
      await settle();
      expect(input().value).toBe("04/03/2026");
      expect(screen.getByTestId("bound").textContent).toBe("2026-04-03");
      expect(screen.getByTestId("calls").textContent).toBe("");
    });
  });
}

describe("DateField (smart): a seed beyond max", () => {
  it("is never written back at mount", async () => {
    render(Harness, {
      props: { engine: "smart", value: "2027-06-01", max: "2026-12-31" },
    });
    await settle();
    flushSync();
    expect(screen.getByTestId("bound").textContent).toBe("2027-06-01");
    expect(input().value).toBe("01.06.2027");
    expect(screen.getByTestId("calls").textContent).toBe("");
    // The field still judges the day: it cannot be sent as it is.
    expect(input().checkValidity()).toBe(false);
  });
});

describe("DateField (mask): an error and a refused write", () => {
  it("the next keystroke keeps the typed text, never the caller's day", async () => {
    render(Harness, {
      props: { engine: "mask", value: "2026-03-15", refuse: true },
    });
    await settle();
    const el = input();
    el.focus();
    await fireEvent.input(el, { target: { value: "30.02.2026" } });
    await leave();
    expect(input().value).toBe("30.02.2026");
    expect(screen.getByTestId("date-field-error")).toBeTruthy();
    input().focus();
    await fireEvent.input(input(), { target: { value: "30.02.202" } });
    flushSync();
    await settle();
    expect(input().value).toBe("30.02.202");
  });
});

describe("DateField (smart): outside sets after an edit", () => {
  it("a reset to the first value shows it again, also the second time", async () => {
    render(Harness, { props: { engine: "smart", value: "2026-04-03" } });
    await settle();
    for (const typed of ["20.03.2026", "21.03.2026"]) {
      await pasteIn("smart", typed);
      await leave();
      expect(input().value).toBe(typed);
      await fireEvent.click(screen.getByTestId("outside"));
      flushSync();
      await settle();
      expect(screen.getByTestId("bound").textContent).toBe("2026-04-03");
      expect(input().value).toBe("03.04.2026");
    }
  });

  it("a refused chip tapped twice still shows the caller's day", async () => {
    render(Harness, {
      props: { engine: "smart", value: "2026-03-15", refuse: true, quick: ["heute"] },
    });
    await settle();
    for (let i = 0; i < 2; i++) {
      await fireEvent.click(screen.getByTestId("date-field-quick-heute"));
      flushSync();
      await settle();
      flushSync();
      expect(input().value).toBe("15.03.2026");
    }
    expect(screen.getByTestId("calls").textContent).toBe("");
    expect(screen.getByTestId("bound").textContent).toBe("2026-03-15");
  });
});
