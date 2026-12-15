/**
 * The SvelteKit adapter (the future `@aurora/svelte/sveltekit`): it
 * hands Aurora SvelteKit's `page` and its navigation functions unchanged,
 * and answers the two history questions from SvelteKit's own keys.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const mockPage = vi.hoisted(() => ({
  url: new URL("http://localhost/app/ausgaben?jahr=2026"),
  state: { listHeadSort: true } as Record<string, unknown>,
}));
const nav = vi.hoisted(() => ({
  goto: vi.fn(async () => {}),
  pushState: vi.fn(),
  replaceState: vi.fn(),
}));
const kit = vi.hoisted(() => ({ VERSION: "2.60.1" }));
vi.mock("@sveltejs/kit", () => kit);
vi.mock("$app/state", () => ({ page: mockPage }));
vi.mock("$app/navigation", () => nav);

import { kitGotoOptions, sveltekitRouter } from "./sveltekit.js";

afterEach(() => {
  history.replaceState(null, "");
  vi.clearAllMocks();
});

describe("sveltekitRouter", () => {
  it("reads page.url and page.state live", () => {
    expect(sveltekitRouter.url).toBe(mockPage.url);
    expect(sveltekitRouter.state).toEqual({ listHeadSort: true });
    mockPage.state = { datePicker: "p1" };
    expect(sveltekitRouter.state).toEqual({ datePicker: "p1" });
  });

  it("forwards goto, pushState and replaceState with their arguments", async () => {
    await sveltekitRouter.goto("/app/ausgaben?jahr=2025", {
      keepFocus: true,
      noScroll: true,
    });
    sveltekitRouter.pushState("", { listHeadOverflow: true });
    sveltekitRouter.replaceState("?q=hub", {});
    expect(nav.goto).toHaveBeenCalledWith("/app/ausgaben?jahr=2025", {
      keepFocus: true,
      noScroll: true,
    });
    expect(nav.pushState).toHaveBeenCalledWith("", { listHeadOverflow: true });
    expect(nav.replaceState).toHaveBeenCalledWith("?q=hub", {});
  });

  it("on kit 3 goto sends reset and replace, never the removed keys", async () => {
    kit.VERSION = "3.0.0";
    try {
      await sveltekitRouter.goto("/a", {
        keepFocus: true,
        noScroll: true,
        replaceState: true,
      });
      expect(nav.goto).toHaveBeenCalledWith("/a", {
        replace: true,
        reset: false,
      });
    } finally {
      kit.VERSION = "2.60.1";
    }
  });

  it("on a kit 3 prerelease goto sends the kit 3 options", async () => {
    kit.VERSION = "3.0.0-next.1";
    try {
      await sveltekitRouter.goto("/a", { replaceState: true });
      expect(nav.goto).toHaveBeenCalledWith("/a", { replace: true });
    } finally {
      kit.VERSION = "2.60.1";
    }
  });

  it("on kit 3 keepFocus alone sends reset: false", async () => {
    kit.VERSION = "3.5.3";
    try {
      await sveltekitRouter.goto("/a", { keepFocus: true });
      expect(nav.goto).toHaveBeenCalledWith("/a", { reset: false });
    } finally {
      kit.VERSION = "2.60.1";
    }
  });

  it("on kit 2 goto passes the flags through unchanged", async () => {
    const o = { keepFocus: true, noScroll: true, replaceState: true };
    await sveltekitRouter.goto("/a", o);
    expect(nav.goto).toHaveBeenCalledWith("/a", o);
  });

  it("kitGotoOptions passes everything through for a non-numeric major", () => {
    const o = { keepFocus: true };
    expect(kitGotoOptions(o, Number.NaN)).toBe(o);
  });

  it("swallows a rejected pushState or replaceState promise", async () => {
    nav.pushState.mockReturnValueOnce(Promise.reject(new Error("no route")));
    nav.replaceState.mockReturnValueOnce(Promise.reject(new Error("external")));
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      sveltekitRouter.pushState("/x", {});
      sveltekitRouter.replaceState("/y", {});
      await new Promise((r) => setTimeout(r, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
      warn.mockRestore();
    }
  });

  it("kitGotoOptions maps per major", () => {
    const o = { keepFocus: true, replaceState: true };
    expect(kitGotoOptions(o, 2)).toBe(o);
    expect(kitGotoOptions(undefined, 3)).toBeUndefined();
    expect(kitGotoOptions({}, 3)).toEqual({});
    expect(kitGotoOptions({ noScroll: true }, 3)).toEqual({ reset: false });
    expect(kitGotoOptions({ replaceState: false }, 3)).toEqual({
      replace: false,
    });
  });

  it("historyIndex is SvelteKit's entry index, else null", () => {
    expect(sveltekitRouter.historyIndex()).toBeNull();
    history.replaceState({ "sveltekit:history": 4 }, "");
    expect(sveltekitRouter.historyIndex()).toBe(4);
  });

  it("historyIndex reads kit 3's sveltekit:metadata", () => {
    history.replaceState({ "sveltekit:metadata": { historyIndex: 7 } }, "");
    expect(sveltekitRouter.historyIndex()).toBe(7);
    history.replaceState({ "sveltekit:metadata": {} }, "");
    expect(sveltekitRouter.historyIndex()).toBeNull();
  });

  it.each<[string, unknown, boolean]>([
    [
      "a kit 3 shallow entry (pageUrl)",
      { "sveltekit:metadata": { historyIndex: 2, pageUrl: "http://x/a" } },
      true,
    ],
    [
      "a kit 3 page entry (no pageUrl)",
      { "sveltekit:metadata": { historyIndex: 2 } },
      false,
    ],
  ])("hasShallowEntry with %s", (_name, state, owns) => {
    history.replaceState(state, "");
    expect(sveltekitRouter.hasShallowEntry()).toBe(owns);
  });

  it("does not count a kit 3 shallow entry that holds no state", () => {
    const before = mockPage.state;
    mockPage.state = {};
    try {
      history.replaceState(
        { "sveltekit:metadata": { historyIndex: 2, pageUrl: "http://x/a" } },
        "",
      );
      expect(sveltekitRouter.hasShallowEntry()).toBe(false);
    } finally {
      mockPage.state = before;
    }
  });

  // What used to live in BottomSheet: the sheet may go Back only over an
  // entry SvelteKit's pushState left on top.
  it.each<[string, unknown, boolean]>([
    [
      "its own pushed entry",
      { "sveltekit:states": { createSheet: true } },
      true,
    ],
    ["a null state", null, false],
    ["a page entry without shallow states", { "sveltekit:history": 3 }, false],
    ["empty shallow states", { "sveltekit:states": {} }, false],
  ])("hasShallowEntry with %s", (_name, state, owns) => {
    history.replaceState(state, "");
    expect(sveltekitRouter.hasShallowEntry()).toBe(owns);
  });
});
