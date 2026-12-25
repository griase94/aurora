/**
 * PeriodPicker: the steps and their ends, reasons, everything, the list with
 * its keys, a caller that refuses, links, the form, and what is read out.
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Host from "./PeriodPicker.test.svelte";
import Route from "./PeriodRoute.test.svelte";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";

const said = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce.js", () => ({ announce: (text: string) => void said.push(text) }));

beforeEach(() => {
  said.length = 0;
  resetPresentationQueries();
});
afterEach(() => cleanup());

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="period-picker${name && `-${name}`}"]`);
const trigger = () => slot("trigger")!;
const bound = () => document.querySelector("output")!.textContent;
const cell = (period: string) => document.querySelector<HTMLElement>(`[data-period="${period}"]`);
const focused = () => document.activeElement?.getAttribute("data-period") ?? null;
const bubble = () => document.querySelector('[data-slot="toggletip-content"]');
const off = (el: Element | null) => el?.getAttribute("aria-disabled") === "true";
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

async function open(props: Record<string, unknown> = {}) {
  render(Host, { props });
  trigger().focus();
  await fireEvent.click(trigger());
  await waitFor(() => expect(focused()).not.toBeNull());
}

describe("the steps", () => {
  it("go one period on and back, across the end of a year", async () => {
    const onValueChange = vi.fn();
    render(Host, { props: { value: "2025-12", onValueChange } });
    await fireEvent.click(slot("next")!);
    expect(bound()).toBe("2026-01");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-01");
    await fireEvent.click(slot("previous")!);
    expect(bound()).toBe("2025-12");
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("start at the current period without a value", async () => {
    render(Host);
    expect(trigger().getAttribute("aria-label")).toBe("March 2026");
    await fireEvent.click(slot("next")!);
    expect(bound()).toBe("2026-04");
  });

  it("are off at an end, stay in place and stay focusable", async () => {
    const onValueChange = vi.fn();
    render(Host, { props: { value: "2026-03", min: "2026-03", max: "2026", onValueChange } });
    expect(off(slot("previous"))).toBe(true);
    expect(slot("previous")!.hasAttribute("disabled")).toBe(false);
    expect(off(slot("next"))).toBe(false);
    await fireEvent.click(slot("previous")!);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("lead back in from a value outside the ends", async () => {
    render(Host, { props: { value: "2027-05", max: "2026-03" } });
    expect(off(slot("next"))).toBe(true);
    await fireEvent.click(slot("previous")!);
    expect(bound()).toBe("2026-03");
  });

  it("say why a neighbour is off", async () => {
    render(Host, {
      props: { value: "2026-03", getDisabled: (p: string) => p < "2026-03" && "Nothing before March." },
    });
    const step = slot("previous")!;
    expect(off(step)).toBe(true);
    expect(document.getElementById(step.getAttribute("aria-describedby")!)!.textContent).toBe(
      "Nothing before March.",
    );
    await fireEvent.click(step);
    expect(bound()).toBe("2026-03");
    await waitFor(() => expect(bubble()?.textContent).toContain("Nothing before March."));
  });

  it("say so at an end, to a press and to the keyboard", async () => {
    render(Host, { props: { value: "2026-03", min: "2026-03", max: "2026-03" } });
    await fireEvent.click(slot("next")!);
    await waitFor(() => expect(bubble()?.textContent).toContain("No later period"));
    await fireEvent.click(slot("next")!);
    await waitFor(() => expect(bubble()).toBeNull());
    slot("previous")!.focus();
    await press("Enter");
    await waitFor(() => expect(bubble()?.textContent).toContain("No earlier period"));
  });

  it("open nothing while they lead on", async () => {
    render(Host, { props: { value: "2026-03" } });
    expect(slot("next")!.hasAttribute("aria-expanded")).toBe(false);
    expect(slot("next")!.hasAttribute("aria-describedby")).toBe(false);
    await fireEvent.click(slot("next")!);
    await tick();
    expect(bubble()).toBeNull();
  });

  it("count from the day it is by then", async () => {
    let day = "2026-03-31";
    render(Host, { props: { now: () => day } });
    day = "2026-04-01";
    await fireEvent.click(slot("next")!);
    expect(bound()).toBe("2026-05");
  });

  it("read the new period out once, with its status", async () => {
    render(Host, {
      props: {
        value: "2026-03",
        getStatus: (p: string) => (p < "2026-03" ? { tone: "neutral", label: "closed" } : undefined),
      },
    });
    expect(said).toEqual([]);
    await fireEvent.click(slot("previous")!);
    await tick();
    expect(said).toEqual(["February 2026, closed"]);
    expect(trigger().getAttribute("aria-label")).toBe("February 2026, closed");
  });

  it("leave a refused change alone and say nothing", async () => {
    const onValueChange = vi.fn();
    render(Host, { props: { value: "2026-03", refuse: true, onValueChange } });
    await fireEvent.click(slot("next")!);
    await tick();
    expect(bound()).toBe("2026-03");
    expect(trigger().getAttribute("aria-label")).toBe("March 2026");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(said).toEqual([]);
  });

  it("still work while the page is on its way", async () => {
    render(Host, { props: { value: "2026-03", pending: true } });
    expect(slot("")!.getAttribute("aria-busy")).toBe("true");
    await fireEvent.click(slot("next")!);
    await fireEvent.click(slot("next")!);
    expect(bound()).toBe("2026-05");
  });
});

describe("everything", () => {
  it("is null, turns the steps off and is chosen in the list", async () => {
    await open({ unit: "year", value: "2026", allLabel: "All years" });
    await fireEvent.click(slot("all")!);
    expect(bound()).toBe("null");
    expect(trigger().getAttribute("aria-label")).toBe("All years");
    expect(off(slot("previous"))).toBe(true);
    expect(off(slot("next"))).toBe(true);
  });
});

describe("the list", () => {
  it("opens on the chosen month, chooses, closes and gives the focus back", async () => {
    await open({ value: "2026-05" });
    expect(focused()).toBe("2026-05");
    expect(cell("2026-05")!.getAttribute("aria-current")).toBe("true");
    expect(cell("2026-05")!.getAttribute("aria-label")).toBe("May 2026");
    expect(cell("2026-03")!.hasAttribute("aria-current")).toBe(false);
    expect(cell("2026-03")!.getAttribute("aria-label")).toBe("March 2026, this month");
    await fireEvent.click(cell("2026-08")!);
    expect(bound()).toBe("2026-08");
    await waitFor(() => expect(slot("grid")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger()));
    expect(said).toEqual([]);
  });

  it("opens with the arrow down key", async () => {
    render(Host, { props: { value: "2026-05" } });
    trigger().focus();
    await press("ArrowDown");
    await waitFor(() => expect(focused()).toBe("2026-05"));
  });

  it("moves by month, row and year, and on past the end of a year", async () => {
    await open({ value: "2026-11" });
    const path: [string, string][] = [
      ["ArrowRight", "2026-12"],
      ["ArrowRight", "2027-01"],
      ["ArrowUp", "2026-10"],
      ["End", "2026-12"],
      ["Home", "2026-10"],
      ["PageUp", "2025-10"],
      ["PageDown", "2026-10"],
    ];
    for (const [key, to] of path) {
      await press(key);
      await waitFor(() => expect(focused(), key).toBe(to));
    }
  });

  it("stops at the ends", async () => {
    await open({ value: "2026-03", min: "2026-02", max: "2026-04" });
    await press("ArrowDown");
    await waitFor(() => expect(focused()).toBe("2026-04"));
    await press("PageUp");
    await waitFor(() => expect(focused()).toBe("2026-02"));
    expect(off(cell("2026-01"))).toBe(true);
    expect(off(slot("year-previous"))).toBe(true);
    expect(off(slot("year-next"))).toBe(true);
  });

  it("keeps a period that is off focusable and shows its reason", async () => {
    await open({ value: "2026-03", getDisabled: (p: string) => p === "2026-02" && "February is missing." });
    expect(slot("note")!.textContent).toBe("");
    await press("ArrowLeft");
    await waitFor(() => expect(focused()).toBe("2026-02"));
    await waitFor(() => expect(slot("note")!.textContent).toBe("February is missing."));
    const reason = document.getElementById(cell("2026-02")!.getAttribute("aria-describedby")!);
    expect(reason!.textContent).toBe("February is missing.");
    await fireEvent.click(cell("2026-02")!);
    expect(said).toEqual(["February is missing."]);
    expect(bound()).toBe("2026-03");
    expect(slot("grid")).not.toBeNull();
  });

  it("keeps the place of the reason in a year without one", async () => {
    await open({ value: "2026-03", getDisabled: () => false });
    expect(slot("note")).not.toBeNull();
  });

  it("turns the year with its two arrows, up to the ends", async () => {
    await open({ value: "2026-03", min: "2025-06", max: "2026-12" });
    expect(off(slot("year-next"))).toBe(true);
    await fireEvent.click(slot("year-previous")!);
    expect(slot("year")!.textContent).toBe("2025");
    expect(cell("2025-06")!.tabIndex).toBe(0);
    expect(off(slot("year-previous"))).toBe(true);
    await fireEvent.click(slot("year-previous")!);
    expect(slot("year")!.textContent).toBe("2025");
    await fireEvent.click(slot("year-next")!);
    expect(slot("year")!.textContent).toBe("2026");
    expect(bound()).toBe("2026-03");
  });

  it("opens the list of years on the chosen one", async () => {
    await open({ unit: "year", value: "2018" });
    expect(focused()).toBe("2018");
    expect(cell("2018")!.getAttribute("aria-current")).toBe("true");
  });

  it("follows the writing direction with the arrow keys", async () => {
    await open({ value: "2026-05" });
    slot("grid")!.style.direction = "rtl";
    await press("ArrowLeft");
    await waitFor(() => expect(focused()).toBe("2026-06"));
    await press("ArrowRight");
    await waitFor(() => expect(focused()).toBe("2026-05"));
  });

  it("reads today again when it opens", async () => {
    let day = "2026-03-31";
    render(Host, { props: { value: "2026-05", now: () => day } });
    day = "2026-04-01";
    await fireEvent.click(trigger());
    await waitFor(() => expect(cell("2026-04")!.hasAttribute("data-current")).toBe(true));
  });

  it("lists the years between the ends, newest first", async () => {
    await open({ unit: "year", value: "2024", min: "2023", max: "2026" });
    const years = [...document.querySelectorAll("[data-period]")].map((el) => el.getAttribute("data-period"));
    expect(years).toEqual(["2026", "2025", "2024", "2023"]);
    await press("End");
    await waitFor(() => expect(focused()).toBe("2023"));
  });

  it("offers the way back to the current period, unless it is shown or off", async () => {
    await open({ value: "2025-07" });
    await fireEvent.click(slot("current")!);
    expect(bound()).toBe("2026-03");
    cleanup();
    await open({ value: "2026-03" });
    expect(slot("current")).toBeNull();
    cleanup();
    await open({ value: "2025-07", max: "2025-12" });
    expect(slot("current")).toBeNull();
  });
});

describe("links", () => {
  const getHref = (p: string | null) => `?period=${p ?? ""}`;

  it("point at the neighbours and stay links at an end", () => {
    render(Host, { props: { value: "2026-03", max: "2026-03", getHref } });
    const back = slot("previous")!;
    expect(back.tagName).toBe("A");
    expect(back.getAttribute("href")).toBe("?period=2026-02");
    const on = slot("next")!;
    expect(on.tagName).toBe("A");
    expect(on.hasAttribute("href")).toBe(false);
    expect(off(on)).toBe(true);
  });

  it("are what the list holds too", async () => {
    await open({ value: "2026-03", allLabel: "All", getHref });
    expect(cell("2026-07")!.getAttribute("href")).toBe("?period=2026-07");
    expect(slot("all")!.getAttribute("href")).toBe("?period=");
  });
});

describe("links and a router", () => {
  const label = () => trigger().getAttribute("aria-label");
  /** Past the click, and past the moment a router has to say it is on its way. */
  const settle = (ms = 0) => new Promise((done) => setTimeout(done, ms + 10));
  const go = async (el: Element, init = {}) => {
    await fireEvent.click(el, init);
    await settle();
  };

  it("count each quick press from the one before and read out the last, once", async () => {
    const log: string[] = [];
    const { component } = render(Route, { props: { log } });
    for (const month of ["April 2026", "May 2026", "June 2026"]) {
      await go(slot("next")!);
      expect(label()).toBe(month);
    }
    expect(log).toEqual(["?period=2026-04", "?period=2026-05", "?period=2026-06"]);
    expect(said).toEqual([]);
    component.answer();
    flushSync();
    expect(label()).toBe("June 2026");
    expect(said).toEqual(["June 2026"]);
  });

  it("go back to the period of the page when the wait ends without the new one", async () => {
    const { component } = render(Route);
    await go(slot("next")!);
    component.fail();
    flushSync();
    expect(label()).toBe("March 2026");
    expect(said).toEqual([]);
  });

  it("go back when the page asks before it is left", async () => {
    const getHref = (p: string | null) => `?period=${p ?? ""}`;
    render(Host, { props: { value: "2026-03", getHref } });
    const leave = async (ask?: (e: Event) => void) => {
      await fireEvent.click(slot("next")!);
      const e = new Event("beforeunload", { cancelable: true });
      ask?.(e);
      window.dispatchEvent(e);
      await settle();
    };
    await leave();
    expect(label()).toBe("April 2026");
    await leave((e) => e.preventDefault());
    expect(label()).toBe("March 2026");
    // The older way to ask, which sets no `defaultPrevented`.
    await leave((e) => Object.defineProperty(e, "returnValue", { value: "Unsaved" }));
    expect(label()).toBe("March 2026");
  });

  it("go back when the page keeps the person here", async () => {
    render(Route, { props: { guard: true } });
    await go(slot("next")!);
    await settle(100);
    expect(label()).toBe("March 2026");
  });

  it("change nothing for a click that opens another tab", async () => {
    render(Route);
    // A test DOM must not follow it; the component has seen it by then.
    const hold = (e: Event) => e.preventDefault();
    window.addEventListener("click", hold);
    await go(slot("next")!, { ctrlKey: true });
    window.removeEventListener("click", hold);
    expect(label()).toBe("March 2026");
  });

  it("say nothing about a change nobody asked for here", async () => {
    const { component } = render(Route);
    component.answer("2025-11");
    flushSync();
    expect(label()).toBe("November 2025");
    expect(said).toEqual([]);
  });

  it("show a choice of the list at once", async () => {
    const log: string[] = [];
    const { component } = render(Route, { props: { log } });
    await fireEvent.click(trigger());
    await waitFor(() => expect(focused()).toBe("2026-03"));
    await go(cell("2026-07")!);
    expect(log).toEqual(["?period=2026-07"]);
    expect(label()).toBe("July 2026");
    component.answer();
    flushSync();
    expect(said).toEqual([]);
  });

  it("keep the period through a form reset", async () => {
    const { component } = render(Route, { props: { name: "period" } });
    await go(slot("next")!);
    component.answer();
    flushSync();
    document.querySelector("form")!.reset();
    await settle();
    expect(label()).toBe("April 2026");
    expect(document.querySelector<HTMLInputElement>('input[name="period"]')!.value).toBe("2026-04");
  });
});

