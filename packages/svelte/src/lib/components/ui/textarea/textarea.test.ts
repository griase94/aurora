import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import Textarea from "./textarea.svelte";

afterEach(cleanup);

describe("Textarea frame", () => {
  it("class, style and hidden land on the frame, like Input's", () => {
    const { container } = render(Textarea, { props: { class: "w-40", style: "--x: 3", hidden: true } });
    const frame = container.querySelector('[data-slot="textarea"]') as HTMLElement;
    expect(frame.className).toContain("w-40");
    expect(frame.style.getPropertyValue("--x").trim()).toBe("3");
    expect(frame.hidden).toBe(true);
    expect(container.querySelector("textarea")!.hasAttribute("style")).toBe(false);
  });

  it("frameProps.hidden hides the frame when Textarea's own hidden is not set", () => {
    const { container } = render(Textarea, { props: { frameProps: { hidden: true } } });
    expect((container.querySelector('[data-slot="textarea"]') as HTMLElement).hidden).toBe(true);
  });

  it("a press on the frame focuses the textarea", () => {
    const { container } = render(Textarea, { props: { limit: 10 } });
    const frame = container.querySelector('[data-slot="textarea"]') as HTMLElement;
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    frame.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(container.querySelector("textarea"));
  });
});
