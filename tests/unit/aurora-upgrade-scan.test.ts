// @vitest-environment node
/** What the picture scan calls a cause, and which look it blames for it. */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import {
  causes,
  classify,
  componentOfSlots,
  grouped,
  looksBetween,
  match,
  readPng,
  withoutNoise,
} from "../../packages/svelte/upgrade/compare.mjs";
import {
  FACTS,
  KNOWN,
  main,
  measure,
  pageProblem,
} from "../../packages/svelte/upgrade/scan.mjs";

const KIT = ["field", "date-field", "SegmentedControl", "button"];
const drawn = (key: string, over: { slots?: string[] } & object = {}) => ({
  key,
  tag: "div",
  slot: over.slots?.[0] ?? "",
  text: key,
  parent: -1,
  slots: ["field"],
  x: 0,
  y: 0,
  w: 100,
  h: 44,
  style: { borderTopColor: "red" } as Record<string, string>,
  ...over,
});
const found = (a: object[], b: object[]) =>
  causes(a as never, b as never, KIT).map((c) => [c.key, c.what.join("; ")]);

describe("causes", () => {
  it("names the property that changed", () => {
    expect(
      found(
        [drawn("input")],
        [drawn("input", { style: { borderTopColor: "blue" } })],
      ),
    ).toEqual([["input", "borderTopColor: red -> blue"]]);
  });

  it("says a border that changed on every side once", () => {
    const all = (color: string, left = color) => ({
      style: {
        borderTopColor: color,
        borderRightColor: color,
        borderBottomColor: color,
        borderLeftColor: left,
      },
    });
    expect(found([drawn("a", all("red"))], [drawn("a", all("blue"))])).toEqual([
      ["a", "borderColor: red -> blue"],
    ]);
    const [one] = found(
      [drawn("a", all("red"))],
      [drawn("a", all("blue", "green"))],
    );
    expect(one?.[1]).toContain("borderLeftColor: red -> green");
  });

  it("knows one value in two forms", () => {
    const of = (over: Record<string, string>, more = {}) =>
      drawn("a", { style: over, ...more });
    expect(
      found(
        [
          of({
            color: "rgba(36, 24, 48, 0.48)",
            boxShadow:
              "rgba(0, 0, 0, 0) 0px 0px 0px 90px inset, red 0px 1px 2px",
          }),
        ],
        [
          of({
            color: "color(srgb 0.141176 0.0941176 0.188235 / 0.478431)",
            boxShadow:
              "rgba(0, 0, 0, 0) 0px 0px 0px 70px inset, red 0px 1px 2px",
            "css margin-top": "-3.5e-15px",
          }),
        ],
      ),
    ).toEqual([]);
    expect(
      found([of({}, { placed: true })], [of({ "css left": "50%" })]),
    ).toEqual([]);
    expect(
      found([of({ color: "rgb(1, 2, 3)" })], [of({ color: "rgb(1, 2, 9)" })]),
    ).toHaveLength(1);
  });

  it("keeps a gradient's clear stops and drops only shadows nobody sees", () => {
    const ground = (at: string) =>
      `linear-gradient(rgb(1, 2, 3) 10px, rgba(0, 0, 0, 0) ${at}, rgb(9, 9, 9) 20px)`;
    const of = (style: Record<string, string>) => [drawn("a", { style })];
    expect(
      found(
        of({ backgroundImage: ground("10px") }),
        of({ backgroundImage: ground("18px") }),
      ),
    ).toHaveLength(1);
    expect(
      found(
        of({ color: "rgb(255, 0, 0)", boxShadow: "none" }),
        of({
          color: "color(srgb 1 0 0)",
          boxShadow: "none, oklab(0.5 0.1 0.1 / 0) 0px 0px 4px 0px",
        }),
      ),
    ).toEqual([]);
    expect(
      found(
        of({ boxShadow: "none" }),
        of({ boxShadow: "rgba(0, 0, 0, 0.1) 0px 1px 2px 0px" }),
      ),
    ).toHaveLength(1);
  });

  it("reports a mark of ::after that got thicker, not one that follows", () => {
    const tab = (w: number, mark: Record<string, string>) => [
      drawn("tab", {
        w,
        style: Object.fromEntries(
          Object.entries(mark).map(([k, v]) => [`::after ${k}`, v]),
        ),
      }),
    ];
    const line = { width: "100px", height: "2px", left: "0px" };
    expect(
      found(tab(100, line), tab(100, { ...line, height: "3px" })),
    ).toHaveLength(1);
    expect(
      found(tab(100, line), tab(140, { ...line, width: "140px" })).join(),
    ).not.toContain("::after");
    const side = { width: "2px", height: "20px" };
    expect(
      found(tab(100, side), tab(101, { ...side, width: "3px" })).join(),
    ).toContain("::after width");
  });

  it("does not take what is inside a popover as what holds it", () => {
    const page = (x: number, more: object) => [
      drawn("html", { w: 400, h: 400, style: {} }),
      drawn("popover", {
        parent: 0,
        x,
        style: { position: "absolute" },
        placed: true,
        ...more,
      }),
      drawn("words", { parent: 1, x, w: 50, style: {} }),
    ];
    expect(found(page(10, {}), page(30, {}))).toEqual([
      ["popover", "moved sideways by 20"],
    ]);
    const css = { position: "absolute", "css left": "30px" };
    expect(
      found(page(10, {}), page(30, { placed: false, style: css })).join(),
    ).toContain("popover");
  });

  it("says nothing about an element that only moved", () => {
    expect(found([drawn("a")], [drawn("a", { y: 40 })])).toEqual([]);
  });

  it("blames the row that grew, not the form around it", () => {
    const form = (h: number) =>
      drawn("form", { w: 300, h, slots: [], style: {} });
    expect(
      found(
        [form(200), drawn("row", { y: 10, parent: 0 })],
        [form(220), drawn("row", { y: 10, h: 64, parent: 0 })],
      ),
    ).toEqual([["row", "height: 44 -> 64"]]);
  });

  it("reports a box that grew by itself: a gap has no element", () => {
    const form = (h: number) => drawn("form", { h });
    expect(found([form(200)], [form(232)])).toEqual([
      ["form", "height: 200 -> 232"],
    ]);
  });

  it("reports what is gone and what is new, and forgives rounding", () => {
    expect(
      found(
        [drawn("a"), drawn("b", { tag: "p" })],
        [drawn("a", { h: 45 }), drawn("c")],
      ),
    ).toEqual([
      ["b", "is gone"],
      ["c", "is new"],
    ]);
  });
});

