/**
 * SelectionBar (core): select first, commit once. The count is announced, the
 * commit is gated at zero and busy while submitting, Escape exits (but not
 * from inside a dialog, a field or a combobox), and "select all" carries a
 * mixed state. Round 2: labelled group (not a toolbar), the gate line is
 * reserved inline, the ✕ is off while submitting. Round 3: English core
 * defaults with a context pack, and Escape on a row checkbox exits.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { SelectionBar } from "./index.js";
import Harness from "./SelectionBar.test.svelte";
import DockHarness from "./SelectionBarDock.test.svelte";
import { selectionBarMessagesDe } from "../../../locales/de/selection-bar.js";

afterEach(() => cleanup());

const base = () => ({
  count: 2,
  commitLabel: "2 als erstattet markieren",
  oncommit: vi.fn(),
  onexit: vi.fn(),
});

const commit = () =>
  document.querySelector('[data-slot="selection-commit"]') as HTMLButtonElement;

describe("SelectionBar", () => {
  it("announces the count through a polite status region", () => {
    render(SelectionBar, { props: base() });
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent?.trim()).toBe("2 selected");
  });

  it("commits once on click", async () => {
    const props = base();
    render(SelectionBar, { props });
    await fireEvent.click(
      screen.getByRole("button", { name: "2 als erstattet markieren" }),
    );
    expect(props.oncommit).toHaveBeenCalledTimes(1);
  });

  it("refuses the commit while submitting and marks it aria-busy (focus stays)", async () => {
    const props = { ...base(), submitting: true };
    render(SelectionBar, { props });
    expect(commit().getAttribute("aria-disabled")).toBe("true");
    expect(commit().getAttribute("aria-busy")).toBe("true");
    await fireEvent.click(commit());
    expect(props.oncommit).not.toHaveBeenCalled();
  });

  it("gates the commit at zero and says why, linked by aria-describedby", async () => {
    const gate = createRawSnippet(() => ({
      render: () => "<span>Erst Belege auswählen</span>",
    }));
    const props = { ...base(), count: 0, gate };
    render(SelectionBar, { props });
    // Not `disabled`: the keyboard reaches the button and hears the reason.
    expect(commit().disabled).toBe(false);
    expect(commit().getAttribute("aria-disabled")).toBe("true");
    await fireEvent.click(commit());
    expect(props.oncommit).not.toHaveBeenCalled();
    const id = commit().getAttribute("aria-describedby");
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)?.textContent).toContain(
      "Erst Belege auswählen",
    );
  });

  it("exits on the ✕ and on Escape, but not on Escape inside a dialog", async () => {
    const props = base();
    render(SelectionBar, { props });
    await fireEvent.click(
      screen.getByRole("button", { name: "Exit selection" }),
    );
    expect(props.onexit).toHaveBeenCalledTimes(1);

    await fireEvent.keyDown(window, { key: "Escape" });
    expect(props.onexit).toHaveBeenCalledTimes(2);

    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const inner = document.createElement("button");
    dialog.appendChild(inner);
    document.body.appendChild(dialog);
    await fireEvent.keyDown(inner, { key: "Escape" });
    expect(props.onexit).toHaveBeenCalledTimes(2);
    dialog.remove();
  });

  it("an inline bar that is removed gives focus back to where it came from", async () => {
    const row = document.createElement("button");
    document.body.prepend(row);
    const { unmount } = render(SelectionBar, { props: { ...base(), placement: "inline" as const } });
    row.focus();
    document.querySelector<HTMLElement>('[data-slot="selection-exit"]')!.focus();
    unmount();
    await tick();
    await tick();
    expect(document.activeElement).toBe(row);
    row.remove();
  });

  it("escape={false} leaves Escape to the page", async () => {
    const props = { ...base(), escape: false };
    render(SelectionBar, { props });
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(props.onexit).not.toHaveBeenCalled();
  });

  it("select all shows the mixed state and reports the resolved value", async () => {
    const onchange = vi.fn();
    render(SelectionBar, {
      props: {
        ...base(),
        selectAll: {
          checked: false,
          indeterminate: true,
          label: "Alle auswählen",
          onchange,
        },
      },
    });
    const all = screen.getByRole("checkbox") as HTMLInputElement;
    expect(all.indeterminate).toBe(true);
    await fireEvent.click(all);
    expect(onchange).toHaveBeenCalledWith(true);
  });

  it("select all is off while submitting", () => {
    const selectAll = {
      checked: false,
      indeterminate: true,
      label: "Alle",
      onchange: vi.fn(),
    };
    render(SelectionBar, { props: { ...base(), submitting: true, selectAll } });
    const all = screen.getByRole("checkbox") as HTMLInputElement;
    expect(all.disabled).toBe(true);
  });

  it("inline placement: a narrow bar gives the commit a full-width row", () => {
    render(SelectionBar, { props: { ...base(), placement: "inline" } });
    expect(commit().className).toContain("@max-[34rem]/sel:w-full");
    expect(commit().className).toContain("min-h-11");
    expect(
      document.querySelector('[data-slot="selection-bar"]')!.className,
    ).not.toContain("sticky");
  });

  it("dock placement: a narrow bar gives the commit a full-width row", () => {
    render(SelectionBar, { props: { ...base(), placement: "dock" } });
    expect(commit().className).toContain("@max-[34rem]/sel:w-full");
    expect(commit().className).toContain("min-h-11");
    const dock = document.querySelector<HTMLElement>('[data-slot="selection-dock"]')!;
    expect(dock, "the dock wraps the bar").toBeTruthy();
    expect(dock.contains(document.querySelector('[data-slot="selection-bar"]'))).toBe(true);
  });

  it("answers to its own width: the root is the container, the row in it holds the padding", () => {
    for (const placement of ["inline", "dock"] as const) {
      render(SelectionBar, { props: { ...base(), placement } });
      const root = document.querySelector<HTMLElement>('[data-slot="selection-bar"]')!;
      const row = document.querySelector<HTMLElement>('[data-slot="selection-bar-row"]')!;
      expect(root.className).toContain("@container/sel");
      // Padding on the root would take its width off the one that is asked.
      expect(root.className).not.toMatch(/(^|\s)(p|px|ps|pe)-/);
      expect(row.parentElement).toBe(root);
      expect(row.contains(commit())).toBe(true);
      // No part inside asks the window.
      expect(root.outerHTML).not.toMatch(/[\s"](max-)?(sm|md|lg):/);
      cleanup();
    }
  });

  it("the exit and select-all read the small control height, whatever the width", () => {
    const selectAll = { checked: false, indeterminate: true, label: "Alle", onchange: vi.fn() };
    render(SelectionBar, { props: { ...base(), selectAll } });
    const exit = document.querySelector<HTMLElement>('[data-slot="selection-exit"]')!;
    expect(exit.className).toContain("size-control-sm");
    expect(exit.className).not.toMatch(/size-(8|11)/);
    expect(screen.getByRole("checkbox").closest(".min-h-control-sm")).toBeTruthy();
  });

  it("the dock is pinned chrome: fixed, opaque, no blur, the fade above", () => {
    render(SelectionBar, { props: { ...base(), placement: "dock" } });
    const dock = document.querySelector<HTMLElement>('[data-slot="selection-dock"]')!;
    expect(dock.className).toContain("chrome-pinned");
    expect(dock.className).toContain("pinned-fade-above");
    const src = readFileSync(resolve(__dirname, "SelectionBar.svelte"), "utf8");
    const css = src.slice(src.indexOf("<style>"));
    expect(css).toMatch(/\.selection-dock \{[^}]*position: fixed/);
    expect(css, "no glass anywhere").not.toMatch(/backdrop-filter|blur\(/);
    expect(css, "the bar's own fill is opaque").toMatch(
      /background: var\(--selection-bar-bg, var\(--au-surface-raised\)\)/,
    );
  });

  it("the dock reserves its height in the flow, unless reserve is false", () => {
    render(SelectionBar, { props: { ...base(), placement: "dock" } });
    const r = document.querySelector<HTMLElement>('[data-slot="selection-dock-reserve"]')!;
    expect(r.getAttribute("aria-hidden")).toBe("true");
    expect(r.style.height).toBe("0px"); // happy-dom measures no height
    cleanup();
    render(SelectionBar, { props: { ...base(), placement: "dock", reserve: false } });
    expect(
      document.querySelector<HTMLElement>('[data-slot="selection-dock-reserve"]')!.style.height,
    ).toBe("0px");
  });

  it("closing the dock keeps the last count, makes it inert and drops data-open", async () => {
    const { rerender } = render(SelectionBar, {
      props: { ...base(), placement: "dock", count: 3, open: true },
    });
    const dock = () => document.querySelector<HTMLElement>('[data-slot="selection-dock"]')!;
    expect(dock().hasAttribute("data-open")).toBe(true);
    await rerender({ ...base(), placement: "dock", count: 0, open: false });
    expect(dock().hasAttribute("data-open")).toBe(false);
    expect(dock().inert).toBe(true);
    expect(screen.getByText("3 selected", { ignore: "x" })).toBeTruthy();
    expect(
      commit().hasAttribute("aria-disabled"),
      "a kept count keeps the commit as it was",
    ).toBe(false);
  });

  it("publishes its height on the document root while mounted", () => {
    render(SelectionBar, { props: { ...base(), placement: "dock" } });
    expect(document.documentElement.style.getPropertyValue("--au-selection-bar-dock-h")).toBe("0px");
    cleanup();
    expect(document.documentElement.style.getPropertyValue("--au-selection-bar-dock-h")).toBe("");
  });

  it("the ✕ reports onOpenChange(false) beside onexit", async () => {
    const onOpenChange = vi.fn();
    const props = { ...base(), placement: "dock" as const, onOpenChange };
    render(SelectionBar, { props });
    await fireEvent.click(document.querySelector('[data-slot="selection-exit"]')!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(props.onexit).toHaveBeenCalledOnce();
  });

  it("Escape does nothing while the dock is closed", async () => {
    const props = { ...base(), placement: "dock" as const, open: false };
    render(SelectionBar, { props });
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(props.onexit).not.toHaveBeenCalled();
  });

  it("the dock moves only its opacity under reduced motion", () => {
    const src = readFileSync(resolve(__dirname, "SelectionBar.svelte"), "utf8");
    const block = src.slice(src.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(block).toMatch(/\.selection-dock:not\(\[data-open\]\)\s*\{\s*translate:\s*none/);
  });

  it("the entrance has a reduced-motion path", () => {
    const src = readFileSync(resolve(__dirname, "SelectionBar.svelte"), "utf8");
    const block = src.slice(src.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(block).toMatch(/\.selection-bar\s*\{\s*transition:\s*none/);
  });

  it("is a labelled group, not a toolbar, with a localisable name", () => {
    render(SelectionBar, { props: { ...base(), label: "Selection" } });
    expect(screen.queryByRole("toolbar")).toBeNull();
    const group = screen.getByRole("group", { name: "Selection" });
    expect(group.dataset.slot).toBe("selection-bar");
  });

  it("core defaults are English: group, count and exit", () => {
    render(SelectionBar, { props: base() });
    expect(screen.getByRole("group", { name: "Selection" })).toBeTruthy();
    expect(screen.getByRole("status").textContent?.trim()).toBe("2 selected");
    expect(screen.getByRole("button", { name: "Exit selection" })).toBeTruthy();
  });

  it("a product pack from context wins over the core, a prop wins over the pack", () => {
    render(Harness, {
      props: { pack: selectionBarMessagesDe, exitLabel: "Fertig" },
    });
    expect(screen.getByRole("group", { name: "Auswahl" })).toBeTruthy();
    expect(screen.getByRole("status").textContent?.trim()).toBe("3 ausgewählt");
    expect(screen.getByRole("button", { name: "Fertig" })).toBeTruthy();
  });

  it("Escape on a row checkbox OUTSIDE the bar exits (the keyboard flow of selection mode)", async () => {
    const props = base();
    render(SelectionBar, { props });
    for (const type of ["checkbox", "radio"]) {
      const row = document.createElement("label");
      const box = Object.assign(document.createElement("input"), { type });
      row.appendChild(box);
      document.body.appendChild(row);
      await fireEvent.keyDown(box, { key: "Escape" });
      row.remove();
    }
    expect(props.onexit).toHaveBeenCalledTimes(2);
  });

  it("Escape in a text input without a type still belongs to the input", async () => {
    const props = base();
    render(SelectionBar, { props });
    const input = document.createElement("input");
    document.body.appendChild(input);
    await fireEvent.keyDown(input, { key: "Escape" });
    expect(props.onexit).not.toHaveBeenCalled();
    input.remove();
  });

  it.each([
    ["a search input", () => Object.assign(document.createElement("input"), { type: "search" })],
    ["a textarea", () => document.createElement("textarea")],
    ["a select", () => document.createElement("select")],
    [
      "a contenteditable",
      () => {
        const d = document.createElement("div");
        d.setAttribute("contenteditable", "true");
        return d;
      },
    ],
    [
      "a combobox",
      () => {
        const d = document.createElement("div");
        d.setAttribute("role", "combobox");
        d.tabIndex = 0;
        return d;
      },
    ],
  ])("Escape inside %s keeps the selection", async (_name, make) => {
    const props = base();
    render(SelectionBar, { props });
    const el = make();
    document.body.appendChild(el);
    await fireEvent.keyDown(el, { key: "Escape" });
    expect(props.onexit).not.toHaveBeenCalled();
    el.remove();
  });

  it("Escape on the bar's own select-all checkbox still exits", async () => {
    const props = {
      ...base(),
      selectAll: { checked: false, indeterminate: true, label: "Alle", onchange: vi.fn() },
    };
    render(SelectionBar, { props });
    await fireEvent.keyDown(screen.getByRole("checkbox"), { key: "Escape" });
    expect(props.onexit).toHaveBeenCalledTimes(1);
  });

  it("Escape inside another SelectionBar belongs to that bar only", async () => {
    const a = base();
    const b = base();
    render(SelectionBar, { props: { ...a, label: "A" } });
    render(SelectionBar, { props: { ...b, label: "B" } });
    const exitB = screen
      .getByRole("group", { name: "B" })
      .querySelector('[data-slot="selection-exit"]')!;
    await fireEvent.keyDown(exitB, { key: "Escape" });
    expect(b.onexit).toHaveBeenCalledTimes(1);
    expect(a.onexit).not.toHaveBeenCalled();
  });

  it("while submitting, the ✕ is disabled too (matching the Escape guard)", async () => {
    const props = { ...base(), submitting: true };
    render(SelectionBar, { props });
    const exit = screen.getByRole("button", { name: "Exit selection" }) as HTMLButtonElement;
    expect(exit.disabled).toBe(true);
    await fireEvent.click(exit);
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(props.onexit).not.toHaveBeenCalled();
    expect(screen.getByRole("group").getAttribute("aria-busy")).toBe("true");
  });

  it.each(["inline", "dock"] as const)(
    "%s: the gate takes the count's place and keeps its box from 1 up (stable size)",
    async (placement) => {
      const gate = createRawSnippet(() => ({
        render: () => "<span>Erst Belege auswählen</span>",
      }));
      const { rerender } = render(SelectionBar, {
        props: { ...base(), count: 0, gate, placement },
      });
      const g = () =>
        document.querySelector('[data-slot="selection-gate"]') as HTMLElement;
      const c = () =>
        document.querySelector('[data-slot="selection-count"]') as HTMLElement;
      // Same grid cell: both stacked in the status cell.
      expect(g().parentElement).toBe(c().parentElement);
      expect(g().className).toContain("col-start-1");
      expect(c().className).toContain("col-start-1");
      // 0: gate visible, count only heard (opacity, still a live status).
      expect(g().className).not.toContain("invisible");
      expect(c().className).toContain("opacity-0");
      expect(c().className).not.toContain("invisible");
      expect(c().getAttribute("role")).toBe("status");

      await rerender({ ...base(), count: 1, gate, placement });
      expect(g()).not.toBeNull();
      expect(g().className).toContain("invisible");
      expect(g().getAttribute("aria-hidden")).toBe("true");
      expect(c().className).not.toContain("opacity-0");
      expect(commit().hasAttribute("aria-describedby")).toBe(false);
    },
  );
});

describe("SelectionBar dock: open, height, focus", () => {
  const exit = () =>
    document.querySelector<HTMLButtonElement>('[data-slot="selection-exit"]')!;
  const dock = () =>
    document.querySelector<HTMLElement>('[data-slot="selection-dock"]')!;

  it("the ✕ writes bind:open = false before it reports", async () => {
    const onopen = vi.fn();
    render(DockHarness, { props: { onopen } });
    expect(onopen).toHaveBeenLastCalledWith(0, true);
    await fireEvent.click(exit());
    expect(onopen).toHaveBeenLastCalledWith(0, false);
    expect(dock().hasAttribute("data-open")).toBe(false);
  });

  it("Escape writes bind:open = false", async () => {
    const onopen = vi.fn();
    render(DockHarness, { props: { onopen } });
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(onopen).toHaveBeenLastCalledWith(0, false);
  });

  it("two docks: the root carries the tallest shown, removed with the last", async () => {
    const heights = [48, 64];
    const spy = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.dataset.slot !== "selection-dock") return 0;
        const all = [...document.querySelectorAll('[data-slot="selection-dock"]')];
        return heights[all.indexOf(this)] ?? 0;
      });
    const prop = () =>
      document.documentElement.style.getPropertyValue("--au-selection-bar-dock-h");
    try {
      render(DockHarness, { props: { docks: 2 } });
      // bind:offsetHeight reads on its first measurement.
      await new Promise((r) => setTimeout(r, 20));
      expect(prop()).toBe("64px");
      // The taller one leaves: the other's height stays published.
      const exits = document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="selection-exit"]',
      );
      await fireEvent.click(exits[1]);
      expect(prop()).toBe("48px");
      await fireEvent.click(exits[0]);
      expect(prop()).toBe("0px");
      cleanup();
      expect(prop()).toBe("");
    } finally {
      spy.mockRestore();
    }
  });

  it("focus inside a closing dock goes back to where it came from", async () => {
    render(DockHarness);
    const after = screen.getByTestId("after");
    after.focus();
    exit().focus();
    await fireEvent.click(exit());
    expect(document.activeElement).toBe(after);
  });

  it("without a way back, focus goes to the last control before the dock", async () => {
    render(DockHarness);
    const after = screen.getByTestId("after");
    after.focus();
    exit().focus();
    after.remove();
    await fireEvent.click(exit());
    expect(document.activeElement).toBe(screen.getByTestId("before"));
  });
});
