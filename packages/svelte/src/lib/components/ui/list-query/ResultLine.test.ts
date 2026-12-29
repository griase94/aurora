/**
 * ResultLine: what the line under the filters says, when it speaks
 * to a screen reader, and how it fails.
 */
import { render, screen, cleanup } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import ResultLine from "./ResultLine.svelte";
import { createRawSnippet, tick } from "svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const def = {
  noun: { one: "Mitglied", many: "Mitglieder" },
  sum: { field: "betragCents" },
};
const nbsp = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ");

describe("ResultLine — the reading", () => {
  it("says the collection's size, unfiltered, with no reset", () => {
    render(ResultLine, {
      props: { def, result: { total: 1482, totalAll: 1482 }, filtered: false, onReset: () => {} },
    });
    expect(nbsp(screen.getByTestId("list-query-result").textContent)).toContain("1.482 Mitglieder");
    expect(screen.queryByTestId("list-query-reset")).toBeNull();
  });

  it("says „37 von 1.482“ and offers the reset once filtered", () => {
    const onReset = vi.fn();
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482 }, filtered: true, onReset },
    });
    expect(nbsp(screen.getByTestId("list-query-result").textContent)).toContain("37 von 1.482");
    screen.getByTestId("list-query-reset").click();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("adds the sum in B and leaves it out in A", () => {
    const props = { def, result: { total: 37, totalAll: 1482, sumCents: 128450 }, filtered: true };
    const { unmount } = render(ResultLine, { props: { ...props, form: "B" as const } });
    expect(nbsp(screen.getByTestId("list-query-sum").textContent)).toContain("1.284,50 €");
    unmount();
    render(ResultLine, { props: { ...props, form: "A" as const } });
    expect(screen.queryByTestId("list-query-sum")).toBeNull();
  });

  it("ships the owner's result-line pick A: by default the line says the count and no sum", () => {
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482, sumCents: 128450 }, filtered: true, onReset: () => {} },
    });
    expect(nbsp(screen.getByTestId("list-query-result").textContent)).toContain("37 von 1.482");
    expect(screen.getByTestId("list-query-reset")).toBeTruthy();
    expect(screen.queryByTestId("list-query-sum")).toBeNull();
  });

  it("reads count, summary, reset, then the sum, at every width (the reset never stands alone)", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def,
        result: { total: 174, totalAll: 896, sumCents: 3241185 },
        filtered: true,
        onReset: () => {},
        summary: "ab 50,00 € · Bewirtung",
      },
    });
    const line = screen.getByTestId("list-query-result");
    const sum = screen.getByTestId("list-query-sum");
    const summary = screen.getByTestId("list-query-summary");
    const reset = screen.getByTestId("list-query-reset");
    // One DOM order, no reordering by width: the reset follows the count and
    // its summary on line 1, the sum (ms-auto) ends the line or wraps to the
    // next on a narrow phone.
    const order = [...line.querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid"));
    expect(order.indexOf("list-query-summary")).toBeLessThan(order.indexOf("list-query-reset"));
    expect(order.indexOf("list-query-reset")).toBeLessThan(order.indexOf("list-query-sum"));
    expect(sum.className).not.toContain("order-");
    expect(reset.className).not.toContain("order-");
    expect(summary.className).toContain("@min-[34rem]/list:hidden");
    expect(nbsp(summary.textContent)).toContain("ab 50,00 € · Bewirtung");
    expect(screen.getAllByTestId("list-query-summary")).toHaveLength(1);
  });

  it("counts against the quick row's scope, and names a count that keeps every row", () => {
    const { unmount } = render(ResultLine, {
      props: { def, result: { total: 1, totalAll: 1567, totalScope: 807 }, filtered: true },
    });
    expect(nbsp(screen.getByTestId("list-query-result").textContent)).toContain("1 von 807");
    unmount();
    render(ResultLine, {
      props: { def, result: { total: 79, totalAll: 79 }, filtered: true },
    });
    const text = nbsp(screen.getByTestId("list-query-result").textContent);
    expect(text).not.toContain("von");
    expect(text).toContain("79");
  });

  it("a quick-row pick alone names the count and the sum, without a reset", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def,
        result: { total: 357, totalAll: 1567, sumCents: 120000 },
        filtered: false,
        scoped: true,
        headCount: true,
        sumUnfiltered: false,
        onReset: () => {},
      },
    });
    expect(nbsp(screen.getByTestId("list-query-result").textContent)).toContain("357");
    expect(screen.getByTestId("list-query-sum")).toBeTruthy();
    expect(screen.queryByTestId("list-query-reset")).toBeNull();
  });

  it("leaves a sum of 0,00 € out (rejected or settled rows count in no sum)", () => {
    render(ResultLine, {
      props: { def, result: { total: 7, totalAll: 79, sumCents: 0 }, filtered: true, onReset: () => {} },
    });
    expect(screen.queryByTestId("list-query-sum")).toBeNull();
  });

  it("without a sum the phone summary stays inline after the count", () => {
    render(ResultLine, {
      props: {
        def: { noun: def.noun },
        result: { total: 37, totalAll: 1482 },
        filtered: true,
        onReset: () => {},
        summary: "Offen",
      },
    });
    const summary = screen.getByTestId("list-query-summary");
    expect(summary.tagName).toBe("SPAN");
    expect(screen.getByTestId("list-query-reset").className).not.toContain("order-3");
  });

  it("splits a mixed list into Einnahmen and Ausgaben, never one net figure", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def,
        result: { total: 412, totalAll: 4987, sumCents: { plus: 812040, minus: -343080 } },
        filtered: true,
      },
    });
    const text = nbsp(screen.getByTestId("list-query-sum").textContent);
    expect(text).toContain("+8.120,40 € Einnahmen");
    expect(text).toMatch(/−3\.430,80 € Ausgaben|-3\.430,80 € Ausgaben/);
  });

  it("draws no result line in C (the count moved into the field)", () => {
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482 }, filtered: true, form: "C" as const },
    });
    expect(screen.queryByTestId("list-query-result")).toBeNull();
    expect(screen.getByTestId("list-query-announce")).toBeTruthy();
  });
});