describe("componentOfSlots", () => {
  it("takes the innermost slot and the longest name", () => {
    expect(componentOfSlots(["date-field-quick", "field"], KIT)).toBe(
      "date-field",
    );
    expect(componentOfSlots(["segmented-control"], KIT)).toBe(
      "SegmentedControl",
    );
    expect(componentOfSlots(["fieldset"], KIT)).toBeNull();
  });
});

describe("classify and grouped", () => {
  const list = causes(
    [drawn("a", { slot: "field" }), drawn("n", { slot: "field" })] as never,
    [
      drawn("a", { slot: "field", style: { borderTopColor: "blue" } }),
      drawn("n", { slot: "field", style: { borderTopColor: "green" } }),
    ] as never,
    KIT,
  );

  it("knows an announced difference", () => {
    const by = (components: string[]) =>
      classify(list, [{ id: "edges.1", components }]).map((f) => f.by);
    expect(by(["field"])).toEqual([["edges.1"], ["edges.1"]]);
    expect(by(["button"])).toEqual([[], []]);
  });

  it("only suspects a note about the component around unmarked content", () => {
    const [text] = classify(
      causes(
        [drawn("p")] as never,
        [drawn("p", { style: { color: "blue" } })] as never,
        KIT,
      ),
      [{ id: "edges.1", components: ["field"] }],
    );
    expect([text?.by, text?.possibly]).toEqual([[], ["edges.1"]]);
  });

  it("shows the same difference once, with its pages", () => {
    const [one] = classify(list, []);
    const groups = grouped([
      { page: "p1", finding: one! },
      { page: "p2", finding: one! },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ count: 2, pages: ["p1", "p2"] });
  });
});

describe("causes, in doubt", () => {
  const box = (h: number, over = {}) =>
    drawn("form", { w: 300, h, slots: [], style: {}, ...over });
  const row = (over = {}) => drawn("row", { y: 10, parent: 0, ...over });

  it("reports a box that grew more than its children, and names one", () => {
    expect(found([box(200), row()], [box(240), row({ h: 64 })])).toEqual([
      ["form", "height: 200 -> 240, possibly from inside: row"],
      ["row", "height: 44 -> 64"],
    ]);
  });

  it("reports a box whose own padding changed beside a changed child", () => {
    const list = found(
      [box(200, { style: { padding: "8px" } }), row()],
      [box(220, { style: { padding: "18px" } }), row({ h: 45 })],
    );
    expect(list).toEqual([
      ["form", "padding: 8px -> 18px; height: 200 -> 220"],
    ]);
  });

  it("reports a space that grew where no measure says why", () => {
    const two = (y: number) => [
      box(200),
      row(),
      drawn("next", { y, parent: 0 }),
    ];
    expect(found(two(60), two(72))).toEqual([["next", "space above: 6 -> 18"]]);
  });

  it("subtracts noise per element and property", () => {
    const a = [drawn("clock", { style: { color: "red" } })];
    const again = [drawn("clock", { w: 130, style: { color: "red" } })];
    const after = [drawn("clock", { w: 120, style: { color: "blue" } })];
    const run = (b: object[]) => causes(a as never, b as never, KIT);
    const { left, dropped } = withoutNoise(run(after), run(again));
    expect(left.map((c) => c.what)).toEqual([["color: red -> blue"]]);
    expect(dropped.map((c) => c.what)).toEqual([["width: 100 -> 120"]]);
  });
});

