/**
 * Switch speaks "Saving" when a save starts, not when it mounts pending.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";

const announce = vi.fn();
vi.mock("../../../a11y/announce.js", () => ({ announce }));
const { Switch } = await import("./index.js");

afterEach(() => {
  cleanup();
  announce.mockClear();
});

describe("Switch pending announcement", () => {
  it("is silent when mounted pending and speaks when pending starts later", async () => {
    const { rerender } = render(Switch, { props: { "aria-label": "x", pending: true } });
    flushSync();
    expect(announce).not.toHaveBeenCalled();
    await rerender({ pending: false });
    await rerender({ pending: true });
    flushSync();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce.mock.calls[0]![0]).toBe("Saving");
  });
});
