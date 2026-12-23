import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import Host from "./breadcrumbs.test.svelte";

afterEach(() => cleanup());

const TRAIL = ["Home", "Customers", "North depot", "Sites", "Boiler room"].map((label, i) => ({ label, href: `/${i}` }));
const trigger = () => document.querySelector<HTMLElement>('[data-slot="breadcrumbs-overflow-trigger"]')!;
const openMenu = async () => {
  trigger().focus();
  await fireEvent.keyDown(trigger(), { key: "Enter" });
  flushSync();
};

describe("the menu of collapsed levels", () => {
  it("fires no callback when the caller refuses to open it", async () => {
    const onOverflowOpenChange = vi.fn();
    const { getByTestId } = render(Host, { props: { items: TRAIL, refuse: true, onOverflowOpenChange } });
    await openMenu();
    expect(getByTestId("open").textContent).toBe("false");
    expect(onOverflowOpenChange).not.toHaveBeenCalled();
  });

  it("closes when the trail gets short enough to show whole", async () => {
    const onOverflowOpenChange = vi.fn();
    const { getByTestId, rerender } = render(Host, { props: { items: TRAIL, onOverflowOpenChange } });
    await openMenu();
    expect(getByTestId("open").textContent).toBe("true");
    await rerender({ items: TRAIL.slice(0, 2) });
    flushSync();
    expect(getByTestId("open").textContent).toBe("false");
    expect(onOverflowOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});
