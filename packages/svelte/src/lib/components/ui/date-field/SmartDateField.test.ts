/**
 * SmartDateField in happy-dom (the component row): what the
 * line says and when, what is announced and how often, what the form posts,
 * the year ghost, arrow stepping, and that an unusual date never blocks.
 * Caret placement in a real browser belongs to the Storybook plays.
 *
 * Today is pinned to Wednesday 30.09.2026 (Berlin).
 */
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => {
    spoken.push(message);
  },
}));

import Harness from "./SmartDateField.test.svelte";
import { dateMessagesEn } from "./smart-date.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";
import { chargeSourceOf } from "../button/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

// Svelte's crossfade in the line runs on Web Animations. happy-dom 21 ships
// real ones that take their full duration; the tests want each fade to end
// on the next task, so every file installs the same instant stand-in.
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
  screen.getByRole("textbox", { name: /Belegdatum/ }) as HTMLInputElement;
const line = (c: HTMLElement) =>
  c.querySelector("[data-smart-line]") as HTMLElement;
const ghost = (c: HTMLElement) => c.querySelector("[data-slot=smart-ghost]");
const settle = () => new Promise((r) => setTimeout(r, 10));

function type(text: string) {
  const el = input();
  el.focus();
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

function key(k: string, init: KeyboardEventInit = {}) {
  input().dispatchEvent(
    new KeyboardEvent("keydown", {
      key: k,
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
  flushSync();
}

/**
 * What the form posts. happy-dom never fires `formdata` for
 * `new FormData(form)` (browsers do), so the event is dispatched by hand,
 * as `submit-guard.test.ts` does.
 */
function posted(): FormData {
  const form = input().form!;
  const fd = new FormData(form);
  form.dispatchEvent(Object.assign(new Event("formdata"), { formData: fd }));
  return fd;
}

async function leave() {
  screen.getByTestId("other").focus();
  await settle();
  flushSync();
}

beforeEach(() => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  spoken.length = 0;
  document.body.innerHTML = "";
});

describe("SmartDateField: words become a day", () => {
  it("gestern settles to TT.MM.JJJJ on leave and the line echoes the day with its weekday", async () => {
    const { container } = render(Harness);
    type("gestern");
    expect(line(container).textContent).toContain(
      "gestern · Dienstag, 29. September 2026",
    );
    await leave();
    expect(input().value).toBe("29.09.2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-09-29");
    expect(line(container).textContent).toContain(
      "Dienstag, 29. September 2026",
    );
  });

  it("Tab to the calendar button is not a leave; the next Tab is, and the word settles", async () => {
    render(Harness);
    type("gestern");
    const trigger = screen.getByTestId("date-field-trigger");
    trigger.focus();
    await settle();
    flushSync();
    expect(input().value).toBe("gestern");
    screen.getByTestId("other").focus();
    await settle();
    flushSync();
    expect(input().value).toBe("29.09.2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-09-29");
  });

  it("a date typed in full needs no echo after leave; only one the field wrote keeps it", async () => {
    const { container } = render(Harness);
    type("15.09.2026");
    expect(line(container).textContent).toContain("Dienstag, 15. September 2026");
    await leave();
    // The echo fades out first: wait for its end, not for a time.
    await vi.waitFor(() => expect(line(container).textContent).not.toContain("September"));
    expect(line(container).textContent).toContain("Das Datum auf dem Kassenzettel.");
  });

  it("a guessed year keeps its words on the echo after the leave writes it in", async () => {
    const { container } = render(Harness, { field: { max: "2026-09-30" } });
    type("3.11.");
    await leave();
    expect(input().value).toBe("03.11.2025");
    expect(line(container).textContent).toContain("3. November 2025 – letztes Jahr");
  });

  it("a stored date, focused, echoes in ink: no green beside an empty status", async () => {
    const { container } = render(Harness, { field: { value: "2026-09-28" } });
    input().focus();
    await settle();
    flushSync();
    const tones = [...container.querySelectorAll("[data-smart-line] [data-tone]")].map((e) =>
      e.getAttribute("data-tone"),
    );
    expect(tones).not.toContain("success");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("none");
  });

  it("a half word shows its ghost; → takes it as one step", () => {
    const { container } = render(Harness);
    type("ges");
    expect(ghost(container)?.textContent).toBe("tern");
    expect(ghost(container)?.getAttribute("data-kind")).toBe("completion");
    key("ArrowRight");
    expect(input().value).toBe("gestern");
  });

  it("Esc dismisses the ghost for that text", () => {
    const { container } = render(Harness);
    type("ges");
    key("Escape");
    expect(ghost(container)).toBe(null);
  });

  it("a word left unfinished becomes one chip after leave, never a guess", async () => {
    const { container } = render(Harness);
    type("vorg");
    await leave();
    expect(input().value).toBe("vorg");
    const chip = line(container).querySelector("[data-smart-chip]");
    expect(chip?.textContent).toContain("vorgestern");
  });

  it("fieldCharge=\"ring\" spelled out behaves like the default: no budget ring at rest", () => {
    const status = (c: HTMLElement) =>
      c.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    const plain = render(Harness).container;
    const atRestPlain = status(plain);
    cleanup();
    const ring = render(Harness, { props: { field: { fieldCharge: "ring" } } }).container;
    expect(status(ring)).toBe(atRestPlain);
    expect(status(ring)).not.toBe("ring");
  });

  it("stamps no test id of its own: two date fields never share one", () => {
    const { container } = render(Harness, {
      props: { field: { quick: ["today", "yesterday"] } },
    });
    expect(input().hasAttribute("data-testid")).toBe(false);
    const chips = container.querySelectorAll("[data-slot=date-field-quick] button");
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip.hasAttribute("data-testid")).toBe(false);
  });

  it("names its quick chips today / yesterday and counts them from its today", async () => {
    render(Harness, {
      props: { field: { quick: ["today", "yesterday"], quickTestIdPrefix: "q", inputTestId: "in" } },
    });
    expect(screen.getByTestId("in")).toBe(input());
    screen.getByTestId("q-yesterday").click();
    flushSync();
    await settle();
    expect(screen.getByTestId("iso").textContent).toBe("2026-09-29");
  });

  it("quotes what fits its own line: 8 characters under 300 px, 12 from there", async () => {
    const real = Element.prototype.getBoundingClientRect;
    const at = (width: number) =>
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
        this: Element,
      ) {
        return this.matches("[data-smart-line]")
          ? ({ width, height: 28, top: 0, left: 0, right: width, bottom: 28, x: 0, y: 0 } as DOMRect)
          : real.call(this);
      });
    at(288);
    let c = render(Harness).container;
    type("blubberblubb");
    await leave();
    expect(line(c).textContent).toContain("‚blubberb…‘ verstehen wir nicht – probier 15.3.");
    cleanup();
    vi.restoreAllMocks();
    at(318);
    c = render(Harness).container;
    type("blubberblubb");
    await leave();
    expect(line(c).textContent).toContain("‚blubberblubb‘ verstehen wir nicht – probier 15.3.");
    vi.restoreAllMocks();
  });

  it("words it cannot read are named on leave, and the field turns invalid", async () => {
    const { container } = render(Harness);
    type("blub");
    await leave();
    expect(line(container).textContent).toContain("‚blub‘ verstehen wir nicht – probier 15.3.");
    expect(input().getAttribute("aria-invalid")).toBe("true");
  });
});

