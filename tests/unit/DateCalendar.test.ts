/**
 * @phase-248 DateCalendar — the one calendar both containers show.
 *
 * The load-bearing decision here is that an out-of-bounds day is `unavailable`
 * rather than `disabled`. A disabled day leaves the focus order, and a day
 * nobody can reach is a day that cannot say why it was refused. These tests
 * pin the reachable-and-explaining behaviour, because swapping back to
 * `minValue`/`maxValue` would look tidier and quietly take the sentence away.
 */
import {
  describe,
  it,
  expect,
  afterEach,
  afterAll,
  beforeAll,
  vi,
} from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/svelte";
import { tick } from "svelte";
import DateCalendar from "../../packages/svelte/src/lib/components/ui/date-field/DateCalendar.svelte";
import {
  AURORA_CONTEXT_KEY,
  resolveAuroraContext,
  setAuroraFallback,
  type AuroraContextInput,
} from "@aurora/svelte/context";
import { de, deFallback } from "@aurora/svelte/locales/de";

// These tests pin the German copy of the reference configuration, whichever
// tree runs them (a tree with no application sets none for them).
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

const MAY = { value: "2026-05-15", min: "2026-05-10", max: "2026-05-20" };

function day(container: HTMLElement, iso: string): HTMLElement {
  return container.querySelector(
    `[data-testid="date-calendar-day-${iso}"]`,
  ) as HTMLElement;
}

describe("DateCalendar — bounds explain themselves", () => {
  it("keeps an out-of-bounds day reachable instead of disabling it", () => {
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const tooEarly = day(container, "2026-05-09");
    expect(tooEarly).toBeTruthy();
    expect(tooEarly.getAttribute("data-unavailable")).not.toBeNull();
    // `aria-disabled`, not `disabled`: still in the tab order, still announced.
    expect(tooEarly.getAttribute("aria-disabled")).toBe("true");
    expect(tooEarly.hasAttribute("disabled")).toBe(false);
  });

  it("says the caller's own sentence when a refused day is touched", async () => {
    const { container, getByTestId } = render(DateCalendar, {
      props: {
        ...MAY,
        maxError: "Ein Beleg aus der Zukunft? Spätestens heute.",
        onselect: vi.fn(),
      },
    });
    expect(getByTestId("date-calendar-note").textContent?.trim()).toBe("");

    await fireEvent.click(day(container, "2026-05-21"));
    expect(getByTestId("date-calendar-note").textContent?.trim()).toBe(
      "Ein Beleg aus der Zukunft? Spätestens heute.",
    );
  });

  it("says the same sentence on keyboard focus, not only on click", async () => {
    // A keyboard user arrives by arrow key and never clicks. `aria-live` on the
    // note is what carries the reason to them.
    const { container, getByTestId } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    await fireEvent.focus(day(container, "2026-05-09"));
    expect(getByTestId("date-calendar-note").textContent?.trim()).toBe(
      "Geht erst ab dem 10.05.2026.",
    );
  });

  it("picks the min sentence below and the max sentence above", async () => {
    // What this pins is the SELECTION of the arm. Swapping min and
    // max in the implementation has to move which sentence appears.
    const { container, getByTestId } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    await fireEvent.click(day(container, "2026-05-09"));
    expect(getByTestId("date-calendar-note").textContent).toContain(
      "Geht erst ab dem",
    );
    await fireEvent.click(day(container, "2026-05-21"));
    expect(getByTestId("date-calendar-note").textContent).toContain(
      "Spätestens",
    );
  });

  it("does not select a refused day", async () => {
    const onselect = vi.fn();
    const { container } = render(DateCalendar, { props: { ...MAY, onselect } });
    await fireEvent.click(day(container, "2026-05-21"));
    expect(onselect).not.toHaveBeenCalled();
  });

  it("selects an allowed day and hands back its ISO", async () => {
    const onselect = vi.fn();
    const { container } = render(DateCalendar, { props: { ...MAY, onselect } });
    await fireEvent.click(day(container, "2026-05-18"));
    expect(onselect).toHaveBeenCalledWith("2026-05-18");
  });
});

