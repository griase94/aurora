/**
 * DateRangeField: what two date fields know of each other. The fields'
 * own rules (words, masks, bounds) are DateField's tests; these hold the pair.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import { flushSync } from "svelte";
import {
  resolveRangePresets,
  spokenPeriod,
  type DateRangePreset,
} from "./date-range-presets.js";
import { dateRangeFieldMessagesEn, type DateRangeValue } from "./index.js";
import { smartSubmitGuard } from "../smart-field/submit-guard.js";
import Harness from "./date-range-field.test.svelte";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../a11y/announce", () => ({ announce }));

if (typeof Element !== "undefined") {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    // Over at once: a sentence that fades is gone, and one that comes back is there.
    value: () => {
      const run = {
        onfinish: null as (() => void) | null,
        finished: Promise.resolve(),
        cancel() {},
        finish() {},
      };
      queueMicrotask(() => run.onfinish?.());
      return run;
    },
  });
}

const OCTOBER: DateRangeValue = { from: "2026-10-05", to: "2026-10-09" };

const field = (half: "from" | "to") =>
  document.getElementById(`stay-${half}`) as HTMLInputElement;
const form = () => screen.getByTestId("form") as HTMLFormElement;
const read = (id: string) => JSON.parse(screen.getByTestId(id).textContent!);
const pair = () => screen.getByRole("group", { name: "Period" });
/** The line under one half: what `aria-describedby` of its input reads. */
const said = (half: "from" | "to") =>
  (field(half).getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");

async function settle() {
  await new Promise((r) => setTimeout(r, 20));
  flushSync();
}

async function show(props: Record<string, unknown> = {}) {
  render(Harness, { props });
  await settle();
}

/** The whole text of one half replaced by another, and the field left. */
async function type(half: "from" | "to", text: string) {
  const el = field(half);
  el.focus();
  el.setSelectionRange(0, el.value.length);
  el.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: text ? "insertText" : "deleteContentBackward",
      data: text || null,
      cancelable: true,
      bubbles: true,
    }),
  );
  flushSync();
  el.blur();
  await settle();
}

/** What a submit sends: happy-dom fires no `formdata`, browsers do. */
const posted = () => {
  const formData = new FormData();
  for (const el of form().elements)
    if (el instanceof HTMLInputElement && el.name && !el.disabled)
      formData.append(el.name, el.value);
  form().dispatchEvent(Object.assign(new Event("formdata"), { formData }));
  return Object.fromEntries(formData.entries());
};

async function submit() {
  form().dispatchEvent(
    new Event("submit", { bubbles: true, cancelable: true }),
  );
  await settle();
}

const day = (iso: string) =>
  document.querySelector<HTMLElement>(
    `[data-testid="date-calendar-day-${iso}"]:not([data-outside-month])`,
  );

/** Opens the calendar of one input and waits until `iso` is on screen. */
async function openCalendar(input: HTMLInputElement, iso: string) {
  const trigger = input
    .closest('[data-slot="date-field"]')!
    .querySelector<HTMLElement>('[data-testid="date-field-trigger"]')!;
  await fireEvent.click(trigger);
  await vi.waitFor(() => expect(day(iso)).toBeTruthy(), { timeout: 5000 });
  await settle();
}
const cell = (iso: string) => day(iso)!.closest("td")!;
const inBand = (iso: string) =>
  cell(iso).className.includes("before:bg-(--au-selected-tint)");
const words = (iso: string) =>
  (day(iso)!.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent);

afterEach(() => {
  cleanup();
  announce.mockClear();
  document.body.innerHTML = "";
});