describe("ResultLine — the announcement", () => {
  it("is silent on first load and speaks 500 ms after the last change", async () => {
    vi.useFakeTimers();
    const { rerender } = render(ResultLine, {
      props: { def, result: { total: 1482, totalAll: 1482 }, filtered: false },
    });
    const status = screen.getByTestId("list-query-announce");
    expect(status.getAttribute("role")).toBe("status");
    await vi.advanceTimersByTimeAsync(600);
    expect(status.textContent).toBe("");

    await rerender({ def, result: { total: 40, totalAll: 1482 }, filtered: true });
    await vi.advanceTimersByTimeAsync(200);
    await rerender({ def, result: { total: 37, totalAll: 1482 }, filtered: true });
    await vi.advanceTimersByTimeAsync(400);
    expect(status.textContent).toBe("");
    await vi.advanceTimersByTimeAsync(200);
    expect(status.textContent).toBe("37 Treffer");
  });
});

describe("ResultLine — failure and offers", () => {
  it("turns into one warn line with a retry on error", () => {
    const onRetry = vi.fn();
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482 }, filtered: true, status: "error" as const, onRetry },
    });
    const line = screen.getByTestId("list-query-error");
    // One line, in the line's own slot, naming no cause it cannot know.
    expect(line.textContent).toContain("Liste nicht aktualisiert.");
    expect(line.textContent).not.toContain("Suche");
    screen.getByRole("button", { name: "Nochmal versuchen" }).click();
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("hands the retry's focus on in the line once the list is back", async () => {
    const props = { def, result: { total: 37, totalAll: 1482 }, filtered: true, onReset: () => {}, onRetry: () => {} };
    const { rerender } = render(ResultLine, { props: { ...props, status: "error" as const } });
    screen.getByTestId("list-query-retry").focus();
    await rerender({ status: "ok" as const });
    await tick();
    await tick();
    expect(document.activeElement).toBe(screen.getByTestId("list-query-reset"));
  });

  it("turns its retry busy while the retry runs, and keeps it focusable", () => {
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482 }, filtered: true, status: "error" as const, onRetry: () => {}, retrying: true },
    });
    const retry = screen.getByTestId("list-query-retry");
    expect(retry.getAttribute("aria-busy")).toBe("true");
    expect(retry.hasAttribute("disabled")).toBe(false);
  });

  it("an empty count still carries a baseline (the sum's line stays level)", () => {
    render(ResultLine, {
      props: { form: "B" as const, def, result: { total: 896, totalAll: 896, sumCents: 100 }, filtered: false, headCount: true },
    });
    const count = screen.getByTestId("list-query-result").querySelector("p")!;
    expect(count.textContent).toContain("\u200b");
  });

  it("says it is offline, neutrally", () => {
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482 }, filtered: true, status: "offline" as const },
    });
    expect(screen.getByTestId("list-query-offline").textContent).toContain("sobald du online bist");
  });

  it("offers another year only while this one has hits", () => {
    const yearHref = (y: number) => `?jahr=${y}`;
    const { unmount } = render(ResultLine, {
      props: {
        def,
        result: { total: 2, totalAll: 300, scopeElsewhere: [{ year: 2025, count: 5 }] },
        filtered: true,
        yearHref,
      },
    });
    expect(nbsp(screen.getByTestId("list-query-year-offer").textContent)).toContain("5 Treffer in 2025 ansehen");
    unmount();
    render(ResultLine, {
      props: {
        def,
        result: { total: 0, totalAll: 300, scopeElsewhere: [{ year: 2025, count: 5 }] },
        filtered: true,
        yearHref,
      },
    });
    expect(screen.queryByTestId("list-query-year-offer")).toBeNull();
  });

  it("offline it drops its reset: nothing could reload", () => {
    render(ResultLine, {
      props: { def, result: { total: 37, totalAll: 1482 }, filtered: true, status: "offline" as const, onReset: () => {} },
    });
    expect(screen.queryByTestId("list-query-reset")).toBeNull();
  });

  it("names an unlabelled sum for a reader", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def: { noun: def.noun, sum: { field: "betragCents" } },
        result: { total: 3, totalAll: 30, sumCents: 1250 },
        filtered: true,
      },
    });
    expect(nbsp(screen.getByTestId("list-query-sum").textContent)).toMatch(/^Summe: 12,50 €$/);
  });

  it("says nothing unfiltered when the list head already states the total", () => {
    render(ResultLine, {
      props: { def, result: { total: 1482, totalAll: 1482 }, filtered: false, headCount: true },
    });
    // Nothing to say: no line at all (no dead band), the status region stays.
    expect(screen.queryByTestId("list-query-result")).toBeNull();
    expect(document.querySelector('[data-slot="result-line"]')!.hasAttribute("data-empty")).toBe(true);
    expect(screen.getByTestId("list-query-announce")).toBeTruthy();
  });

  it("unfiltered, it states the scope's sum beside the head's count", () => {
    render(ResultLine, {
      props: { form: "B" as const, def, result: { total: 1482, totalAll: 1482, sumCents: 2587500 }, filtered: false, headCount: true },
    });
    expect(nbsp(screen.getByTestId("list-query-sum").textContent)).toContain("25.875,00");
    expect(document.querySelector('[data-slot="result-line"]')!.hasAttribute("data-empty")).toBe(false);
  });

  it("leaves the unfiltered sum to a KPI strip that already says it", () => {
    render(ResultLine, {
      props: { def, result: { total: 1482, totalAll: 1482, sumCents: 2587500 }, filtered: false, headCount: true, sumUnfiltered: false },
    });
    expect(screen.queryByTestId("list-query-sum")).toBeNull();
  });

  it("carries the honesty hint", () => {
    render(ResultLine, {
      props: {
        def,
        result: { total: 37, totalAll: 1482 },
        filtered: true,
        hint: "Beiträge haben keinen Status, sie sind ausgeblendet.",
      },
    });
    expect(screen.getByTestId("list-query-hint").textContent).toContain("ausgeblendet");
  });
});

