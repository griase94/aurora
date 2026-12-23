/**
 * ListContinuation: how a long list goes on, in each form.
 */
import { render, screen, cleanup } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import ListContinuation from "./ListContinuation.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const noun = { one: "Auslage", many: "Auslagen" };
const flat = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

describe("ListContinuation", () => {
  it("B: „100 von 1.482“ and „Weitere 100 anzeigen“, one step per press", () => {
    const onMore = vi.fn();
    const { container } = render(ListContinuation, {
      props: { total: 1482, shown: 100, pageSize: 100, page: 1, hasMore: true, onMore, form: "B" as const, noun },
    });
    expect(flat(container.textContent)).toContain("100 von 1.482");
    const more = screen.getByTestId("list-query-more");
    expect(flat(more.textContent)).toBe("Weitere 100 anzeigen");
    more.click();
    expect(onMore).toHaveBeenCalledOnce();
  });

  it("B: the last step names what is left", () => {
    render(ListContinuation, {
      props: { total: 1482, shown: 1400, pageSize: 100, page: 14, hasMore: true, onMore: () => {}, form: "B" as const, noun },
    });
    expect(flat(screen.getByTestId("list-query-more").textContent)).toBe("Weitere 82 anzeigen");
  });

  it("says the end once every row is shown", () => {
    const { container } = render(ListContinuation, {
      props: { total: 237, shown: 237, pageSize: 100, page: 3, hasMore: false, form: "B" as const, noun },
    });
    expect(flat(container.textContent)).toBe("Alle 237 Auslagen angezeigt.");
  });

  it("moves focus from the button to the end line when the last step lands", async () => {
    const { rerender } = render(ListContinuation, {
      props: { total: 150, shown: 100, pageSize: 100, page: 1, hasMore: true, onMore: () => {}, form: "B" as const, noun },
    });
    const more = screen.getByTestId("list-query-more");
    more.focus();
    more.click();
    await rerender({ total: 150, shown: 150, pageSize: 100, page: 2, hasMore: false, onMore: () => {}, form: "B" as const, noun });
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("list-query-end")));
  });

  it("A: 1-based page links, the current one aria-current, 44px from the phone up", () => {
    render(ListContinuation, {
      props: { total: 1482, shown: 100, pageSize: 100, page: 4, hasMore: true, form: "A" as const, pageHref: (n: number) => `?page=${n}`, noun },
    });
    const current = screen.getByTestId("list-query-page-4");
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.getAttribute("href")).toBe("?page=4");
    expect(current.className).toContain("min-h-11");
    expect(screen.getByTestId("list-query-page-1").getAttribute("href")).toBe("?page=1");
    expect(screen.queryByTestId("list-query-page-0")).toBeNull();
  });

  it("C: keeps the button for the keyboard and a position pill hidden from readers", () => {
    render(ListContinuation, {
      props: { total: 1482, shown: 300, pageSize: 100, page: 3, hasMore: true, onMore: () => {}, form: "C" as const, noun },
    });
    expect(screen.getByTestId("list-query-more")).toBeTruthy();
    expect(screen.getByTestId("list-query-position").getAttribute("aria-hidden")).toBe("true");
  });
  it("A, compressed below 28rem: the position line is what a reader hears („Seite 4 von 15“)", () => {
    render(ListContinuation, {
      props: { total: 1482, shown: 100, pageSize: 100, page: 4, hasMore: true, form: "A" as const, noun, pageHref: (n: number) => `?page=${n}`, onPage: () => {} },
    });
    const pos = screen.getByTestId("list-query-page-position");
    expect(pos.getAttribute("aria-hidden")).toBeNull();
    expect(flat(pos.textContent)).toBe("Seite 4 von 15");
    // The page word is for screen readers only: the rendered line stays "4 von 15".
    const word = pos.firstElementChild as HTMLElement;
    expect(word.className).toContain("sr-only");
    expect(flat(word.textContent)).toBe("Seite");
    const visible = [...pos.childNodes].filter((n) => n !== word).map((n) => n.textContent).join("");
    expect(flat(visible)).toBe("4 von 15");
  });

  describe("A, Seiten (the owner's list-continuation pick)", () => {
    const A = { form: "A" as const, noun, pageHref: (n: number) => `?page=${n}`, onPage: () => {} };
    const sizes = [25, 50, 100];

    it("is the default form", () => {
      render(ListContinuation, { props: { total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, noun, pageHref: (n: number) => `?page=${n}` } });
      expect(screen.getByTestId("list-query-pager")).toBeTruthy();
      expect(screen.queryByTestId("list-query-more")).toBeNull();
    });

    it("says the range of the page shown", () => {
      render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 4, hasMore: true } });
      expect(flat(screen.getByTestId("list-query-range").textContent)).toBe("151–200 von 1.482");
    });

    it("offers „Einträge pro Seite“ as a segmented track, the current size checked, a pick reported", () => {
      const onPageSize = vi.fn();
      render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, pageSizes: sizes, onPageSize, sizeSetter: "segmented" as const } });
      const group = screen.getByTestId("list-query-page-size");
      expect(group.getAttribute("role")).toBe("radiogroup");
      expect(document.getElementById(group.getAttribute("aria-labelledby")!)?.textContent).toBe("Einträge pro Seite");
      expect(screen.getByTestId("list-query-page-size-50").getAttribute("aria-checked")).toBe("true");
      screen.getByTestId("list-query-page-size-25").click();
      expect(onPageSize).toHaveBeenCalledWith(25);
    });

    it("offers it as a select when asked, a change reported", async () => {
      const onPageSize = vi.fn();
      render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, pageSizes: sizes, onPageSize, sizeSetter: "select" as const } });
      const select = screen.getByTestId("list-query-page-size") as HTMLSelectElement;
      expect(select.tagName).toBe("SELECT");
      expect([...select.options].map((o) => o.value)).toEqual(["25", "50", "100"]);
      expect(select.value).toBe("50");
      select.value = "100";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      expect(onPageSize).toHaveBeenCalledWith(100);
    });

    it.each([
      ["sizeSetter={false}", { sizeSetter: false as const, pageSizes: sizes, onPageSize: () => {} }],
      ["no onPageSize", { pageSizes: sizes }],
      ["one size only", { pageSizes: [50], onPageSize: () => {} }],
      ["no sizes", { onPageSize: () => {} }],
    ])("hides the setter with %s", (_name, extra) => {
      render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, ...extra } });
      expect(screen.queryByTestId("list-query-page-size")).toBeNull();
      expect(screen.getByTestId("list-query-pager")).toBeTruthy();
    });

    it("hides the setter where the smallest size already holds every row", () => {
      render(ListContinuation, { props: { ...A, total: 20, shown: 20, pageSize: 50, page: 1, hasMore: false, pageSizes: sizes, onPageSize: () => {} } });
      expect(screen.queryByTestId("list-query-page-size")).toBeNull();
      expect(document.querySelector('[data-slot="list-continuation"]')).toBeNull();
    });

    it("one page with the setter: the range and the setter, no pager", () => {
      render(ListContinuation, { props: { ...A, total: 60, shown: 60, pageSize: 100, page: 1, hasMore: false, pageSizes: sizes, onPageSize: () => {} } });
      expect(screen.queryByTestId("list-query-pager")).toBeNull();
      expect(flat(screen.getByTestId("list-query-range").textContent)).toBe("1–60 von 60");
      expect(screen.getByTestId("list-query-page-size")).toBeTruthy();
    });

    it("one page without a setter, or an empty list, draws nothing", () => {
      const { unmount } = render(ListContinuation, { props: { ...A, total: 30, shown: 30, pageSize: 50, page: 1, hasMore: false } });
      expect(document.querySelector('[data-slot="list-continuation"]')).toBeNull();
      unmount();
      render(ListContinuation, { props: { ...A, total: 0, shown: 0, pageSize: 50, page: 1, hasMore: false, pageSizes: sizes, onPageSize: () => {} } });
      expect(document.querySelector('[data-slot="list-continuation"]')).toBeNull();
    });

    it("the first page has no Zurück, the last no Weiter, and a size picks the page count", () => {
      const { unmount } = render(ListContinuation, { props: { ...A, total: 120, shown: 50, pageSize: 50, page: 1, hasMore: true } });
      expect(screen.queryByTestId("list-query-page-prev")).toBeNull();
      expect(screen.getByTestId("list-query-page-next").getAttribute("href")).toBe("?page=2");
      expect(screen.getByTestId("list-query-page-3")).toBeTruthy();
      unmount();
      render(ListContinuation, { props: { ...A, total: 120, shown: 20, pageSize: 50, page: 3, hasMore: false } });
      expect(screen.queryByTestId("list-query-page-next")).toBeNull();
      expect(flat(screen.getByTestId("list-query-range").textContent)).toBe("101–120 von 120");
    });

    it("a page link reports its page on a plain click and keeps a modified click for the browser", () => {
      const onPage = vi.fn();
      render(ListContinuation, { props: { ...A, onPage, total: 1482, shown: 50, pageSize: 50, page: 4, hasMore: true } });
      screen.getByTestId("list-query-page-5").click();
      expect(onPage).toHaveBeenCalledWith(5);
      const modified = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
      screen.getByTestId("list-query-page-3").dispatchEvent(modified);
      expect(onPage).toHaveBeenCalledTimes(1);
    });

    it("says the page a link brought once its rows are there", async () => {
      const { rerender } = render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 4, hasMore: true } });
      screen.getByTestId("list-query-page-5").click();
      await rerender({ ...A, total: 1482, shown: 50, pageSize: 50, page: 5, hasMore: true });
      await vi.waitFor(() =>
        expect(flat(screen.getByTestId("list-query-more-announce").textContent)).toBe("Seite 5 von 30, 201–250 von 1.482."),
      );
    });

    it("focuses the first control of a native table's rows on the new page, never one of its head", async () => {
      const props = { ...A, total: 1482, shown: 50, pageSize: 50, hasMore: true };
      const { container, rerender } = render(ListContinuation, { props: { ...props, page: 4 } });
      const table = document.createElement("table");
      table.innerHTML =
        '<thead><tr><th><button>Name</button></th></tr></thead><tbody><tr><td><input type="checkbox"></td><td><a href="#1">Anna</a></td></tr></tbody>';
      container.prepend(table);
      screen.getByTestId("list-query-page-5").click();
      await rerender({ page: 5 });
      await vi.waitFor(() => expect(document.activeElement).toBe(table.querySelector("tbody input")));
    });

    describe("Mehr anzeigen", () => {
      it("is off by default", () => {
        render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, onMore: () => {} } });
        expect(screen.queryByTestId("list-query-more")).toBeNull();
      });

      it("appends the next page, named by its count", () => {
        const onMore = vi.fn();
        render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, onMore, appendMore: true, moreLabel: "count" as const } });
        const more = screen.getByTestId("list-query-more");
        expect(flat(more.textContent)).toBe("Weitere 50 anzeigen");
        more.click();
        expect(onMore).toHaveBeenCalledOnce();
      });

      it("says „Mehr anzeigen“ in its plain words", () => {
        render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, onMore: () => {}, appendMore: true, moreLabel: "plain" as const } });
        expect(flat(screen.getByTestId("list-query-more").textContent)).toBe("Mehr anzeigen");
      });

      it("names a short last page, and is gone on the last page", () => {
        const { unmount } = render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 29, hasMore: true, onMore: () => {}, appendMore: true, moreLabel: "count" as const } });
        expect(flat(screen.getByTestId("list-query-more").textContent)).toBe("Weitere 32 anzeigen");
        unmount();
        render(ListContinuation, { props: { ...A, total: 1482, shown: 32, pageSize: 50, page: 30, hasMore: false, onMore: () => {}, appendMore: true } });
        expect(screen.queryByTestId("list-query-more")).toBeNull();
      });

      it("a run marks every page on screen and names its range", () => {
        render(ListContinuation, { props: { ...A, total: 1482, shown: 150, pageSize: 50, page: 6, from: 4, hasMore: true, onMore: () => {}, appendMore: true } });
        for (const n of [4, 5, 6]) expect(screen.getByTestId(`list-query-page-${n}`).getAttribute("aria-current")).toBe("page");
        expect(screen.getByTestId("list-query-page-3").getAttribute("aria-current")).toBeNull();
        expect(screen.getByTestId("list-query-page-prev").getAttribute("href")).toBe("?page=3");
        expect(screen.getByTestId("list-query-page-next").getAttribute("href")).toBe("?page=7");
        expect(flat(screen.getByTestId("list-query-range").textContent)).toBe("151–300 von 1.482");
        expect(flat(screen.getByTestId("list-query-page-position").textContent)).toBe("Seiten 4–6 von 30");
      });

      it("a long run shows its ends with a gap, so the bar keeps its width", () => {
        render(ListContinuation, { props: { ...A, total: 1482, shown: 450, pageSize: 50, page: 10, from: 2, hasMore: true } });
        expect(screen.getByTestId("list-query-page-2")).toBeTruthy();
        expect(screen.queryByTestId("list-query-page-6")).toBeNull();
        expect(screen.getByTestId("list-query-page-10").getAttribute("aria-current")).toBe("page");
      });

      it("the last append hands focus from the button to the range", async () => {
        const props = { ...A, total: 120, shown: 50, pageSize: 50, page: 2, hasMore: true, onMore: () => {}, appendMore: true };
        const { rerender } = render(ListContinuation, { props });
        const more = screen.getByTestId("list-query-more");
        more.focus();
        more.click();
        await rerender({ ...props, page: 3, from: 2, shown: 70, hasMore: false });
        await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("list-query-range")));
      });

      it("says what an append added and where the list stands", async () => {
        const props = { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, onMore: () => {}, appendMore: true };
        const { rerender } = render(ListContinuation, { props });
        screen.getByTestId("list-query-more").click();
        await rerender({ ...props, page: 2, from: 1, shown: 100 });
        await vi.waitFor(() =>
          expect(flat(screen.getByTestId("list-query-more-announce").textContent)).toBe("50 weitere Auslagen geladen, 1–100 von 1.482."),
        );
      });
    });

    // Every combination of the A props renders exactly the parts it asks for.
    const combos: [string, "segmented" | "select" | false, boolean, "count" | "plain", number, number | undefined][] = [];
    for (const setter of ["segmented", "select", false] as const)
      for (const append of [false, true])
        for (const label of ["count", "plain"] as const)
          for (const [page, from] of [[1, undefined], [3, 2], [30, undefined]] as const)
            combos.push([`${setter}/${append ? "append" : "pages"}/${label}/${from ? `${from}-` : ""}${page}`, setter, append, label, page, from]);
    it.each(combos)("renders %s", (_name, setter, append, label, page, from) => {
      render(ListContinuation, {
        props: { ...A, total: 1482, shown: 50, pageSize: 50, page, from, hasMore: page < 30, onMore: () => {}, pageSizes: sizes, onPageSize: () => {}, sizeSetter: setter, appendMore: append, moreLabel: label },
      });
      expect(screen.getByTestId("list-query-pager")).toBeTruthy();
      const sizeEl = screen.queryByTestId("list-query-page-size");
      if (setter === false) expect(sizeEl).toBeNull();
      else expect(sizeEl?.tagName).toBe(setter === "select" ? "SELECT" : "DIV");
      const more = screen.queryByTestId("list-query-more");
      if (!append || page === 30) expect(more).toBeNull();
      else expect(flat(more?.textContent)).toBe(label === "plain" ? "Mehr anzeigen" : "Weitere 50 anzeigen");
      for (let n = from ?? page; n <= page; n++) expect(screen.getByTestId(`list-query-page-${n}`).getAttribute("aria-current")).toBe("page");
    });

    it("names its pager „Seiten“, or what a screen with two paged lists calls it", () => {
      const { unmount } = render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true } });
      expect(screen.getByTestId("list-query-pager").getAttribute("aria-label")).toBe("Seiten");
      unmount();
      render(ListContinuation, { props: { ...A, total: 1482, shown: 50, pageSize: 50, page: 1, hasMore: true, pagerLabel: "Seiten der Auslagen" } });
      expect(screen.getByTestId("list-query-pager").getAttribute("aria-label")).toBe("Seiten der Auslagen");
    });

    it("the phone pager is a position line a reader hears, with 44px links", () => {
      render(ListContinuation, { props: { ...A, total: 750, shown: 50, pageSize: 50, page: 4, hasMore: true } });
      expect(flat(screen.getByTestId("list-query-page-position").textContent)).toBe("Seite 4 von 15");
      expect(screen.getByTestId("list-query-page-prev").className).toContain("min-h-11");
      expect(screen.getByTestId("list-query-page-next").className).toContain("min-h-11");
    });
  });
});