describe("in a form", () => {
  const field = () => document.querySelector<HTMLInputElement>('input[name="period"]')!;

  it("sends its value, and says input and change after a step", async () => {
    render(Host, { props: { value: "2026-03", name: "period" } });
    const heard: string[] = [];
    for (const type of ["input", "change"])
      document.querySelector("form")!.addEventListener(type, () => heard.push(`${type} ${field().value}`));
    expect(field().value).toBe("2026-03");
    await fireEvent.click(slot("next")!);
    await waitFor(() => expect(heard).toEqual(["input 2026-04", "change 2026-04"]));
  });

  it("goes back to its first value on a reset", async () => {
    render(Host, { props: { value: "2026-03", name: "period" } });
    await fireEvent.click(slot("next")!);
    expect(bound()).toBe("2026-04");
    document.querySelector("form")!.reset();
    await waitFor(() => expect(bound()).toBe("2026-03"));
  });

  it("sends what the label shows", () => {
    render(Host, { props: { name: "period" } });
    expect(field().value).toBe("2026-03");
    cleanup();
    render(Host, { props: { name: "period", allLabel: "All" } });
    expect(field().value).toBe("");
  });

  it("has no input without a name", () => {
    render(Host, { props: { value: "2026-03" } });
    expect(document.querySelector("input")).toBeNull();
  });
});

