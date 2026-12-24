/**
 * OptionGrid — the radio grid of mutually exclusive presets.
 *
 * The point of the component is that it did NOT re-implement radio behaviour:
 * these tests pin the native substrate (real inputs, one shared name, one
 * checked at a time), because that substrate is what buys arrow-key navigation
 * and the single tab stop for free.
 */
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { describe, it, expect, afterEach, vi } from "vitest";
import OptionGrid from "./OptionGrid.svelte";

afterEach(() => cleanup());

const options = [
  { value: "a", label: "Beleg unleserlich" },
  { value: "b", label: "Doppelte Einreichung" },
  { value: "z", label: "Sonstiges", full: true },
];

describe("OptionGrid", () => {
  it("renders one native radio per option under a single group name", () => {
    const { container } = render(OptionGrid, {
      props: { options, value: "a", legend: "Grund-Vorlage", name: "tpl" },
    });
    const radios = container.querySelectorAll<HTMLInputElement>(
      'input[type="radio"]',
    );
    expect(radios).toHaveLength(3);
    expect([...radios].every((r) => r.name === "tpl")).toBe(true);
    // Exactly one checked — the one `value` points at.
    expect([...radios].filter((r) => r.checked).map((r) => r.value)).toEqual([
      "a",
    ]);
  });

  it("labels the group and every option", () => {
    render(OptionGrid, {
      props: { options, value: "a", legend: "Grund-Vorlage" },
    });
    expect(screen.getByText("Grund-Vorlage")).toBeTruthy();
    expect(screen.getByText("Doppelte Einreichung")).toBeTruthy();
  });

  it("reports a user pick through onselect", async () => {
    const onselect = vi.fn();
    render(OptionGrid, {
      props: { options, value: "a", legend: "Grund", onselect },
    });
    const second = screen
      .getByTestId("option-grid-b")
      .querySelector<HTMLInputElement>("input")!;
    second.click();
    expect(onselect).toHaveBeenCalledWith("b");
  });

  it("marks the selected card for styling and for tests", () => {
    render(OptionGrid, {
      props: { options, value: "b", legend: "Grund" },
    });
    expect(screen.getByTestId("option-grid-b").dataset["selected"]).toBe("");
    expect(screen.getByTestId("option-grid-a").dataset["selected"]).toBe(
      undefined,
    );
  });

  it("spans a `full` option across the row instead of pairing it", () => {
    render(OptionGrid, { props: { options, value: "a", legend: "Grund" } });
    expect(screen.getByTestId("option-grid-z").classList).toContain("col-span-full");
    expect(screen.getByTestId("option-grid-a").classList).not.toContain("col-span-full");
  });

  it("keeps the 44px floor at every width", () => {
    render(OptionGrid, { props: { options, value: "a", legend: "Grund" } });
    const card = screen.getByTestId("option-grid-a").className;
    expect(card).toContain("min-h-11");
    expect(card).not.toMatch(/\bmd:(min-)?h-/);
  });

  it("two unnamed grids are two groups, not one", () => {
    const { container } = render(OptionGrid, {
      props: { options, value: "a", legend: "Eins" },
    });
    render(OptionGrid, { props: { options, value: "b", legend: "Zwei" } });
    const names = new Set(
      [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((r) => r.name),
    );
    expect(names.size).toBe(2);
    expect(container.querySelector<HTMLInputElement>("input:checked")?.value).toBe("a");
  });

  it("the selected dot reads the ring's custom property, set by the input's peer state", () => {
    // peer-* reaches only the input's siblings; the dot is nested inside the
    // ring, so a peer-checked opacity on the dot never showed. The
    // ring is the input's sibling and hands the dot a custom property. Not
    // group-has-*: that is `:has() *`, and made every DOM insert on a page
    // restyle the whole document (the Atlas wall).
    const { container } = render(OptionGrid, {
      props: { options, value: "a", legend: "Grund-Vorlage" },
    });
    const dot = container.querySelector('[data-slot="option-dot"]')!;
    expect(dot.className).toContain("[opacity:var(--option-dot,0)]");
    expect(dot.className).not.toContain("peer-checked");
    expect(dot.className).not.toContain("group-has-");
    expect(dot.parentElement!.className).toContain("peer-checked:[--option-dot:1]");
    expect(dot.className).toContain("forced-colors:bg-[Highlight]");
  });
});

describe("OptionGrid in a form that is reset", () => {
  const radio = (value: string) => screen.getByTestId(`option-grid-${value}`).querySelector<HTMLInputElement>("input")!;
  const inForm = (props: { value?: string; onselect?: (value: string) => void }) => {
    const form = document.body.appendChild(document.createElement("form"));
    render(OptionGrid, { props: { options, legend: "Grund", ...props }, target: form });
    return form;
  };
  /** The control writes in a timer, after the browser's own reset. */
  const reset = async (form: HTMLFormElement) => {
    form.reset();
    await new Promise((r) => setTimeout(r));
    flushSync();
  };

  it("goes back to the value it had at mount, and does not call it a pick", async () => {
    const onselect = vi.fn();
    const form = inForm({ value: "a", onselect });
    await reset(form);
    expect(radio("a").checked).toBe(true);
    await fireEvent.click(radio("b"));
    const picks = onselect.mock.calls.length;
    expect(picks).toBeGreaterThan(0);
    await reset(form);
    expect(radio("a").checked).toBe(true);
    expect(radio("b").checked).toBe(false);
    expect(screen.getByTestId("option-grid-a").dataset["selected"]).toBe("");
    expect(screen.getByTestId("option-grid-b").dataset["selected"]).toBe(undefined);
    // The reset is no pick: nothing after the click, and never "a".
    expect(onselect.mock.calls).toEqual(Array(picks).fill(["b"]));
    form.remove();
  });

  it("without a first value it goes back to no answer", async () => {
    const form = inForm({});
    await fireEvent.click(radio("b"));
    await reset(form);
    expect(form.querySelector("input:checked")).toBeNull();
    expect(form.querySelector("[data-selected]")).toBeNull();
    form.remove();
  });
});

describe("OptionGrid — sub line and one column", () => {
  const payers = [
    { value: "verein", label: "Nachbarschaftsgarten Wolkenstein e. V.", sub: "Direkt aus der Vereinskasse gezahlt" },
    { value: "member", label: "Vereinsmitglied", sub: "Wer hat für den Verein ausgelegt?" },
  ];

  it("a word may break inside its option, with and without a sub line", () => {
    const { container } = render(OptionGrid, {
      props: {
        options: [
          { value: "a", label: "Mitgliedschaftsbestätigung" },
          { value: "b", label: "Beleg", sub: "Aufwandsentschädigungsantrag" },
        ],
        value: "a",
        legend: "Grund",
      },
    });
    for (const card of container.querySelectorAll("label")) {
      const text = card.lastElementChild!;
      expect(text.classList).toContain("min-w-0");
      expect(text.classList).toContain("[overflow-wrap:anywhere]");
    }
  });

  it("pairs by its own width: no viewport prefix, and no size container that could collapse", () => {
    const { container } = render(OptionGrid, {
      props: { options, value: "a", legend: "Grund" },
    });
    expect(container.innerHTML).not.toMatch(/\b(sm|md|lg):(grid-cols|col-span)/);
    expect(container.innerHTML).not.toMatch(/@container/);
  });

  it("draws the sub line under the label", () => {
    render(OptionGrid, { props: { options: payers, value: "verein", legend: "Wer hat bezahlt?", columns: 1 } });
    expect(screen.getByText("Direkt aus der Vereinskasse gezahlt")).toBeTruthy();
  });

  it("columns=1 never pairs the options", () => {
    render(OptionGrid, { props: { options: payers, value: "verein", legend: "Wer hat bezahlt?", columns: 1 } });
    const grid = screen.getByTestId("option-grid").querySelector("div") as HTMLElement;
    expect(grid.className).not.toContain("auto-fill");
    // An explicit track: the implicit one grows with a branch that must not wrap.
    expect(grid.classList).toContain("grid-cols-1");
  });

  it("the checked option's dot is wired to the ring's custom property, not to group-has-*", () => {
    render(OptionGrid, { props: { options: payers, value: "member", legend: "Wer hat bezahlt?", columns: 1 } });
    const dot = screen
      .getByTestId("option-grid-member")
      .querySelector('[data-slot="option-dot"]') as HTMLElement;
    expect(dot.className).toContain("[opacity:var(--option-dot,0)]");
    expect(dot.className).not.toContain("peer-checked:opacity-100");
  });
});
