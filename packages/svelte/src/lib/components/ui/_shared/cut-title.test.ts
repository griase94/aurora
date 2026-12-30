import { afterEach, describe, expect, it } from "vitest";
import { cutTitle } from "./cut-title.js";

const el = document.body.appendChild(document.createElement("span"));
const sized = (scroll: number, client: number) => {
  Object.defineProperty(el, "scrollWidth", { configurable: true, value: scroll });
  Object.defineProperty(el, "clientWidth", { configurable: true, value: client });
  el.dispatchEvent(new Event("pointerenter"));
};
let stop: void | (() => void);
afterEach(() => stop?.());

describe("cutTitle", () => {
  it("names the whole text while it is cut, and only then", () => {
    stop = cutTitle("Aufwandsentschädigungsantrag")(el);
    sized(180, 90);
    expect(el.title).toBe("Aufwandsentschädigungsantrag");
    sized(90, 90);
    expect(el.hasAttribute("title")).toBe(false);
  });

  it("stops listening when its element goes", () => {
    const off = cutTitle("Januar")(el);
    if (off) off();
    sized(180, 90);
    expect(el.hasAttribute("title")).toBe(false);
  });
});