describe("SmartDateField: numbers", () => {
  it("15.3. shows the inferred year as a structural ghost and settles it on leave (Beleg looks back)", async () => {
    const { container } = render(Harness, {
      props: { field: { max: "2026-09-30" } },
    });
    type("1503");
    expect(input().value).toBe("15.03.");
    expect(ghost(container)?.textContent).toBe("2026");
    expect(ghost(container)?.getAttribute("data-kind")).toBe("struct");
    await leave();
    expect(input().value).toBe("15.03.2026");
  });

  it("End takes the year ghost", () => {
    render(Harness, { props: { field: { direction: "future" } } });
    type("1503");
    key("End");
    expect(input().value).toBe("15.03.2027");
  });

  it("a date past max says the ratified sentence on leave", async () => {
    const { container } = render(Harness, {
      props: { field: { max: "2026-09-30" } },
    });
    type("01102026");
    await leave();
    expect(line(container).textContent).toContain("Spätestens heute.");
  });

  it("an ISO prefill shows as TT.MM.JJJJ and is not reported back as a change", () => {
    const onchange = vi.fn();
    render(Harness, { props: { field: { value: "2026-09-28", onchange } } });
    expect(input().value).toBe("28.09.2026");
    expect(onchange).not.toHaveBeenCalled();
  });

  it("does not cap the text at ten characters (phrases are longer)", () => {
    render(Harness);
    expect(input().hasAttribute("maxlength")).toBe(false);
    type("letzten freitag");
    expect(input().value).toBe("letzten freitag");
  });
});

describe("SmartDateField: arrow keys", () => {
  it("↑ from empty lands on today and announces the day; a held key speaks only its last step", async () => {
    render(Harness);
    input().focus();
    key("ArrowUp");
    expect(input().value).toBe("30.09.2026");
    expect(spoken).toContain("Mittwoch, 30. September 2026");
    key("ArrowDown");
    key("ArrowDown");
    key("ArrowDown");
    expect(input().value).toBe("27.09.2026");
    await new Promise((r) => setTimeout(r, 2200));
    expect(spoken).toContain("Sonntag, 27. September 2026");
    expect(spoken).not.toContain("Montag, 28. September 2026");
  });

  it("Shift steps a week, PageDown a month", () => {
    render(Harness, { props: { field: { value: "2026-03-31" } } });
    input().focus();
    key("ArrowUp", { shiftKey: true });
    expect(input().value).toBe("07.04.2026");
    key("PageDown");
    expect(input().value).toBe("07.03.2026");
  });

  it("stops at max with the wall's sentence, never the bound's „in der Zukunft“, instead of a silent wall", () => {
    const { container } = render(Harness, {
      props: { field: { value: "2026-09-30", max: "2026-09-30" } },
    });
    input().focus();
    key("ArrowUp");
    expect(input().value).toBe("30.09.2026");
    expect(line(container).textContent).toContain("Weiter geht’s nicht – spätestens heute.");
    expect(line(container).textContent).not.toContain("Zukunft");
  });

  it("the wall is spoken even right after a step (↑↑ from empty with max today)", async () => {
    render(Harness, { props: { field: { max: "2026-09-30" } } });
    input().focus();
    key("ArrowUp");
    key("ArrowUp");
    // The step says the day at once; the wall takes the channel's next slot,
    // and the field may say the day once more after it. So the claim is the
    // order, never a snapshot of the last line at a fixed time: on a loaded
    // runner the read at 2.2 s came after that later day (Nightly
    // 41412136427).
    const wall = "Weiter geht’s nicht – spätestens heute.";
    await vi.waitFor(() => expect(spoken).toContain(wall), { timeout: 4000 });
    const day = spoken.indexOf("Mittwoch, 30. September 2026");
    expect(day).toBeGreaterThanOrEqual(0);
    expect(spoken.indexOf(wall)).toBeGreaterThan(day);
  });

  it("stepKeys={false} leaves the arrows to the caret", () => {
    render(Harness, { props: { field: { stepKeys: false } } });
    input().focus();
    key("ArrowUp");
    expect(input().value).toBe("");
  });
});

