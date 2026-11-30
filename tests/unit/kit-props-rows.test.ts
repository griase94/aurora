// @vitest-environment node
/**
 * Which arg rows are a component's own and which are inherited HTML:
 * the API chapter lists Aurora's props first and folds the rest away.
 */
import { describe, expect, it } from "vitest";
import {
  partRows,
  splitRows,
  withDefaults,
  withoutCategory,
  type Rows,
} from "../../apps/docs/.storybook/blocks/rows";

const own = (name: string) => ({
  [name]: { table: { category: "properties" } },
});

describe("splitRows", () => {
  it("a row with a category is the component's own", () => {
    const rows: Rows = { ...own("variant"), disabled: {}, ...own("size") };
    const { own: o, inherited } = splitRows(rows);
    expect(Object.keys(o)).toEqual(["variant", "size"]);
    expect(Object.keys(inherited)).toEqual(["disabled"]);
  });

  it("a row without a category is inherited and keeps its order", () => {
    const { inherited } = splitRows({
      href: {},
      ...own("variant"),
      children: { table: {} },
    });
    expect(Object.keys(inherited)).toEqual(["href", "children"]);
  });

  it("a row the docgen disabled is dropped from both", () => {
    const { own: o, inherited } = splitRows({
      ...own("variant"),
      ref: { table: { disable: true } },
      hidden: { table: { disable: true, category: "properties" } },
    });
    expect(Object.keys(o)).toEqual(["variant"]);
    expect(inherited).toEqual({});
  });

  it("with no own row at all, everything counts as own and nothing folds away", () => {
    const { own: o, inherited } = splitRows({ a: {}, b: { table: {} } });
    expect(Object.keys(o)).toEqual(["a", "b"]);
    expect(inherited).toEqual({});
  });
});

describe("splitRows with the props kit-gen read off the source", () => {
  it("a row the docgen filed under the component but the source never declares is inherited (DrillLink, QuietAction, Label)", () => {
    const rows: Rows = {
      ...own("tone"),
      ...own("href"),
      ...own("aria-label"),
      ...own("fold"),
    };
    const { own: o, inherited } = splitRows(rows, new Set(["tone", "fold"]));
    expect(Object.keys(o)).toEqual(["tone", "fold"]);
    expect(Object.keys(inherited)).toEqual(["href", "aria-label"]);
  });

  it("falls back to the category rule when the declared names match no row (a compound's Root)", () => {
    const rows: Rows = { ...own("open"), ...own("onOpenChange") };
    const { own: o, inherited } = splitRows(
      rows,
      new Set(["size", "placement"]),
    );
    expect(Object.keys(o)).toEqual(["open", "onOpenChange"]);
    expect(inherited).toEqual({});
  });

  it("a match on children alone does not make the source usable: the category rule decides (Dialog, Sheet)", () => {
    // Dialog's `source` is dialog-content.svelte, whose props are Content's;
    // `children` matched, and open / onOpenChange folded away as inherited.
    const rows: Rows = {
      ...own("children"),
      ...own("open"),
      ...own("onOpenChange"),
    };
    const { own: o, inherited } = splitRows(
      rows,
      new Set(["children", "size", "placement"]),
    );
    expect(Object.keys(o)).toEqual(["children", "open", "onOpenChange"]);
    expect(inherited).toEqual({});
  });

  it("with the Root's own props declared, a row without a category is still the Root's", () => {
    const rows: Rows = {
      ...own("children"),
      open: { table: {} },
      onOpenChange: { table: {} },
      class: {},
    };
    const { own: o, inherited } = splitRows(
      rows,
      new Set(["open", "onOpenChange", "children"]),
    );
    expect(Object.keys(o)).toEqual(["children", "open", "onOpenChange"]);
    expect(Object.keys(inherited)).toEqual(["class"]);
  });

  it("is the category rule alone while the names load", () => {
    const rows: Rows = { ...own("a"), ...own("b") };
    expect(Object.keys(splitRows(rows, null).own)).toEqual(["a", "b"]);
  });
});

describe("withoutCategory", () => {
  it("drops the category and keeps every other field", () => {
    const rows = withoutCategory({
      variant: {
        description: "x",
        table: { category: "properties", type: { summary: "string" } },
      },
    });
    expect(rows.variant).toEqual({
      description: "x",
      table: { type: { summary: "string" } },
    });
  });

  it("gives a row without a table an empty one", () => {
    expect(withoutCategory({ a: {} }).a).toEqual({ table: {} });
  });
});

describe("platform passthroughs", () => {
  it("come last among the own rows: Aurora's props lead", () => {
    const { own: o } = splitRows({
      ...own("type"),
      ...own("ref"),
      ...own("variant"),
      ...own("size"),
      ...own("class"),
      ...own("loading"),
    });
    expect(Object.keys(o)).toEqual([
      "variant",
      "size",
      "loading",
      "type",
      "ref",
      "class",
    ]);
  });
});

describe("hidden rows (the public build's Studio knobs)", () => {
  it("a hidden row is in neither table, whatever its category", () => {
    const { own: o, inherited } = splitRows(
      { ...own("tone"), ...own("studioKnob"), href: {} },
      new Set(["tone", "studioKnob"]),
      new Set(["studioKnob", "href"]),
    );
    expect(Object.keys(o)).toEqual(["tone"]);
    expect(inherited).toEqual({});
  });

  it("without a hidden list every row stays", () => {
    const { own: o } = splitRows({ ...own("a"), ...own("b") }, null, null);
    expect(Object.keys(o)).toEqual(["a", "b"]);
  });
});

describe("partRows (a family's part)", () => {
  it("draws name, description, type, default and the required mark", () => {
    const rows = partRows([
      { name: "size", type: "DialogSize", required: false, default: '"md"' },
      {
        name: "children",
        type: "Snippet",
        required: true,
        description: "The content.",
      },
    ]);
    expect(Object.keys(rows)).toEqual(["size", "children"]);
    expect(rows.size).toMatchObject({
      name: "size",
      description: "",
      table: {
        type: { summary: "DialogSize" },
        defaultValue: { summary: '"md"' },
      },
    });
    expect((rows.size as { type: { required: boolean } }).type.required).toBe(
      false,
    );
    expect(
      (rows.children as { type: { required: boolean } }).type.required,
    ).toBe(true);
    expect(rows.children!.table).not.toHaveProperty("defaultValue");
  });
});

describe("withDefaults", () => {
  it("fills a default the docgen printed as ... or not at all, and keeps a real one", () => {
    const rows: Rows = {
      open: { table: { defaultValue: { summary: "..." } } },
      size: { table: {} },
      variant: { table: { defaultValue: { summary: '"outline"' } } },
    };
    const out = withDefaults(rows, {
      open: "false",
      size: '"md"',
      variant: '"solid"',
    });
    const at = (n: string) =>
      (out[n]!.table as { defaultValue?: { summary: string } }).defaultValue
        ?.summary;
    expect(at("open")).toBe("false");
    expect(at("size")).toBe('"md"');
    expect(at("variant")).toBe('"outline"');
    expect(withDefaults(rows, null)).toBe(rows);
  });
});
