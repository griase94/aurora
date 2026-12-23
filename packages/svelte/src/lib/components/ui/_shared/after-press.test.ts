import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { afterPress, trackPress } from "./after-press.js";

const fire = (type: string) => document.dispatchEvent(new Event(type));
const later = () => new Promise((r) => setTimeout(r, 5));

describe("afterPress", () => {
  beforeAll(trackPress);
  afterEach(async () => {
    fire("pointerup");
    await later();
  });

  it("runs at once while nothing is pressed", () => {
    const change = vi.fn();
    afterPress(change);
    expect(change).toHaveBeenCalledOnce();
  });

  it("waits for the release, and for the click that follows it", async () => {
    const order: string[] = [];
    document.addEventListener("click", () => order.push("click"), { once: true });
    fire("pointerdown");
    afterPress(() => order.push("change"));
    await later();
    expect(order).toEqual([]);
    fire("pointerup");
    fire("click");
    await later();
    expect(order).toEqual(["click", "change"]);
  });

  it("a release that never came ends with the next key", async () => {
    const change = vi.fn();
    fire("pointerdown");
    afterPress(change);
    fire("keydown");
    await later();
    expect(change).toHaveBeenCalledOnce();
  });

  it("a field that loses focus to the press does not end it", async () => {
    const change = vi.fn();
    const field = document.body.appendChild(document.createElement("input"));
    field.focus();
    fire("pointerdown");
    field.blur();
    afterPress(change);
    await later();
    expect(change).not.toHaveBeenCalled();
    field.remove();
  });

  it("a page that loses focus ends the press", async () => {
    const change = vi.fn();
    fire("pointerdown");
    afterPress(change);
    window.dispatchEvent(new Event("blur"));
    await later();
    expect(change).toHaveBeenCalledOnce();
  });

  it("the second button is no press: its menu swallows the release", () => {
    const change = vi.fn();
    document.dispatchEvent(new MouseEvent("pointerdown", { button: 2 }));
    afterPress(change);
    expect(change).toHaveBeenCalledOnce();
  });

  it("a cancelled change never runs, and a cancelled press lets the rest go", async () => {
    const dropped = vi.fn();
    const kept = vi.fn();
    fire("pointerdown");
    afterPress(dropped)();
    afterPress(kept);
    fire("pointercancel");
    await later();
    expect(dropped).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledOnce();
  });
});
