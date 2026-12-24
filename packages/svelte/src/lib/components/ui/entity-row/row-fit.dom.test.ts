/**
 * What rowFit reads from a row and writes on its list, on a small DOM. No
 * layout here: widths come from `data-w`, displays from inline styles. The
 * looks are measured in apps/docs/tests/kit/row-columns.spec.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerRowFit, trailOf } from "./row-fit.js";

const PILL = '<span data-slot="status-pill" data-w="70">Open</span>';
const SUM = '<span data-w="50">12</span>';
const ACT = '<div data-slot="entity-row-act"></div>';

function rowHtml(trail: string, style = "display: flex", act = "") {
  return `<div><div data-slot="entity-row-grid">
    <div data-slot="entity-row-title"><span data-w="100">Name</span></div>
    <div data-slot="entity-row-trail" style="${style}">${trail}</div>${act}
  </div></div>`;
}

const width = (el: Element) => Number(el.getAttribute("data-w") ?? 0);

let cleanups: (() => void)[] = [];
/** Registers the rows inside `root` that are not registered yet. */
function register(root: ParentNode) {
  const added: (() => void)[] = [];
  for (const g of root.querySelectorAll<HTMLElement>(
    '[data-slot="entity-row-grid"]:not([data-row-head], [data-seen])',
  )) {
    g.setAttribute("data-seen", "");
    added.push(registerRowFit(g));
  }
  cleanups.push(...added);
  return () => {
    for (const off of added) off();
    cleanups = cleanups.filter((c) => !added.includes(c));
  };
}
/** Past the settling time and the frame after it. */
const decided = () => new Promise((done) => setTimeout(done, 260));

beforeEach(() => {
  const proto = HTMLElement.prototype;
  vi.spyOn(proto, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    return new DOMRect(0, 0, width(this) || 400, 20);
  });
  vi.spyOn(proto, "getClientRects").mockImplementation(function (
    this: HTMLElement,
  ) {
    return (this.style.display === "none"
      ? []
      : [new DOMRect(0, 0, 1, 1)]) as unknown as DOMRectList;
  });
  vi.spyOn(proto, "clientWidth", "get").mockReturnValue(1000);
});

