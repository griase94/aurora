import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import SideNav from "./SideNav.svelte";
import Host from "./side-nav.test.svelte";
import { ITEMS } from "./side-nav.test.fixtures.js";

const at = (path: string) => new URL(path, "https://app.example.test");

afterEach(() => cleanup());

describe("SideNav in the DOM", () => {
  it("a tooltip leaves the rail's link a link: no button type on it", () => {
    const { container } = render(SideNav, {
      props: { items: ITEMS, url: at("/"), layout: "rail", railLabels: "never" },
    });
    expect(container.querySelector('a[href="/invoices"]')!.hasAttribute("type")).toBe(false);
  });

  it("binds openGroups and reports each change", async () => {
    const { container, getByTestId } = render(Host, {
      props: { items: ITEMS, url: at("/") },
    });
    const people = container.querySelector<HTMLButtonElement>('[aria-controls$="-children-people"]')!;
    expect(people.getAttribute("aria-expanded")).toBe("false");
    await fireEvent.click(people);
    await tick();
    expect(people.getAttribute("aria-expanded")).toBe("true");
    expect(getByTestId("bound").textContent).toBe("people");
    const jobs = container.querySelector<HTMLButtonElement>('[aria-label="Show Jobs pages"]')!;
    await fireEvent.click(jobs);
    await tick();
    expect(getByTestId("bound").textContent).toBe("people,jobs");
    await fireEvent.click(people);
    await tick();
    expect(getByTestId("bound").textContent).toBe("jobs");
    expect(people.getAttribute("aria-expanded")).toBe("false");
  });

  it("lets the user close the group that holds the current item", async () => {
    const { container } = render(Host, { props: { items: ITEMS, url: at("/jobs/open") } });
    const jobs = container.querySelector<HTMLButtonElement>('[aria-label="Show Jobs pages"]')!;
    expect(jobs.getAttribute("aria-expanded")).toBe("true");
    await fireEvent.click(jobs);
    await tick();
    expect(jobs.getAttribute("aria-expanded")).toBe("false");
    // The current link is out of reach now: its parent says where the page is.
    expect(container.querySelector('a[href="/jobs"]')!.getAttribute("aria-current")).toBe("true");
  });

  it("scrolls the current item into view in its own scroller, not the page", async () => {
    const box = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON() {} }) as DOMRect;
    const rects = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.getAttribute("data-slot") === "side-nav" ? box(0, 300) : box(this.getAttribute("href") === "/invoices" ? 800 : 0, 40);
    });
    const sizes = [vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(1000), vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300)];
    const style = vi.spyOn(window, "getComputedStyle").mockReturnValue({ overflowY: "auto", direction: "ltr" } as CSSStyleDeclaration);
    const { container } = render(Host, { props: { items: ITEMS, url: at("/invoices") } });
    await tick();
    expect(container.querySelector('[data-slot="side-nav"]')!.scrollTop).toBe(800 + 40 - 300 + 24);
    for (const spy of [rects, style, ...sizes]) spy.mockRestore();
  });
});
