import { afterEach, describe, expect, it } from "vitest";
import { focusTrap } from "./focus-trap.js";

const turn = () => new Promise<void>((done) => queueMicrotask(done));

function dialog(html: string): HTMLElement {
  const node = document.createElement("div");
  node.tabIndex = -1;
  node.innerHTML = html;
  document.body.append(node);
  return node;
}
const tab = (node: HTMLElement, shiftKey = false) => {
  const e = new KeyboardEvent("keydown", {
    key: "Tab",
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  (document.activeElement ?? node).dispatchEvent(e);
  return e;
};

afterEach(() => document.body.replaceChildren());

describe("focusTrap", () => {
  it("focuses the first element, or the one `initial` picks", async () => {
    const node = dialog('<a href="/a">A</a><a href="/b" id="b">B</a>');
    let trap = focusTrap(node);
    await turn();
    expect(document.activeElement?.textContent).toBe("A");
    trap.destroy();
    trap = focusTrap(node, { initial: () => node.querySelector("#b") });
    await turn();
    expect(document.activeElement?.textContent).toBe("B");
    trap.destroy();
    trap = focusTrap(node, { initial: () => null });
    await turn();
    expect(document.activeElement?.textContent).toBe("A");
    trap.destroy();
  });

  it("wraps past an inert end: a closed group's links are no stop", async () => {
    const node = dialog(
      '<button id="first">1</button><button id="last">2</button><div inert><a href="/x">hidden</a></div>',
    );
    const trap = focusTrap(node);
    await turn();
    node.querySelector<HTMLElement>("#last")!.focus();
    expect(tab(node).defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("first");
    tab(node, true);
    expect(document.activeElement?.id).toBe("last");
    trap.destroy();
  });
});
