/**
 * What rowFit reads from a row and writes on its list, on a small DOM. No
 * layout here: widths come from `data-w`, places from `data-x`, displays from
 * inline styles. The looks are measured in
 * apps/docs/tests/kit/row-columns.spec.ts and row-fact-columns.spec.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerRowFit, trailOf } from "./row-fit.js";

const PILL = '<span data-slot="status-pill" data-w="70">Open</span>';
const SUM = '<span data-w="50">12</span>';
const ACT = '<div data-slot="entity-row-act"></div>';
const PICK = '<div data-slot="entity-row-lead"><input type="checkbox" /></div>';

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
    const x = Number(this.getAttribute("data-x") ?? 0);
    return new DOMRect(x, 0, width(this) || 400, 20);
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
    el.innerHTML = rowHtml(SUM, FLEX, PICK);
    expect(el.hasAttribute("data-row-acted")).toBe(true);
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-acted")).toBe(true);
  });

  it("is forgotten once the rows have neither an action nor a box", async () => {
    const el = list(rowHtml(SUM, FLEX, ACT));
    const leave = register(el);
    await decided();
    expect(el.hasAttribute("data-row-acted")).toBe(true);
    leave();
    el.innerHTML = rowHtml(SUM, FLEX);
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-acted")).toBe(false);
  });
});

describe("the list's height and place while it is measured", () => {
  const tall = (rows: string) =>
    Object.defineProperty(list(rows), "offsetHeight", { value: 300 });

  /** The list's min-height at each reading of its first row's name. */
  function whileMeasured(el: HTMLElement, also = () => {}) {
    const seen: string[] = [];
    const name = el.querySelector('[data-slot="entity-row-title"] > *')!;
    vi.spyOn(name, "getBoundingClientRect").mockImplementation(() => {
      const priority = el.style.getPropertyPriority("min-height");
      seen.push(`${el.style.minHeight} ${priority}`);
      also();
      return new DOMRect(0, 0, 100, 20);
    });
    return seen;
  }

  it.each([
    ["none", "", ""],
    ["a plain one", "160px", ""],
    ["an important one", "160px", "important"],
  ])("is held, and the app's own min-height comes back: %s", async (_, own, priority) => {
    const el = tall(rowHtml(SUM, FLEX));
    if (own) el.style.setProperty("min-height", own, priority);
    const seen = whileMeasured(el);
    register(el);
    await decided();
    expect([...new Set(seen)]).toEqual(["301px important"]);
    expect(el.style.minHeight).toBe(own);
    expect(el.style.getPropertyPriority("min-height")).toBe(priority);
  });

  it.each([
    ["with no row shown", (grid: HTMLElement) => (grid.style.display = "none")],
    ["with no name to measure from", (grid: HTMLElement) => grid.firstElementChild!.remove()],
  ])("is given back by a list %s", async (_, change) => {
    const el = tall(rowHtml(SUM, FLEX));
    change(el.querySelector<HTMLElement>('[data-slot="entity-row-grid"]')!);
    const set = vi.spyOn(el.style, "setProperty");
    register(el);
    await decided();
    expect(set).toHaveBeenCalledWith("min-height", "301px", "important");
    // It went no further than the early return.
    expect(el.hasAttribute("data-row-fit")).toBe(true);
    expect(el.hasAttribute("data-row-band")).toBe(false);
    expect(el.style.minHeight).toBe("");
  });

  it("is given back when a read throws", () => {
    const el = tall(rowHtml(SUM, FLEX));
    el.style.minHeight = "160px";
    // The frame is run by hand, so that its error arrives here.
    let frame: FrameRequestCallback = () => {};
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((run) => {
      frame = run;
      return 1;
    });
    const seen = whileMeasured(el, () => {
      throw new Error("no layout");
    });
    register(el);
    expect(() => frame(0)).toThrow("no layout");
    expect(seen).toEqual(["301px important"]);
    expect(el.style.minHeight).toBe("160px");
  });

  it("keeps the place of a list that scrolls by itself", async () => {
    const el = tall(rowHtml(SUM, FLEX));
    el.scrollTop = 120;
    // The browser's part: shorter rows leave less to scroll.
    const seen = whileMeasured(el, () => {
      el.scrollTop = 40;
    });
    register(el);
    await decided();
    expect(seen).not.toEqual([]);
    expect(el.scrollTop).toBe(120);
  });
});

describe("the facts' columns on the list", () => {
  /** A row whose trail starts 900px after its name. */
  const factRow = (meta: string) => `<div><div data-slot="entity-row-grid">
    <div data-slot="entity-row-title"><span data-w="100">Name</span></div>
    <div data-slot="entity-row-meta">${meta}</div>
    <div data-slot="entity-row-trail" data-x="900" style="${FLEX}">${SUM}</div>
  </div></div>`;
  const fact = (w: number, mark = "") => `<span data-w="${w}" ${mark}>x</span>`;
  const DATE = 'data-row-fact="date"';
  const PLACE = 'data-row-fact="place"';
  const FLAG = "data-row-fact-end";
  const ROWS =
    factRow(fact(60) + fact(80, DATE) + fact(120, PLACE)) +
    factRow(fact(64) + fact(90, PLACE) + fact(48, FLAG));

  function factList(rows: string) {
    const el = list(rows);
    el.setAttribute("data-row-facts", "columns");
    return el;
  }
  const places = (el: HTMLElement) =>
    [...el.querySelectorAll('[data-slot="entity-row-meta"]')].map((meta) =>
      [...meta.children].map((f) => f.getAttribute("data-row-fact-at")),
    );
  const length = (el: HTMLElement, track: string) =>
    el.style.getPropertyValue(`--row-fact-${track}`);

  it("are written in rem, and each fact says its track", async () => {
    const el = factList(ROWS);
    register(el);
    await decided();
    expect(el.getAttribute("data-row-band")).toBe("on");
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(true);
    expect(["1", "2", "3", "4", "end"].map((t) => length(el, t))).toEqual([
      "4rem",
      "5rem",
      "7.5rem",
      "",
      "3rem",
    ]);
    expect(places(el)).toEqual([
      ["1", "2", "3"],
      ["1", "3", "end"],
    ]);
  });

  it("are not written without the attribute, and follow it", async () => {
    const el = list(ROWS);
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(false);
    expect(length(el, "1")).toBe("");
    el.setAttribute("data-row-facts", "columns");
    await decided();
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(true);
    el.removeAttribute("data-row-facts");
    await decided();
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(false);
    expect(length(el, "1")).toBe("");
  });

  it("go for the whole list where they do not fit beside the names", async () => {
    const el = factList(ROWS);
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(true);
    el.firstElementChild!.insertAdjacentHTML(
      "afterend",
      factRow(fact(20) + fact(700, DATE)),
    );
    register(el);
    await decided();
    expect(el.getAttribute("data-row-band")).toBe("on");
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(false);
    expect(length(el, "2")).toBe("");
  });

  it("go where a row has a full-width line", async () => {
    const el = factList(
      ROWS + factRow(fact(60) + '<div class="w-full" data-w="90">x</div>'),
    );
    register(el);
    await decided();
    expect(el.hasAttribute("data-row-fit")).toBe(true);
    expect(el.hasAttribute("data-row-fact-tracks")).toBe(false);
  });
});
