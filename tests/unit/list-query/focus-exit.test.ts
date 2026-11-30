// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import {
  tabLeaves,
  tabbables,
} from "../../../packages/svelte/src/lib/components/ui/list-query/focus-exit.js";

function panel(html: string): HTMLElement {
  const root = document.createElement("div");
  root.tabIndex = -1;
  root.innerHTML = html;
  document.body.append(root);
  return root;
}

describe("tabLeaves (Tab out of a non-modal popover)", () => {
  it("leaves forward from the last control and backward from the first", () => {
    const root = panel(
      '<input id="a"><button id="b">x</button><button id="c" tabindex="-1">y</button>',
    );
    const [a, b] = tabbables(root);
    expect(tabbables(root).map((e) => e.id)).toEqual(["a", "b"]);
    expect(tabLeaves(root, b!, false)).toBe(true);
    expect(tabLeaves(root, a!, false)).toBe(false);
    expect(tabLeaves(root, a!, true)).toBe(true);
    expect(tabLeaves(root, b!, true)).toBe(false);
  });

  it("leaves backward from the content box itself, where focus lands on open", () => {
    const root = panel("<input>");
    expect(tabLeaves(root, root, true)).toBe(true);
    expect(tabLeaves(root, root, false)).toBe(false);
  });

  it("leaves either way when nothing inside can take focus", () => {
    const root = panel(
      "<p>Text</p><button disabled>x</button><div hidden><button>y</button></div>",
    );
    expect(tabLeaves(root, root, false)).toBe(true);
  });
});
