/** `onOpenChangeComplete`: one arrival per opening, one departure per closing. */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DialogHost from "../dialog/dialog.test.svelte";
import PopoverHost from "../popover/popover.test.svelte";
import SheetHost from "../sheet/sheet.test.svelte";
import { resetPresentationQueries } from "./presentation.svelte.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

beforeEach(() => resetPresentationQueries());
afterEach(cleanup);

const settle = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

describe.each([
  ["Dialog", DialogHost, '[data-testid="dialog-opener"]', '[data-slot="dialog-content"]'],
  ["Sheet", SheetHost, '[data-testid="sheet-opener"]', '[data-slot="sheet-content"]'],
  ["Popover", PopoverHost, '[data-slot="popover-trigger"]', "[data-popover-content]"],
] as const)("%s", (_, host, opener, surface) => {
  const shown = () => document.querySelector(surface);
  function mount() {
    const said: boolean[] = [];
    render(host as typeof DialogHost, { props: { onOpenChangeComplete: (open: boolean) => said.push(open) } });
    return said;
  }
  const open = async () => {
    await fireEvent.click(document.querySelector(opener)!);
    await waitFor(() => expect(shown()).toBeTruthy());
  };

  it("says that it stands and that it has left, at every opening", async () => {
    const said = mount();
    for (const times of [1, 2]) {
      await open();
      await waitFor(() => expect(said).toHaveLength(times * 2 - 1));
      await settle();
      await escape();
      await waitFor(() => expect(shown()).toBeNull());
      await waitFor(() => expect(said).toHaveLength(times * 2));
    }
    expect(said).toEqual([true, false, true, false]);
  });

  it("closed on its way in it never stood", async () => {
    const said = mount();
    await open();
    await escape();
    await waitFor(() => expect(shown()).toBeNull());
    await settle();
    expect(said).toEqual([false]);
  });
});
