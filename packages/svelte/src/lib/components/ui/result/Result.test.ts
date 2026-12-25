import { cleanup, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce.js";
import { TONES } from "../_shared/tone.js";
import Result from "./Result.svelte";
import Whole from "./Result.test.svelte";

/** The page is there, as it is once a person can press something. */
const page = (state: DocumentReadyState) =>
  Object.defineProperty(document, "readyState", {
    configurable: true,
    value: state,
  });

beforeEach(() => void page("complete"));
afterEach(cleanup);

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
  it("plays when a success appears in a running page", () => {
    render(Result, base);
    expect(moment()).toBe("draw");
  });

  it("does not play while the page is still loading", () => {
    page("interactive");
    render(Result, base);
    expect(moment()).toBeUndefined();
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
    page("loading");
    render(Result, { ...base, moment: "play" });
    expect(moment()).toBe("draw");
  });

  it("plays when what waited turns into a success", async () => {
    page("interactive");
    const { rerender } = render(Result, { ...base, tone: "open" });
    expect(moment()).toBeUndefined();
    page("complete");
    await rerender({ tone: "success" });
    expect(moment()).toBe("draw");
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

  it("focusTitle puts the focus on the title, which the words describe", async () => {
    render(Whole, { focusTitle: true, live: true });
    await tick();
    const title = slot("result-title")!;
    expect(document.activeElement).toBe(title);
    expect(title.tabIndex).toBe(-1);
    expect(title.getAttribute("aria-describedby")).toBe(
      slot("result-words")!.id,
    );
    // Read out by the focus: not a second time.
    expect(said()).toBeFalsy();
  });

  it("focusTitle takes nothing on a page load", async () => {
    page("interactive");
    render(Whole, { focusTitle: true });
    await tick();
    expect(document.activeElement).toBe(document.body);
  });

  it("live says the title and the words, and a new title", async () => {
    const { rerender } = render(Whole, { live: true });
    await tick();
    expect(said()).toBe("Expense submitted. We check it and write to you.");
    await rerender({ title: "Expense approved", words: "It is paid today." });
    expect(said()).toBe("Expense approved. It is paid today.");
  });
});