describe("DateCalendar — anatomy", () => {
  it("renders the selected day as selected", () => {
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    expect(
      day(container, "2026-05-15").getAttribute("data-selected"),
    ).not.toBeNull();
  });

  it("takes the cell size from the container that opened it", () => {
    const { getByTestId } = render(DateCalendar, {
      props: { ...MAY, cellPx: 44 as const, onselect: vi.fn() },
    });
    expect(getByTestId("date-calendar").getAttribute("data-cell-size")).toBe(
      "44",
    );
  });

  it("gives every day cell an explicit background", () => {
    // B11: a <button> with no background paints `buttonface`, which in dark
    // mode is a light tile with dark text — the calendar would come out of the
    // night in patches. Nothing but an explicit class prevents that.
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    expect(day(container, "2026-05-15").className).toContain("bg-transparent");
  });

  it("never colours a refused day in ink-300", () => {
    // Measured: --ink-300 on --card is 2.94:1 in light mode, below the 3:1
    // floor. --ink-500 measures 5.54 (B12). The class is the whole guarantee.
    //
    // The assertion names the UNAVAILABLE variant rather than banning the token
    // outright: since a review the foreign-month days are drawn in ink-300 on
    // purpose. Those are decorative, `aria-hidden` and unreachable, so no
    // contrast floor applies to them — but a day someone can focus and be
    // refused by still has to clear 3:1.
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const cls = day(container, "2026-05-09").className;
    expect(cls).toContain("data-unavailable:text-ink-500");
    expect(cls).not.toContain("data-unavailable:text-ink-300");
  });

  it("draws foreign-month days quietly and keeps them out of reach", () => {
    // S6: an all-outside sixth week used to be a blank 76-88px band under the
    // grid. `fixedWeeks` stays so the board never changes height between
    // months; the days are shown instead, and made unreachable rather than
    // invisible.
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const cls = day(container, "2026-05-09").className;
    expect(cls).toContain("data-[outside-month]:text-ink-300");
    expect(cls).toContain("data-[outside-month]:pointer-events-none");
    expect(cls).not.toContain("data-[outside-month]:opacity-0");
  });
});

