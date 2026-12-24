/** Tabs from `items`: the accessors, tabs that are off, the parts and their ids, the panels, and the old form beside it. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/svelte";
import Harness from "./TabsItemsHarness.test.svelte";
import Tabs from "./Tabs.svelte";

afterEach(() => cleanup());

const first = () => screen.getByRole("tablist", { name: "First" });
const second = () => screen.getByRole("tablist", { name: "Second" });
const tab = (name: string | RegExp) => within(first()).getByRole("tab", { name });
const picked = () => within(first()).getByRole("tab", { selected: true }).textContent;
const controlled = (el: Element) => document.getElementById(el.getAttribute("aria-controls") ?? "");

const withBoard = (off: boolean | string) => [
  { key: "details" as const, title: "Details" },
  { key: "board" as const, title: "Board", off },
  { key: "files" as const, title: "Files" },
];

describe("items", () => {
  it("draws label, icon and count, and says what the count means", () => {
    render(Harness);
    expect(tab("Files 4 open")).toBeTruthy();
    expect(tab("Files 4 open").textContent).toContain("4");
    expect(tab("Board").querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("reads { value, label, disabled } without accessors", async () => {
    render(Tabs, {
      props: {
        "aria-label": "Plain",
        items: [
          { value: "a", label: "A", disabled: true },
          { value: "b", label: "B" },
        ],
      } as never,
    });
    expect((screen.getByRole("tab", { name: "A" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("tab", { selected: true }).textContent).toContain("B");
  });

  it("a controlled refusal keeps the tab and its panel, and calls nothing back", async () => {
    const onValueChange = vi.fn();
    render(Harness, { props: { refuse: true, onValueChange } });
    await fireEvent.click(tab(/Files/));
    expect(picked()).toContain("Details");
    expect(screen.getByText("About Details")).toBeTruthy();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("activation", () => {
  it("automatic: an arrow key activates", async () => {
    const onValueChange = vi.fn();
    render(Harness, { props: { onValueChange } });
    await fireEvent.keyDown(tab("Details"), { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("files");
  });

  it("manual: an arrow key only moves focus, a press activates", async () => {
    const onValueChange = vi.fn();
    render(Harness, { props: { onValueChange, activation: "manual" } });
    await fireEvent.keyDown(tab("Details"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab(/Files/));
    expect(onValueChange).not.toHaveBeenCalled();
    // Enter and Space are a native button's click.
    expect(tab(/Files/).tagName).toBe("BUTTON");
    await fireEvent.click(tab(/Files/));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("files");
  });
});

describe("a tab that is off", () => {
  it("with a reason: takes focus, says why, and never activates", async () => {
    const onValueChange = vi.fn();
    render(Harness, { props: { sections: withBoard("Only the board sees this"), onValueChange } });
    const board = tab("Board");
    expect(board.getAttribute("aria-disabled")).toBe("true");
    expect((board as HTMLButtonElement).disabled).toBe(false);
    expect(within(first()).getByRole("tab", { description: "Only the board sees this" })).toBe(board);
    // At rest a lock says it too: a finger has no hover.
    const locks = first().querySelectorAll('[data-slot="tab-lock"]');
    expect([locks.length, board.contains(locks[0] ?? null)]).toEqual([1, true]);

    await fireEvent.keyDown(tab("Details"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(board);
    await fireEvent.keyDown(board, { key: "Enter" });
    await fireEvent.click(board);
    expect(picked()).toContain("Details");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("shows the reason with focus, a press or the mouse, until the person moves on or presses Esc", async () => {
    render(Harness, { props: { sections: withBoard("Only the board sees this") } });
    const board = tab("Board");
    const row = screen.getByText("Only the board sees this").parentElement!;
    expect(row.hidden).toBe(true);

    await fireEvent.keyDown(tab("Details"), { key: "ArrowRight" });
    expect(row.hidden).toBe(false);
    await fireEvent.keyDown(board, { key: "ArrowRight" });
    expect(row.hidden).toBe(true);

    await fireEvent.click(board);
    expect(document.activeElement).toBe(board);
    expect(row.hidden).toBe(false);
    const outside = vi.fn();
    document.addEventListener("keydown", outside);
    await fireEvent.keyDown(board, { key: "Escape" });
    document.removeEventListener("keydown", outside);
    expect(row.hidden).toBe(true);
    expect(outside).not.toHaveBeenCalled();
  });

  it("without a reason: natively disabled, and the arrow keys pass it", async () => {
    render(Harness, { props: { sections: withBoard(true) } });
    const board = tab("Board") as HTMLButtonElement;
    expect(board.disabled).toBe(true);
    expect(board.hasAttribute("aria-disabled")).toBe(false);
    await fireEvent.keyDown(tab("Details"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab(/Files/));
  });
});

describe("parts", () => {
  it("gives the tablist the attributes and the frame the class", () => {
    render(Harness);
    expect(first().dataset["testid"]).toBe("first");
    expect(first().dataset["slot"]).toBe("tabs-list");
    const frame = first().closest<HTMLElement>('[data-slot="tabs"]')!;
    expect(frame.className.split(/\s+/)).toContain("mt-4");
    expect(second().id).toBe("second");
  });

  it("itemProps: the class is merged, the caller's handler runs first and can stop the pick", async () => {
    const onclick = vi.fn((e: MouseEvent) => e.preventDefault());
    render(Harness, { props: { onclick } });
    const cls = screen.getByTestId("tab-files").className.split(/\s+/);
    expect(cls).toContain("px-5");
    expect(cls).not.toContain("px-2");
    await fireEvent.click(tab(/Files/));
    expect(onclick).toHaveBeenCalledOnce();
    expect(picked()).toContain("Details");
  });

  it("states: active or inactive, off as an attribute that is there or not", () => {
    render(Harness, { props: { sections: withBoard("No") } });
    expect(within(first()).getAllByRole("tab").map((t) => t.dataset["state"])).toEqual(["active", "inactive", "inactive"]);
    expect(tab("Board").dataset["disabled"]).toBe("");
    expect(tab("Details").hasAttribute("data-disabled")).toBe(false);
    expect(first().dataset["orientation"]).toBe("horizontal");
  });
});

describe("panels", () => {
  it("only the active one is in the page, wired both ways, and a Tab stop", async () => {
    render(Harness);
    await fireEvent.click(tab(/Files/));
    const panel = controlled(tab(/Files/))!;
    expect(panel.textContent).toContain("About Files");
    expect(panel.getAttribute("aria-labelledby")).toBe(tab(/Files/).id);
    expect(panel.tabIndex).toBe(0);
    expect(tab("Details").hasAttribute("aria-controls")).toBe(false);
    expect(screen.queryByText("About Details")).toBeNull();
  });

  it("keepMounted keeps the others, hidden, and every tab names its own", () => {
    render(Harness, { props: { keepMounted: true } });
    const panels = within(first()).getAllByRole("tab").map((t) => controlled(t)!);
    expect(panels.map((p) => p.hidden)).toEqual([false, true, true]);
  });

  it("the caller's ids win, and both relations follow them", async () => {
    render(Harness, { props: { customId: true } });
    await fireEvent.click(tab(/Files/));
    expect(tab(/Files/).id).toBe("my-tab");
    expect(tab(/Files/).getAttribute("aria-controls")).toBe("my-panel");
    expect(document.getElementById("my-panel")!.getAttribute("aria-labelledby")).toBe("my-tab");
  });

  it("a TabPanel elsewhere is named by its tab while it is in the page", async () => {
    const { rerender } = render(Harness);
    const active = () => within(second()).getByRole("tab", { selected: true });
    await vi.waitFor(() => expect(controlled(active())).toBe(screen.getByTestId("elsewhere")));
    expect(screen.getByTestId("elsewhere").getAttribute("aria-labelledby")).toBe(active().id);
    await fireEvent.click(within(second()).getByRole("tab", { name: "Files" }));
    await vi.waitFor(() => expect(controlled(active())).toBe(screen.getByTestId("elsewhere")));
    expect(active().textContent).toContain("Files");
    await rerender({ elsewhere: false });
    await vi.waitFor(() => expect(active().hasAttribute("aria-controls")).toBe(false));
  });

  it("two strips with equal keys share no id", () => {
    render(Harness);
    const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
    expect(ids.length).toBeGreaterThan(6);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("the deprecated form", () => {
  it("keeps its ids when the strip has an id of its own", () => {
    render(Tabs, {
      props: { id: "mine", tabs: [{ id: "a", label: "A" }], value: "a", "aria-label": "Old" } as never,
    });
    expect(screen.getByRole("tablist").id).toBe("mine");
    expect(screen.getByRole("tab").id).toBe("tab-a");
    expect(screen.getByRole("tab").getAttribute("aria-controls")).toBe("tab-panel-a");
  });

  it.each(["underline", "pill"] as const)("%s: the ids, roles and relations it always had", (variant) => {
    render(Tabs, {
      props: {
        tabs: [
          { id: "a", label: "A", "data-testid": "tab-a" },
          { id: "b", label: "B", count: 2 },
        ],
        active: "b",
        ariaLabel: "Old",
        variant,
        "data-testid": "old",
      } as never,
    });
    const list = screen.getByTestId("old");
    expect([list.getAttribute("role"), list.getAttribute("aria-label"), list.id]).toEqual(["tablist", "Old", ""]);
    const seen = screen.getAllByRole("tab").map((t) =>
      ["id", "type", "aria-selected", "aria-controls", "tabindex", "data-tab-id", "data-active", "data-testid"].map((a) =>
        t.getAttribute(a),
      ),
    );
    expect(seen).toEqual([
      ["tab-a", "button", "false", null, "-1", "a", "false", "tab-a"],
      ["tab-b", "button", "true", "tab-panel-b", "0", "b", "true", null],
    ]);
    expect(screen.queryByRole("tabpanel")).toBeNull();
  });
});
