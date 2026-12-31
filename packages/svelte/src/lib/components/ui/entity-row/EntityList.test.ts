/**
 * EntityList contract tests: the list's accessible name, the ledger default
 * and the one spacing per variant.
 */
import { describe, it, expect, afterEach } from "vitest";
import { createRawSnippet, tick } from "svelte";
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

  it.each(["ledger", "cards"] as const)(
    "asks for fact columns only when told to (%s)",
    async (variant) => {
      const { container, rerender } = render(EntityList, {
        props: { label: "Liste", variant, children: rows },
      });
      const list = () =>
        container.querySelector<HTMLElement>('[data-slot="entity-list"]')!;
      expect(list().hasAttribute("data-row-facts")).toBe(false);
      await rerender({ facts: "columns" });
      expect(list().getAttribute("data-row-facts")).toBe("columns");
    },
  );

  it.each([
    ["off", "off"],
    ["on", null],
  ])(
    "loads again in the form its rows had (%s)",
    async (band, kept) => {
      // As row-fit.ts does: the last row to go takes the mark with it.
      const children = createRawSnippet(() => ({
        render: () => '<div role="listitem">Anna Huber</div>',
        setup: (el) => {
          const host = el.closest('[data-slot="entity-list"]');
          return () => host?.removeAttribute("data-row-band");
        },
      }));
      const { container, rerender } = render(EntityList, {
        props: { label: "Liste", children, loading: true },
      });
      const list = () =>
        container.querySelector<HTMLElement>('[data-slot="entity-list"]')!;
      // Nothing is known at the first load.
      expect(list().hasAttribute("data-row-band")).toBe(false);
      await rerender({ loading: false });
      list().setAttribute("data-row-band", band);
      await rerender({ loading: true });
      expect(list().hasAttribute("data-loading")).toBe(true);
      expect(list().getAttribute("data-row-band")).toBe(kept);
      await rerender({ label: "Andere Liste" });
      expect(list().getAttribute("data-row-band")).toBe(kept);
    },
  );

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

  it("the column header asks for its own box again on resize: a pane that scrolls from a wider window on only", async () => {
    const header = createRawSnippet(() => ({ render: () => "<div>Name</div>" }));
    const scope = document.createElement("div");
    scope.dataset.testid = "list-head-scope";
    const pane = document.createElement("div");
    scope.append(pane);
    document.body.append(scope);
    render(EntityList, { target: pane, props: { label: "Liste", header, children: rows } });
    const top = async () => {
      window.dispatchEvent(new Event("resize"));
      await tick();
      return pane
        .querySelector<HTMLElement>('[data-slot="entity-list-header"]')!
        .style.getPropertyValue("--list-head-h");
    };
    expect(await top()).toBe("");
    pane.style.overflowY = "auto";
    expect(await top()).toBe("0px");
    pane.style.overflowY = "";
    expect(await top()).toBe("");
    scope.remove();
  });
});