describe("match", () => {
  const pairs = (a: object[], b: object[]) => match(a as never, b as never).to;
  const list = drawn("list", { h: 400, text: "", tag: "ul" });
  const item = (text: string, y: number, over = {}) =>
    drawn(text, { tag: "li", parent: 0, y, ...over });

  it("pairs a new data-slot and a changed text", () => {
    const a = [list, item("Save", 0), item("Close", 50, { slot: "x" })];
    const b = [
      list,
      item("Save", 0, { slot: "button" }),
      item("Cancel", 50, { slot: "x" }),
    ];
    expect(pairs(a, b)).toEqual([0, 1, 2]);
    expect(found(a, b)).toEqual([["Close", 'text: "Close" -> "Cancel"']]);
  });

  it("keeps the pairs when a duplicate text comes in between", () => {
    const row = (name: string, y: number, parent: number) => [
      item(name, y, { text: "", slot: "row" }),
      drawn("Edit", { tag: "button", parent, y }),
    ];
    const a = [list, ...row("Ann", 0, 1), ...row("Bob", 50, 3)];
    const b = [
      list,
      ...row("Ann", 0, 1),
      ...row("Abe", 50, 3),
      ...row("Bob", 100, 5),
    ];
    expect(pairs(a, b)).toEqual([0, 1, 2, 5, 6]);
    expect(found(a, b)).toEqual([["Abe", "is new"]]);
  });

  it("pairs by place what has another parent, and reports the rest once", () => {
    const a = [list, item("x", 0, { text: "" })];
    const b = [
      list,
      drawn("wrap", { tag: "section", parent: 0, text: "", y: 200 }),
      item("y", 4, { text: "", parent: 1 }),
      drawn("in", { tag: "b", parent: 1, y: 210 }),
    ];
    expect(pairs(a, b)).toEqual([0, 2]);
    const once = found([list], [list, ...b.slice(1)]);
    expect(once).toEqual([["wrap", "is new"]]);
  });
});

describe("looksBetween", () => {
  const look = (id: string, version: string) => ({ id, version });
  const shot = (version: string, looks: Record<string, string> = {}) => ({
    version,
    looks: Object.fromEntries(
      Object.entries(looks).map(([id, state]) => [id, { state }]),
    ),
  });
  it("takes the versions in between and what each side holds differently", () => {
    const looks = [
      look("old.1", "1.0.0"),
      look("late.1", "1.1.0"),
      look("kept.1", "2.0.0"),
      look("new.1", "2.0.0"),
      look("far.1", "3.0.0"),
      look("next.1", "Unreleased"),
    ];
    const got = looksBetween(
      looks,
      shot("1.2.0", { "old.1": "taken", "late.1": "kept" }),
      shot("2.0.0", {
        "old.1": "taken",
        "late.1": "taken",
        "kept.1": "kept",
      }),
    );
    expect(got.map((l) => l.id)).toEqual(["late.1", "new.1", "next.1"]);
  });
});

describe("measure", () => {
  it("lists margins, every border and corner, outline, type and transform", () => {
    const names = Object.values(FACTS).flatMap((f) => Object.keys(f));
    for (const p of [
      "margin-top",
      "borderBottomWidth",
      "borderLeftStyle",
      "borderBottomRightRadius",
      "outlineWidth",
      "fontFamily",
      "textDecorationLine",
      "textAlign",
      "transform",
    ])
      expect(names).toContain(p);
  });

  it("measures the page, a bare icon and what ::before paints", () => {
    const plain = {
      visibility: "visible",
      backgroundColor: "rgba(0, 0, 0, 0)",
      backgroundImage: "none",
      boxShadow: "none",
      content: "none",
      getPropertyValue: () => "",
      ...Object.fromEntries(
        [
          "borderTop",
          "borderRight",
          "borderBottom",
          "borderLeft",
          "outline",
        ].map((l) => [`${l}Style`, "none"]),
      ),
    };
    const element = (tag: string, style: object, before = {}, inner = "") => ({
      tagName: tag,
      parentElement: null as unknown,
      childNodes: [],
      textContent: "",
      innerHTML: inner,
      style: { getPropertyValue: () => "" },
      css: { ...plain, ...style },
      before: { ...plain, ...before },
      closest(this: unknown, t: string) {
        return t === tag ? this : null;
      },
      getAttribute: () => null,
      getBoundingClientRect: () => ({ x: 0, y: 0, width: 20, height: 20 }),
    });
    const html = element("HTML", {});
    const body = element("BODY", { backgroundColor: "white" });
    const div = element("DIV", {}, { content: '""', backgroundColor: "red" });
    const item = element("li", { display: "list-item", listStyleType: "disc" });
    const svg = element("svg", {}, {}, '<path id="a1" d="M0 0"></path>');
    body.parentElement = html;
    div.parentElement = svg.parentElement = item.parentElement = body;
    const page = globalThis as Record<string, unknown>;
    page["document"] = {
      documentElement: html,
      body: Object.assign(body, { querySelectorAll: () => [div, svg, item] }),
    };
    page["scrollY"] = 0;
    page["getComputedStyle"] = (e: typeof html, pseudo?: string): object =>
      pseudo === "::before" ? e.before : pseudo ? plain : e.css;
    try {
      const got = measure(FACTS);
      expect(got.map((d) => [d.tag, d.parent, d.draws])).toEqual([
        ["html", -1, false],
        ["body", 0, true],
        ["div", 1, true],
        ["svg", 1, true],
        ["li", 1, true],
      ]);
      expect(got[1]?.style["backgroundColor"]).toBe("white");
      expect(got[2]?.style["::before backgroundColor"]).toBe("red");
      const was = got[3]?.style["drawing"];
      svg.innerHTML = '<path id="b2" d="M0 0"></path>';
      expect(measure(FACTS)[3]?.style["drawing"]).toBe(was);
      svg.innerHTML = '<path id="b2" d="M9 9"></path>';
      expect(measure(FACTS)[3]?.style["drawing"] === was).toBe(false);
    } finally {
      for (const k of ["document", "scrollY", "getComputedStyle"])
        delete page[k];
    }
  });
});