describe("DateRangeField in a form", () => {
  it("posts both days under their names, as ISO", async () => {
    await show({
      start: OCTOBER,
      pair: { fromName: "arrival", toName: "departure" },
    });
    expect(posted()).toEqual({
      arrival: "2026-10-05",
      departure: "2026-10-09",
    });
  });

  it("goes back to what it started with, both days, and reports nothing", async () => {
    await show({
      start: OCTOBER,
      pair: { fromName: "a", toName: "b" },
    });
    await type("from", "12/10/2026");
    await type("to", "16/10/2026");
    const calls = read("calls").length;
    form().reset();
    await settle();
    expect(read("held")).toEqual(OCTOBER);
    expect(field("from").value).toBe("05/10/2026");
    expect(field("to").value).toBe("09/10/2026");
    expect(posted()).toEqual({ a: "2026-10-05", b: "2026-10-09" });
    expect(read("calls")).toHaveLength(calls);
  });

  it("holds a submit while a required day is missing", async () => {
    await show({ start: { from: "2026-10-05", to: "" } });
    await submit();
    expect(read("sent")).toBe(1);
    cleanup();
    await show({
      start: { from: "2026-10-05", to: "" },
      pair: { required: true },
    });
    await submit();
    expect(read("sent")).toBe(0);
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
    expect(field("from").getAttribute("aria-invalid")).not.toBe("true");
  });
});

