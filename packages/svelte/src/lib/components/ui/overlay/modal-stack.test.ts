/**
 * The client-only stack of open modals and its dev warning for a modal
 * opened over another without nesting.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { openModals, pushOpenModal, topModal, UNNESTED_MODAL_WARNING } from "./modal-stack.js";

const surface = (attrs: Record<string, string> = {}) => {
  const el = document.createElement("div");
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
};

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("the open-modal stack", () => {
  it("keeps open modals bottom first and removes them on close", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const a = surface();
    const b = surface({ "data-nested": "" });
    const offA = pushOpenModal(a);
    const offB = pushOpenModal(b);
    expect(openModals()).toEqual([a, b]);
    expect(topModal()).toBe(b);
    offB();
    offB();
    expect(openModals()).toEqual([a]);
    offA();
    expect(topModal()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns in dev when a modal opens over another without nesting", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const offA = pushOpenModal(surface());
    const offB = pushOpenModal(surface());
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(UNNESTED_MODAL_WARNING);
    offB();
    offA();
  });

  it("does not warn for the first modal, nor for previews inside an OverlayScope", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const offA = pushOpenModal(surface());
    const scope = surface({ "data-overlay-scope": "" });
    const inScope = document.createElement("div");
    scope.append(inScope);
    const offB = pushOpenModal(inScope);
    expect(warn).not.toHaveBeenCalled();
    offB();
    offA();
  });
});