afterEach(() => {
  for (const off of cleanups) off();
  cleanups = [];
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("trailOf: what a trail holds", () => {
  const cases: [string, string, string | undefined, unknown][] = [
    ["a status and an amount", PILL + SUM, undefined, { status: 70, amount: 50 }],
    ["an amount alone", SUM, undefined, { status: 0, amount: 50 }],
    ["a pill alone", PILL, undefined, { status: 70, amount: 0 }],
    ["two pills and an amount", PILL + PILL + SUM, undefined, { status: 70, amount: 50 }],
    ["nothing", "", undefined, undefined],
    ["a hidden trail", PILL + SUM, "display: none", undefined],
    ["more than three parts", PILL + PILL + PILL + SUM, undefined, "own"],
    ["bare text", `${PILL} 12`, undefined, "own"],
    ["a control at the end", `${SUM}<button>Pay</button>`, undefined, "own"],
    ["a control in the status", `<span><button>x</button></span>${SUM}`, undefined, "own"],
    ["a wrapped pill at the end", `${SUM}<span>${PILL}</span>`, undefined, "own"],
    ["a marked column", `<span data-row-col="a">1</span>${SUM}`, undefined, "own"],
    ["a hidden twin", `${SUM}<span style="display: none">1</span>`, undefined, "own"],
    ["row-reverse", SUM + PILL, "display: flex; flex-direction: row-reverse", "own"],
    ["a column", PILL + SUM, "display: flex; flex-direction: column", "own"],
    ["a grid", PILL + SUM, "display: grid", "own"],
    ["a block", PILL + SUM, "display: block", "own"],
  ];
  for (const [name, trail, style, want] of cases) {
    it(name, () => {
      document.body.innerHTML = rowHtml(
        trail,
        // Spelled out: a computed style knows no initial value here.
        style ?? "display: flex; flex-direction: row",
      );
      const grid = document.querySelector<HTMLElement>(
        '[data-slot="entity-row-grid"]',
      )!;
      expect(trailOf(grid, width, true)).toEqual(want);
    });
  }

  it("lets a column head sort", () => {
    document.body.innerHTML = rowHtml(
      '<button data-w="60">Status</button><button data-w="80">Sum</button>',
      "display: flex; flex-direction: row",
    );
    const grid = document.querySelector<HTMLElement>(
      '[data-slot="entity-row-grid"]',
    )!;
    grid.setAttribute("data-row-head", "");
    expect(trailOf(grid, width, true)).toEqual({ status: 60, amount: 80 });
  });
});

const FLEX = "display: flex; flex-direction: row";
function list(rows: string) {
  document.body.innerHTML = `<div data-slot="entity-list">${rows}</div>`;
  return document.body.firstElementChild as HTMLElement;
}

describe("the trail's columns on the list", () => {
  it("are written with the widest parts", async () => {
    const el = list(rowHtml(PILL + SUM, FLEX) + rowHtml(SUM, FLEX));
    register(el);
    await decided();
    expect(el.getAttribute("data-row-trail")).toBe("both");
    expect(el.style.getPropertyValue("--row-trail-status")).toMatch(/rem$/);
  });

  it("stay away from a list with a grid of the app's own", async () => {
    const el = list(rowHtml(PILL + SUM, FLEX) + rowHtml(PILL + SUM, "display: grid"));
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-fit")).toBe(true);
    expect(el.hasAttribute("data-row-trail")).toBe(false);
  });

  it("go once a row with a block trail comes, whatever was decided before", async () => {
    // The stylesheet's part: the columns' grid beats what the app wrote.
    const real = globalThis.getComputedStyle;
    vi.spyOn(globalThis, "getComputedStyle").mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      return el.matches('[data-row-trail] [data-slot="entity-row-trail"]')
        ? new Proxy(style, {
            get: (s, key) =>
              key === "display" ? "grid" : Reflect.get(s, key, s),
          })
        : style;
    });
    const el = list(rowHtml(PILL + SUM, FLEX));
    register(el);
    await decided();
    expect(el.getAttribute("data-row-trail")).toBe("both");
    el.insertAdjacentHTML("beforeend", rowHtml(SUM, FLEX));
    register(el);
    await decided();
    expect(el.getAttribute("data-row-trail")).toBe("both");
    el.insertAdjacentHTML("beforeend", rowHtml(SUM, "display: block"));
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-trail")).toBe(false);
  });
});

describe("the action's column", () => {
  const months = (first: string, second: string) => {
    document.body.innerHTML = `<div id="host">
      <section data-month-group><div data-ledger>${first}</div></section>
      <section data-month-group><div data-ledger>${second}</div></section>
    </div>`;
    return document.getElementById("host")!;
  };

  it("is said on the parent of months without a list", async () => {
    const el = months(rowHtml(SUM, FLEX, ACT), rowHtml(SUM, FLEX));
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-act")).toBe(true);
  });

  it("is not said where no row has an action, nor on a list", async () => {
    const plain = months(rowHtml(SUM, FLEX), rowHtml(SUM, FLEX));
    register(plain);
    await decided();
    expect(plain.hasAttribute("data-row-fit")).toBe(true);
    expect(plain.hasAttribute("data-row-act")).toBe(false);
    const el = list(rowHtml(SUM, FLEX, ACT));
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-act")).toBe(false);
  });

  it("is remembered when selection mode replaces every row", async () => {
    const el = list(rowHtml(SUM, FLEX, ACT));
    const leave = register(el);
    await decided();
    leave();
    el.innerHTML = rowHtml(SUM, FLEX);
    expect(el.hasAttribute("data-row-acted")).toBe(true);
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-acted")).toBe(true);
  });
});
