/**
 * A shell with the page anchor `rail` docks the key figures of its lists. The
 * shell may change its anchor while the page stands, so the list has to follow.
 */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./ListHead.anchor.test.svelte";

afterEach(cleanup);

describe("ListHead under a shell's page anchor", () => {
  it("docks its key figures while the anchor is rail, also when the shell changes it", async () => {
    const { container, rerender } = render(Harness, {
      props: { anchor: "centred" },
    });
    const docked = () => container.querySelector("[data-list-rail]") !== null;
    expect(docked()).toBe(false);
    await rerender({ anchor: "rail" });
    expect(docked()).toBe(true);
    await rerender({ anchor: "anchored" });
    expect(docked()).toBe(false);
  });
});
