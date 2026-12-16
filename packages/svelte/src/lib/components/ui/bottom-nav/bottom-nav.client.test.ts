import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import BottomNav from "./BottomNav.svelte";
import Host from "./bottom-nav.test.svelte";
import { ITEMS } from "./bottom-nav.test.fixtures.js";

const at = (path: string) => new URL(path, "https://app.example.test");
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("BottomNav in the browser", () => {
  it("warns about a bad bottomItems list once, in development", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(BottomNav, {
      props: { items: ITEMS, bottomItems: ["home", "missing"], url: at("/") },
    });
    await tick();
    const said = warn.mock.calls.map((c) => String(c[0]));
    expect(said).toContain('BottomNav: bottom item "missing" is not in the tree');
    expect(said).toContain("BottomNav: a bottom bar wants 3 to 5 items, got 1");
    const before = warn.mock.calls.length;
    await rerender({ items: ITEMS, bottomItems: ["home", "missing"], url: at("/jobs") });
    await tick();
    expect(warn.mock.calls.length).toBe(before);
  });

  it("toggles aria-expanded on More through onMore", async () => {
    const { container } = render(Host, {
      props: { items: ITEMS, bottomItems: ["home", "jobs", "schedule"], url: at("/") },
    });
    const more = container.querySelector<HTMLButtonElement>('[data-cell="more"]')!;
    expect(more.getAttribute("aria-expanded")).toBe("false");
    more.click();
    await tick();
    expect(more.getAttribute("aria-expanded")).toBe("true");
  });

  it("re-tapping the page's own cell scrolls to the top instead of following the link", async () => {
    const scrollTo = vi.fn();
    Object.defineProperty(document, "scrollingElement", { configurable: true, value: { scrollTo } });
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q })) as never;
    const { container } = render(BottomNav, {
      props: { items: ITEMS, bottomItems: ["home", "jobs", "schedule"], url: at("/schedule") },
    });
    const own = container.querySelector<HTMLAnchorElement>('a[href="/schedule"]')!;
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    own.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    const other = container.querySelector<HTMLAnchorElement>('a[href="/jobs"]')!;
    const ev2 = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    other.addEventListener("click", (e) => e.preventDefault(), { once: true });
    other.dispatchEvent(ev2);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
