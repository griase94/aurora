/**
 * headLead: the surface says what stands beside its header's leading part. The
 * lines that follow are measured in tests/kit/dialog-geometry.spec.ts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { headLead } from "./head-lead.js";

afterEach(() => {
  document.body.innerHTML = "";
});

const HEAD = (more = "") =>
  `<div data-lead></div><div data-text><h2 data-slot="dialog-title">Title</h2>${more}</div>`;
const TEXT = '<p data-slot="dialog-description">Text</p>';

function surface(html: string): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("data-overlay-surface", "");
  el.innerHTML = html;
  document.body.append(el);
  return el;
}
const start = (el: HTMLElement) => headLead(el.querySelector<HTMLElement>("[data-text]")!) as () => void;
const mark = (el: HTMLElement) => el.getAttribute("data-head-lead");

describe("ui/overlay — headLead", () => {
  it("tells a title alone from a title with a description that shows", () => {
    const alone = surface(HEAD());
    start(alone);
    expect(mark(alone)).toBe("alone");
    const beside = surface(HEAD(TEXT));
    start(beside);
    expect(mark(beside)).toBe("beside");
    const spoken = surface(HEAD(TEXT.replace("<p", '<p class="sr-only"')));
    start(spoken);
    expect(mark(spoken)).toBe("alone");
  });

  it("counts only its own header's description, and marks only its own surface", () => {
    const outer = surface(`${HEAD()}<div data-overlay-surface data-inner>${TEXT}</div>${TEXT}`);
    start(outer);
    expect(mark(outer)).toBe("alone");
    expect(outer.querySelector("[data-inner]")!.hasAttribute("data-head-lead")).toBe(false);
  });

  it("text that went below the leading part is under it", () => {
    const el = surface(HEAD(TEXT));
    const at = (part: string, top: number, height: number) => {
      const node = el.querySelector(part)!;
      Object.defineProperty(node, "offsetTop", { value: top });
      Object.defineProperty(node, "offsetHeight", { value: height });
    };
    at("[data-lead]", 20, 48);
    at("[data-text]", 76, 90);
    start(el);
    expect(mark(el)).toBe("under");
  });

  it("follows a description that comes later, and takes the mark off at the end", async () => {
    const el = surface(HEAD());
    const stop = start(el);
    el.querySelector("[data-text]")!.insertAdjacentHTML("beforeend", TEXT);
    await new Promise((r) => setTimeout(r));
    expect(mark(el)).toBe("beside");
    stop();
    expect(mark(el)).toBeNull();
  });
});
