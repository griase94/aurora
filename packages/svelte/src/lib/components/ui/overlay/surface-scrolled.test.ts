/**
 * surfaceScrolled: `data-scrolled` follows the surface's own scroll, not the
 * scroll of a region inside it.
 */
import { afterEach, describe, expect, it } from "vitest";
import { surfaceScrolled } from "./surface-scrolled.js";

afterEach(() => {
  document.body.innerHTML = "";
});

function surface() {
  const el = document.createElement("div");
  const body = document.createElement("div");
  el.append(body);
  document.body.append(el);
  return { el, body };
}

function scroll(el: HTMLElement, top: number) {
  el.scrollTop = top;
  el.dispatchEvent(new Event("scroll"));
}

describe("ui/overlay — surfaceScrolled", () => {
  it("marks the surface from its first scrolled pixel, and unmarks it at the top", () => {
    const { el } = surface();
    surfaceScrolled(el);
    expect(el.hasAttribute("data-scrolled")).toBe(false);
    scroll(el, 1);
    expect(el.hasAttribute("data-scrolled")).toBe(true);
    scroll(el, 0);
    expect(el.hasAttribute("data-scrolled")).toBe(false);
  });

  it("leaves it alone while only a Body inside scrolls", () => {
    const { el, body } = surface();
    surfaceScrolled(el);
    scroll(body, 40);
    expect(el.hasAttribute("data-scrolled")).toBe(false);
  });

  it("stops listening", () => {
    const { el } = surface();
    surfaceScrolled(el)();
    scroll(el, 40);
    expect(el.hasAttribute("data-scrolled")).toBe(false);
  });
});
