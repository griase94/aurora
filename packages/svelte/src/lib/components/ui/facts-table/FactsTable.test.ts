import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import FactsTable from "./FactsTable.svelte";
import type { FactRow } from "./FactsTable.svelte";

afterEach(() => cleanup());

const rows: FactRow[] = [
  { label: "Name", value: "Julia Brunner" },
  { label: "Betrag", value: "12,50 €", variant: "amount", tone: "ausgabe" },
  { label: "IBAN", value: "DE02 1203 0000 0000 2020 51", variant: "iban" },
  {
    label: "Verwendungszweck",
    value:
      "Eine ausführliche Beschreibung, die deutlich länger als vierzig Zeichen ist.",
  },
];

describe("FactsTable", () => {
  it("renders one row per fact", () => {
    render(FactsTable, { props: { rows } });
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByText("Betrag")).toBeTruthy();
    expect(screen.getByText("IBAN")).toBeTruthy();
  });

  it.each([
    ["noor.castellan@example.org", "example.org"],
    ["lena@post.dev.local", "post.dev.local"],
    ["lena@", null],
    ["not an address", null],
  ])(
    "an address keeps its text, and its domain is one box: %s",
    (email, domain) => {
      const { container } = render(FactsTable, {
        props: { rows: [{ label: "Email", value: email, variant: "email" }] },
      });
      const value = container.querySelector('[data-variant="email"]')!;
      expect(value.textContent!.trim()).toBe(email);
      expect(value.querySelector(".inline-block")?.textContent ?? null).toBe(
        domain,
      );
    },
  );

  it("invariant: inline values share ONE right-hand ruler (text-right)", () => {
    render(FactsTable, { props: { rows } });
    const value = screen.getByText("Julia Brunner");
    expect(value.className).toContain("text-right");
  });

  it("invariant: IBAN is nowrap and never truncated/ellipsised", () => {
    const { container } = render(FactsTable, { props: { rows } });
    const iban = container.querySelector<HTMLElement>('[data-variant="iban"]')!;
    expect(iban.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "DE02 1203 0000 0000 2020 51",
    );
    expect(iban.className).toContain("whitespace-nowrap");
    expect(iban.className).not.toContain("truncate");
  });

  it("invariant: a stacked IBAN breaks only between its groups", () => {
    const { container } = render(FactsTable, { props: { rows } });
    const groups = [
      ...container.querySelectorAll<HTMLElement>('[data-variant="iban"] > span'),
    ];
    expect(groups.map((g) => g.textContent)).toEqual([
      "DE02",
      "1203",
      "0000",
      "0000",
      "2020",
      "51",
    ]);
    for (const g of groups) expect(g.className).toContain("whitespace-nowrap");
  });

  it("collapses long free text into a full-width sub-row (not on the ruler)", () => {
    render(FactsTable, { props: { rows } });
    const long = screen.getByText(/ausführliche Beschreibung/);
    // block sub-row value is left-aligned (no text-right ruler class)
    expect(long.className).not.toContain("text-right");
    expect(long.closest('[data-slot="kv-block"]')).toBeTruthy();
  });

  it("under 20rem a label takes what it needs, but not in a row that stacks earlier", () => {
    const { container } = render(FactsTable, { props: { rows } });
    const [name, , iban] = [...container.querySelectorAll('[data-slot="kv"]')];
    expect(name!.className).toContain(
      "fit-content(var(--facts-fit))",
    );
    expect(name!.querySelector("dd")!.className).toContain(
      "max-w-[calc(100cqi-7rem)]",
    );
    expect(iban!.className).not.toContain("fit-content");
    expect(iban!.innerHTML).not.toContain("100cqi");
  });

  it("applies the transaction-type tone to amount values", () => {
    render(FactsTable, { props: { rows } });
    const amount = screen.getByText("12,50 €");
    expect(amount.className).toContain("text-(--money-expense-text)");
  });
});

describe("FactsTable total row", () => {
  it("sets the sum on text-lead behind a 1px ink rule, not a band", () => {
    const { container } = render(FactsTable, {
      props: {
        rows: [
          { label: "Einnahmen", value: "4.147,40 €", variant: "amount" as const },
          { label: "Ausgaben", value: "3.892,90 €", variant: "amount" as const },
          { label: "Überschuss", value: "254,50 €", variant: "amount" as const, total: true },
        ],
      },
    });
    const total = container.querySelector<HTMLElement>("[data-total]")!;
    expect(total.className).toContain("border-ink-900/20");
    expect(total.className).not.toMatch(/\bbg-/);
    expect(total.querySelector("dd")!.className).toContain("text-lead");
  });
});

describe("FactsTable ledger rows", () => {
  it("prints an operator before the label and keeps the amount unsigned", () => {
    const { container } = render(FactsTable, {
      props: {
        rows: [
          { label: "Einnahmen", value: "1.868,57 €", variant: "amount" as const, tone: "einnahme" as const },
          { label: "Ausgaben", value: "972,40 €", variant: "amount" as const, tone: "ausgabe" as const, operator: "−" as const },
        ],
      },
    });
    const dts = container.querySelectorAll("dt");
    expect(dts[1]!.textContent).toBe("−Ausgaben");
    expect(dts[1]!.querySelector("[aria-hidden='true']")!.textContent).toBe("−");
    expect(screen.getByText("972,40 €").className).toContain(
      "text-(--money-expense-text)",
    );
  });

  it("an indented „davon\" row is quiet ink, not a money role", () => {
    render(FactsTable, {
      props: {
        rows: [
          { label: "davon Spenden", value: "250,00 €", variant: "amount" as const, tone: "spende" as const, indent: true },
        ],
      },
    });
    const value = screen.getByText("250,00 €");
    expect(value.className).toContain("text-ink-700");
    expect(value.className).not.toContain("--spende-text");
    expect(screen.getByText("davon Spenden").className).toContain("ps-3.5");
  });
});

