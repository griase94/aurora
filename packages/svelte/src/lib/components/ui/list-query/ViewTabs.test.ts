/**
 * ViewTabs: saved views as link tabs, the „geändert“ state, and
 * saving a new one.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import { tick } from "svelte";
import ViewTabs from "./ViewTabs.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const views = [
  { id: "zu-pruefen", label: "Zu prüfen", params: "status=offen" },
  { id: "abgelehnt", label: "Abgelehnt", params: "status=abgelehnt" },
];
const hrefFor = (id: string) => (id ? `?ansicht=${id}` : "?");

describe("ViewTabs — B, tabs", () => {
  it("lights a named home only on its own scope, and keeps the strip reachable", () => {
    const { container } = render(ViewTabs, {
      props: { views, hrefFor, onSelect: () => {}, placement: "B" as const, homeLabel: "Zu prüfen", homeActive: false },
    });
    const tabs = [...container.querySelectorAll<HTMLElement>('[role="tab"]')];
    // Under „Abgelehnt“ the home „Zu prüfen“ (Offen) is not the question shown.
    expect(tabs.filter((t) => t.getAttribute("aria-selected") === "true")).toHaveLength(0);
    // One Tab stop all the same: the first tab.
    expect(tabs.map((t) => t.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  });

  it("lights the home tab when it is the question shown", () => {
    const { container } = render(ViewTabs, {
      props: { views, hrefFor, onSelect: () => {}, placement: "B" as const, homeLabel: "Zu prüfen", homeActive: true },
    });
    const selected = container.querySelector('[role="tab"][aria-selected="true"]');
    expect(selected?.textContent?.trim()).toBe("Zu prüfen");
  });

  it("renders „Alle“ and every view as a link with its own URL", () => {
    const { container } = render(ViewTabs, { props: { views, hrefFor, onSelect: () => {}, placement: "B" as const } });
    const links = [...container.querySelectorAll<HTMLAnchorElement>("a[data-tab-id]")];
    expect(links.map((a) => a.textContent?.trim())).toEqual(["Alle", "Zu prüfen", "Abgelehnt"]);
    expect(links[1]!.getAttribute("href")).toBe("?ansicht=zu-pruefen");
  });

  it("hands a plain click to onSelect instead of navigating", async () => {
    const onSelect = vi.fn();
    const { container } = render(ViewTabs, { props: { views, hrefFor, onSelect, placement: "B" as const } });
    const link = container.querySelector<HTMLAnchorElement>('a[data-tab-id="abgelehnt"]')!;
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledWith("abgelehnt");
  });

  it("leaves a modified click to the browser (new tab)", () => {
    const onSelect = vi.fn();
    const { container } = render(ViewTabs, { props: { views, hrefFor, onSelect, placement: "B" as const } });
    const link = container.querySelector<HTMLAnchorElement>('a[data-tab-id="abgelehnt"]')!;
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, metaKey: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("names a changed view „geändert“ and offers to discard", async () => {
    const onDiscard = vi.fn();
    render(ViewTabs, {
      props: { views, hrefFor, onSelect: () => {}, active: "zu-pruefen", dirty: true, onDiscard, onSave: () => {}, placement: "B" as const },
    });
    expect(screen.getByTestId("list-query-view-dirty").textContent).toContain("„Zu prüfen“ geändert");
    await fireEvent.click(screen.getByTestId("list-query-view-discard"));
    expect(onDiscard).toHaveBeenCalledOnce();
  });

  it("„Alle“ with filters offers „Als neue Ansicht“ and is never „geändert“", () => {
    render(ViewTabs, {
      props: { views, hrefFor, onSelect: () => {}, saveable: true, onSave: () => {}, onDiscard: () => {}, placement: "B" as const },
    });
    expect(screen.queryByTestId("list-query-view-dirty")).toBeNull();
    expect(screen.queryByTestId("list-query-view-discard")).toBeNull();
    expect(screen.getByTestId("list-query-view-add").textContent).toContain("Als neue Ansicht");
  });

  it("closes menu A's popover once a view is picked", async () => {
    const onSelect = vi.fn();
    render(ViewTabs, { props: { views, hrefFor, onSelect, placement: "A" as const } });
    await fireEvent.click(screen.getByTestId("list-query-view-menu"));
    const link = await screen.findByTestId("list-query-view-zu-pruefen");
    await fireEvent.click(link);
    expect(onSelect).toHaveBeenCalledWith("zu-pruefen");
    await vi.waitFor(() => expect(screen.queryByTestId("list-query-view-zu-pruefen")).toBeNull());
  });

  it("leaves the hairline to the bar, and keeps its height in every density", () => {
    const { container } = render(ViewTabs, { props: { views, hrefFor, onSelect: () => {}, placement: "B" as const } });
    const frame = container.querySelector('[role="tablist"]')!.closest('[data-slot="tabs"]')!;
    const words = frame.className.split(/\s+/);
    expect(words).not.toContain("border-b");
    expect(words).toEqual(expect.arrayContaining(["[--au-control-h-md:2.5rem]", "pointer-coarse:[--au-control-h-md:2.75rem]"]));
  });
});

describe("ViewTabs — B, overflow", () => {
  const custom = [{ id: "sommerfest", label: "Großveranstaltung Stadtteilfest", params: "betragMin=1000", scope: "personal" as const }];

  it("names the bin for the view it deletes, and asks once before it does", async () => {
    const onDelete = vi.fn();
    render(ViewTabs, { props: { views, custom, active: "sommerfest", hrefFor, onSelect: () => {}, onDelete, onSave: () => {}, placement: "B" as const } });
    const bin = screen.getByTestId("list-query-view-delete");
    expect(bin.getAttribute("aria-label")).toBe("Ansicht „Großveranstaltung Stadtteilfest“ löschen");
    await fireEvent.click(bin);
    expect(onDelete).not.toHaveBeenCalled();
    // The confirm step spells itself out and its words name it.
    expect(bin.getAttribute("aria-label")).toBeNull();
    expect(bin.textContent).toContain("wirklich löschen?");
    await fireEvent.click(bin);
    expect(onDelete).toHaveBeenCalledWith("sommerfest");
  });

  it("hands focus to the active tab when the bin or „Verwerfen“ goes with its view", async () => {
    const props = { views, custom, active: "sommerfest" as string | null, hrefFor, onSelect: () => {}, onDelete: () => {}, onDiscard: () => {}, dirty: false, placement: "B" as const };
    const { container, rerender } = render(ViewTabs, { props });
    const activeTab = () => container.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    screen.getByTestId("list-query-view-delete").focus();
    await rerender({ custom: [], active: "abgelehnt" });
    await tick();
    expect(document.activeElement).toBe(activeTab());
    expect(activeTab()?.textContent).toContain("Abgelehnt");

    await rerender({ dirty: true });
    screen.getByTestId("list-query-view-discard").focus();
    await rerender({ dirty: false });
    await tick();
    expect(document.activeElement).toBe(activeTab());
  });

  it.each(["wide", "narrow"])("hands focus to the new view's tab when the %s form saves and its button goes", async (form) => {
    const props = { views, custom, active: "sommerfest", hrefFor, onSelect: () => {}, dirty: true, placement: "B" as const };
    let saved: (view: (typeof custom)[number]) => void = () => {};
    const { container, rerender } = render(ViewTabs, {
      props: { ...props, onSave: (view: (typeof custom)[number]) => saved(view) },
    });
    saved = (view) => void rerender({ custom: [...custom, view], active: view.id, dirty: false });
    const press = async (id: string) => {
      const button = await screen.findByTestId(id);
      button.focus();
      await fireEvent.click(button);
    };
    if (form === "wide") await press("list-query-view-add");
    else {
      await press("list-query-view-dirty-menu");
      await press("list-query-view-add-menu");
    }
    const name = await screen.findByTestId<HTMLInputElement>("list-query-view-name");
    // The narrow menu's pressed entry goes: focus moves to the name field.
    if (form === "narrow") await vi.waitFor(() => expect(document.activeElement).toBe(name));
    else {
      await vi.waitFor(() => expect(name.closest('[role="dialog"]')!.contains(document.activeElement)).toBe(true));
      name.focus();
    }
    await fireEvent.input(name, { target: { value: "Herbstfest" } });
    await fireEvent.submit(name.closest("form")!);
    const tab = () => container.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    await vi.waitFor(() => expect(document.activeElement).toBe(tab()));
    expect(tab()?.textContent).toContain("Herbstfest");
  });

  it("keeps „+ Ansicht“ and the bin outside the scrolling tablist", () => {
    const { container } = render(ViewTabs, {
      props: { views, custom, active: "sommerfest", hrefFor, onSelect: () => {}, onDelete: () => {}, onSave: () => {}, placement: "B" as const },
    });
    const list = container.querySelector('[role="tablist"]')!;
    expect(list.contains(screen.getByTestId("list-query-view-add"))).toBe(false);
    expect(list.contains(screen.getByTestId("list-query-view-delete"))).toBe(false);
  });

  it("gives every tab label its own box, so a long name can end in an ellipsis", () => {
    const { container } = render(ViewTabs, { props: { views, custom, hrefFor, onSelect: () => {}, placement: "B" as const } });
    const label = container.querySelector('[data-tab-id="sommerfest"] > span')!;
    expect(label.textContent).toBe("Großveranstaltung Stadtteilfest");
    expect(label.className).toContain("truncate");
  });

  it("the line under the active view is the brand's, or the selection's on request", () => {
    const props = { views, hrefFor, onSelect: () => {}, placement: "B" as const };
    const plain = render(ViewTabs, { props }).container.innerHTML;
    expect(plain).toContain("bg-primary");
    expect(plain).not.toContain("bg-selection");
    cleanup();
    const picked = render(ViewTabs, { props: { ...props, indicator: "selection" as const } });
    expect(picked.container.innerHTML).toContain("bg-selection");
  });
});