describe("DateCalendar — plate v2 anatomy", () => {
  it("fills the selected day with primary-STRONG, not plain primary", () => {
    // Measured: white on --primary is 3.61:1, under the 4.5:1 this text needs;
    // white on --primary-strong is 5.04:1 in both themes. The token choice IS
    // the accessibility decision, so it is pinned rather than left to taste.
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const cls = day(container, "2026-05-15").className;
    expect(cls).toContain("data-selected:bg-primary-strong");
    expect(cls).toContain("data-selected:text-primary-foreground");
    expect(cls).not.toMatch(/data-selected:bg-primary(?!-strong)\b/);
  });

  it("gives every day a transparent border so rings cannot resize a cell", () => {
    const { container } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const cls = day(container, "2026-05-18").className;
    expect(cls).toContain("border-[1.5px]");
    expect(cls).toContain("border-transparent");
    // Today and selection only ever change the border COLOUR.
    expect(cls).toContain("data-cal-today:not-data-selected:border-ink-500");
  });

  it("marks the field's own today, not the device's", () => {
    const { container } = render(DateCalendar, {
      props: { ...MAY, today: "2026-05-20", onselect: vi.fn() },
    });
    expect(day(container, "2026-05-20").hasAttribute("data-cal-today")).toBe(
      true,
    );
    const marked = container.querySelectorAll("[data-cal-today]");
    expect(marked).toHaveLength(1);
  });

  it("reserves the note line's height so speaking cannot resize the board", () => {
    // A calendar that grows when it explains itself moves the foot chips under
    // the reader's thumb mid-tap. The line is always in the DOM with a floor.
    const { getByTestId } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const line = getByTestId("date-calendar-note");
    expect(line.textContent?.trim()).toBe("");
    expect(line.className).toMatch(/min-h-\d/);
  });

  it("says the note in the TEXT severity token, not the fill token", () => {
    // --sev-critical measures 3.37:1 on the card in dark mode; --sev-critical-text
    // measures 6.5:1 in both. Plate v2 specifies the text token here.
    const { getByTestId } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    const cls = getByTestId("date-calendar-note").className;
    expect(cls).toContain("text-severity-critical-text");
  });

  it("offers a tooltip on a refused day, and only there", () => {
    const { container } = render(DateCalendar, {
      props: {
        ...MAY,
        maxError: "Ein Beleg aus der Zukunft? Spätestens heute.",
        onselect: vi.fn(),
      },
    });
    const tips = container.querySelectorAll('[role="tooltip"]');
    expect(tips.length).toBeGreaterThan(0);
    expect(
      [...tips].some((t) =>
        t.textContent?.includes("Ein Beleg aus der Zukunft?"),
      ),
    ).toBe(true);

    // It is a fine-pointer EXTRA. Touch has no hover, so the note line carries
    // the same sentence for everyone — the tooltip may never be the only copy.
    const cls = (tips[0] as HTMLElement).className;
    expect(cls).toContain("[@media(pointer:fine)]:group-hover:block");
    expect(cls).toContain("hidden");
    // Below the day: above would cover the today ring on the row before.
    expect(cls).toContain("top-full");
  });

  it("anchors the tooltip inward at BOTH board edges", () => {
    // The tooltip is far wider than its ~46px cell, so centring it overhangs
    // symmetrically. Only the right edge was handled at first, which left
    // Monday's tooltip hanging 64px outside the board. Both
    // ends are asserted here so the mirror cannot be dropped again.
    const { container } = render(DateCalendar, {
      props: {
        // A window with refused days in the first and last columns alike.
        value: "2026-05-15",
        min: "2026-05-10",
        max: "2026-05-20",
        onselect: vi.fn(),
      },
    });
    const tipFor = (iso: string) =>
      (
        day(container, iso).parentElement?.querySelector(
          '[role="tooltip"]',
        ) as HTMLElement
      ).className;

    // 2026-05-04 is a Monday, 2026-05-09 a Saturday, 2026-05-06 a Wednesday.
    expect(tipFor("2026-05-04")).toContain("start-0");
    expect(tipFor("2026-05-04")).not.toContain("end-0");
    expect(tipFor("2026-05-09")).toContain("end-0");
    expect(tipFor("2026-05-09")).not.toContain("start-0");
    expect(tipFor("2026-05-06")).toContain("left-1/2");
  });
});

describe("DateCalendar — year select", () => {
  it("offers ten years back and one forward by default", () => {
    const { getByTestId } = render(DateCalendar, {
      props: { value: "2026-05-15", today: "2026-05-20", onselect: vi.fn() },
    });
    const options = Array.from(
      (getByTestId("date-calendar-year") as HTMLSelectElement).options,
    ).map((o) => Number(o.value));
    expect(Math.min(...options)).toBe(2016);
    expect(Math.max(...options)).toBe(2027);
  });

  it("takes the caller's range — a birth date needs decades, not a decade", () => {
    const { getByTestId } = render(DateCalendar, {
      props: {
        value: "1974-05-15",
        years: [1916, 2026] as [number, number],
        onselect: vi.fn(),
      },
    });
    const options = Array.from(
      (getByTestId("date-calendar-year") as HTMLSelectElement).options,
    ).map((o) => Number(o.value));
    expect(Math.min(...options)).toBe(1916);
    expect(options).toContain(1974);
  });

  it("clamps the range with min/max — an unreachable year is not offered", () => {
    const { getByTestId } = render(DateCalendar, {
      props: {
        value: "2026-05-15",
        max: "2026-05-20",
        onselect: vi.fn(),
      },
    });
    const options = Array.from(
      (getByTestId("date-calendar-year") as HTMLSelectElement).options,
    ).map((o) => Number(o.value));
    expect(Math.max(...options)).toBe(2026);
  });

  it("always keeps the selected year reachable, even outside the range", () => {
    // Otherwise the select cannot display the value it is meant to show.
    const { getByTestId } = render(DateCalendar, {
      props: {
        value: "1974-05-15",
        years: [2020, 2026] as [number, number],
        onselect: vi.fn(),
      },
    });
    const options = Array.from(
      (getByTestId("date-calendar-year") as HTMLSelectElement).options,
    ).map((o) => Number(o.value));
    expect(options).toContain(1974);
  });
});