describe("FactsTable operator slot", () => {
  it("a table with any operator reserves the slot on every row, so labels share one edge", () => {
    const { container } = render(FactsTable, {
      props: {
        rows: [
          { label: "Einnahmen", value: "1.868,57 €", variant: "amount" as const },
          { label: "davon Spenden", value: "250,00 €", variant: "amount" as const, indent: true },
          { label: "Ausgaben", value: "972,40 €", variant: "amount" as const, operator: "−" as const },
          { label: "Überschuss", value: "896,17 €", variant: "amount" as const, total: true, operator: "=" as const },
        ],
      },
    });
    const dts = [...container.querySelectorAll("dt")];
    expect(dts).toHaveLength(4);
    for (const dt of dts) {
      const slot = dt.firstElementChild!;
      expect(slot.getAttribute("aria-hidden")).toBe("true");
      expect(slot.className).toContain("w-3.5");
    }
    // „davon" indents past the shared edge, inside the label span.
    expect(dts[1]!.lastElementChild!.className).toContain("ps-3.5");
    expect(dts[0]!.lastElementChild!.className).not.toContain("ps-3.5");
  });

  it("a table without operators keeps plain labels", () => {
    const { container } = render(FactsTable, {
      props: { rows: [{ label: "Mitglied", value: "Huber, Anna" }] },
    });
    expect(container.querySelector("dt")!.children).toHaveLength(0);
  });
});

describe("FactsRow", () => {
  it("stands on the table's grid and lands its testid on the value", async () => {
    const { default: Harness } = await import("./FactsRow.test.svelte");
    const { container } = render(Harness);
    const row = container.querySelector('[data-slot="kv"]') as HTMLElement;
    expect(row.getAttribute("style")).toContain("var(--facts-lbl)");
    const value = screen.getByTestId("rich-value");
    expect(value.tagName).toBe("DD");
    expect(value.textContent).toContain("Anna Huber");
    expect(value.textContent).not.toContain("Bezahlt von");
  });

  it("reads from the left with align=start, from the ruler by default", async () => {
    const { default: Harness } = await import("./FactsRow.test.svelte");
    render(Harness);
    expect(screen.getByTestId("rich-value").className).toContain("text-left");
    expect(screen.getByTestId("ruler-value").className).toContain(
      "text-right",
    );
  });

  it("puts the sub line under the value in quiet ink, inside the dd", async () => {
    const { default: Harness } = await import("./FactsRow.test.svelte");
    render(Harness);
    const value = screen.getByTestId("sub-value");
    const sub = value.querySelector('[data-slot="kv-sub"]') as HTMLElement;
    expect(sub.textContent).toBe("überwiesen am 20.06.2026");
    expect(sub.className).toContain("text-ink-500");
    expect(value.textContent).toContain("42,00 €");
  });

  it("stack=auto: a wrapping row whose value keeps the ruler while it fits", async () => {
    const { default: Harness } = await import("./FactsRow.test.svelte");
    render(Harness);
    const value = screen.getByTestId("auto-value");
    const row = value.closest('[data-slot="kv"]') as HTMLElement;
    expect(row.dataset.stack).toBe("auto");
    expect(row.className).toContain("flex-wrap");
    // Beside its label the value sits on the right-hand ruler (the row is
    // justify-between and the value does not grow); once it wraps onto its
    // own line it falls to the row's start, under the label.
    expect(row.className).toContain("justify-between");
    expect(value.className).toContain("flex-[0_1_auto]");
    expect(value.textContent).toContain("Kulturkreis Pankow");
  });

  it("sets a muted value in quiet ink, a plain value in full ink", async () => {
    const { default: Harness } = await import("./FactsRow.test.svelte");
    render(Harness);
    expect(screen.getByTestId("muted-value").className).toContain("text-ink-500");
    expect(screen.getByTestId("ruler-value").className).not.toContain("text-ink-500");
  });

  it("renders `parts`: ids in the ID face, links underlined at rest", () => {
    const { container } = render(FactsTable, {
      props: {
        rows: [
          {
            label: "Zusammen mit",
            value: "AUS-2026-0960 und 1 weiteren Auslage",
            parts: [
              { text: "AUS-2026-0960", id: true, href: "/portal/auslagen/AUS-2026-0960" },
              { text: " und 1 weiteren Auslage" },
            ],
            testId: "mit",
          },
        ],
      },
    });
    const dd = container.querySelector<HTMLElement>('[data-testid="mit"]')!;
    expect(dd.textContent?.trim()).toBe("AUS-2026-0960 und 1 weiteren Auslage");
    const link = dd.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("/portal/auslagen/AUS-2026-0960");
    expect(link.className).toContain("text-id");
    expect(link.className).toMatch(/(^|\s)underline(\s|$)/);
  });
});