describe("the end never lies before the start", () => {
  it("says so at the end, holds the submit and leaves the start alone", async () => {
    await show({ start: { from: "2026-10-05", to: "" } });
    await type("to", "02/10/2026");
    expect(said("to")).toContain("This is before the start, 05/10/2026.");
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
    expect(field("from").getAttribute("aria-invalid")).not.toBe("true");
    expect(said("from")).not.toContain("before the start");
    expect(read("held")).toEqual({ from: "2026-10-05", to: "" });
    await submit();
    expect(read("sent")).toBe(0);
  });

  it("takes one day as a period", async () => {
    await show({ start: { from: "2026-10-05", to: "" } });
    await type("to", "05/10/2026");
    expect(read("held")).toEqual({ from: "2026-10-05", to: "2026-10-05" });
    expect(field("to").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("judges the end again when the start moves behind it: the field keeps its day, the page gets none", async () => {
    await show({ start: OCTOBER });
    await type("from", "12/10/2026");
    expect(field("to").value).toBe("09/10/2026");
    expect(said("to")).toContain("This is before the start, 12/10/2026.");
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
    expect(field("from").getAttribute("aria-invalid")).not.toBe("true");
    expect(read("held")).toEqual({ from: "2026-10-12", to: "" });
    // The start moves back, and the day counts again.
    await type("from", "06/10/2026");
    expect(field("to").getAttribute("aria-invalid")).not.toBe("true");
    expect(read("calls")).toEqual([
      { from: "2026-10-12", to: "" },
      { from: "2026-10-06", to: "2026-10-09" },
    ]);
  });

  it("says aloud, once and with its name, that an end nobody touched is wrong now", async () => {
    await show({ start: OCTOBER });
    await type("from", "12/10/2026");
    const spoken = () =>
      announce.mock.calls
        .map((c) => c[0] as string)
        .filter((text) => text.includes("before the start"));
    await vi.waitFor(() =>
      expect(spoken()).toEqual(["To: This is before the start, 12/10/2026."]),
    );
  });

  it("takes a refused end away when the page writes the pair", async () => {
    await show({ start: OCTOBER, pair: { fromName: "a", toName: "b" } });
    await type("to", "02/10/2026");
    expect(read("held")).toEqual({ from: "2026-10-05", to: "" });
    await fireEvent.click(screen.getByTestId("page-clears"));
    await settle();
    expect([field("from").value, field("to").value]).toEqual(["", ""]);
    expect(posted()).toEqual({ a: "", b: "" });
    // The same for an end the start has moved past.
    await fireEvent.click(screen.getByTestId("page-writes"));
    await settle();
    await type("from", "12/11/2026");
    expect(field("to").value).toBe("06/11/2026");
    await fireEvent.click(screen.getByTestId("page-clears"));
    await settle();
    expect(field("to").value).toBe("");
  });

  it("goes back to its first days while the end is refused", async () => {
    await show({ start: OCTOBER });
    await type("to", "02/10/2026");
    form().reset();
    await settle();
    expect([field("from").value, field("to").value]).toEqual([
      "05/10/2026",
      "09/10/2026",
    ]);
    expect(read("held")).toEqual(OCTOBER);
  });

  it("does not take a waiting end from a year the field refuses", async () => {
    await show({
      start: { from: "2026-10-01", to: "" },
      pair: { years: [2025, 2027] },
    });
    await type("to", "05/10/2024");
    await type("from", "");
    expect(read("held")).toEqual({ from: "", to: "" });
  });

  it("reads an end without a year as the first such day after the start", async () => {
    await show({ start: { from: "2025-06-05", to: "" } });
    await type("to", "15/7");
    expect(read("held").to).toBe("2025-07-15");
    // Before the start it is no guess for the next year: the field says so.
    await type("from", "05/08/2026");
    await type("to", "15/7");
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
    expect(read("held").to).toBe("");
  });

  it.each([
    ["over the new year", "2026-12-28", "3/1", "2027-01-03"],
    ["planned long ahead", "2027-12-28", "3/1", "2028-01-03"],
    ["half a year on", "2026-10-01", "15/3", "2027-03-15"],
  ])("reads an end without a year, %s", async (_name, from, typed, to) => {
    await show({ start: { from, to: "" } });
    await type("to", typed);
    expect(read("held")).toEqual({ from, to });
  });

  it("does not turn the end red for a start on its way", async () => {
    await show({ start: { from: "2026-10-05", to: "2026-10-20" } });
    const el = field("from");
    el.focus();
    const key = async (data: string) => {
      el.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data,
          cancelable: true,
          bubbles: true,
        }),
      );
      await settle();
    };
    el.setSelectionRange(0, el.value.length);
    // `12/1` is next January for a moment, `12/10` is meant.
    for (const k of "12/1") {
      await key(k);
      expect(field("to").getAttribute("aria-invalid"), k).not.toBe("true");
    }
    await key("0");
    el.blur();
    await settle();
    expect(read("held")).toEqual({ from: "2026-10-12", to: "2026-10-20" });
    // Left as it is, that January is meant: now the end says so.
    await type("from", "12/1");
    expect(read("held")).toEqual({ from: "2027-01-12", to: "" });
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
  });

  it("takes a refused end once the start lets it, in the same change", async () => {
    await show({ start: { from: "2026-10-05", to: "" } });
    await type("to", "02/10/2026");
    const before = read("calls").length;
    await type("from", "01/10/2026");
    expect(read("held")).toEqual({ from: "2026-10-01", to: "2026-10-02" });
    expect(read("calls").slice(before)).toEqual([
      { from: "2026-10-01", to: "2026-10-02" },
    ]);
    expect(field("to").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("keeps the page's own lower bound, in its own words, while there is no start", async () => {
    await show({ pair: { min: "2026-10-05" } });
    await type("to", "02/10/2026");
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
    expect(said("to")).not.toContain("before the start");
  });
});

describe("onValueChange", () => {
  it("fires once for each change, with both days", async () => {
    await show();
    await type("from", "05/10/2026");
    await type("to", "09/10/2026");
    expect(read("calls")).toEqual([
      { from: "2026-10-05", to: "" },
      { from: "2026-10-05", to: "2026-10-09" },
    ]);
  });

  it("fires once for a preset, and not again for the same one", async () => {
    await show({ pair: { presets: ["this-month"] } });
    const chip = screen.getByRole("button", { name: "This month" });
    await fireEvent.click(chip);
    await settle();
    await fireEvent.click(chip);
    await settle();
    expect(read("calls")).toEqual([{ from: "2026-10-01", to: "2026-10-31" }]);
  });

  it("says nothing when the page writes", async () => {
    await show({ start: OCTOBER });
    await fireEvent.click(screen.getByTestId("page-writes"));
    await settle();
    expect(field("from").value).toBe("02/11/2026");
    expect(field("to").value).toBe("06/11/2026");
    expect(read("calls")).toEqual([]);
  });

  it("says nothing of a change the page refused", async () => {
    await show({
      start: OCTOBER,
      refuse: true,
      pair: { presets: ["this-month"] },
    });
    await fireEvent.click(screen.getByRole("button", { name: "This month" }));
    await type("from", "01/10/2026");
    expect(read("calls")).toEqual([]);
    expect(field("from").value).toBe("05/10/2026");
  });
});

describe("the calendars", () => {
  it("open an empty end on the month of the start", async () => {
    await show({ start: { from: "2027-02-10", to: "" } });
    await openCalendar(field("to"), "2027-02-10");
    expect(day("2026-10-15")).toBeNull();
  });

  it("open an empty start on the month of the end", async () => {
    await show({ start: { from: "", to: "2027-02-10" } });
    await openCalendar(field("from"), "2027-02-10");
    expect(day("2026-10-15")).toBeNull();
  });

  it("mark the start, the end and the days between, for the eye and for a screen reader", async () => {
    await show({ start: OCTOBER });
    await openCalendar(field("to"), "2026-10-09");
    expect(words("2026-10-05")).toEqual(["Start of the period"]);
    expect(words("2026-10-07")).toEqual(["In the period"]);
    expect(words("2026-10-09")).toEqual(["End of the period"]);
    expect(words("2026-10-12")).toEqual([]);
    expect(day("2026-10-05")!.classList).toContain("bg-primary-strong");
    for (const iso of ["2026-10-05", "2026-10-07", "2026-10-09"])
      expect(inBand(iso), iso).toBe(true);
    for (const iso of ["2026-10-04", "2026-10-10"])
      expect(inBand(iso), iso).toBe(false);
  });

  it("round the band at its ends and at the ends of a week only", async () => {
    await show({ start: { from: "2026-10-07", to: "2026-10-14" } });
    await openCalendar(field("from"), "2026-10-14");
    const round = (iso: string) => [
      cell(iso).className.includes("before:rounded-s-control"),
      cell(iso).className.includes("before:rounded-e-control"),
    ];
    expect(round("2026-10-07")).toEqual([true, false]);
    expect(round("2026-10-08")).toEqual([false, false]);
    // Sunday ends the week, Monday starts the next.
    expect(round("2026-10-11")).toEqual([false, true]);
    expect(round("2026-10-12")).toEqual([true, false]);
    expect(round("2026-10-14")).toEqual([false, true]);
  });

  it("call a refused last day no end of the period", async () => {
    await show({ start: OCTOBER });
    await type("from", "12/10/2026");
    await openCalendar(field("from"), "2026-10-09");
    expect(words("2026-10-09")).toEqual([]);
    expect(day("2026-10-09")!.classList).not.toContain("bg-primary-strong");
    cleanup();
    document.body.innerHTML = "";
    await show({ start: OCTOBER });
    await type("to", "02/10/2026");
    await openCalendar(field("to"), "2026-10-05");
    expect(words("2026-10-05")).toEqual(["Start of the period"]);
  });

  it("offer the year they open in, outside their range too", async () => {
    await show({ start: { from: "2010-05-01", to: "" } });
    await openCalendar(field("to"), "2010-05-01");
    const years = [...document.querySelectorAll("option")].map((o) => o.value);
    expect(years).toContain("2010");
  });

  it("run the band up to the day under a mouse, never under a finger", async () => {
    await show({ start: { from: "2026-10-05", to: "" } });
    await openCalendar(field("to"), "2026-10-09");
    expect(inBand("2026-10-07")).toBe(false);
    await fireEvent.pointerEnter(day("2026-10-09")!, { pointerType: "touch" });
    expect(inBand("2026-10-07")).toBe(false);
    await fireEvent.pointerEnter(day("2026-10-09")!, { pointerType: "mouse" });
    expect(inBand("2026-10-07")).toBe(true);
    // A look, not a choice: a screen reader hears nothing of it.
    expect(words("2026-10-07")).toEqual([]);
    await fireEvent.pointerLeave(cell("2026-10-09").closest("tbody")!);
    expect(inBand("2026-10-07")).toBe(false);
  });

  it("grey the days before the start, at the end only", async () => {
    await show({ start: OCTOBER });
    await openCalendar(field("to"), "2026-10-09");
    expect(day("2026-10-02")!.hasAttribute("data-unavailable")).toBe(true);
    expect(day("2026-10-05")!.hasAttribute("data-unavailable")).toBe(false);
  });

  it("show nothing of this in a DateField by itself", async () => {
    await show({ single: "2026-10-09" });
    await openCalendar(
      document.getElementById("single") as HTMLInputElement,
      "2026-10-09",
    );
    for (const iso of ["2026-10-07", "2026-10-09"]) {
      expect(cell(iso).className).toBe("group relative p-0 text-center");
      expect(day(iso)!.hasAttribute("aria-describedby")).toBe(false);
    }
    expect(document.body.textContent).not.toContain("In the period");
  });
});

describe("the ready periods", () => {
  it("fill both days, mark the one the fields hold and say it once", async () => {
    await show({ pair: { presets: ["this-month", "last-month"] } });
    const row = screen.getByRole("group", { name: "Common periods" });
    const chip = within(row).getByRole("button", { name: "Last month" });
    chip.focus();
    await fireEvent.click(chip);
    await settle();
    expect(field("from").value).toBe("01/09/2026");
    expect(field("to").value).toBe("30/09/2026");
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(
      within(row)
        .getByRole("button", { name: "This month" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(document.activeElement).toBe(chip);
    expect(announce.mock.calls.map((c) => c[0])).toEqual([
      "1 to 30 September 2026",
    ]);
  });

  it("are not drawn without `presets`, nor in a read-only pair", async () => {
    await show();
    expect(screen.queryByRole("group", { name: "Common periods" })).toBeNull();
    cleanup();
    await show({ pair: { presets: ["this-month"], readonly: true } });
    expect(screen.queryByRole("button", { name: "This month" })).toBeNull();
  });

  const at = (
    presets: DateRangePreset[],
    more: { min?: string; max?: string; years?: [number, number] } = {},
  ) =>
    resolveRangePresets(presets, {
      today: "2026-02-15",
      names: dateRangeFieldMessagesEn.presets,
      ...more,
    });

  it("are the days their names say", () => {
    const days = (p: DateRangePreset) => {
      const [r] = at([p]);
      return `${r?.from} ${r?.to}`;
    };
    expect(days("this-month")).toBe("2026-02-01 2026-02-28");
    expect(days("last-month")).toBe("2026-01-01 2026-01-31");
    expect(days("this-quarter")).toBe("2026-01-01 2026-03-31");
    expect(days("last-quarter")).toBe("2025-10-01 2025-12-31");
    expect(days("this-year")).toBe("2026-01-01 2026-12-31");
    expect(days("last-year")).toBe("2025-01-01 2025-12-31");
    expect(days("last-30-days")).toBe("2026-01-17 2026-02-15");
    expect(days("next-30-days")).toBe("2026-02-15 2026-03-16");
  });

  it("a running period stops at a bound: this month is the month so far", () => {
    const days = (...a: Parameters<typeof at>) =>
      at(...a).map((p) => `${p.key} ${p.from} ${p.to}`);
    expect(
      days(["this-month", "this-year"], {
        min: "2026-01-10",
        max: "2026-02-15",
      }),
    ).toEqual([
      "this-month 2026-02-01 2026-02-15",
      "this-year 2026-01-10 2026-02-15",
    ]);
    // None of its days is left.
    expect(days(["this-month"], { max: "2026-01-31" })).toEqual([]);
    expect(days(["this-month"], { min: "2026-03-01" })).toEqual([]);
  });

  it("leave out what reaches over a bound, is no period or stands twice", () => {
    const keys = (...a: Parameters<typeof at>) => at(...a).map((p) => p.key);
    expect(keys(["next-30-days", "last-month"], { max: "2026-02-15" })).toEqual(
      ["last-month"],
    );
    expect(keys(["this-month", "last-month"], { min: "2026-02-01" })).toEqual([
      "this-month",
    ]);
    expect(keys(["this-year", "last-year"], { years: [2026, 2027] })).toEqual([
      "this-year",
    ]);
    expect(keys(["this-year", "this-year"])).toEqual(["this-year"]);
    expect(
      keys([
        { label: "Backwards", from: "2026-03-02", to: "2026-03-01" },
        { label: "No day", from: "2026-02-30", to: "2026-03-01" },
        { label: "Fair", key: "fair", from: "2026-03-02", to: "2026-03-05" },
        { label: "From today", from: (t) => t, to: "2026-03-05" },
      ]),
    ).toEqual(["fair", "4"]);
  });

  it("are read out with a word between the days, in the locale", () => {
    const say = (locale: string, through: string, to: string) =>
      spokenPeriod("2026-10-01", to, { locale, through });
    expect(say("en-GB", "to", "2026-10-31")).toBe("1 to 31 October 2026");
    expect(say("de-DE", "bis", "2026-10-31")).toBe("1. bis 31. Oktober 2026");
    expect(say("en-GB", "to", "2026-10-01")).toBe("1 October 2026");
  });
});

describe("each half", () => {
  it("has its label, its hint and its error", async () => {
    await show({
      pair: {
        labels: { from: "Arrival", to: "Departure" },
        hints: { from: "From 3 pm" },
        errors: { to: "The house is closed that week." },
      },
    });
    expect(within(pair()).getByLabelText("Arrival")).toBe(field("from"));
    expect(within(pair()).getByLabelText("Departure")).toBe(field("to"));
    expect(said("from")).toContain("From 3 pm");
    expect(said("to")).toContain("The house is closed that week.");
    expect(said("from")).not.toContain("closed");
    expect(field("to").getAttribute("aria-invalid")).toBe("true");
    expect(field("from").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("drops the server's word with a ready period, and shows it again after the next submit", async () => {
    await show({
      start: OCTOBER,
      pair: {
        errors: { to: "The house is closed that week." },
        presets: ["last-month"],
      },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Last month" }));
    await settle();
    expect(said("to")).not.toContain("closed");
    expect(field("to").getAttribute("aria-invalid")).not.toBe("true");
    await submit();
    expect(said("to")).toContain("The house is closed that week.");
  });

  it("is needed, or marked optional, by itself", async () => {
    await show({ pair: { required: "from", optional: "to" } });
    expect([field("from").required, field("to").required]).toEqual([
      true,
      false,
    ]);
    const optional = [
      ...pair().querySelectorAll('[data-slot="field-optional"]'),
    ].map((el) => el.closest("label")!.htmlFor);
    expect(optional).toEqual(["stay-to"]);
    await submit();
    expect(field("from").getAttribute("aria-invalid")).toBe("true");
    expect(field("to").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("stands in the form's list of gaps under its own label", async () => {
    await show({
      pair: { required: true, labels: { from: "Arrival", to: "Departure" } },
    });
    const gaps = smartSubmitGuard(form()).gaps();
    expect(gaps.map((g) => [g.label, g.target])).toEqual([
      ["Arrival", "stay-from"],
      ["Departure", "stay-to"],
    ]);
  });

  it("is disabled, and read-only, with the pair", async () => {
    await show({ start: OCTOBER, pair: { disabled: true } });
    expect([field("from").disabled, field("to").disabled]).toEqual([
      true,
      true,
    ]);
    cleanup();
    await show({ start: OCTOBER, pair: { readonly: true } });
    expect([field("from").readOnly, field("to").readOnly]).toEqual([
      true,
      true,
    ]);
  });
});