/** A picture of coloured boxes on white; each row takes another filter. */
type Paint = [x: number, y: number, w: number, h: number, rgb: number];
function png(width: number, height: number, boxes: Paint[]) {
  const pixel = (x: number, y: number) =>
    boxes.reduce(
      (c, [bx, by, w, h, rgb]) =>
        x >= bx && x < bx + w && y >= by && y < by + h ? rgb : c,
      0xffffff,
    );
  const byte = (x: number, y: number, c: number) =>
    x < 0 || y < 0 ? 0 : (pixel(x, y) >> (16 - 8 * c)) & 255;
  const rows: number[] = [];
  for (let y = 0; y < height; y++) {
    const filter = y % 5;
    rows.push(filter);
    for (let x = 0; x < width; x++)
      for (let c = 0; c < 3; c++) {
        const [l, u, k] = [
          byte(x - 1, y, c),
          byte(x, y - 1, c),
          byte(x - 1, y - 1, c),
        ];
        const p = l + u - k;
        const [dl, du, dk] = [l, u, k].map((v) => Math.abs(p - v)) as [
          number,
          number,
          number,
        ];
        const paeth = dl <= du && dl <= dk ? l : du <= dk ? u : k;
        const guess = [0, l, u, (l + u) >> 1, paeth][filter] ?? 0;
        rows.push((byte(x, y, c) - guess) & 255);
      }
  }
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length);
    head.write(type, 4, "latin1");
    return Buffer.concat([head, data, Buffer.alloc(4)]);
  };
  const size = Buffer.alloc(13);
  size.writeUInt32BE(width);
  size.writeUInt32BE(height, 4);
  size.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", size),
    chunk("IDAT", deflateSync(Buffer.from(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const temp = mkdtempSync(join(tmpdir(), "aurora-scan-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
let folders = 0;

const ENTRIES = [
  {
    slug: "edges",
    title: "Edges",
    version: "2.0.0",
    changes: [
      { components: ["field"], look: "changed", was: "Grey.", now: "Blue." },
    ],
  },
  {
    slug: "old",
    title: "Old",
    version: "1.0.0",
    changes: [{ components: ["button"], look: "changed", was: "A", now: "B" }],
  },
];
const TOKENS = {
  slug: "ink",
  title: "Ink",
  version: "2.0.0",
  changes: [
    { components: ["tokens"], look: "changed", was: "Pale.", now: "Dark." },
  ],
};

type Side = {
  elements?: object[];
  paint?: Paint[];
  failed?: string;
  facts?: string[];
};
/** Writes the pages of a scan and compares them. */
async function run(
  sides: Record<string, Record<string, Side>>,
  { argv = [] as string[], entries = ENTRIES, spoil = (_: string) => {} } = {},
) {
  const cwd = join(temp, String(folders++));
  const out = join(cwd, ".aurora/scan");
  for (const [side, pages] of Object.entries(sides)) {
    mkdirSync(join(out, side), { recursive: true });
    for (const [
      page,
      { elements = [], paint = [], failed, facts },
    ] of Object.entries(pages)) {
      const aurora = { version: side === "after" ? "2.0.0" : "1.0.0" };
      writeFileSync(
        join(out, side, `${page}.json`),
        JSON.stringify(
          failed
            ? { failed }
            : {
                aurora: { ...aurora, looks: {} },
                view: 100,
                scroll: 0,
                cut: false,
                elements,
                facts,
              },
        ),
      );
      if (!failed)
        writeFileSync(join(out, side, `${page}.png`), png(100, 100, paint));
    }
  }
  spoil(out);
  const lines: string[] = [];
  const code = await main(["compare", ...argv], {
    cwd,
    entries: entries as never,
    version: "2.0.0",
    kit: { components: KIT },
    log: (l: string) => lines.push(l),
  });
  return { code, text: lines.join("\n") };
}

const PAGE = "home.390.light";
const root = drawn("html", {
  tag: "html",
  text: "",
  slots: [],
  style: {},
  h: 100,
  draws: false,
});
const part = (key: string, y: number, over: object = {}) =>
  drawn(key, { parent: 0, x: 10, w: 40, h: 20, y, slots: [], ...over });
const both = (before: Side, after: Side, noise?: Side) => ({
  before: { [PAGE]: before },
  after: { [PAGE]: after },
  ...(noise ? { noise: { [PAGE]: noise } } : {}),
});

describe("the pictures", () => {
  it("are read as the browser wrote them, with every filter", () => {
    const { width, pixels } = readPng(png(9, 10, [[2, 1, 5, 7, 0x123456]]));
    const rgb = (x: number, y: number) => {
      const v = pixels[y * width + x] ?? 0;
      return [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24];
    };
    for (const y of [1, 2, 3, 4, 5, 6, 7])
      expect(rgb(4, y)).toEqual([0x12, 0x34, 0x56, 255]);
    expect(rgb(8, 9)).toEqual([255, 255, 255, 255]);
  });

  const field = (color: string, h = 20) =>
    part("field", 5, { slots: ["field"], h, style: { color } });

  it("show a difference beside an announced one", async () => {
    const { code, text } = await run(
      both(
        { elements: [root, field("a"), part("icon", 60)] },
        {
          elements: [root, field("b"), part("icon", 60)],
          paint: [
            [12, 7, 9, 9, 0xff],
            [20, 65, 4, 3, 0xff0000],
          ],
        },
      ),
    );
    expect(code).toBe(1);
    expect(text).toContain("Not announced:");
    expect(text).toContain('"icon (4 x 3 px at 20,65 before)"');
    expect(text).not.toContain('"field (');
  });

  it("follow an element that moved, and find the one that differs there", async () => {
    const before = {
      elements: [root, field("a"), part("one", 40), part("two", 65)],
      paint: [
        [12, 42, 5, 5, 0xff],
        [12, 67, 5, 5, 0xff],
      ] as Paint[],
    };
    const elements = [root, field("b", 28), part("one", 48), part("two", 73)];
    const same = await run(
      both(before, {
        elements,
        paint: [
          [12, 50, 5, 5, 0xff],
          [12, 75, 5, 5, 0xff],
        ],
      }),
    );
    expect(same.code).toBe(0);
    const other = await run(
      both(before, {
        elements,
        paint: [
          [12, 50, 5, 5, 0xff],
          [12, 75, 5, 5, 0xff00],
        ],
      }),
    );
    expect(other.code).toBe(1);
    expect(other.text).toContain('"two (5 x 5 px at 12,67 before)"');
    expect(other.text).not.toContain('"one (');
  });

  it("leave out only the place that two rounds of before paint differently", async () => {
    const elements = [root, part("a", 5), part("b", 60)];
    const clock: Paint = [12, 7, 5, 5, 0xff];
    const noise = { elements, paint: [clock] };
    const quiet = await run(both({ elements }, noise, noise));
    expect(quiet.code).toBe(0);
    expect(quiet.text).toContain("left out there");
    const loud = await run(
      both(
        { elements },
        { elements, paint: [clock, [12, 62, 5, 5, 1]] },
        noise,
      ),
    );
    expect(loud.code).toBe(1);
    expect(loud.text).toContain('"b (5 x 5 px');
  });

  it("know what lies under and over by z-index, not by position alone", async () => {
    const ground = (color: string) =>
      part("ground", 0, {
        x: 0,
        w: 100,
        h: 100,
        slots: ["field"],
        style: { position: "fixed", zIndex: "-1", backgroundColor: color },
      });
    const { code, text } = await run(
      both(
        { elements: [root, ground("a"), part("photo", 40, { tag: "img" })] },
        {
          elements: [root, ground("b"), part("photo", 40, { tag: "img" })],
          paint: [[12, 42, 9, 9, 0xff]],
        },
      ),
    );
    expect(code).toBe(1);
    expect(text).toContain('"photo (9 x 9 px');
  });

  it("book a line that shows through to the element that drew it", async () => {
    const frame = (borderTopColor: string) =>
      part("frame", 5, {
        slots: ["field"],
        style: { borderTopColor, borderTopWidth: "1px" },
      });
    const input = part("input", 5, { parent: 1 });
    const line: Paint = [10, 5, 40, 1, 0xff];
    const quiet = await run(
      both(
        { elements: [root, frame("a"), input] },
        { elements: [root, frame("b"), input], paint: [line] },
      ),
    );
    expect(quiet.code).toBe(0);
    const loud = await run(
      both(
        { elements: [root, frame("a"), input] },
        {
          elements: [root, frame("b"), input],
          paint: [line, [20, 14, 5, 3, 0xff]],
        },
      ),
    );
    expect(loud.code).toBe(1);
    expect(loud.text).toContain('"input (5 x 3 px');
  });

  it("forgive a step of colour nobody sees", async () => {
    const elements = [root, part("a", 5)];
    const of = (rgb: number) => ({
      elements,
      paint: [[12, 7, 9, 9, rgb]] as Paint[],
    });
    expect((await run(both(of(0x808080), of(0x828482)))).code).toBe(0);
    expect((await run(both(of(0x808080), of(0x808880)))).code).toBe(1);
  });

  it("forgive a smoothed edge, never a line that got thicker, moved or went", async () => {
    const elements = [root, part("a", 5, { h: 40, w: 60 })];
    const code = async (before: Paint[], after: Paint[]) =>
      (await run(both({ elements, paint: before }, { elements, paint: after })))
        .code;
    const line = (y: number, h: number): Paint => [20, y, 30, h, 0];
    const stem = (x: number, w: number): Paint => [x, 12, w, 20, 0];
    expect(await code([line(20, 1)], [line(20, 2)])).toBe(1);
    expect(await code([line(20, 1)], [line(19, 3)])).toBe(1);
    expect(await code([line(20, 2)], [line(19, 4)])).toBe(1);
    expect(await code([line(20, 1)], [line(21, 1)])).toBe(1);
    expect(await code([stem(30, 1)], [stem(30, 2)])).toBe(1);
    expect(await code([stem(30, 2)], [stem(30, 3)])).toBe(1);
    const areas: Paint[] = [[20, 10, 30, 10, 0]];
    expect(await code([...areas, [20, 20, 30, 1, 0x808080]], areas)).toBe(1);
    expect(
      await code(
        [...areas, [20, 20, 30, 1, 0xff0000]],
        [...areas, [20, 20, 30, 1, 0x00ff00]],
      ),
    ).toBe(1);
    // The row where a curve is smoothed: a fifth of the contrast.
    expect(
      await code(
        [...areas, [20, 20, 30, 1, 0x808080]],
        [...areas, [20, 20, 30, 1, 0xb0b0b0]],
      ),
    ).toBe(0);
  });

  it("still see the rest of a page something is gone from", async () => {
    const a = part("a", 5);
    const dot: Paint = [15, 8, 12, 12, 0];
    const { text } = await run(
      both(
        { elements: [root, a, part("p", 60)] },
        { elements: [root, a], paint: [dot] },
      ),
    );
    expect(text).toContain("is gone");
    expect(text).toContain('"a (12 x 12 px');
  });

  it("leave out a fact only one of the two scans measured", async () => {
    const mark = { "::after height": "2px", "::after content": '""' };
    const one = (style: object) => [root, part("a", 5, { style })];
    const before = { elements: one({ "::after content": '""' }) };
    const facts = KNOWN.filter((f) => !f.startsWith("::"));
    const after = { elements: one(mark), facts: KNOWN };
    const other = await run(both({ ...before, facts }, after));
    expect(other.code).toBe(0);
    expect(other.text).toContain("only one of the two scans measured");
    expect((await run(both({ ...before, facts: KNOWN }, after))).code).toBe(1);
  });

  it("name a wide inset shadow over what stands inside", async () => {
    const box = (color: string) =>
      part("box", 5, {
        h: 40,
        slots: ["field"],
        style: { boxShadow: `${color} 0px 0px 0px 90px inset` },
      });
    const icon = part("icon", 15, { parent: 1, x: 20, w: 16, h: 16 });
    const { text } = await run(
      both(
        { elements: [root, box("rgb(1, 1, 1)"), icon] },
        {
          elements: [root, box("rgb(9, 9, 9)"), icon],
          paint: [[20, 15, 16, 16, 0]],
        },
      ),
    );
    expect(text).toContain('inside "box"');
  });

  it("see what stands inside a round line, and name a shadow over a neighbour", async () => {
    const round = (borderTopColor: string) =>
      part("round", 10, {
        w: 40,
        h: 40,
        slots: ["field"],
        style: {
          borderTopColor,
          borderTopWidth: "1px",
          borderTopLeftRadius: "9999px",
        },
      });
    const icon = part("icon", 22, { parent: 1, x: 22, w: 16, h: 16 });
    const inside = await run(
      both(
        { elements: [root, round("a"), icon], paint: [[22, 29, 16, 2, 0]] },
        { elements: [root, round("b"), icon], paint: [[22, 22, 16, 16, 0]] },
      ),
    );
    expect(inside.code).toBe(1);
    expect(inside.text).toContain('"icon (');
    const card = (alpha: string) =>
      part("card", 10, {
        slots: ["field"],
        style: { boxShadow: `rgba(0, 0, 0, ${alpha}) 0px 0px 20px 0px` },
      });
    const elements = (alpha: string) => [root, card(alpha), part("next", 32)];
    const { text } = await run(
      both(
        { elements: elements("0.1") },
        { elements: elements("0.2"), paint: [[14, 34, 8, 8, 0]] },
      ),
    );
    expect(text).toContain("Not fully checked:");
    expect(text).toContain('inside "card"');
  });

  it("give what a scroller cuts off to what lies there", async () => {
    const elements = [
      root,
      part("list", 0, { h: 30, style: { overflowY: "auto" }, draws: false }),
      part("row", 20, { parent: 1, h: 40 }),
      part("below", 35),
    ];
    const order = [elements[0]!, elements[3]!, elements[1]!, elements[2]!].map(
      (d, i) => (i === 3 ? { ...d, parent: 2 } : d),
    );
    const { text } = await run(
      both(
        { elements: order },
        { elements: order, paint: [[12, 40, 5, 5, 0xff]] },
      ),
    );
    expect(text).toContain('"below (5 x 5 px');
  });

  it("use a second round only with the version it was taken for", async () => {
    const it1 = (color: string) => ({ elements: [root, field(color)] });
    const { code, text } = await run(both(it1("a"), it1("b"), it1("c")), {
      entries: [],
      spoil: (out) => {
        const file = join(out, "noise", `${PAGE}.json`);
        writeFileSync(
          file,
          readFileSync(file, "utf8").replace("1.0.0", "0.9.0"),
        );
      },
    });
    expect(code).toBe(1);
    expect(text).toContain("field: color: a -> b");
    expect(text).toContain("of another version");
  });

  it("say where a changed background keeps them from telling", async () => {
    const card = (backgroundColor: string) =>
      part("card", 5, { slots: ["field"], h: 60, style: { backgroundColor } });
    const inside = part("icon", 10, { parent: 1 });
    const { code, text } = await run(
      both(
        { elements: [root, card("a"), inside] },
        { elements: [root, card("b"), inside], paint: [[10, 5, 40, 60, 0xff]] },
      ),
    );
    expect(code).toBe(0);
    expect(text).toContain('inside "card"');
    expect(text).toContain("that could be compared is announced");
  });
});

describe("compare", () => {
  const styled = (component: string, color: string) => ({
    elements: [root, part("it", 5, { slots: [component], style: { color } })],
  });

  it("prints what the note says beside what was measured", async () => {
    const { code, text } = await run(
      both(styled("field", "a"), styled("field", "b")),
    );
    expect(code).toBe(0);
    expect(text).toMatch(
      /Announced: check[^\n]*\n {2}edges\.1 \(field\)\n {4}was: Grey\.\n {4}now: Blue\.\n {4}measured: field: color: a -> b/,
    );
  });

  it("does not ask a look both sides already had", async () => {
    const { code, text } = await run(
      both(styled("button", "a"), styled("button", "b")),
    );
    expect(code).toBe(1);
    expect(text).toContain("Not announced:\n  button: color: a -> b");
  });

  it("lists for judgement what a shared part may have changed", async () => {
    const { code, text } = await run(
      both(styled("button", "a"), styled("button", "b")),
      { entries: [...ENTRIES, TOKENS] },
    );
    expect(code).toBe(1);
    expect(text).toMatch(/Possibly announced[^\n]*\n {2}ink\.1 \(tokens\)/);
    expect(text).not.toContain("Not announced:");
  });

  it("lists pages missing or failed on either and on both sides", async () => {
    const ok = { elements: [root] };
    const { code, text } = await run({
      before: { [PAGE]: ok, "a.390.light": ok, "b.390.light": { failed: "x" } },
      after: { [PAGE]: ok, "b.390.light": { failed: "answered 500" } },
    });
    expect(code).toBe(1);
    expect(text).toContain("a.390.light: after never taken");
    expect(text).toContain("b.390.light: before x");
    expect(text).toContain("b.390.light: after answered 500");
    expect(text).toContain("shoot --side after --only a,b");
  });

  it("stops with one sentence on a usage error", async () => {
    const ok = both({ elements: [root] }, { elements: [root] });
    const typo = await run(ok, { argv: ["--only", "hme"] });
    expect([typo.code, typo.text]).toEqual([
      2,
      "--only hme matches no surface. There are: home",
    ]);
    const gone = await run(ok, {
      spoil: (out) => rmSync(join(out, "after", `${PAGE}.png`)),
    });
    expect(gone.code).toBe(2);
    expect(gone.text).toMatch(
      /\.png is missing: run .*--side after --only home\.$/,
    );
    expect((await run({})).code).toBe(2);
    expect((await run(ok, { argv: ["--what"] })).code).toBe(2);
  });
});

describe("shoot", () => {
  it("tells an error page and a redirect from the page asked for", () => {
    const at = "http://a.test/list";
    expect(pageProblem(at, `${at}/?q=1`, 200)).toBeNull();
    expect(pageProblem(at, at, 404)).toBe("answered 404");
    expect(pageProblem(at, "http://a.test/login", 200)).toContain("/login");
    expect(pageProblem(at, "http://b.test/list", 200)).toContain("b.test");
    expect(pageProblem(`${at}?q=a`, at, 200)).toContain("q=a");
    expect(pageProblem(`${at}#/a`, `${at}#/login`, 200)).toContain("#/login");
    expect(pageProblem(at, `${at}#top`, 200)).toBeNull();
  });

  /** An app folder and a browser that answers from a table. */
  const app = (
    config: string | null,
    pages: Record<string, [number, string]>,
  ) => {
    const cwd = join(temp, String(folders++));
    mkdirSync(join(cwd, ".aurora/scan/after"), { recursive: true });
    if (config !== null)
      writeFileSync(join(cwd, ".aurora/surfaces.mjs"), config);
    const newPage = () => {
      let url = "";
      return {
        setDefaultTimeout() {},
        async goto(to: string) {
          const [status, end] = pages[new URL(to).pathname] ?? [404, "/"];
          url = `http://a.test${end}`;
          return { status: () => status };
        },
        url: () => url,
        evaluate: async (_: unknown, facts?: unknown) => (facts ? [] : 0),
        async waitForTimeout() {},
        async screenshot({ path }: { path: string }) {
          writeFileSync(path, "png");
        },
      };
    };
    const chromium = {
      launch: async () => ({
        newContext: async () => ({ newPage, async close() {} }),
        async close() {},
      }),
    };
    const lines: string[] = [];
    const shoot = (more: string[] = [], browser: object = { chromium }) =>
      main(
        [
          "shoot",
          "--side",
          "after",
          "--widths",
          "390",
          "--schemes",
          "light",
          ...more,
        ],
        {
          cwd,
          entries: [],
          version: "2.0.0",
          log: (l) => lines.push(l),
          ...browser,
        },
      );
    return { cwd, shoot, lines };
  };
  const CONFIG = `export const sides = { after: "http://a.test" };
export const surfaces = [
  { name: "ok", path: "/ok" },
  { name: "moved", path: "/old", finalPath: "/new" },
  { name: "gone", path: "/gone" },
  { name: "login", path: "/private" },
];`;

  it("fails those pages, clears their old files and records versions and looks", async () => {
    const { cwd, shoot, lines } = app(CONFIG, {
      "/ok": [200, "/ok"],
      "/old": [200, "/new"],
      "/gone": [404, "/gone"],
      "/private": [200, "/login"],
    });
    const file = (name: string) => join(cwd, ".aurora/scan/after", name);
    writeFileSync(file("gone.390.light.png"), "old");
    writeFileSync(file("gone.390.light.json"), "[]");
    writeFileSync(
      join(cwd, ".aurora/looks.json"),
      '{"version":"2.0.0","looks":{"a.1":{"state":"kept"}}}',
    );
    expect(await shoot()).toBe(1);
    expect(lines.join("\n")).toContain("2 of 4 taken");
    expect(lines.join("\n")).toContain("--only gone,login");
    expect(existsSync(file("gone.390.light.png"))).toBe(false);
    const read = (name: string) => JSON.parse(readFileSync(file(name), "utf8"));
    expect(read("gone.390.light.json").failed).toContain("404");
    expect(read("login.390.light.json").failed).toContain("/login");
    expect(read("ok.390.light.json").aurora).toEqual({
      version: "2.0.0",
      looks: { "a.1": { state: "kept" } },
    });
  });

  /** A browser with one page that says how it was treated. */
  const onePage = (page: object) => ({
    chromium: {
      launch: async () => ({
        newContext: async () => ({
          newPage: () => ({
            setDefaultTimeout() {},
            goto: async () => ({ status: () => 200 }),
            url: () => "http://a.test/ok",
            async waitForTimeout() {},
            ...page,
          }),
          async close() {},
        }),
        async close() {},
      }),
    },
  });
  const ONE = `export const sides = { before: "http://a.test", after: "http://a.test" };
export const surfaces = [{ name: "ok", path: "/ok" }];`;

  it("makes room until a scroller inside hides nothing, or says it did not", async () => {
    for (const [content, cut] of [
      [(h: number) => Math.min(h + 1000, 2600), false],
      [(h: number) => h + 1000, true],
    ] as const) {
      const { cwd, shoot } = app(ONE, {});
      let window = 844;
      let full: unknown;
      const code = await shoot(
        [],
        onePage({
          async setViewportSize({ height }: { height: number }) {
            window = height;
          },
          evaluate: async (f: { name: string }, facts?: unknown) =>
            facts
              ? []
              : f.name === "hiddenHeight"
                ? content(window) - window
                : window,
          async screenshot(o: { path: string; fullPage: boolean }) {
            full = o.fullPage;
            writeFileSync(o.path, "png");
          },
        }),
      );
      const file = join(cwd, ".aurora/scan/after/ok.390.light.json");
      expect([code, full]).toEqual([0, true]);
      expect(JSON.parse(readFileSync(file, "utf8")).cut).toBe(cut);
    }
  });

  it("notices a page that sends the visitor away after it loaded", async () => {
    const { shoot, lines } = app(ONE, {});
    let asked = 0;
    const page = {
      url: () => `http://a.test/${asked++ ? "login" : "ok"}`,
      evaluate: async (_: unknown, facts?: unknown) => (facts ? [] : 0),
    };
    expect(await shoot([], onePage(page))).toBe(1);
    expect(lines.join("\n")).toContain("ended at /login");
  });

  it("forgets the second round when before is taken again", async () => {
    const { cwd, shoot } = app(ONE, { "/ok": [200, "/ok"] });
    const old = join(cwd, ".aurora/scan/noise/ok.390.light.json");
    mkdirSync(join(cwd, ".aurora/scan/noise"));
    writeFileSync(old, "{}");
    expect(await shoot(["--side", "before"])).toBe(0);
    expect(existsSync(old)).toBe(false);
  });

  it("stops with one sentence on a config or a browser that is not there", async () => {
    // Not the real lookup: pnpm's bin shims set NODE_PATH, and it finds this repository's own.
    const absent = {
      require: () => {
        throw new Error("absent");
      },
    };
    const cases: [string | null, string[], object | undefined, string][] = [
      [null, [], undefined, "surfaces.mjs is missing"],
      ["export const = 1", [], undefined, "does not load"],
      ["export const surfaces = []", [], undefined, "sides.after"],
      [CONFIG, ["--only", "nope"], undefined, "matches no surface"],
      [
        ONE.replace("}]", '}, { name: "ok", path: "/b" }]'),
        [],
        undefined,
        '"ok"',
      ],
      [ONE.replace('"ok"', '"a/b"'), [], undefined, '"a/b"'],
      [CONFIG, [], absent, "Playwright is not installed"],
    ];
    for (const [config, more, browser, says] of cases) {
      const { shoot, lines } = app(config, {});
      expect(await shoot(more, browser)).toBe(2);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain(says);
    }
  });
});

describe("--help", () => {
  it("shows the form of the config", async () => {
    const out: string[] = [];
    expect(await main(["--help"], { log: (l: string) => out.push(l) })).toBe(0);
    expect(out.join()).toContain("export const surfaces");
  });
});
