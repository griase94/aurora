import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { AURORA_CONTEXT_KEY, createAuroraContext } from "../_shared/aurora-context.js";
import { memoryRouter } from "../_shared/aurora-router.js";
import Host from "./page-shell.test.svelte";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const toggle = () => document.querySelector<HTMLButtonElement>('[data-slot="page-shell-nav-toggle"]')!;
const shellCap = () =>
  document
    .querySelector<HTMLElement>('[data-slot="app-shell-column"]')!
    .style.getPropertyValue("--au-page-width-custom");

describe("the page's own navigation", () => {
  const mark = () => document.querySelector('nav[aria-label="Settings"]')!.getAttribute("data-nav-mark");

  it("is quieter than the app's, unless it names a mark", () => {
    const { unmount } = render(Host, { props: { width: "form", sideNav: {} } });
    expect(mark()).toBe("ink");
    expect(document.querySelector('[data-slot="app-shell-nav-panel"] nav')!.getAttribute("data-nav-mark")).toBe("tint");
    unmount();
    render(Host, { props: { width: "form", sideNav: { navMark: "tint" } } });
    expect(mark()).toBe("tint");
  });
});

describe("the local-nav disclosure", () => {
  it("reports a change, and stays silent when the caller refuses it", () => {
    const onNavOpenChange = vi.fn();
    const { unmount } = render(Host, { props: { width: "list", onNavOpenChange } });
    toggle().click();
    flushSync();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(onNavOpenChange.mock.calls).toEqual([[true]]);
    unmount();

    const refused = vi.fn();
    render(Host, { props: { width: "list", refuse: true, onNavOpenChange: refused } });
    toggle().click();
    flushSync();
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(refused).not.toHaveBeenCalled();
  });

  it("closes when the router's URL changes without a followed link", async () => {
    const router = memoryRouter("https://app.example.test/settings/billing");
    const context = new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ router })]]);
    render(Host, { props: { width: "list" }, context });
    toggle().click();
    flushSync();
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    document.querySelector<HTMLAnchorElement>('[data-slot="page-shell-nav"] a')!.focus();
    await router.goto("/settings/team");
    flushSync();
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle());
  });
});

describe("a custom width", () => {
  it("reaches the shell around the page and leaves with the page", async () => {
    const { rerender } = render(Host, { props: { width: "60rem" } });
    flushSync();
    expect(shellCap()).toBe("60rem");
    await rerender({ width: "wide" });
    flushSync();
    expect(shellCap()).toBe("");
  });

  it("of the next page stays when the page before it leaves later", async () => {
    const { rerender } = render(Host, { props: { width: "60rem" } });
    await rerender({ second: "50rem" });
    flushSync();
    expect(shellCap()).toBe("50rem");
    await rerender({ width: undefined });
    flushSync();
    expect(shellCap()).toBe("50rem");
  });

  it("warns about an empty string and keeps the list width", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Host, { props: { width: "" } });
    flushSync();
    expect(document.querySelector('[data-slot="page-shell"]')!.getAttribute("data-width")).toBe("list");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('width=""'));
  });
});