describe("ResultLine — a mixed sum with one side zero", () => {
  it("shows only the side that holds money", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def,
        result: { total: 211, totalAll: 4987, sumCents: { plus: 0, minus: -1234500 } },
        filtered: true,
      },
    });
    const text = nbsp(screen.getByTestId("list-query-sum").textContent);
    expect(text).not.toContain("Einnahmen");
    expect(text).toMatch(/12\.345,00 € Ausgaben/);
  });
});

describe("ResultLine — a folded facet is named", () => {
  it("from 34rem the folded active facets follow the count („· Projekt: …“)", () => {
    render(ResultLine, {
      props: {
        def,
        result: { total: 12, totalAll: 896 },
        filtered: true,
        onReset: () => {},
        foldedSummary: "Projekt: Kinderferienprogramm",
      },
    });
    const folded = screen.getByTestId("list-query-folded");
    expect(nbsp(folded.textContent)).toContain("Projekt: Kinderferienprogramm");
    expect(folded.className).toContain("@max-[34rem]/list:hidden");
  });
});

describe("ResultLine — the band at rest (CLS 0 on the first keystroke)", () => {
  const named = { noun: { one: "Mitglied", many: "Mitglieder" }, sum: { field: "offenCents", label: "unbezahlt" } };
  const heads = createRawSnippet(() => ({ render: () => `<div data-testid="test-heads">Beitrag 2026 · unbezahlt</div>` }));

  it("holds the heads from 34rem and the sum under it when the sum rests at `md`", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def: named,
        result: { total: 1007, totalAll: 1007, sumCents: 6982938 },
        filtered: false,
        headCount: true,
        sumUnfiltered: "md",
        heads,
      },
    });
    const root = document.querySelector('[data-slot="result-line"]')!;
    expect(root.hasAttribute("data-empty")).toBe(false);
    expect(root.getAttribute("data-empty-at")).toBeNull();
    expect(screen.getByTestId("list-query-sum").className).toContain("@min-[34rem]/list:hidden");
    expect(screen.getByTestId("list-query-heads").className).toContain("@max-[34rem]/list:hidden");
    expect(screen.getByTestId("test-heads")).toBeTruthy();
  });

  it("gives its height back from lg when only a sum below lg holds it (the Inbox)", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def: named,
        result: { total: 65, totalAll: 79, sumCents: 728296 },
        filtered: false,
        headCount: true,
        sumUnfiltered: "lg",
      },
    });
    expect(document.querySelector('[data-slot="result-line"]')!.getAttribute("data-empty-at")).toBe("lg");
    expect(screen.getByTestId("list-query-result").className).toContain("lg:hidden");
  });

  it("narrowed, the sum is a part: „davon unbezahlt“, and the heads step aside", () => {
    render(ResultLine, {
      props: { form: "B" as const,
        def: named,
        result: { total: 66, totalAll: 1007, sumCents: 459954 },
        filtered: true,
        onReset: () => {},
        headCount: true,
        sumUnfiltered: "md",
        heads,
      },
    });
    expect(nbsp(screen.getByTestId("list-query-sum").textContent)).toMatch(/^davon unbezahlt 4\.599,54 €$/);
    expect(screen.queryByTestId("list-query-heads")).toBeNull();
  });

  it("says what the field holds in the same band, not a line below it", () => {
    render(ResultLine, {
      props: {
        def: named,
        result: { total: 65, totalAll: 79 },
        filtered: false,
        headCount: true,
        sumUnfiltered: false,
        unsearched: "Ab 2 Zeichen sucht die Liste.",
      },
    });
    const line = screen.getByTestId("list-query-result");
    expect(line.contains(screen.getByTestId("list-query-unsearched"))).toBe(true);
  });
});
