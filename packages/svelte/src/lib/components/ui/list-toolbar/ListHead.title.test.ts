/**
 * What ListHead tells the shell's top bar about its title. Where the title
 * then shows is the shell's business (list-head-pinned.spec.ts).
 */
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import Harness from "./ListHead.title.test.svelte";
import { selection, wideHead, wideWindow } from "./ListHead.test.fixtures.js";

const width = (phone: boolean) => wideHead(() => !phone);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0];

describe("ListHead hands its title to the shell", () => {
  it("with its words, new words, and takes it back when it leaves", async () => {
    width(false);
    const onTitle = vi.fn();
    const view = render(Harness, { props: { title: "Members", onTitle } });
    await tick();
    expect(last(onTitle)).toBe("Members");
    await view.rerender({ title: "Former members" });
    expect(last(onTitle)).toBe("Former members");
    view.unmount();
    expect(last(onTitle)).toBeNull();
  });

  it("nothing without a title: a PageHeader above keeps its own", async () => {
    width(false);
    const alone = vi.fn();
    render(Harness, { props: { onTitle: alone } });
    await tick();
    expect(alone).not.toHaveBeenCalled();
    cleanup();
    const onTitle = vi.fn();
    render(Harness, { props: { header: "Members", onTitle } });
    await tick();
    expect(last(onTitle)).toBe("Members");
  });

  it("the list's own title goes before the one of a PageHeader above it", async () => {
    width(false);
    const onTitle = vi.fn();
    const props = { header: "Members", title: "Open fees", onTitle };
    const view = render(Harness, { props });
    await tick();
    expect(last(onTitle)).toBe("Open fees");
    await view.rerender({ title: undefined });
    await tick();
    expect(last(onTitle)).toBe("Members");
  });

  it("but not before one that stands in the bar only, in selection neither", async () => {
    width(true);
    const onTitle = vi.fn();
    const props = { header: "Members", titlePlacement: "bar" as const, title: "Open fees", onTitle };
    const view = render(Harness, { props });
    await tick();
    expect(last(onTitle)).toBe("Members");
    await view.rerender({ selection: selection() });
    await tick();
    expect(last(onTitle)).toBe("Members");
    await view.rerender({ titlePlacement: "page", selection: null });
    await tick();
    expect(last(onTitle)).toBe("Open fees");
  });

  it("takes it back in selection in the phone's form, and keeps it in the wide form", async () => {
    for (const [phone, during] of [
      [true, null],
      [false, "Members"],
    ] as const) {
      width(phone);
      const onTitle = vi.fn();
      const view = render(Harness, { props: { title: "Members", onTitle } });
      await tick();
      expect(last(onTitle)).toBe("Members");
      await view.rerender({ selection: selection() });
      expect(last(onTitle)).toBe(during);
      await view.rerender({ selection: null });
      expect(last(onTitle)).toBe("Members");
      cleanup();
    }
  });

  it("keeps it in the phone's form from a 48rem window, where the bar draws the exit", async () => {
    for (const handheld of [false, true]) {
      width(true);
      if (!handheld) wideWindow();
      const onTitle = vi.fn();
      const view = render(Harness, {
        props: { title: "Members", bar: true, onTitle },
      });
      await view.rerender({ selection: selection() });
      await tick();
      expect(last(onTitle)).toBe(handheld ? null : "Members");
      expect(!!view.queryByTestId("selection-exit")).toBe(handheld);
      cleanup();
      vi.restoreAllMocks();
    }
  });
});
