/** `onOpenChangeComplete`: one arrival per opening, one departure per closing. */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DialogHost from "../dialog/dialog.test.svelte";
import PopoverHost from "../popover/popover.test.svelte";
import SheetHost from "../sheet/sheet.test.svelte";
import { resetPresentationQueries } from "./presentation.svelte.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

beforeEach(() => resetPresentationQueries());
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
});

const settle = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

describe.each([
  ["Dialog", DialogHost, '[data-testid="dialog-opener"]', '[data-slot="dialog-content"]'],
  ["Sheet", SheetHost, '[data-testid="sheet-opener"]', '[data-slot="sheet-content"]'],
  ["Popover", PopoverHost, '[data-slot="popover-trigger"]', "[data-popover-content]"],
] as const)("%s", (_, host, opener, surface) => {
  const shown = () => document.querySelector(surface);
  function mount(props: { open?: boolean } = {}) {
    const said: boolean[] = [];
    render(host as typeof DialogHost, { props: { ...props, onOpenChangeComplete: (open: boolean) => said.push(open) } });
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

  it("stands when its motion is over, one that was redirected included; a pulse, a paused and a scroll-driven one are no motion in", async () => {
    const timing = (endTime: number) => ({ getComputedTiming: () => ({ endTime }) });
    const { timeline } = document;
    const pulse = { playState: "running", timeline, effect: timing(Infinity), finished: new Promise(() => {}) };
    const paused = { ...pulse, playState: "paused", effect: timing(250) };
    const scrolled = { ...pulse, timeline: {}, effect: timing(250) };
    const running: { playState: string; effect: unknown; finished: Promise<void>; end: () => void }[] = [];
    const move = () => {
      let end = () => {};
      const finished = new Promise<void>((resolve) => (end = resolve));
      const motion = { playState: "running", timeline, effect: timing(250), finished, end };
      running.push(motion);
      return motion;
    };
    const first = move();
    Object.defineProperty(HTMLElement.prototype, "getAnimations", {
      configurable: true,
      value: () => [pulse, paused, scrolled, ...running],
    });
    const said = mount();
    await open();
    await settle();
    expect(said).toEqual([]);
    const second = move();
    first.playState = "finished";
    first.end();
    await settle();
    expect(said).toEqual([]);
    second.playState = "finished";
    second.end();
    await waitFor(() => expect(said).toEqual([true]));
  });

  it("stands also where it is open from the start", async () => {
    const said = mount({ open: true });
    await waitFor(() => expect(said).toEqual([true]));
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
