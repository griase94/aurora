import { cleanup, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce.js";
import { TONES } from "../_shared/tone.js";
import Result from "./Result.svelte";
import Whole from "./Result.test.svelte";

/** How far the page has loaded, and whether the person has done anything on it. */
function page(state: DocumentReadyState, acted: boolean) {
  Object.defineProperty(document, "readyState", {
    configurable: true,
    value: state,
  });
  Object.defineProperty(navigator, "userActivation", {
    configurable: true,
    value: { hasBeenActive: acted },
  });
}

/** The animations of a mark: they run until the test ends or cancels them. */
let end: () => void;
let cancel: () => void;
beforeEach(() => {
  page("complete", true);
  Object.defineProperty(HTMLElement.prototype, "getAnimations", {
    configurable: true,
    value: () => [
      {
        finished: new Promise<void>((resolve, reject) => {
          end = resolve;
          cancel = () => reject(new Error("cancelled"));
        }),
      },
    ],
  });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
});

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const moment = () => slot("result-mark")?.dataset["moment"];
const base = { title: "Expense submitted", headingLevel: 2 } as const;

describe("Result: parts", () => {
  it("is a title at the given level, with only the parts it was given", () => {
    render(Result, base);
    expect(
      screen.getByRole("heading", { level: 2, name: base.title }),
    ).toBeTruthy();
    for (const part of ["result-words", "result-details", "result-actions"])
      expect(slot(part)).toBeNull();
  });

  it("reads title, words, details, actions, in this order", () => {
    render(Whole, { withDetails: true, withActions: true });
    expect(
      [...slot("result")!.children].map((el) => el.getAttribute("data-slot")),
    ).toEqual([
      "result-mark",
      "result-title",
      "result-words",
      "result-details",
      "result-actions",
    ]);
  });

  it("hands class, attributes and the element on", () => {
    render(Result, { ...base, class: "my-8", id: "sent", "data-testid": "r" });
    const root = screen.getByTestId("r");
    expect(root.id).toBe("sent");
    expect(root.classList.contains("my-8")).toBe(true);
    expect(root.dataset).toMatchObject({
      tone: "success",
      size: "md",
      mark: "tint",
      align: "center",
    });
  });

  it("every tone has a sign of its own shape, hidden from readers", () => {
    const drawings = TONES.flatMap((tone) =>
      (["tint", "plain"] as const).map((mark) => {
        render(Result, { ...base, tone, mark });
        const sign = slot("result-mark")!;
        expect(sign.getAttribute("aria-hidden")).toBe("true");
        const drawn = `${mark} ${sign.querySelector("svg")!.innerHTML}`;
        cleanup();
        return drawn;
      }),
    );
    expect(new Set(drawings).size).toBe(drawings.length);
  });

  it("the check is bare on a round, and brings its round without one", () => {
    render(Result, base);
    expect(slot("result-mark")!.querySelector("circle")).toBeNull();
    cleanup();
    render(Result, { ...base, mark: "plain" });
    expect(slot("result-mark")!.querySelector("circle")).not.toBeNull();
  });
});

describe("Result: the completion moment", () => {
  it("plays when a success follows an act, also while an image still loads", () => {
    render(Result, base);
    expect(moment()).toBe("draw");
    cleanup();
    page("interactive", true);
    render(Result, base);
    expect(moment()).toBe("draw");
  });

  it("does not play before anybody has done anything, loading or loaded", () => {
    for (const state of ["interactive", "complete"] as const) {
      page(state, false);
      render(Result, base);
      expect(moment(), state).toBeUndefined();
      cleanup();
    }
  });

  it("belongs to a success", () => {
    for (const tone of TONES.filter((t) => t !== "success")) {
      render(Result, { ...base, tone, moment: "play" });
      expect(moment(), tone).toBeUndefined();
      cleanup();
    }
  });

  it("an icon of its own is not drawn: only on request, and then the bloom alone", () => {
    render(Whole, { withIcon: true });
    expect(moment()).toBeUndefined();
    cleanup();
    render(Whole, { withIcon: true, moment: "play" });
    expect(moment()).toBe("bloom");
  });

  it("none never plays, play always does", () => {
    render(Result, { ...base, moment: "none" });
    expect(moment()).toBeUndefined();
    cleanup();
    page("loading", false);
    render(Result, { ...base, moment: "play" });
    expect(moment()).toBe("draw");
  });

  it("is over once: ended, cut off by hiding, or with nothing that moves", async () => {
    render(Result, base);
    end();
    await vi.waitFor(() => expect(moment()).toBeUndefined());
    cleanup();

    render(Result, base);
    cancel();
    await vi.waitFor(() => expect(moment()).toBeUndefined());
    cleanup();

    Object.defineProperty(HTMLElement.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
    render(Result, base);
    await vi.waitFor(() => expect(moment()).toBeUndefined());
  });

  it("does not play again after success, warn, success", async () => {
    const { rerender } = render(Result, base);
    expect(moment()).toBe("draw");
    await rerender({ tone: "warn" });
    expect(moment()).toBeUndefined();
    await rerender({ tone: "success" });
    expect(moment()).toBeUndefined();
  });

  it("plays, once, when what came with the page turns into a success", async () => {
    page("interactive", false);
    const { rerender } = render(Result, base);
    expect(moment()).toBeUndefined();
    await rerender({ tone: "open" });
    await rerender({ tone: "success" });
    expect(moment()).toBe("draw");
    await rerender({ tone: "open" });
    await rerender({ tone: "success" });
    expect(moment()).toBeUndefined();
  });
});

describe("Result: focus and speech", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    resetAnnouncer();
    vi.useRealTimers();
  });
  const said = () => {
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    return document.querySelector("[data-aurora-live-region]")?.textContent;
  };

  it("leaves the focus alone and says nothing by itself", async () => {
    render(Whole);
    await tick();
    expect(document.activeElement).toBe(document.body);
    expect(slot("result-title")!.hasAttribute("tabindex")).toBe(false);
    expect(said()).toBeFalsy();
  });

  it("focusTitle puts the focus on the title, which the words describe; live says the titles after it", async () => {
    const { rerender } = render(Whole, { focusTitle: true, live: true });
    await tick();
    const title = slot("result-title")!;
    expect(document.activeElement).toBe(title);
    expect(title.tabIndex).toBe(-1);
    expect(title.getAttribute("aria-describedby")).toBe(
      slot("result-words")!.id,
    );
    // Read out by the focus: not a second time.
    expect(said()).toBeFalsy();
    await rerender({ title: "Expense approved", words: "It is paid today." });
    expect(said()).toBe("Expense approved. It is paid today.");
  });

  it("focusTitle takes the focus after an act while the page still loads, and nothing without an act", async () => {
    page("interactive", true);
    render(Whole, { focusTitle: true });
    await tick();
    expect(document.activeElement).toBe(slot("result-title"));
    cleanup();
    for (const state of ["interactive", "complete"] as const) {
      page(state, false);
      render(Whole, { focusTitle: true });
      await tick();
      expect(document.activeElement, state).toBe(document.body);
      cleanup();
    }
  });

  it("live says the title and the words, and a new title", async () => {
    const { rerender } = render(Whole, { live: true });
    await tick();
    expect(said()).toBe("Expense submitted. We check it and write to you.");
    await rerender({ title: "Expense approved", words: "It is paid today." });
    expect(said()).toBe("Expense approved. It is paid today.");
  });
});
