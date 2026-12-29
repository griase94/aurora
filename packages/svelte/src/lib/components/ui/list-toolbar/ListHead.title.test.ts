/**
 * What ListHead tells the shell's top bar about its title. Where the title
 * then shows is the shell's business (list-head-pinned.spec.ts).
 */
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import Harness from "./ListHead.title.test.svelte";
import { selection, wideHead } from "./ListHead.test.fixtures.js";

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

  it("takes it back in selection in the phone's form, and keeps it from 34rem of the head", async () => {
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

  it("draws the exit where the bar has none, in the flow or not, and not where it has one", async () => {
    width(true);
    const props = { title: "Members", bar: true, onTitle: vi.fn() };
    const view = render(Harness, { props });
    for (const [inFlow, says] of [
      [true, false],
      [false, true],
      [true, true],
      [false, false],
    ] as const) {
      await view.rerender({ selection: selection({ inFlow, says }) });
      await vi.waitFor(() =>
        expect(!!view.queryByTestId("selection-exit")).toBe(!says),
      );
    }
  });

  it("keeps it in the phone's form while the selection's bar stands in the flow", async () => {
    width(true);
    const onTitle = vi.fn();
    const props = { title: "Members", bar: true, onTitle };
    const view = render(Harness, { props });
    await view.rerender({ selection: selection({ inFlow: true }) });
    await tick();
    expect(last(onTitle)).toBe("Members");
    expect(view.queryByTestId("selection-exit")).toBeNull();
    await view.rerender({ selection: null });
    await view.rerender({ selection: selection() });
    await tick();
    expect(last(onTitle)).toBeNull();
    expect(view.queryByTestId("selection-exit")).not.toBeNull();
  });
});