describe("SmartDateField: the form", () => {
  it("posts the ISO date under the field's name (display ≠ payload)", async () => {
    const onsubmit = vi.fn();
    render(Harness, { props: { onsubmit } });
    type("gestern");
    await leave();
    (
      screen.getByRole("button", { name: "Weiter" }) as HTMLButtonElement
    ).click();
    flushSync();
    expect(onsubmit).toHaveBeenCalledOnce();
    expect(posted().get("datum")).toBe("2026-09-29");
  });

  it("an unusual date (over a year ago) gets the soft hint and never blocks the submit", async () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit } });
    type("01.01.2020");
    await leave();
    expect(line(container).textContent).toContain(
      "Das ist über ein Jahr her – stimmt das Jahr?",
    );
    expect(input().getAttribute("aria-invalid")).not.toBe("true");
    (
      screen.getByRole("button", { name: "Weiter" }) as HTMLButtonElement
    ).click();
    flushSync();
    expect(onsubmit).toHaveBeenCalledOnce();
    expect(posted().get("datum")).toBe("2020-01-01");
  });

  it("the settled day is announced once, not again on the next leave", async () => {
    render(Harness);
    type("gestern");
    await leave();
    const said = () =>
      spoken.filter((s) => s.includes("29. September 2026")).length;
    expect(said()).toBe(1);
    input().focus();
    await leave();
    expect(said()).toBe(1);
  });
});

describe("SmartDateField: switchable alternatives", () => {
  it("echo='field' draws → TT.MM.JJJJ after the word and keeps the line quiet", () => {
    const { container } = render(Harness, {
      props: { field: { echo: "field" } },
    });
    type("gestern");
    expect(ghost(container)?.textContent).toBe(" → 29.09.2026");
    expect(line(container).textContent).not.toContain("Dienstag");
  });

  it("echo='leave' says nothing live", () => {
    const { container } = render(Harness, {
      props: { field: { echo: "leave" } },
    });
    type("gestern");
    expect(ghost(container)).toBe(null);
    expect(line(container).textContent).not.toContain("Dienstag");
  });

  it("keyboard: numeric by default, text for B, an Abc key for C", () => {
    render(Harness);
    expect(input().getAttribute("inputmode")).toBe("numeric");
    cleanup();
    render(Harness, { props: { field: { keyboard: "text" } } });
    expect(input().getAttribute("inputmode")).toBe("text");
    cleanup();
    render(Harness, { props: { field: { keyboard: "switch" } } });
    const abc = screen.getByRole("button", { name: /Abc/ });
    expect(abc.getAttribute("aria-pressed")).toBe("false");
    abc.click();
    flushSync();
    expect(input().getAttribute("inputmode")).toBe("text");
  });
});

describe("SmartDateField: a bare day, an ISO date and a weekday settle on leave", () => {
  it("only a day typed (auto-dot) never blooms after a pause; on leave it is offered as a question chip", async () => {
    const { container } = render(Harness, { props: { field: { max: "2026-09-30" } } });
    type("15");
    expect(input().value).toBe("15.");
    await new Promise((r) => setTimeout(r, 1100));
    flushSync();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).not.toBe("check");
    expect(line(container).textContent).not.toContain("September");
    expect(spoken.join(" ")).not.toContain("September");
    await leave();
    expect(input().value).toBe("15.");
    const chip = line(container).querySelector<HTMLButtonElement>("[data-smart-chip]");
    expect(chip?.textContent).toContain("15.09.2026");
    chip!.click();
    flushSync();
    expect(input().value).toBe("15.09.2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-09-15");
  });

  it("saying no to the offer turns the line into the month question", async () => {
    const { container } = render(Harness, { props: { field: { max: "2026-09-30" } } });
    type("15");
    await leave();
    line(container).querySelector<HTMLButtonElement>('[data-smart-chip][aria-label]:not([aria-label^="Ändern"])')?.click();
    await settle();
    flushSync();
    expect(line(container).textContent).toContain("Welcher Monat?");
  });

  it("an ISO date typed key by key settles like the pasted one", async () => {
    render(Harness);
    type("2026-09-03");
    expect(input().value).toBe("03.09.2026");
    await leave();
    expect(screen.getByTestId("iso").textContent).toBe("2026-09-03");
  });

  it("a pasted date with a weekday in front settles to the date", async () => {
    render(Harness);
    const el = input();
    el.focus();
    el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertFromPaste", data: "Di, 29.09.2026", cancelable: true }));
    flushSync();
    await leave();
    expect(input().value).toBe("29.09.2026");
  });

  it("each id once in aria-describedby, the words hint only where words can be typed", () => {
    render(Harness);
    const ids = input().getAttribute("aria-describedby")!.split(" ");
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => id.endsWith("-date-format"))).toBe(true);
    cleanup();
    render(Harness, { props: { field: { phrases: false } } });
    expect(input().getAttribute("aria-describedby")).not.toContain("-date-format");
  });

  it("after Esc dismissed the word, the line stops asserting its day", async () => {
    const { container } = render(Harness);
    type("ges");
    expect(line(container).textContent).toContain("Dienstag");
    key("Escape");
    // The line's crossfade lets the outgoing echo go; its outro is a timed
    // transition, so wait for it instead of a fixed beat that a loaded machine overruns.
    await vi.waitFor(() => {
      flushSync();
      expect(line(container).textContent).not.toContain("Dienstag");
    });
  });

  it("the English pack brings its own placeholder", () => {
    render(Harness, { props: { field: { messages: dateMessagesEn } } });
    expect(input().getAttribute("placeholder")).toBe("DD.MM.YYYY");
  });
});

