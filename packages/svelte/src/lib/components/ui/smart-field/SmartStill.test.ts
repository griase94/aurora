import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Harness from "./SmartStill.test.svelte";

afterEach(() => cleanup());

describe("SmartStill", () => {
  it("a frozen still typing 2026a with refusal=tint keeps the lead tinted", async () => {
    const { container } = render(Harness);
    const lead = () => container.querySelector("[data-slot=smart-lead]");
    await expect.poll(() => lead()?.hasAttribute("data-refusing")).toBe(true);
    await new Promise((r) => setTimeout(r, 1000));
    expect(lead()?.hasAttribute("data-refusing")).toBe(true);
    expect((container.querySelector("input") as HTMLInputElement).value.replace(/\s/g, "")).toBe("2026");
  });

  it("asks for no frame once it is gone", async () => {
    const { unmount } = render(Harness);
    unmount();
    const frame = vi.spyOn(globalThis, "requestAnimationFrame");
    await new Promise((r) => setTimeout(r, 200));
    expect(frame).not.toHaveBeenCalled();
    frame.mockRestore();
  });
});
