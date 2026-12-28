/**
 * Facet bodies: what each kind applies, and what it refuses.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import MoneyRangeFacet from "./MoneyRangeFacet.svelte";
import DateRangeFacet from "./DateRangeFacet.svelte";
import EnumFacet from "./EnumFacet.svelte";
import FlagFacet from "./FlagFacet.svelte";
import FacetMenu from "./FacetMenu.svelte";
import EntityFacet from "./EntityFacet.svelte";
import type { FacetDef } from "../../../engines/query/types.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const money: FacetDef = { kind: "money-range", key: "betrag", label: "Betrag" };

describe("DateRangeFacet", () => {
  it("refuses a Bis before its Von under both fields, tied to Bis", async () => {
    const onChange = vi.fn();
    const facet: FacetDef = { kind: "date-range", key: "datum", label: "Datum" };
    const { container } = render(DateRangeFacet, {
      props: {
        facet,
        value: { kind: "date-range", von: "2026-10-31", bis: "2026-10-01" },
        onChange,
        idPrefix: "d",
      },
    });
    const error = container.querySelector<HTMLElement>("#d-bis-error")!;
    expect(error.closest('[data-slot="range-pair"]')).toBeNull();
    expect(error.parentElement!.getAttribute("aria-live")).toBe("polite");
    const bis = container.querySelector<HTMLInputElement>("#d-bis")!;
    expect(bis.getAttribute("aria-invalid")).toBe("true");
    expect(bis.getAttribute("aria-describedby")).toContain("d-bis-error");
    expect(container.querySelectorAll('[data-slot="field-error"]')).toHaveLength(1);
  });
});

describe("MoneyRangeFacet", () => {
  it("applies a German amount as integer cents on Enter", async () => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, { props: { facet: money, value: undefined, onChange, idPrefix: "m" } });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    await fireEvent.input(min, { target: { value: "12,50" } });
    await fireEvent.keyDown(min, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith({ kind: "money-range", min: 1250, max: undefined });
  });

  it("refuses what is not an amount, with an example", async () => {
    const onChange = vi.fn();
    const { container } = render(MoneyRangeFacet, { props: { facet: money, value: undefined, onChange, idPrefix: "m" } });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    await fireEvent.input(min, { target: { value: "zwölf" } });
    await fireEvent.blur(min);
    expect(onChange).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Das ist kein Betrag. Zum Beispiel 12,50.");
    expect(min.getAttribute("aria-invalid")).toBe("true");
  });

  it("refuses a Bis below its Von", async () => {
    const onChange = vi.fn();
    const { container } = render(MoneyRangeFacet, {
      props: { facet: money, value: { kind: "money-range", min: 5000 }, onChange, idPrefix: "m" },
    });
    const max = screen.getByTestId<HTMLInputElement>("m-max");
    await fireEvent.input(max, { target: { value: "20" } });
    await fireEvent.blur(max);
    expect(onChange).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Bis ist kleiner als Von.");
    // The sentence stands under both columns, outside their grid (whose row
    // gap an empty region would still take), and is still tied to Bis.
    const error = container.querySelector<HTMLElement>("#m-max-error")!;
    expect(error.textContent).toContain("Bis ist kleiner als Von.");
    expect(error.closest('[data-slot="range-pair"]')).toBeNull();
    expect(error.parentElement!.getAttribute("aria-live")).toBe("polite");
    expect(max.getAttribute("aria-describedby")).toBe("m-max-error");
    expect(max.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("EnumFacet", () => {
  const few: FacetDef = {
    kind: "enum",
    key: "status",
    label: "Status",
    options: [
      { value: "offen", label: "Offen" },
      { value: "geprueft", label: "Geprüft" },
    ],
  };
  const many: FacetDef = {
    kind: "enum",
    key: "kategorie",
    label: "Kategorie",
    options: Array.from({ length: 12 }, (_, i) => ({ value: `k${i}`, label: `Kategorie ${i + 1}` })),
  };

  it("shows up to seven options as chips, no search", () => {
    render(EnumFacet, { props: { facet: few, value: undefined, onChange: () => {}, idPrefix: "e" } });
    expect(screen.queryByTestId("e-search")).toBeNull();
  });

  it("gives more than seven a search and a checkbox list", async () => {
    render(EnumFacet, { props: { facet: many, value: undefined, onChange: () => {}, idPrefix: "e" } });
    const search = screen.getByTestId<HTMLInputElement>("e-search");
    expect(screen.getAllByTestId(/^e-option-/)).toHaveLength(12);
    await fireEvent.input(search, { target: { value: "12" } });
    expect(screen.getAllByTestId(/^e-option-/)).toHaveLength(1);
  });

  const projects = ["Benefiz", "Camp", "Merch", "Wanderung", "Sommerfest"].map((label) => ({
    value: label.toLowerCase(),
    label,
  }));
  const optionOrder = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-testid^="e-option-"]')]
      .map((el) => el.textContent?.replace(/[\d.\s]+$/, "").trim())
      .filter((t) => t && t !== "Alle");

  it("runtime options put the ones with a count first, stable inside each group", () => {
    const facet: FacetDef = { kind: "enum", key: "projekt", label: "Projekt", options: "runtime" };
    const { container } = render(EnumFacet, {
      props: {
        facet,
        options: projects,
        counts: { sommerfest: 1, merch: 2 },
        value: undefined,
        onChange: () => {},
        idPrefix: "e",
      },
    });
    expect(optionOrder(container)).toEqual(["Merch", "Sommerfest", "Benefiz", "Camp", "Wanderung"]);
  });

  it("a declared option list keeps its designed order whatever the counts", () => {
    const facet: FacetDef = { kind: "enum", key: "projekt", label: "Projekt", options: projects };
    const { container } = render(EnumFacet, {
      props: { facet, counts: { sommerfest: 1 }, value: undefined, onChange: () => {}, idPrefix: "e" },
    });
    expect(optionOrder(container)).toEqual(["Benefiz", "Camp", "Merch", "Wanderung", "Sommerfest"]);
  });
});

describe("drilling into a facet", () => {
  it("moves focus to „back“, and back to the row", async () => {
    render(FacetMenu, {
      props: { facets: [money], values: {}, onChange: () => {}, open: true },
    });
    const row = await screen.findByTestId("list-query-menu-betrag");
    row.focus();
    await fireEvent.click(row);
    const back = screen.getByRole("button", { name: "Zurück zur Filterliste" });
    await vi.waitFor(() => expect(document.activeElement).toBe(back));
    await fireEvent.click(back);
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId("list-query-menu-betrag")),
    );
  });
});

describe("MoneyRangeFacet commits only changes", () => {
  it("a blur that keeps the committed amount commits nothing", async () => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, {
      props: { facet: money, value: { kind: "money-range", min: 500 }, onChange, idPrefix: "m" },
    });
    await fireEvent.blur(screen.getByTestId("m-min"));
    await fireEvent.blur(screen.getByTestId("m-max"));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("MoneyRangeFacet says why a reversed range is refused", () => {
  it.each(["min", "max"])("when %s was the end that changed", async (end) => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, {
      props: { facet: money, value: { kind: "money-range", min: 10000, max: 20000 }, onChange, idPrefix: "m" },
    });
    const input = screen.getByTestId<HTMLInputElement>(`m-${end}`);
    await fireEvent.input(input, { target: { value: end === "min" ? "300" : "50" } });
    await fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    const error = document.getElementById("m-max-error");
    expect(error?.textContent).toBeTruthy();
    for (const id of ["m-min", "m-max"]) {
      expect(screen.getByTestId(id).getAttribute("aria-describedby"), id).toBe("m-max-error");
      expect(screen.getByTestId(id).getAttribute("aria-invalid"), id).toBe("true");
    }
    // The next key takes it back, and a range the right way round applies.
    await fireEvent.input(input, { target: { value: "150" } });
    expect(document.getElementById("m-max-error")).toBeNull();
    await fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("says nothing while the second amount is being typed", async () => {
    render(MoneyRangeFacet, { props: { facet: money, value: undefined, onChange: () => {}, idPrefix: "m" } });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    await fireEvent.input(min, { target: { value: "100" } });
    await fireEvent.blur(min);
    await fireEvent.input(screen.getByTestId("m-max"), { target: { value: "2" } });
    expect(document.getElementById("m-max-error")).toBeNull();
    expect(screen.getByTestId("m-max").getAttribute("aria-invalid")).toBeNull();
  });

  it("names the end it cannot read when the other one is left", async () => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, {
      props: { facet: money, value: { kind: "money-range", min: -5000 }, onChange, idPrefix: "m" },
    });
    const max = screen.getByTestId<HTMLInputElement>("m-max");
    await fireEvent.input(max, { target: { value: "20" } });
    await fireEvent.blur(max);
    expect(onChange).not.toHaveBeenCalled();
    expect(document.getElementById("m-min-error")?.textContent).toBeTruthy();
    expect(screen.getByTestId("m-min").getAttribute("aria-invalid")).toBe("true");
  });

  it("applies the other end once a committed amount below zero is cleared", async () => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, {
      props: { facet: money, value: { kind: "money-range", min: -5000 }, onChange, idPrefix: "m" },
    });
    const max = screen.getByTestId<HTMLInputElement>("m-max");
    await fireEvent.input(max, { target: { value: "20" } });
    await fireEvent.blur(max);
    expect(onChange).not.toHaveBeenCalled();
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    await fireEvent.input(min, { target: { value: "" } });
    await fireEvent.blur(min);
    expect(document.getElementById("m-min-error")).toBeNull();
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ kind: "money-range", min: undefined, max: 2000 });
  });

  it.each(["0.250", "0,250", "00.500", "0 250"])("applies nothing for %s and leaves it as typed", async (text) => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, { props: { facet: money, value: undefined, onChange, idPrefix: "m" } });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    await fireEvent.input(min, { target: { value: text } });
    await fireEvent.blur(min);
    expect(onChange).not.toHaveBeenCalled();
    expect(min.value).toBe(text);
    expect(document.getElementById("m-min-error")?.textContent).toBeTruthy();
  });

  it("applies the amount the field shows afterwards", async () => {
    const onChange = vi.fn();
    render(MoneyRangeFacet, { props: { facet: money, value: undefined, onChange, idPrefix: "m" } });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    await fireEvent.input(min, { target: { value: "1250,5" } });
    await fireEvent.blur(min);
    const applied = onChange.mock.calls[0]![0].min as number;
    expect(Number(min.value.replace(/\D/g, ""))).toBe(applied);
  });
});

describe("EntityFacet", () => {
  const entity: FacetDef = { kind: "entity", key: "mitglied", label: "Mitglied", source: "client" };
  const options = [
    { value: "a", label: "Anna Müller" },
    { value: "b", label: "Bernd Schäfer" },
  ];

  it("has no active option at rest, and the keyboard's cursor is marked as such", async () => {
    render(EntityFacet, { props: { facet: entity, value: undefined, onChange: () => {}, options, recent: ["a", "b"], idPrefix: "x" } });
    const input = screen.getByTestId<HTMLInputElement>("x-search");
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    expect(document.querySelector("[data-active]")).toBeNull();
    await fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe("x-opt-0");
    expect(screen.getByTestId("x-option-a").dataset.active).toBe("key");
  });

  it("brings the option the keys mark into view, not the one under the pointer", async () => {
    const scroll = vi.fn();
    const own = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    try {
      render(EntityFacet, { props: { facet: entity, value: undefined, onChange: () => {}, options, recent: ["a", "b"], idPrefix: "x" } });
      await fireEvent.mouseMove(screen.getByTestId("x-option-b"));
      expect(scroll).not.toHaveBeenCalled();
      await fireEvent.keyDown(screen.getByTestId("x-search"), { key: "ArrowUp" });
      expect(scroll).toHaveBeenCalledWith({ block: "nearest" });
      expect(scroll.mock.contexts[0]).toBe(screen.getByTestId("x-option-a"));
    } finally {
      Element.prototype.scrollIntoView = own;
    }
  });

  it("shows an option's detail under its name, inside the option", async () => {
    const twins = [
      { value: "m1", label: "Anna Mueller", detail: "seit 2019 · anna@example.net" },
      { value: "m2", label: "Anna Mueller", detail: "seit 2004 · keine E-Mail" },
    ];
    render(EntityFacet, { props: { facet: entity, value: undefined, onChange: () => {}, options: twins, idPrefix: "x" } });
    await fireEvent.input(screen.getByTestId<HTMLInputElement>("x-search"), { target: { value: "anna" } });
    expect(screen.getAllByTestId("x-detail").map((d) => d.textContent)).toEqual([
      "seit 2019 · anna@example.net",
      "seit 2004 · keine E-Mail",
    ]);
    expect(screen.getByTestId("x-option-m2").textContent).toContain("keine E-Mail");
    // One line whose end truncates: the year leads whole, a long e-mail trails.
    expect(screen.getAllByTestId("x-detail")[0]!.className).toContain("truncate");
  });

  it("renders no empty listbox: the no-match line is a description of the input", async () => {
    render(EntityFacet, { props: { facet: entity, value: undefined, onChange: () => {}, options, idPrefix: "x" } });
    const input = screen.getByTestId<HTMLInputElement>("x-search");
    await fireEvent.input(input, { target: { value: "zzzz" } });
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.getAttribute("aria-controls")).toBeNull();
    const note = screen.getByTestId("x-note");
    expect(note.textContent).toContain("Kein Treffer für „zzzz“");
    expect(input.getAttribute("aria-describedby")).toBe(note.id);
  });

  it("says what the typing found, politely and only after a pause, never on mount", async () => {
    vi.useFakeTimers();
    try {
      render(EntityFacet, { props: { facet: entity, value: undefined, onChange: () => {}, options, idPrefix: "x" } });
      const status = screen.getByTestId("x-status");
      expect(status.getAttribute("role")).toBe("status");
      await vi.advanceTimersByTimeAsync(600);
      expect(status.textContent).toBe("");
      const input = screen.getByTestId<HTMLInputElement>("x-search");
      await fireEvent.input(input, { target: { value: "zzzz" } });
      await vi.advanceTimersByTimeAsync(200);
      expect(status.textContent).toBe("");
      await vi.advanceTimersByTimeAsync(400);
      expect(status.textContent).toContain("Kein Treffer für „zzzz“");
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows every offered name as pickable at rest: an empty mark that fills when picked", () => {
    render(EntityFacet, { props: { facet: entity, value: { kind: "entity", ids: ["a"] }, onChange: () => {}, options, recent: ["b"], idPrefix: "x" } });
    const marks = [...document.querySelectorAll('[data-slot="entity-mark"]')];
    expect(marks.length).toBeGreaterThan(1);
    expect(marks[0]!.querySelector("svg")).not.toBeNull();
    expect(marks[1]!.querySelector("svg")).toBeNull();
  });
});

describe("FlagFacet", () => {
  it("switches one statement on, and off means no filter", async () => {
    const onChange = vi.fn();
    render(FlagFacet, {
      props: { facet: { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" }, value: undefined, onChange, idPrefix: "f", counts: { true: 1234 } },
    });
    const box = screen.getByTestId("f-flag");
    expect(box.closest("label")?.textContent).toContain("1.234");
    await fireEvent.click(box);
    expect(onChange).toHaveBeenLastCalledWith({ kind: "flag", on: true });
  });
});

describe("FacetBody footer reset", () => {
  const kinds: { facet: FacetDef; value: import("../../../engines/query/types.js").FacetValue; name: string }[] = [
    { facet: money, value: { kind: "money-range", min: 5000 }, name: "Betrag zurücksetzen" },
    {
      facet: { kind: "date-range", key: "eingereicht", label: "Eingereicht" },
      value: { kind: "date-range", von: "2026-10-01" },
      name: "Eingereicht zurücksetzen",
    },
    { facet: { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" }, value: { kind: "flag", on: true }, name: "Beleg fehlt zurücksetzen" },
    {
      facet: { kind: "entity", key: "mitglied", label: "Mitglied", source: "client", multiple: true },
      value: { kind: "entity", ids: ["a", "b"] },
      name: "Mitglied zurücksetzen",
    },
  ];

  for (const k of kinds) {
    it(`${k.facet.kind}: one „${k.name}“ footer while the facet holds a value, and it clears`, async () => {
      const { default: FacetBody } = await import("./FacetBody.svelte");
      const { loadFacetBody } = await import("./facet-body.js");
      await loadFacetBody(k.facet.kind);
      const onChange = vi.fn();
      const { rerender } = render(FacetBody, { props: { facet: k.facet, value: k.value, onChange, idPrefix: "f" } });
      const resets = screen.getAllByText(k.name);
      expect(resets).toHaveLength(1);
      expect(resets[0]!.dataset.slot).toBe("facet-reset");
      await fireEvent.click(resets[0]!);
      expect(onChange).toHaveBeenCalledWith(null);
      await rerender({ facet: k.facet, value: undefined, onChange, idPrefix: "f" });
      expect(screen.queryByText(k.name)).toBeNull();
      // A cold import of a body (the date one pulls the DateField) can take
      // seconds on a busy runner.
    }, 30_000);
  }

  it("an enum's chips draw no reset of their own beside the footer", async () => {
    const { default: FacetBody } = await import("./FacetBody.svelte");
    const facet: FacetDef = {
      kind: "enum",
      key: "role",
      label: "Mitgliedsart",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    };
    render(FacetBody, { props: { facet, value: { kind: "enum", values: ["a"] }, onChange: () => {}, idPrefix: "e" } });
    await screen.findByText("Mitgliedsart zurücksetzen");
    expect(screen.getAllByText(/zurücksetzen/)).toHaveLength(1);
  });
});
