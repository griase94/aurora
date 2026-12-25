import { afterEach, describe, expect, it } from "vitest";
import { cameWithPage, followsAnAct } from "./arrival.js";

const page = (state: DocumentReadyState, acted: boolean | undefined) => {
  Object.defineProperty(document, "readyState", {
    configurable: true,
    value: state,
  });
  Object.defineProperty(navigator, "userActivation", {
    configurable: true,
    value: acted === undefined ? undefined : { hasBeenActive: acted },
  });
};

afterEach(() => {
  page("complete", undefined);
  document.body.innerHTML = "";
});

describe("arrival", () => {
  it.each([
    ["while the page loads", "interactive", false, true, false],
    ["after an act, while an image still loads", "interactive", true, false, true],
    ["after the load, before any act", "complete", false, false, false],
    ["after the load and an act", "complete", true, false, true],
    ["loading, acts unknown", "interactive", undefined, true, false],
    ["loaded, acts unknown", "complete", undefined, false, true],
  ] as const)("%s", (_, state, acted, came, follows) => {
    page(state, acted);
    expect(cameWithPage("part")).toBe(came);
    expect(followsAnAct("part")).toBe(follows);
  });

  it("what the server drew came with the page, whatever was pressed since", () => {
    page("complete", true);
    document.body.innerHTML = '<p id="part"></p>';
    expect(cameWithPage("part")).toBe(true);
    expect(followsAnAct("part")).toBe(false);
  });
});
