import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import Textarea from "./textarea.svelte";

afterEach(cleanup);

describe("Textarea frame", () => {
  it("a press on the frame focuses the textarea", () => {
    const { container } = render(Textarea, { props: { limit: 10 } });
    const frame = container.querySelector('[data-slot="textarea"]') as HTMLElement;
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    frame.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(container.querySelector("textarea"));
  });
});