describe("SmartDateField: the order follows the context locale", () => {
  afterEach(() => setAuroraFallback(deFallback));

  it("an en-US context types and shows month first", async () => {
    setAuroraFallback({ locale: "en-US" });
    render(Harness);
    expect(input().getAttribute("placeholder")).toBe("MM/DD/YYYY");
    type("03152026");
    expect(input().value).toBe("03/15/2026");
    await leave();
    expect(input().value).toBe("03/15/2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-03-15");
  });

  it("an en-US context reads a pasted short date", async () => {
    setAuroraFallback({ locale: "en-US" });
    render(Harness);
    type("3/15/26");
    await leave();
    expect(input().value).toBe("03/15/2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-03-15");
  });

  it("an en-GB context stays day first with slashes", async () => {
    setAuroraFallback({ locale: "en-GB" });
    render(Harness);
    expect(input().getAttribute("placeholder")).toBe("DD/MM/YYYY");
    type("15032026");
    await leave();
    expect(input().value).toBe("15/03/2026");
    expect(screen.getByTestId("iso").textContent).toBe("2026-03-15");
  });

  it("an explicit pack placeholder wins", () => {
    setAuroraFallback({ locale: "en-US" });
    render(Harness, {
      props: { field: { messages: { placeholder: "mm/dd/yyyy" } } },
    });
    expect(input().getAttribute("placeholder")).toBe("mm/dd/yyyy");
  });
});

describe("SmartDateField: Enter holds a date the field still asks about", () => {
  /** Enter in the field: the form's implicit submit, with focus staying in the input. */
  function enter() {
    input().form!.requestSubmit();
    flushSync();
  }

  it("Enter on a bare day is held with its reason: the offer chip shows and is spoken, nothing posts", async () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit, field: { max: "2026-09-30" } } });
    type("15");
    enter();
    await settle();
    flushSync();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input());
    expect(line(container).querySelector("[data-smart-chip]")?.textContent).toContain("15.09.2026");
    expect(spoken.join(" ")).toContain("15.09.2026");
  });

  it("Enter on a half word shows the word chip instead of asserting its day", async () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit } });
    type("ges");
    enter();
    await settle();
    flushSync();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(line(container).querySelector("[data-smart-chip]")?.textContent).toContain("gestern");
    // The crossfade keeps the outgoing line (the word's day echo) in the DOM
    // until the mocked animation finishes, so wait for it to go.
    await vi.waitFor(() => expect(line(container).textContent).not.toContain("Dienstag"));
  });

  it.each(["field", "leave"] as const)("echo=%s: a screen reader hears the day the words became", async (echo) => {
    render(Harness, { props: { field: { echo } } });
    type("gestern");
    await leave();
    expect(spoken).toContain("Dienstag, 29. September 2026");
    expect(spoken).not.toContain("Passt.");
  });

  it("29.02. in a common year offers the nearest leap day as a question, never takes it", async () => {
    const { container } = render(Harness, { props: { field: { max: "2026-09-30" } } });
    type("2902");
    await leave();
    expect(input().value).toBe("29.02.");
    expect(line(container).textContent).toContain("29.02.2024");
    expect(input().getAttribute("aria-invalid")).toBe("true");
  });

  it("a contradicting weekday stops the first submit once: choices shown and spoken, focus stays; the second sends it as written", async () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit } });
    const el = input();
    el.focus();
    el.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertFromPaste", data: "Mo, 30.09.2026", cancelable: true }));
    flushSync();
    enter();
    await settle();
    flushSync();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(el);
    const chips = [...line(container).querySelectorAll("[data-smart-chip]")].map((c) => c.textContent?.trim());
    expect(chips).toEqual(["Mi 30.09.", "Mo 28.09."]);
    expect(spoken.join(" | ")).toContain("Meintest du: Mi 30.09. / Mo 28.09.?");
    enter();
    expect(onsubmit).toHaveBeenCalledOnce();
    expect(el.value).toBe("Mo, 30.09.2026");
  });

  it("an ambiguous last word offers its endings on leave", async () => {
    const { container } = render(Harness);
    type("letzten m");
    await leave();
    const chips = [...line(container).querySelectorAll("[data-smart-chip]")].map((c) => c.textContent?.trim());
    expect(chips).toEqual(["letzten Montag", "letzten Mittwoch"]);
    (line(container).querySelectorAll<HTMLButtonElement>("[data-smart-chip]")[1]!).click();
    flushSync();
    await leave();
    expect(input().value).toBe("23.09.2026");
  });
});

