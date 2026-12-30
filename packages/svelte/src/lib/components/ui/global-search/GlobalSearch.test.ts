import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAnnouncer } from "../../../a11y/announce.js";
import { deFallback } from "../../../locales/de/index.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import Host from "./GlobalSearch.test.svelte";
import type { GlobalSearchGroup } from "./index.js";

const GROUPS: GlobalSearchGroup[] = [
  {
    id: "customers",
    heading: "Customers",
    items: [
      { id: "1", href: "#c1", title: "Berger Heating" },
      { id: "2", href: "#c2", title: "Bergmann & Sons" },
    ],
  },
  // The same id in another group is another thing.
  { id: "jobs", heading: "Jobs", items: [{ id: "1", href: "#j1", title: "Boiler service" }] },
  { id: "invoices", heading: "Invoices", items: [] },
];
const RECENT = [{ id: "9", href: "#c9", title: "North Dairy" }];

const field = () => screen.getByRole("combobox") as HTMLInputElement;
const options = () => screen.queryAllByRole("option");
const chosen = () =>
  options().find((o) => o.getAttribute("aria-selected") === "true")?.textContent?.trim();
const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="global-search${name}"]`);
const key = (k: string, more: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...more });
async function type(text: string) {
  await fireEvent.input(field(), { target: { value: text } });
}

/** The sample's links stay on the page. */
const stay = (e: MouseEvent) => {
  if ((e.target as Element).closest("a")) e.preventDefault();
};

beforeEach(() => {
  vi.useFakeTimers();
  document.addEventListener("click", stay);
});
afterEach(() => {
  document.removeEventListener("click", stay);
  cleanup();
  resetAnnouncer();
  setAuroraFallback();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("asking", () => {
  it("asks once, after the pause, with the trimmed text", async () => {
    const onSearch = vi.fn();
    render(Host, { onSearch });
    field().focus();
    for (const text of ["b", "be", "ber", "berg "]) await type(text);
    expect(onSearch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    expect(onSearch.mock.calls).toEqual([["berg"]]);
  });

  it("waits longer with a longer pause, and not at all under the first length", async () => {
    const onSearch = vi.fn();
    render(Host, { onSearch, searchDelay: "long", minLength: 3 });
    await type("be");
    vi.advanceTimersByTime(1000);
    expect(onSearch).not.toHaveBeenCalled();
    await type("ber");
    vi.advanceTimersByTime(399);
    expect(onSearch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onSearch).toHaveBeenCalledOnce();
  });

  it("forgets a question that was cleared before it was asked", async () => {
    const onSearch = vi.fn();
    render(Host, { onSearch });
    await type("berg");
    await fireEvent.click(slot("-clear")!);
    vi.advanceTimersByTime(1000);
    expect(onSearch).not.toHaveBeenCalled();
    expect(field().value).toBe("");
  });
});

describe("the list", () => {
  it("shows groups with hits only, each under its heading", async () => {
    render(Host, { value: "berg", open: true, groups: GROUPS });
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-labelledby"))).toHaveLength(2);
    expect(screen.getByRole("group", { name: "Customers" })).toBeTruthy();
    expect(screen.queryByText("Invoices")).toBeNull();
    expect(options().every((o) => o.tagName === "A" && o.tabIndex === -1)).toBe(true);
  });

  it("goes across the groups and round, and the cursor stays in the field", async () => {
    render(Host, { value: "berg", groups: GROUPS });
    field().focus();
    await tick();
    expect(chosen()).toBe("Berger Heating");
    await key("ArrowDown");
    await key("ArrowDown");
    expect(chosen()).toBe("Boiler service");
    expect(document.getElementById(field().getAttribute("aria-activedescendant")!)?.getAttribute("href")).toBe("#j1");
    await key("ArrowDown");
    expect(chosen()).toBe("Berger Heating");
    await key("ArrowUp");
    expect(chosen()).toBe("Boiler service");
    expect(document.activeElement).toBe(field());
  });

  it("chooses no recent entry by itself", async () => {
    const onFollow = vi.fn();
    render(Host, { recent: RECENT, onFollow });
    field().focus();
    await tick();
    expect(screen.getByRole("group", { name: "Recent" })).toBeTruthy();
    expect(chosen()).toBeUndefined();
    await key("Enter");
    expect(onFollow).not.toHaveBeenCalled();
    await key("ArrowDown");
    await key("Enter");
    expect(onFollow).toHaveBeenCalledWith(RECENT[0]);
  });

  it("takes recent entries of the same id from two groups", async () => {
    render(Host, {
      open: true,
      recent: [GROUPS[0]!.items[0]!, GROUPS[1]!.items[0]!],
    });
    expect(options()).toHaveLength(2);
  });

  it("closes a list the app opened on a press elsewhere", async () => {
    render(Host, { open: true, recent: RECENT });
    await fireEvent.pointerDown(document.querySelector("main")!);
    expect(options()).toHaveLength(0);
  });

  it("offers to forget the recent entries only where the app can", async () => {
    const onRecentClear = vi.fn();
    const { rerender } = render(Host, { recent: RECENT, open: true });
    expect(slot("-forget")).toBeNull();
    await rerender({ onRecentClear });
    await fireEvent.click(slot("-forget")!);
    expect(onRecentClear).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(field());
  });
});

describe("waiting for an answer", () => {
  it("keeps the hits until there is an answer, and Enter does not follow an old one", async () => {
    const onFollow = vi.fn();
    const { rerender } = render(Host, { groups: GROUPS, onFollow, onSearch: () => {} });
    field().focus();
    await type("berg");
    vi.advanceTimersByTime(150);
    await tick();
    await type("bergm");
    expect(options()).toHaveLength(3);
    await key("Enter");
    expect(onFollow).not.toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    await rerender({ loading: true });
    await key("Enter");
    expect(onFollow).not.toHaveBeenCalled();
    await rerender({ loading: false, groups: [{ ...GROUPS[0]!, items: [GROUPS[0]!.items[1]!] }] });
    await key("Enter");
    expect(onFollow).toHaveBeenCalledWith(GROUPS[0]!.items[1]);
  });

  it("lets no hit stand ready while a newer answer takes its time, but keeps a chosen one", async () => {
    render(Host, { value: "berg", groups: GROUPS, pending: true });
    field().focus();
    await tick();
    // Its tint goes only when the answer takes its time; it is no choice before that either.
    expect(chosen()).toBeUndefined();
    expect(options()[0]!.dataset["active"]).toBe("ready");
    vi.advanceTimersByTime(1000);
    await tick();
    expect(options()[0]!.dataset["active"]).toBeUndefined();
    await key("ArrowDown");
    expect(chosen()).toBe("Berger Heating");
  });

  it("waits for the promise, keeps the old words' count to itself, and shows a failure", async () => {
    let settle: { ok: () => void; no: (why: Error) => void } | undefined;
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const onSearch = vi.fn(
      () => new Promise<void>((ok, no) => (settle = { ok, no })),
    );
    render(Host, { onSearch, value: "zebra" });
    field().focus();
    await tick();
    expect(slot("-none")).toBeNull();
    vi.advanceTimersByTime(150);
    await tick();
    expect(onSearch).toHaveBeenCalledWith("zebra"); // written by the app, asked all the same
    expect(slot("-none")).toBeNull();
    settle!.ok();
    await vi.advanceTimersByTimeAsync(0);
    expect(slot("-none")).not.toBeNull();
    await type("zebras");
    vi.advanceTimersByTime(150);
    settle!.no(new Error("down"));
    await vi.advanceTimersByTimeAsync(0);
    expect(slot("-error")?.textContent).toContain("Search failed");
    await fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onSearch).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
    await new Promise((done) => setTimeout(done, 10));
    process.off("unhandledRejection", unhandled);
    expect(unhandled).toHaveBeenCalledOnce();
  });

  it("waits for nothing while it is closed", async () => {
    render(Host, { value: "berg", onSearch: () => {} });
    vi.advanceTimersByTime(1000);
    await tick();
    expect(field().getAttribute("aria-busy")).toBeNull();
    field().focus();
    await type("bergm");
    await key("Escape");
    vi.advanceTimersByTime(1000);
    await tick();
    expect(slot("-busy")).toBeNull();
  });

  it("waits for anything with a then, and shows a request that threw", async () => {
    const onSearch = vi
      .fn()
      .mockReturnValueOnce({ then: () => {} })
      .mockImplementationOnce(() => {
        throw new Error("offline");
      });
    render(Host, { onSearch });
    field().focus();
    await type("berg");
    vi.advanceTimersByTime(150);
    await tick();
    expect(slot("-none")).toBeNull();
    await type("bergm");
    expect(() => vi.advanceTimersByTime(150)).toThrow("offline");
    await tick();
    expect(slot("-error")).not.toBeNull();
  });

  it("does not bring an older search's hits back for other words", async () => {
    render(Host, { groups: GROUPS, onSearch: () => new Promise(() => {}) });
    field().focus();
    await type("zebra");
    vi.advanceTimersByTime(2000);
    await tick();
    expect(options()).toHaveLength(0);
    expect(slot("-loading")).not.toBeNull();
  });

  it("draws empty rows only when the first answer takes a moment", async () => {
    render(Host, { value: "berg", open: true, loading: true });
    await tick();
    expect(slot("-loading")).toBeNull();
    vi.advanceTimersByTime(1000);
    await tick();
    expect(slot("-loading")).not.toBeNull();
  });

  it("says that there is nothing, or that it failed, with a way to try again", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(Host, { value: "zebra", open: true });
    expect(slot("-none")?.textContent).toContain("No results for “zebra”");
    await rerender({ error: "The server is resting.", onRetry });
    expect(slot("-error")?.textContent).toContain("The server is resting.");
    await fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("following a hit", () => {
  it("clicks the link itself, then empties and closes", async () => {
    const onFollow = vi.fn();
    render(Host, { value: "berg", groups: GROUPS, onFollow });
    field().focus();
    await tick();
    const clicked = vi.fn();
    options()[0]!.addEventListener("click", clicked);
    await key("Enter");
    expect(clicked).toHaveBeenCalledOnce();
    expect(onFollow).toHaveBeenCalledWith(GROUPS[0]!.items[0]);
    vi.advanceTimersByTime(0);
    await tick();
    expect(field().value).toBe("");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes the phone's form also under a router that takes the click first", async () => {
    const router = (e: Event) => e.preventDefault();
    document.documentElement.addEventListener("click", router);
    render(Host, { iconOnly: true, groups: GROUPS });
    await fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await type("berg");
    await fireEvent.click(options()[0]!);
    vi.advanceTimersByTime(0);
    await tick();
    document.documentElement.removeEventListener("click", router);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("with a history entry of its own it closes first, then follows the same link", async () => {
    const seen: (string | null)[] = [];
    const reached = (e: Event) => {
      const link = (e.target as Element).closest("a");
      if (link && !e.defaultPrevented) seen.push(link.getAttribute("href"));
    };
    document.documentElement.addEventListener("click", reached);
    const onFollow = vi.fn();
    render(Host, { iconOnly: true, historyEntry: "search", groups: GROUPS, onFollow });
    await fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await type("berg");
    await fireEvent.click(options()[1]!);
    await tick();
    document.documentElement.removeEventListener("click", reached);
    expect(seen).toEqual(["#c2"]);
    expect(slot("-layer")).toBeNull();
    expect(onFollow).toHaveBeenCalledOnce();
  });

  it("keeps the chosen recent entry when the app moves it to the front", async () => {
    const two = [...RECENT, GROUPS[0]!.items[0]!];
    const { rerender } = render(Host, { recent: two });
    field().focus();
    await tick();
    await key("ArrowUp");
    expect(chosen()).toBe("Berger Heating");
    await rerender({ recent: [two[1]!, two[0]!] });
    expect(chosen()).toBe("Berger Heating");
  });

  it("stays as it is when the hit opens in a new tab", async () => {
    render(Host, { value: "berg", groups: GROUPS });
    field().focus();
    await tick();
    const clicked = vi.fn((e: MouseEvent) => e.metaKey);
    options()[0]!.addEventListener("click", clicked);
    await key("Enter", { metaKey: true });
    expect(clicked).toHaveReturnedWith(true);
    expect(field().value).toBe("berg");
    expect(options()).toHaveLength(3);
  });

  it("leaves Enter to a form around it when there is no hit", async () => {
    render(Host, { form: () => {}, name: "q", value: "zebra" });
    field().focus();
    expect(await key("Enter")).toBe(true); // not prevented
    expect(field()?.getAttribute("name")).toBe("q");
  });
});

describe("Escape", () => {
  it("closes the list, empties the text, leaves the field", async () => {
    render(Host, { value: "berg", groups: GROUPS });
    field().focus();
    await tick();
    await key("Escape");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(field().value).toBe("berg");
    await key("Escape");
    expect(field().value).toBe("");
    expect(document.activeElement).toBe(field());
    await key("Escape");
    expect(document.activeElement).not.toBe(field());
  });
});

describe("the shortcut", () => {
  it("puts the cursor into the field and marks its text", async () => {
    render(Host, { value: "berg", groups: GROUPS });
    screen.getByRole("button", { name: "Before" }).focus();
    await key("k", { ctrlKey: true });
    expect(document.activeElement).toBe(field());
    expect(field().selectionEnd).toBe(4);
    expect(options()).toHaveLength(3);
  });

  it("wants its modifiers exactly, and rests without one, in an editor and under a dialog", async () => {
    const { rerender } = render(Host, {});
    const before = screen.getByRole("button", { name: "Before" });
    before.focus();
    await key("k");
    await key("k", { ctrlKey: true, shiftKey: true });
    await key("k", { ctrlKey: true, altKey: true });
    expect(document.activeElement).toBe(before);
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.append(dialog);
    await key("k", { ctrlKey: true });
    expect(document.activeElement).toBe(before);
    dialog.remove();
    await rerender({ shortcut: false });
    await key("k", { ctrlKey: true });
    expect(document.activeElement).toBe(before);
  });
});

describe("the button on a phone", () => {
  it("opens over the screen with the cursor in the field; Cancel leads back", async () => {
    render(Host, { iconOnly: true, recent: RECENT });
    const trigger = screen.getByRole("button", { name: "Search" });
    await fireEvent.click(trigger);
    const layer = screen.getByRole("dialog", { name: "Search" });
    expect(layer.parentElement).toBe(document.body);
    expect(document.activeElement).toBe(field());
    await type("berg");
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    await fireEvent.click(trigger);
    expect(field().value).toBe("");
  });

  it("takes the cursor also when the app opens it", async () => {
    render(Host, { iconOnly: true, open: true });
    await tick();
    expect(document.activeElement).toBe(field());
  });

  it("ends on Back as on Cancel", async () => {
    class Watcher {
      static last: Watcher;
      onclose: ((e: Event) => void) | null = null;
      constructor() {
        Watcher.last = this;
      }
      destroy() {}
    }
    vi.stubGlobal("CloseWatcher", Watcher);
    render(Host, { iconOnly: true });
    const trigger = screen.getByRole("button", { name: "Search" });
    await fireEvent.click(trigger);
    await type("berg");
    Watcher.last.onclose!(new Event("close"));
    await tick();
    await tick();
    vi.unstubAllGlobals();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("keeps Tab inside, and hides the page from a reader", async () => {
    render(Host, { iconOnly: true });
    await fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(document.querySelector("main")?.closest("[aria-hidden]")).not.toBeNull();
    cancel.focus();
    await key("Tab");
    expect(document.activeElement).toBe(field());
    await key("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(cancel);
  });

  it("leaves nothing behind when the app takes it away while it is open", async () => {
    const { unmount } = render(Host, { iconOnly: true });
    await fireEvent.click(screen.getByRole("button", { name: "Search" }));
    unmount();
    expect(document.querySelector('[role="dialog"], [aria-hidden="true"] main')).toBeNull();
  });

  it("does not carry an open list into the other form", async () => {
    const { rerender } = render(Host, { open: true, recent: RECENT });
    await rerender({ iconOnly: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(slot("")?.getAttribute("data-state")).toBe("closed");
  });
});

describe("words", () => {
  it("speaks the app's language, and an instance's own", () => {
    setAuroraFallback(deFallback);
    render(Host, { open: true, value: "zebra", messages: { globalSearchNone: ({ text }) => `Nichts zu ${text}` } });
    expect(field().getAttribute("aria-label")).toBe("Suche");
    expect(slot("-none")?.textContent).toContain("Nichts zu zebra");
  });
});
