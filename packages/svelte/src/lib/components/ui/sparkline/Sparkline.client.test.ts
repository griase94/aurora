import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import Host from "./Sparkline.test.svelte";

afterEach(() => cleanup());

const MONTHS = [
  { name: "Jan", total: 1200 },
  { name: "Feb", total: null },
  { name: "Mar", total: 1500 },
  { name: "Apr", total: 1400 },
];
const mount = (props: Record<string, unknown> = {}) => {
  const view = render(Host, { props: { months: MONTHS, ...props } });
  const slider = view.getByRole("slider", { name: "Balance" });
  return { ...view, slider, says: () => slider.getAttribute("aria-valuetext") };
};

describe("walking a Sparkline", () => {
  it("goes from value to value, over a gap, and stops at the ends", async () => {
    const { slider, says, container } = mount();
    expect(says()).toBe("Apr: 1,400");
    await fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(says()).toBe("Mar: 1,500");
    await fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(says()).toBe("Jan: 1,200");
    await fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(says()).toBe("Jan: 1,200");
    expect(container.querySelector('[data-kind="walked"]')).toBeTruthy();
    expect(
      container.querySelector('[data-slot="sparkline-readout"]')?.textContent,
    ).toMatch(/Jan\s*1,200/);
    await fireEvent.keyDown(slider, { key: "End" });
    expect(says()).toBe("Apr: 1,400");
    await fireEvent.keyDown(slider, { key: "Home" });
    expect(says()).toBe("Jan: 1,200");
  });

  it("rests on the last point again when it is left", async () => {
    const { slider, says, container } = mount();
    await fireEvent.keyDown(slider, { key: "Home" });
    await fireEvent.blur(slider);
    expect(says()).toBe("Apr: 1,400");
    expect(container.querySelector('[data-kind="walked"]')).toBeNull();
  });

  it("leaves other keys to the page", async () => {
    const { slider } = mount();
    // fireEvent answers false when the event was cancelled.
    expect(await fireEvent.keyDown(slider, { key: "Tab" })).toBe(true);
    expect(await fireEvent.keyDown(slider, { key: "ArrowLeft" })).toBe(false);
  });

  it("keeps the point by its key when the items move on", async () => {
    const getKey = (m: { name: string }) => m.name;
    const { slider, says, rerender } = mount({ getKey });
    await fireEvent.keyDown(slider, { key: "ArrowLeft" });
    await rerender({
      months: [...MONTHS.slice(1), { name: "May", total: 1600 }],
      getKey,
    });
    expect(says()).toBe("Mar: 1,500");
  });
});

describe("a pointer on a Sparkline", () => {
  /** The slider 100 px wide: a clientX is a share of the time. */
  const wide = (props: Record<string, unknown> = {}) => {
    const view = mount(props);
    view.slider.getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
    const send = async (
      type: string,
      pointerType: "mouse" | "touch",
      clientX = 0,
      target: EventTarget = view.slider,
    ) => {
      // Leaving does not bubble in a browser either.
      const bubbles = type !== "pointerleave";
      target.dispatchEvent(
        new PointerEvent(type, { bubbles, pointerType, clientX }),
      );
      await tick();
    };
    return { ...view, send };
  };

  it("follows a mouse and rests when it leaves", async () => {
    const { send, says } = wide();
    await send("pointermove", "mouse", 5);
    expect(says()).toBe("Jan: 1,200");
    await send("pointermove", "mouse", 60);
    expect(says()).toBe("Mar: 1,500");
    await send("pointerleave", "mouse");
    expect(says()).toBe("Apr: 1,400");
  });

  it("keeps the value a finger found, and takes the focus with it", async () => {
    const { send, says, slider } = wide();
    const focus = vi.spyOn(slider, "focus");
    await send("pointerdown", "touch", 5);
    expect(says()).toBe("Jan: 1,200");
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    await send("pointermove", "touch", 60);
    await send("pointerup", "touch", 60);
    await send("pointerleave", "touch", 60);
    expect(says()).toBe("Mar: 1,500");
  });

  it("rests when the page takes the finger to scroll", async () => {
    const { send, says } = wide();
    await send("pointerdown", "touch", 5);
    await send("pointercancel", "touch", 5);
    expect(says()).toBe("Apr: 1,400");
  });

  it("rests on a press elsewhere, also when the focus stays, and stops listening", async () => {
    const removed = vi.spyOn(document, "removeEventListener");
    const { send, says, slider } = wide();
    await send("pointerdown", "touch", 5);
    await send("pointerdown", "touch", 60);
    expect(says()).toBe("Mar: 1,500");
    expect(removed.mock.calls.filter(([type]) => type === "pointerdown")).toEqual([]);
    await send("pointerdown", "touch", 0, document.body);
    expect(document.activeElement).toBe(slider);
    expect(says()).toBe("Apr: 1,400");
    expect(removed.mock.calls.filter(([type]) => type === "pointerdown")).toHaveLength(1);
    removed.mockRestore();
  });

  it("lets go of a point that left with the old items", async () => {
    const getKey = (m: { name: string }) => m.name;
    const { send, says, rerender } = wide({ getKey });
    await send("pointerdown", "touch", 60);
    expect(says()).toBe("Mar: 1,500");
    await rerender({ months: MONTHS.filter((m) => m.name !== "Mar"), getKey });
    await tick();
    expect(says()).toBe("Apr: 1,400");
    await rerender({ months: MONTHS, getKey });
    await tick();
    expect(says()).toBe("Apr: 1,400");
  });
});
