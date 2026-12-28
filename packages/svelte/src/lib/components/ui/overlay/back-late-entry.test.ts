/**
 * `historyEntry` over a host that adds the entry after `pushState` returned:
 * the Back controller on the SvelteKit adapter, over a stand-in for SvelteKit
 * 3's client (`pushState` and `replaceState` resolve the route, then write
 * `history.state` and `page.state`; a refused one rejects).
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { flushSync } from "svelte";

const kit = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  /** Set by the page's subscriber: `page.state` changed. */
  changed: () => {},
  /** The entries of the tab; `at` is the one the browser is on. */
  entries: [] as Record<string, unknown>[],
  at: 0,
  refuse: false,
  /** What route resolution waits for. */
  route: Promise.resolve(),
}));

/** The index SvelteKit gives the page's own entry; `at` counts from it. */
const FIRST = 100;

vi.mock("@sveltejs/kit", () => ({ VERSION: "3.5.3" }));
vi.mock("$app/state", async () => {
  const { createSubscriber } = await import("svelte/reactivity");
  const subscribe = createSubscriber((update) => {
    kit.changed = update;
    return () => {
      kit.changed = () => {};
    };
  });
  return {
    page: {
      url: new URL("http://localhost/list"),
      get state() {
        subscribe();
        return kit.state;
      },
    },
  };
});
vi.mock("$app/navigation", () => {
  const write = async (added: 0 | 1, state: Record<string, unknown>) => {
    await kit.route;
    if (kit.refuse) throw new Error("route missing");
    kit.at += added;
    kit.entries.splice(kit.at, added ? Infinity : 1, state);
    show();
  };
  return {
    goto: vi.fn(),
    pushState: (_href: string, state: Record<string, unknown>) => write(1, state),
    replaceState: (_href: string, state: Record<string, unknown>) => write(0, state),
  };
});

import { sveltekitRouter as router } from "../../../sveltekit.js";
import { createOverlayBack } from "./back.svelte.js";
import type { OverlayDismissReason } from "./types.js";

/** Put the entry the browser is on into `history.state` and `page.state`. */
function show(): void {
  const historyIndex = FIRST + kit.at;
  const pageUrl = kit.at > 0 ? "http://localhost/list" : undefined;
  history.replaceState({ "sveltekit:metadata": { historyIndex, pageUrl } }, "");
  kit.state = kit.entries[kit.at]!;
  kit.changed();
}

/** Let pending writes and traversals land, and everything react. */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r));
    flushSync();
  }
}

let back: MockInstance<History["back"]>;
beforeEach(() => {
  kit.entries = [{}];
  kit.at = 0;
  kit.refuse = false;
  kit.route = Promise.resolve();
  show();
  // A Back from the page's own entry leaves the page: `at` is then -1.
  back = vi.spyOn(history, "back").mockImplementation(() => {
    setTimeout(() => {
      kit.at--;
      if (kit.at >= 0) show();
    });
  });
});
afterEach(async () => {
  await settle();
  vi.restoreAllMocks();
});

function surface(historyEntry = "edit") {
  const reasons: OverlayDismissReason[] = [];
  const onRestore = vi.fn();
  const ctl = createOverlayBack({
    router,
    historyEntry,
    onDismiss: ({ reason }) => void reasons.push(reason),
    onRestore,
  });
  /** Dismiss and end the cycle, as a surface does. */
  const close = () => {
    ctl.dismiss("escape");
    ctl.end();
  };
  return { ctl, reasons, onRestore, close };
}

describe("historyEntry: the host adds the entry later", () => {
  it("opened and closed twice, it leaves no entry behind", async () => {
    const { ctl, reasons, onRestore, close } = surface();
    for (let i = 0; i < 2; i++) {
      ctl.start();
      await settle();
      expect(kit.at).toBe(1);
      close();
      await settle();
      expect(kit.at).toBe(0);
      expect(router.state).toEqual({});
    }
    expect(back).toHaveBeenCalledTimes(2);
    expect(reasons).toEqual(["escape", "escape"]);
    expect(onRestore).not.toHaveBeenCalled();
    ctl.destroy();
  });

  it("Back closes it once the entry is there", async () => {
    const { ctl, reasons } = surface();
    ctl.start();
    await settle();
    history.back();
    await settle();
    expect(reasons).toEqual(["back"]);
    expect(kit.at).toBe(0);
    ctl.end();
    ctl.destroy();
  });

  it("closed before the entry is there: it goes Back once it is, never before", async () => {
    let arrive = () => {};
    kit.route = new Promise((r) => (arrive = r));
    const { ctl, onRestore, close } = surface();
    ctl.start();
    await settle();
    close();
    await settle();
    expect(back).not.toHaveBeenCalled();
    arrive();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(kit.at).toBe(0);
    expect(router.state).toEqual({});
    expect(onRestore).not.toHaveBeenCalled();
    ctl.destroy();
  });

  it("closed and unmounted before the entry is there: it is left all the same", async () => {
    const { ctl, onRestore, close } = surface();
    ctl.start();
    close();
    ctl.destroy();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(kit.at).toBe(0);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it("closed and reopened before the entry is there: one entry, and Back closes it", async () => {
    const { ctl, reasons, close } = surface();
    ctl.start();
    close();
    ctl.start();
    await settle();
    expect(kit.at).toBe(1);
    expect(back).not.toHaveBeenCalled();
    history.back();
    await settle();
    expect(reasons).toEqual(["escape", "back"]);
    ctl.end();
    ctl.destroy();
  });

  it("a refused entry leaves the surface open, and closing it never goes Back", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    kit.refuse = true;
    const { ctl, reasons, close } = surface();
    ctl.start();
    await settle();
    expect(ctl.open).toBe(true);
    expect(reasons).toEqual([]);
    close();
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(kit.at).toBe(0);
    // The next opening gets its entry.
    kit.refuse = false;
    ctl.start();
    await settle();
    expect(kit.at).toBe(1);
    close();
    await settle();
    expect(kit.at).toBe(0);
    ctl.destroy();
  });

  it("closed before the entry is refused: nothing goes Back, nothing reopens", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    kit.refuse = true;
    const { ctl, onRestore, close } = surface();
    ctl.start();
    close();
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(kit.at).toBe(0);
    expect(onRestore).not.toHaveBeenCalled();
    ctl.destroy();
  });

  it.each([
    ["once both entries are there", true],
    ["before either is there", false],
  ])("a nested pair opened at once and closed %s leaves both entries", async (_name, wait) => {
    const parent = surface("edit");
    const child = surface("discard");
    parent.ctl.start();
    child.ctl.start();
    if (wait) {
      await settle();
      expect(kit.at).toBe(2);
      // The child's entry carries the parent's key: the parent stays open.
      expect(router.state).toEqual({ edit: true, discard: true });
      expect(parent.reasons).toEqual([]);
    }
    parent.close();
    child.close();
    await settle();
    expect(kit.at).toBe(0);
    expect(back).toHaveBeenCalledTimes(2);
    for (const s of [parent, child]) {
      expect(s.onRestore).not.toHaveBeenCalled();
      s.ctl.destroy();
    }
  });
});