describe("SmartDateField: the Abc key is not a leave", () => {
  it("switching the keyboard mid-date keeps the visit: no settle, no problem, the year can follow", async () => {
    const { container } = render(Harness, { props: { field: { keyboard: "switch", max: "2026-09-30" } } });
    type("15. märz ");
    const abc = screen.getByRole("button", { name: /Abc/ });
    abc.click();
    flushSync();
    await settle();
    flushSync();
    expect(document.activeElement).toBe(input());
    expect(input().value).toBe("15. märz ");
    expect(input().getAttribute("aria-invalid")).not.toBe("true");
    expect(line(container).querySelector("[data-smart-chip]")).toBe(null);
    type("2025");
    await leave();
    expect(input().value).toBe("15.03.2025");
  });
});

describe("SmartDateField: chips, charge, bounds and binding", () => {
  const charged = () => screen.getByTestId("charged").getAttribute("data-charge");

  it("taking a chip after leave settles to TT.MM.JJJJ, echoes the day and speaks it", async () => {
    const { container } = render(Harness);
    type("letzten m");
    await leave();
    spoken.length = 0;
    const chips = line(container).querySelectorAll<HTMLButtonElement>("[data-smart-chip]");
    // A pointer take (detail 1): focus stays where it was, outside the field.
    chips[0]!.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    flushSync();
    await settle();
    flushSync();
    expect(input().value).toBe("28.09.2026");
    expect(line(container).textContent).toContain("Montag, 28. September 2026");
    await new Promise((r) => setTimeout(r, 2200)); // the polite channel's window
    expect(spoken.join(" | ")).toContain("Übernommen: Montag, 28. September 2026.");
  });

  it("the action charges full only when the field blooms, never on an intermediate reading", async () => {
    render(Harness, { props: { field: { max: "2026-09-30" } } });
    type("15.03.");
    expect(charged()).toBe("charging");
    type("2026");
    flushSync();
    expect(charged()).toBe("full");
  });

  it("a growing reading names no day while typing", () => {
    const { container } = render(Harness, { props: { field: { max: "2026-09-30" } } });
    type("15.1");
    expect(line(container).textContent).not.toContain("Januar");
    type("0.20");
    expect(line(container).textContent).not.toContain("2020");
  });

  it("forwards fieldCharge, refusal and timing to the shell", () => {
    const { container } = render(Harness, { props: { field: { fieldCharge: "edge", refusal: "pop" } } });
    expect(container.querySelector(".smart-edge")).not.toBeNull();
  });

  it("today is a prop: words, quick chips and bounds count from it", async () => {
    render(Harness, { props: { field: { today: "2030-01-10", quick: ["today", "yesterday"], quickAt: "line" } } });
    type("gestern");
    await leave();
    expect(input().value).toBe("09.01.2030");
    screen.getByRole("button", { name: "Heute" }).click();
    flushSync();
    expect(input().value).toBe("10.01.2030");
  });

  it("under a finger a quick chip puts the day in without refocusing the input (no keypad popping back)", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
    );
    render(Harness, { props: { field: { quick: ["today", "yesterday"], today: "2026-10-06" } } });
    const chip = screen.getByRole("button", { name: "Gestern" });
    chip.focus();
    chip.click();
    flushSync();
    expect(input().value).toBe("05.10.2026");
    expect(document.activeElement).not.toBe(input());
  });

  it("under a finger, a quick chip tapped while the field has focus keeps its echo after the leave", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
    );
    const { container } = render(Harness, { props: { field: { quick: ["today", "yesterday"], today: "2026-10-06" } } });
    input().focus();
    const chip = screen.getByRole("button", { name: "Gestern" });
    chip.focus(); // the tap moves focus off the input first
    chip.click();
    flushSync();
    await settle();
    await settle();
    expect(input().value).toBe("05.10.2026");
    expect(line(container).textContent).toContain("Montag, 5. Oktober 2026");
  });

  it("a date outside the bounds shows no check and no ring, only the alert of an invalid field, inside a FieldGroup too", async () => {
    const { container } = render(Harness, { props: { field: { max: "2026-09-30" } } });
    type("15.10.2026");
    await leave();
    expect(line(container).textContent).toContain("Spätestens heute");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("alert");
  });

  it("value is $bindable and carries the ISO date", async () => {
    render(Harness);
    type("15.09.2026");
    await leave();
    expect(screen.getByTestId("bound").textContent).toBe("2026-09-15");
  });

  it("the word chip asks its question in the quick picks' place, and taking it marks the pick", async () => {
    const { container } = render(Harness, {
      props: { field: { quick: ["today", "yesterday"], quickAt: "line" } },
    });
    type("ges");
    await leave();
    expect(line(container).textContent).toContain("Meintest du");
    expect(container.querySelector("[data-slot=date-field-quick]")).toBeNull();
    expect(spoken.join(" ")).toContain("Meintest du gestern?");
    line(container).querySelector<HTMLElement>("[data-smart-chip]")!.click();
    flushSync();
    await leave();
    expect(input().value).toBe("29.09.2026");
    expect(screen.getByRole("button", { name: "Gestern", pressed: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Heute", pressed: false })).toBeTruthy();
  });

  it("the choices stay one row: no lone „?“ wrapping on its own", async () => {
    const { container } = render(Harness);
    type("letzten m");
    await leave();
    const row = line(container).querySelector('[data-slot="date-field-choices"]');
    expect(row?.textContent?.trim().startsWith("Meintest du:")).toBe(true);
    expect(row?.textContent?.trim().endsWith("?")).toBe(false);
  });
});

// The three smart fields share the variant props by name (owner decision, 08.10: combinable charge, refusal for every field).
type SharedVariants = "fieldCharge" | "refusal" | "timing";
type _DateHasVariants = Required<Pick<import("./SmartDateField.svelte").SmartDateFieldProps, SharedVariants>>;
type _IbanHasVariants = Required<Pick<import("../iban-field/IbanField.svelte").IbanFieldProps, SharedVariants>>;
const _sameShape: _DateHasVariants = {} as _IbanHasVariants;
void _sameShape;

describe("SmartDateField: quick chips after the line", () => {
  it("inside a FieldGroup the quick chips follow the line in the DOM, so Tab goes field → Heute → Gestern", () => {
    const { container } = render(Harness, { props: { field: { quick: ["today", "yesterday"], quickAt: "line", max: "2026-09-30" } } });
    const heute = screen.getByRole("button", { name: "Heute" });
    const gestern = screen.getByRole("button", { name: "Gestern" });
    expect(line(container).compareDocumentPosition(heute) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(heute.compareDocumentPosition(gestern) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(heute.closest('[data-slot="field-after"]')).not.toBeNull();
  });
});


describe("SmartDateField: the trailing edge", () => {
  const status = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-status]") as HTMLElement;
  const trail = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-trail]") as HTMLElement;

  it("B (default): the calendar keeps the trailing edge, the status sits inside it", () => {
    const { container } = render(Harness);
    const s = status(container);
    expect(s.nextElementSibling).toBe(trail(container));
    expect(s.closest("[data-status-at]")?.getAttribute("data-status-at")).toBe("inside");
  });

  it("A: the status is the trailing edge, after the calendar", () => {
    const { container } = render(Harness, { field: { statusAt: "edge" } });
    expect(trail(container).nextElementSibling).toBe(status(container));
  });

  it("C: the status rides inside the calendar's slot", () => {
    const { container } = render(Harness, { field: { statusAt: "badge" } });
    expect(status(container).parentElement).toBe(trail(container));
  });

  it("a stored date wears no check until the person edits it", async () => {
    const { container } = render(Harness, { field: { value: "2026-09-12" } });
    await settle();
    flushSync();
    expect(status(container).dataset.s).toBe("none");
  });

  it("a stored date the page puts back after an edit wears no check again", async () => {
    const { container } = render(Harness, { field: { value: "2026-09-12" } });
    await settle();
    input().focus();
    input().select();
    type("14.09.2026");
    await leave();
    expect(status(container).dataset.s).toBe("check");
    screen.getByTestId("restore").click();
    await settle();
    flushSync();
    expect(screen.getByTestId("bound").textContent).toBe("2026-09-12");
    expect(status(container).dataset.s).toBe("none");
    // Passing through it is no edit either.
    input().focus();
    await leave();
    expect(status(container).dataset.s).toBe("none");
  });

  it("a stored date outside the plausible window is asked about only once the person edits it, and the action is ready", async () => {
    const { container } = render(Harness, { field: { value: "2024-05-01" } });
    await settle();
    flushSync();
    expect(line(container).textContent).toContain("Das Datum auf dem Kassenzettel.");
    expect(status(container).dataset.s).toBe("none");
    expect(chargeSourceOf("beleg")?.value).toBe(1);
    input().focus();
    await leave();
    expect(status(container).dataset.s).toBe("none");
    input().focus();
    input().select();
    type("01.05.2023");
    await leave();
    expect(screen.getByTestId("iso").textContent).toBe("2023-05-01");
    expect(status(container).dataset.s).toBe("q");
    expect(line(container).textContent).toContain("Das ist über ein Jahr her");
  });

  it("a stored date fills the action it belongs to, though it wears no check", async () => {
    render(Harness, { field: { value: "2026-09-12" } });
    await settle();
    flushSync();
    expect(chargeSourceOf("beleg")?.value).toBe(1);
  });

  it("seededCheck brings the quiet check back on a stored date", async () => {
    const { container } = render(Harness, {
      field: { value: "2026-09-12", seededCheck: true },
    });
    await settle();
    flushSync();
    expect(status(container).dataset.s).toBe("check");
  });

  it("a read-only figure has one lock and no calendar glyph beside it", () => {
    const { container } = render(Harness, {
      field: { value: "2026-09-12", readonly: true, variant: "hero", seededCheck: true },
    });
    expect(container.querySelector("[data-slot=date-field-glyph]")).toBeNull();
    expect(container.querySelector("button[aria-label]")).toBeNull();
    expect(container.querySelectorAll("[data-slot=field-lock]")).toHaveLength(1);
    expect(status(container).dataset.s).toBe("lock");
  });
});

describe("SmartDateField: the side of a large date's calendar", () => {
  const show = (field: Record<string, unknown>) =>
    render(Harness, { field: { value: "2026-09-12", variant: "hero", ...field } }).container;
  const button = (c: HTMLElement) => c.querySelector("button[aria-label]");
  const inEnd = (el: Element | null) => el?.closest(".smart-trail") != null;

  it("leads unless told otherwise, and stands after the value at the end", () => {
    const start = show({});
    expect(button(start)?.closest(".smart-lead")).not.toBeNull();
    cleanup();
    const end = show({ calendarAt: "end" });
    expect(inEnd(button(end))).toBe(true);
    expect(end.querySelector(".smart-lead")).toBeNull();
    // Tab goes from the date to its calendar, as in a plain field.
    expect(
      end.querySelector(".smart-input")!.compareDocumentPosition(button(end)!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("read-only it has the lock alone; refused or off, its glyph as a mark at the same side", () => {
    const locked = show({ calendarAt: "end", readonly: true });
    expect(button(locked)).toBeNull();
    expect(locked.querySelector("[data-slot=date-field-glyph]")).toBeNull();
    expect(locked.querySelectorAll("[data-slot=field-lock]")).toHaveLength(1);
    cleanup();
    const refused = show({ calendarAt: "end", readonly: true, error: "Already booked." });
    expect(inEnd(refused.querySelector("[data-slot=date-field-glyph]"))).toBe(true);
  });

  it("does nothing in a field of the plain size, whose calendar is at the end already", () => {
    const c = render(Harness, { field: { value: "2026-09-12", calendarAt: "start" } }).container;
    expect(inEnd(button(c))).toBe(true);
  });
});

describe("SmartDateField: where the quick picks stand", () => {
  const row = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-slot=date-field-quick]");
  // In the line unless a test names a place: the window of these tests is 1024 px wide.
  const show = (field: Record<string, unknown>) =>
    render(Harness, {
      props: { field: { quick: ["today", "yesterday"], quickAt: "line", ...field } },
    });

  it("line: after the hint, in a named group outside the description", () => {
    const { container } = show({ quickAt: "line" });
    const r = row(container)!;
    expect(r.getAttribute("role")).toBe("group");
    expect(r.getAttribute("aria-label")).toBe("Schnellauswahl");
    expect(r.closest("[data-slot=field-after]")).not.toBeNull();
    const described = input().getAttribute("aria-describedby")!.split(" ");
    for (const id of described) expect(document.getElementById(id)?.contains(r) ?? false).toBe(false);
  });

  it("marks the pick that names the field's day, and only that one", async () => {
    show({});
    const pressed = () =>
      screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent?.trim());
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    screen.getByRole("button", { name: "Gestern" }).click();
    flushSync();
    await settle();
    expect(pressed()).toEqual(["Gestern"]);
    screen.getByRole("button", { name: "Heute" }).click();
    flushSync();
    await settle();
    expect(pressed()).toEqual(["Heute"]);
    expect(input().value).toBe("30.09.2026");
  });

  it("inside: in the frame while the field is empty, gone with the first character", async () => {
    const { container } = show({ quickAt: "inside" });
    expect(row(container)!.closest("[data-slot=smart-shell]")).not.toBeNull();
    type("1");
    flushSync();
    await settle();
    expect(row(container)).toBeNull();
  });

  it("inside: beside a date that was there from the start, and back after a typed one", async () => {
    const { container } = show({ quickAt: "inside", value: "2026-09-29" });
    await settle();
    expect(row(container)!.closest("[data-slot=smart-shell]")).not.toBeNull();
    expect(screen.getByRole("button", { pressed: true }).textContent?.trim()).toBe("Gestern");
    input().focus();
    input().select();
    type("12.09.2026");
    flushSync();
    await settle();
    expect(row(container), "away while the person types").toBeNull();
    await leave();
    await settle();
    expect(row(container)!.closest("[data-slot=smart-shell]")).not.toBeNull();
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    // Back in the field nobody types yet; the first change clears them again.
    input().focus();
    flushSync();
    await settle();
    expect(row(container), "focused, nothing changed").not.toBeNull();
    type("12.09.202");
    flushSync();
    await settle();
    expect(row(container)).toBeNull();
  });

  it("inside: a text left standing that is no date has the picks beside it, as the way out", async () => {
    const { container } = show({ quickAt: "inside" });
    input().focus();
    type("blub");
    flushSync();
    await settle();
    expect(row(container)).toBeNull();
    await leave();
    expect(input().value).toBe("blub");
    expect(row(container)!.closest("[data-slot=smart-shell]")).not.toBeNull();
  });

  it("inside: a pick taken there stays there, marked", async () => {
    const { container } = show({ quickAt: "inside" });
    screen.getByRole("button", { name: "Heute" }).click();
    flushSync();
    await settle();
    expect(row(container)!.closest("[data-slot=smart-shell]")).not.toBeNull();
    expect(screen.getByRole("button", { pressed: true }).textContent?.trim()).toBe("Heute");
  });

  it("inside: the calendar's button stays the same element while the picks come and go", async () => {
    const { container } = show({ quickAt: "inside" });
    const trigger = () => container.querySelector("[data-slot=smart-trail] > button");
    const before = trigger();
    expect(before).not.toBeNull();
    type("1");
    flushSync();
    await settle();
    expect(row(container)).toBeNull();
    expect(trigger()).toBe(before);
  });

  it("a problem on leave opens the row after the line only once the press is over", async () => {
    const { container } = render(Harness, {
      props: { hint: "", field: { quick: ["today"], quickAt: "line" } },
    });
    await settle();
    const after = () => container.querySelector("[data-slot=field-after]");
    // Only the leave names a word it cannot read: nothing opened while typing.
    type("blub");
    expect(after()).toBeNull();
    document.dispatchEvent(new Event("pointerdown"));
    input().blur();
    await settle();
    expect(container.querySelector("[data-smart-line]")?.textContent).toContain("‚blub‘ verstehen wir nicht");
    expect(after()).toBeNull();
    document.dispatchEvent(new Event("pointerup"));
    await settle();
    expect(after()?.contains(row(container))).toBe(true);
  });

  it("label: at the end of the label's row", () => {
    const { container } = show({ quickAt: "label" });
    expect(row(container)!.closest("[data-slot=field-aside]")).not.toBeNull();
    expect(container.querySelectorAll("[data-slot=date-field-quick]")).toHaveLength(1);
  });

  it("the field's own chips take the row's place, and its room stays", async () => {
    const { container } = show({});
    type("15");
    await leave();
    const offered = container.querySelector("[data-smart-line] [data-smart-chip]");
    expect(offered, "a bare day is offered as a whole date").not.toBeNull();
    expect(row(container)).toBeNull();
    expect(container.querySelector("[data-slot=field-after]")).not.toBeNull();
  });

  it("auto, the default: in the frame on a wide screen, in the line on a smaller one", () => {
    const auto = () => show({ quickAt: undefined });
    const wide = (matches: boolean) =>
      vi.stubGlobal("matchMedia", (media: string) => ({
        matches: media.includes("48rem") && matches,
        media,
        addEventListener() {},
        removeEventListener() {},
      }));
    try {
      wide(true);
      expect(row(auto().container)?.getAttribute("data-look")).toBe("inside");
      cleanup();
      wide(false);
      const line = row(auto().container);
      expect(line?.getAttribute("data-look")).toBe("line");
      // The mark is the server's: an awake field draws the row for good.
      expect(line?.hasAttribute("data-pending")).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("calendar: the form shows none", () => {
    const { container } = show({ quickAt: "calendar" });
    expect(row(container)).toBeNull();
  });

  it("read-only shows none anywhere", () => {
    for (const quickAt of ["line", "inside", "label"]) {
      const { container } = show({ quickAt, readonly: true, value: "2026-09-12" });
      expect(row(container)).toBeNull();
      cleanup();
    }
  });

  it("offers no day the bounds refuse", () => {
    show({ quick: ["yesterday", "today", "tomorrow"], max: "2026-09-30" });
    expect(screen.queryByRole("button", { name: "Morgen" })).toBeNull();
    expect(screen.getByRole("button", { name: "Heute" })).toBeTruthy();
  });

  it("a stored date keeps the picks beside it when the field takes focus; typed text is echoed", async () => {
    // No hint here, so the picks stand in the line itself.
    const { container } = render(Harness, {
      props: { hint: "", field: { value: "2026-09-12", quick: ["today"], quickAt: "line" } },
    });
    await settle();
    input().focus();
    flushSync();
    await settle();
    expect(row(container)).not.toBeNull();
    input().select();
    type("14.09.2026");
    flushSync();
    await settle();
    expect(container.querySelector("[data-smart-line]")?.textContent).toContain("Montag, 14. September 2026");
    expect(row(container)).toBeNull();
  });

  it("a pick in the frame opens no row under it: the date and the marked pick say the day", async () => {
    const { container } = render(Harness, {
      props: { hint: "", field: { quick: ["today", "yesterday"], quickAt: "inside" } },
    });
    await settle();
    const line = () => container.querySelector("[data-smart-line]")?.textContent?.trim();
    screen.getByRole("button", { name: "Heute" }).click();
    flushSync();
    await settle();
    expect(input().value).not.toBe("");
    expect(line()).toBe("");
    expect(row(container)?.dataset.look).toBe("inside");
    expect(spoken.join(" ")).toContain("Mittwoch, 30. September 2026");
    input().select();
    type("14.09.2026");
    flushSync();
    await settle();
    expect(line()).toContain("Montag, 14. September 2026");
  });

  it("a pick in the frame that is unusual still asks its question", async () => {
    const { container } = render(Harness, {
      props: { hint: "", field: { quick: [{ key: "o", label: "Damals", date: "2024-03-12" }], quickAt: "inside" } },
    });
    await settle();
    screen.getByRole("button", { name: "Damals" }).click();
    flushSync();
    await settle();
    await vi.waitFor(() => expect(container.querySelector("[data-smart-line]")?.textContent?.trim()).not.toBe(""), { timeout: 4000 });
  });

  it("takes a pick of the app's own", async () => {
    show({ quick: [{ key: "q", label: "Quartalsbeginn", date: "2026-07-01" }] });
    screen.getByRole("button", { name: "Quartalsbeginn" }).click();
    flushSync();
    await settle();
    expect(screen.getByTestId("iso").textContent).toBe("2026-07-01");
  });
});
