/**
 * Fixtures for the ListHead harness.
 *
 * They live beside the harness rather than inside each test so the two modes
 * are described ONCE: a test that builds its own `view` is a second reader of
 * the „two options, one target" rule and drifts the moment the rule moves.
 */
import { vi } from "vitest";
import Grid from "@lucide/svelte/icons/layout-grid";
import List from "@lucide/svelte/icons/list";
import type { ListHeadView } from "./ListHead.svelte";
import type { BarProps } from "./ListHead.bar.test.svelte";

export const twoViews = (value = "list"): ListHeadView => ({
  options: [
    { value: "list", label: "Liste", testId: "toolbar-view-list" },
    { value: "matrix", label: "Matrix", testId: "toolbar-view-matrix" },
  ],
  value,
  onChange: () => {},
  ariaLabel: "Ansicht wählen",
  glyphs: { list: List, matrix: Grid },
  switchLabels: {
    list: "Zur Liste wechseln",
    matrix: "Zur Beitrags-Matrix wechseln",
  },
});

export const threeViews = (): ListHeadView => ({
  ...twoViews(),
  options: [
    { value: "list", label: "Liste", testId: "toolbar-view-list" },
    { value: "matrix", label: "Matrix", testId: "toolbar-view-matrix" },
    { value: "karte", label: "Karte", testId: "toolbar-view-karte" },
  ],
  glyphs: { list: List, matrix: Grid, karte: Grid },
});

/**
 * No layout here: the element that is two pixels wide in the head's wide form
 * (phone-form.ts) answers what the test says. Without a call every head is
 * in its phone form. Undone by `vi.restoreAllMocks()`.
 */
export const wideHead = (wide: () => boolean = () => true) =>
  vi
    .spyOn(HTMLElement.prototype, "offsetWidth", "get")
    .mockImplementation(function (this: HTMLElement) {
      if (!this.className.includes("list-wide:w-[2px]")) return 0;
      return wide() ? 2 : 1;
    });

/** The same element is two pixels high in a window from 48rem. Without a call the window is a phone's. */
export const wideWindow = () =>
  vi
    .spyOn(HTMLElement.prototype, "offsetHeight", "get")
    .mockImplementation(function (this: HTMLElement) {
      return this.className.includes("md:h-[2px]") ? 2 : 0;
    });

export const selection = (over: Partial<BarProps> = {}): BarProps => ({
  count: 3,
  allOpenLabel: "Alle offenen (2026)",
  allOpenChecked: false,
  onToggleAllOpen: () => {},
  commitLabel: "3 als bezahlt markieren",
  onCommit: () => {},
  onExit: () => {},
  gateText: "Fehlt noch: ein Mitglied mit offenem Beitrag.",
  ...over,
});