describe("the label", () => {
  const closed = (p: string) => (p < "2026-03" ? { tone: "neutral", label: "closed" } : undefined);

  it("stands before its status, and the word after the glyph", () => {
    render(Host, { props: { value: "2026-02", layout: "fill", getStatus: closed } });
    const [name, status] = trigger().querySelector(".named")!.children;
    expect(name).toBe(slot("label"));
    expect(status).toBe(slot("status"));
    expect(status!.firstElementChild!.tagName.toLowerCase()).toBe("svg");
    expect(status!.lastElementChild!.textContent).toBe("closed");
  });

  it("keeps room for a status in a period without one", () => {
    render(Host, { props: { value: "2026-05", getStatus: closed } });
    expect(slot("status")).toBeNull();
    expect(trigger().querySelector(".room")!.hasAttribute("data-status")).toBe(true);
  });

  it("has the same order in the list of years", async () => {
    await open({ unit: "year", value: "2026", getStatus: () => ({ tone: "neutral", label: "closed" }) });
    const status = cell("2025")!.lastElementChild!;
    expect(status.firstElementChild!.tagName.toLowerCase()).toBe("svg");
    expect(status.lastElementChild!.textContent).toBe("closed");
  });
});

describe("the width", () => {
  it.each(["en", "de-DE", "fr", "ar"])("is held by every label of the year in %s", (locale) => {
    render(Host, { props: { locale, value: "2026-05" } });
    const sizers = [...trigger().querySelectorAll(".sizer")].map((el) => el.textContent);
    const month = new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      calendar: "gregory",
      timeZone: "UTC",
    });
    expect(sizers).toEqual(Array.from({ length: 12 }, (_, i) => month.format(Date.UTC(2026, i, 1))));
  });
});
