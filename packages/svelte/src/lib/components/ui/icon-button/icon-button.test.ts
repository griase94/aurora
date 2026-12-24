/**
 * The glyph's size. Button sizes the svg of its own labels; IconButton names a larger one per
 * step, and the button may carry only that one: with both, the more specific selector wins,
 * whichever the author meant.
 */
import { cleanup, render } from "@testing-library/svelte";
import Download from "@lucide/svelte/icons/download";
import { afterEach, describe, expect, it } from "vitest";
import IconButton from "./IconButton.svelte";

afterEach(() => cleanup());

describe("ui/icon-button: the glyph per size", () => {
  it.each([
    ["sm", "size-4"],
    ["md", "size-5"],
    ["lg", "size-6"],
    ["xl", "size-7"],
  ] as const)("%s holds one glyph size, %s", (size, glyph) => {
    const { container } = render(IconButton, {
      props: { icon: Download, size, "aria-label": "Export the receipt" },
    });
    const button = container.querySelector('[data-slot="icon-button"]')!;
    const sizes = [...button.classList].filter((c) =>
      /^\[&_svg.*\]:size-/.test(c),
    );
    expect(sizes).toEqual([`[&_svg:not([class*='size-'])]:${glyph}`]);
  });
});
