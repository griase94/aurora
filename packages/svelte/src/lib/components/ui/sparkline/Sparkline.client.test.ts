import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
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