describe("DateCalendar — foot", () => {
  it("offers only the chips the caller asked for", () => {
    const { queryByTestId } = render(DateCalendar, {
      props: { value: "", quick: ["heute"] as const, onselect: vi.fn() },
    });
    expect(queryByTestId("date-calendar-quick-heute")).not.toBeNull();
    expect(queryByTestId("date-calendar-quick-gestern")).toBeNull();
  });

  it("offers Leeren only when there is something to clear", () => {
    const { queryByTestId } = render(DateCalendar, {
      props: { value: "", onselect: vi.fn() },
    });
    expect(queryByTestId("date-calendar-clear")).toBeNull();

    cleanup();
    const withValue = render(DateCalendar, {
      props: { value: "2026-05-15", onselect: vi.fn() },
    });
    expect(withValue.queryByTestId("date-calendar-clear")).not.toBeNull();
  });

  it("clears to the empty string, which is what an optional field means", async () => {
    const onselect = vi.fn();
    const { getByTestId } = render(DateCalendar, {
      props: { value: "2026-05-15", onselect },
    });
    await fireEvent.click(getByTestId("date-calendar-clear"));
    expect(onselect).toHaveBeenCalledWith("");
  });
});

describe("DateCalendar — PageUp and PageDown", () => {
  // The APG date grid: a month per PageUp/PageDown, a year with Shift. The
  // field's smart engine already steps months with these keys; the calendar
  // must agree with the field it opens from.
  async function press(
    container: HTMLElement,
    from: string,
    key: string,
    shiftKey = false,
  ): Promise<void> {
    const cell = day(container, from);
    cell.focus();
    await fireEvent.keyDown(cell, { key, shiftKey });
    await tick();
    await tick();
  }

  const focusedIso = () =>
    (document.activeElement as HTMLElement | null)?.dataset["testid"];

  it("PageDown moves the focused day one month on and shows that month", async () => {
    const { container } = render(DateCalendar, {
      props: { value: "2026-09-14", onselect: vi.fn() },
    });
    await press(container, "2026-09-14", "PageDown");
    expect(focusedIso()).toBe("date-calendar-day-2026-10-14");
  });

  it("PageUp moves one month back, clamped to the month's last day", async () => {
    const { container } = render(DateCalendar, {
      props: { value: "2026-03-31", onselect: vi.fn() },
    });
    await press(container, "2026-03-31", "PageUp");
    expect(focusedIso()).toBe("date-calendar-day-2026-02-28");
  });

  it("Shift moves a whole year", async () => {
    const { container } = render(DateCalendar, {
      props: { value: "2026-09-14", onselect: vi.fn() },
    });
    await press(container, "2026-09-14", "PageUp", true);
    expect(focusedIso()).toBe("date-calendar-day-2025-09-14");
  });

  it("Home and End move to the week's Monday and Sunday", async () => {
    // The APG date grid lists Home and End beside the page keys.
    const { container } = render(DateCalendar, {
      props: { value: "2026-10-14", onselect: vi.fn() },
    });
    await press(container, "2026-10-14", "Home");
    expect(focusedIso()).toBe("date-calendar-day-2026-10-12");
    await press(container, "2026-10-12", "End");
    expect(focusedIso()).toBe("date-calendar-day-2026-10-18");
  });

  it("moves focus only and selects nothing", async () => {
    const onselect = vi.fn();
    const { container } = render(DateCalendar, {
      props: { value: "2026-09-14", onselect },
    });
    await press(container, "2026-09-14", "PageDown");
    expect(onselect).not.toHaveBeenCalled();
  });
});

