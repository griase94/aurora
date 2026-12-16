/**
 * EntityList contract tests: the list's accessible name, the ledger default
 * and the one spacing per variant.
 */
import { describe, it, expect, afterEach } from "vitest";
import { createRawSnippet } from "svelte";
import { render, cleanup, screen } from "@testing-library/svelte";
import EntityList from "./EntityList.svelte";

afterEach(() => cleanup());

const rows = createRawSnippet(() => ({
  render: () => '<div role="listitem">Anna Huber</div>',
}));

describe("EntityList", () => {
  it("defaults to the ledger: one card around a role=list that carries the name", () => {
    render(EntityList, { props: { label: "Rechnungsliste", children: rows } });
    const list = screen.getByRole("list", { name: "Rechnungsliste" });
    const card = list.parentElement!;
    expect(card.getAttribute("data-slot")).toBe("entity-list");
    expect(card.dataset.variant).toBe("ledger");
    expect(card.getAttribute("role")).toBeNull();
    expect(card.className).toContain("bg-card");
    expect(card.className).toContain("rounded-surface");
    expect(card.className).toContain("shadow-elev-1");
    // clip, not hidden: a sticky column header must still stick to the page.
    expect(card.className).toContain("overflow-clip");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("cards: opt-in, one role=list named by label, stacked 8px apart", () => {
    render(EntityList, {
      props: { label: "Mitgliederliste", variant: "cards", children: rows },
    });
    const list = screen.getByRole("list", { name: "Mitgliederliste" });
    expect(list.getAttribute("data-slot")).toBe("entity-list");
    expect(list.className).toContain("gap-2");
  });

  it("renders the optional column header above the rows, sticky", () => {
    const header = createRawSnippet(() => ({
      render: () => "<div>Name</div>",
    }));
    const { container } = render(EntityList, {
      props: { label: "Liste", children: rows, header },
    });
    const h = container.querySelector('[data-slot="entity-list-header"]')!;
    expect(h.textContent).toContain("Name");
    expect(h.className).toContain("sticky");
    expect(h.className).toContain("text-meta");
  });

  it("the column header is pinned chrome: opaque, no blur, its rule reserved and dropped while stuck", () => {
    const header = createRawSnippet(() => ({ render: () => "<div>Name</div>" }));
    render(EntityList, { props: { label: "Liste", header, children: rows } });
    const head = document.querySelector<HTMLElement>('[data-slot="entity-list-header"]')!;
    expect(head.className).toContain("chrome-pinned");
    expect(head.className).toContain("pinned-fade-below");
    expect(head.className).toContain("border-b");
    expect(head.className).toContain("data-stuck:border-transparent");
    expect(head.className).not.toMatch(/backdrop-blur|chrome-glass|shadow-/);
  });
});
