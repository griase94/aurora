/**
 * AuroraContext router: the seam through which core reads the URL,
 * keeps shallow history state and navigates, with no `$app/*` import.
 *
 * Pinned here: the History API router that is in effect without a provider
 * (reactive reads, its own keys in `history.state`, Back over its entries,
 * plain navigation for `goto`), the memory router, and which router wins:
 * a provider over a host's fallback over the default.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import {
  AURORA_CONTEXT_KEY,
  resolveAuroraContext,
  setAuroraFallback,
} from "./aurora-context.js";
import { historyRouter, memoryRouter } from "./aurora-router.js";
import Probe from "./AuroraRouterProbe.test.svelte";
import { runtimeTimeZone } from "../../../engines/date/zone.js";

const text = (id: string) => screen.getByTestId(id).textContent;

/** A popstate as the browser fires it after Back or Forward. */
function pop(): void {
  window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  flushSync();
}

beforeEach(() => {
  history.replaceState(null, "", "/app/liste");
});

afterEach(() => {
  cleanup();
  setAuroraFallback();
  vi.restoreAllMocks();
});

describe("historyRouter: the default without a provider", () => {
  it("is what a component outside any provider reads", () => {
    render(Probe);
    expect(text("probe-url")).toBe(new URL("/app/liste", location.href).href);
    expect(text("probe-state")).toBe("{}");
    // The built-in defaults: English and the runtime's own time zone.
    expect(text("probe-locale")).toBe(`en ${runtimeTimeZone()}`);
  });

  it("pushState adds an entry with the state under its own key, and reads follow", () => {
    render(Probe);
    const before = history.length;
    historyRouter().pushState("", { listHeadSort: true });
    flushSync();
    expect(history.length).toBe(before + 1);
    expect(text("probe-state")).toBe('{"listHeadSort":true}');
    expect(history.state).toMatchObject({
      "aurora:state": { listHeadSort: true },
    });
    // The URL stays where it was: "" keeps it.
    expect(location.pathname).toBe("/app/liste");
  });

  it("keeps whatever else a host wrote into history.state", () => {
    history.replaceState({ host: "mine" }, "");
    historyRouter().pushState("", { open: true });
    expect(history.state).toMatchObject({ host: "mine" });
  });

  it("counts its entries: pushState advances the index, replaceState keeps it", () => {
    const router = historyRouter();
    expect(router.historyIndex()).toBe(0);
    router.pushState("", { a: true });
    expect(router.historyIndex()).toBe(1);
    router.replaceState("?q=hub", { a: true, q: "hub" });
    expect(router.historyIndex()).toBe(1);
    expect(location.search).toBe("?q=hub");
  });

  it("owns the entry on top only while it carries shallow state", () => {
    const router = historyRouter();
    expect(router.hasShallowEntry()).toBe(false);
    router.pushState("", { createSheet: true });
    expect(router.hasShallowEntry()).toBe(true);
    router.replaceState("", {});
    expect(router.hasShallowEntry()).toBe(false);
    history.replaceState({ "sveltekit:states": { createSheet: true } }, "");
    expect(
      router.hasShallowEntry(),
      "another router's keys are not this router's entry",
    ).toBe(false);
  });

  it("Back (popstate) updates every reader", () => {
    render(Probe);
    historyRouter().pushState("", { datePicker: "p1" });
    flushSync();
    expect(text("probe-state")).toBe('{"datePicker":"p1"}');
    // What Back leaves behind: the entry before the push.
    history.replaceState(null, "");
    pop();
    expect(text("probe-state")).toBe("{}");
  });

  it("goto is a plain navigation: assign, or replace with replaceState", async () => {
    const assign = vi.fn();
    const replace = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({
      ...window.location,
      assign,
      replace,
    } as Location);
    await historyRouter().goto("/app/projekte?jahr=2026");
    await historyRouter().goto("/app/einstellungen", { replaceState: true });
    expect(assign).toHaveBeenCalledWith("/app/projekte?jahr=2026");
    expect(replace).toHaveBeenCalledWith("/app/einstellungen");
  });
});

describe("memoryRouter", () => {
  it("moves its URL and state in memory and records every call, history untouched", async () => {
    const router = memoryRouter("https://lab.test/app/mitglieder?page=2");
    const before = history.length;
    render(Probe, {
      context: new Map([[AURORA_CONTEXT_KEY, resolveAuroraContext({ router })]]),
    });
    await router.goto("/app/mitglieder?status=offen", { keepFocus: true });
    router.pushState("", { listHeadOverflow: true });
    flushSync();
    expect(text("probe-url")).toBe("https://lab.test/app/mitglieder?status=offen");
    expect(text("probe-state")).toBe('{"listHeadOverflow":true}');
    expect(history.length).toBe(before);
    expect(router.historyIndex()).toBeNull();
    expect(router.hasShallowEntry()).toBe(false);
    expect(router.calls).toEqual([
      {
        kind: "goto",
        href: "/app/mitglieder?status=offen",
        options: { keepFocus: true },
      },
      { kind: "pushState", href: "", state: { listHeadOverflow: true } },
    ]);
  });

  it("hands out a copy of its URL, so a caller cannot move it by mutation", () => {
    const router = memoryRouter("https://lab.test/a");
    router.url.searchParams.set("x", "1");
    expect(router.url.href).toBe("https://lab.test/a");
  });
});

describe("which router is in effect", () => {
  it("a host fallback replaces the default; clearing it restores the default", () => {
    const router = memoryRouter("https://storybook.test/iframe");
    setAuroraFallback({ router });
    render(Probe);
    expect(text("probe-url")).toBe("https://storybook.test/iframe");
    cleanup();
    setAuroraFallback();
    render(Probe);
    expect(text("probe-url")).toBe(new URL("/app/liste", location.href).href);
  });

  it("a provider wins over the fallback", () => {
    setAuroraFallback({ router: memoryRouter("https://fallback.test/") });
    const router = memoryRouter("https://provided.test/");
    render(Probe, {
      context: new Map([[AURORA_CONTEXT_KEY, resolveAuroraContext({ router })]]),
    });
    expect(text("probe-url")).toBe("https://provided.test/");
  });

  it("a nested provider that names no router inherits the one above", () => {
    const router = memoryRouter("https://outer.test/");
    const outer = resolveAuroraContext({ router });
    const inner = resolveAuroraContext({ locale: "en-GB" }, outer);
    expect(inner.router).toBe(router);
    expect(inner.locale).toBe("en-GB");
  });

  it("the fallback keeps the other core defaults it does not name", () => {
    setAuroraFallback({ router: memoryRouter() });
    render(Probe);
    // The built-in defaults: English and the runtime's own time zone.
    expect(text("probe-locale")).toBe(`en ${runtimeTimeZone()}`);
  });

  it("a host that fills the realm slot without importing Aurora is honoured", () => {
    // The kit sandboxes' `$app` stand-ins do exactly this: a sandbox that renders an
    // older commit pairs them with its src/lib, so they import nothing.
    const router = memoryRouter("https://realm.test/");
    (globalThis as Record<symbol, unknown>)[Symbol.for("aurora.fallback")] = {
      router,
    };
    render(Probe);
    expect(text("probe-url")).toBe("https://realm.test/");
  });
});