describe("DateCalendar — the note line is reserved only where it can speak", () => {
  it("a month the bounds do not reach reserves no empty band under its weeks", () => {
    const { getByTestId } = render(DateCalendar, {
      props: { value: "1986-11-12", max: "2026-11-02", onselect: vi.fn() },
    });
    const note = getByTestId("date-calendar-note");
    expect(note.className).not.toMatch(/min-h-/);
    expect(note.className).not.toMatch(/\bmt-2\b/);
  });

  it("a month with a day the bounds exclude keeps the reserve", () => {
    const { getByTestId } = render(DateCalendar, {
      props: { ...MAY, onselect: vi.fn() },
    });
    expect(getByTestId("date-calendar-note").className).toMatch(/min-h-/);
  });
});

describe("DateCalendar — AuroraContext sets the week and today", () => {
  const context = (input: AuroraContextInput) =>
    // The app's German words; the test varies the locale's calendar rules.
    new Map([
      [AURORA_CONTEXT_KEY, resolveAuroraContext({ messages: de, ...input })],
    ]);
  const heads = (container: HTMLElement) =>
    [...container.querySelectorAll("th")].map((th) => th.textContent?.trim());

  async function press(container: HTMLElement, from: string, key: string) {
    const cell = day(container, from);
    cell.focus();
    await fireEvent.keyDown(cell, { key });
    await tick();
    await tick();
  }
  const focusedIso = () =>
    (document.activeElement as HTMLElement | null)?.dataset["testid"];

  it("starts the week on Monday in de-DE, the default", () => {
    const { container } = render(DateCalendar, {
      props: { value: "2026-10-14", onselect: vi.fn() },
    });
    expect(heads(container)[0]).toBe("Mo");
    expect(heads(container)[6]).toBe("So");
  });

  it("starts the week on Sunday where the locale does (en-US)", () => {
    const { container } = render(DateCalendar, {
      props: { value: "2026-10-14", onselect: vi.fn() },
      context: context({ locale: "en-US" }),
    });
    // The grid names its weekdays in the context's locale, whatever words the pack speaks.
    expect(heads(container)[0]).toBe("Su");
    expect(heads(container)[6]).toBe("Sa");
  });

  it("Home and End follow that week: Sunday to Saturday in en-US", async () => {
    const { container } = render(DateCalendar, {
      props: { value: "2026-10-14", onselect: vi.fn() },
      context: context({ locale: "en-US" }),
    });
    await press(container, "2026-10-14", "Home");
    expect(focusedIso()).toBe("date-calendar-day-2026-10-11");
    await press(container, "2026-10-11", "End");
    expect(focusedIso()).toBe("date-calendar-day-2026-10-17");
  });

  it("the quick picks head the calendar where the form shows none", () => {
    const { container, getByTestId } = render(DateCalendar, {
      props: {
        value: "2026-05-15",
        quick: ["yesterday"],
        quickPlace: "head",
        onselect: vi.fn(),
      },
    });
    const pick = getByTestId("date-calendar-quick-gestern");
    const grid = container.querySelector(
      "table, [role=grid], [role=application]",
    )!;
    expect(
      pick.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(pick.getAttribute("aria-pressed")).toBe("false");
  });

  it("rings the context's today, and the quick picks count from it", async () => {
    const onselect = vi.fn();
    const { container, getByTestId } = render(DateCalendar, {
      props: { quick: ["gestern"], onselect },
      context: context({ today: () => "2031-03-05" }),
    });
    expect(day(container, "2031-03-05").hasAttribute("data-cal-today")).toBe(
      true,
    );
    await fireEvent.click(getByTestId("date-calendar-quick-gestern"));
    expect(onselect).toHaveBeenCalledWith("2031-03-04");
  });
});
