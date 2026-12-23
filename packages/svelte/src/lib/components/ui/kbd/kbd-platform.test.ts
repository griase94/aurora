/** Kbd when the browser corrects the server's guess: nothing it drew moves. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import Host from "./Kbd.test.svelte";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Kbd after mount on an Apple device", () => {
  it("keeps the plus's room and the other form's width", async () => {
    vi.stubGlobal("navigator", {
      platform: "MacIntel",
      userAgent: "Macintosh",
    });
    const { container } = render(Host, { props: {} });
    await tick();
    const root = container.querySelector('[data-slot="kbd"]')!;
    expect(root.getAttribute("data-platform")).toBe("apple");
    const joiner = root.querySelector('[data-slot="kbd-joiner"]')!;
    expect(joiner.classList.contains("invisible")).toBe(true);
    const reserve = root.querySelector("[data-reserve]")!;
    expect(reserve.getAttribute("data-reserve")).toBe("Ctrl");
  });
});
