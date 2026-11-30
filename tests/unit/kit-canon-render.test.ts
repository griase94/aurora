// @vitest-environment happy-dom
/**
 * The size canon renders a row that names no guard.
 *
 * A public build strips each canon row's `guard` (a test path, maintainer
 * content: `stripGuardProps` in apps/docs/.storybook/public-elide.ts). The
 * KitCanon block then must render the rows without a Guard column instead of
 * calling string methods on `undefined`, which crashed every public component
 * page with a canon. A row that keeps its guard still shows it.
 */
import { describe, expect, it, vi } from "vitest";
// react is the docs app's dependency, not the root's.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { stripMaintainerMeta } from "../../apps/docs/.storybook/public-elide";

const docsRequire = createRequire(
  resolve(__dirname, "../../apps/docs/package.json"),
);
const renderToStaticMarkup = docsRequire("react-dom/server")
  .renderToStaticMarkup as (element: unknown) => string;
const React = docsRequire("react") as {
  createElement: (type: unknown, props?: unknown, ...c: unknown[]) => unknown;
  Fragment: unknown;
};

let canon: { size: string; classes: string; guard?: string }[] = [];

vi.mock("../../apps/docs/.storybook/blocks/use-kit", () => ({
  useKitPage: () => ({
    kit: { canon },
    name: "X",
    folder: "pkg/x",
    idPrefix: "x",
    storyIds: [],
  }),
}));
vi.mock("../../apps/docs/.storybook/blocks/data", () => ({
  useCitations: () => ({}),
  currentCitation: (text: string) => text.replace(/:\d+/, ":1"),
}));
vi.mock("../../apps/docs/.storybook/blocks/parts", () => {
  const pass = ({ children }: { children?: unknown }) =>
    React.createElement(React.Fragment, null, children);
  return {
    Block: pass,
    ScrollRegion: pass,
    CodeText: ({ text }: { text: string }) => text,
  };
});

const { KitCanon } =
  // @ts-expect-error vitest compiles the docs app's .tsx; the root tsconfig has no jsx setting
  await import("../../apps/docs/.storybook/blocks/Canon");

const render = (rows: typeof canon) => {
  canon = rows;
  return renderToStaticMarkup(React.createElement(KitCanon));
};

describe("the size canon block", () => {
  it("renders rows without a guard and drops the Guard column", () => {
    const out = render([
      { size: "Field", classes: "h-11" },
      { size: "Card", classes: "p-6" },
    ]);
    expect(out).toContain("Field");
    expect(out).toContain("h-11");
    expect(out).not.toContain("<th>Guard");
    expect(out).not.toContain("kit-guard");
  });

  it("renders the canon of a stories file the public build elided", () => {
    const src = stripMaintainerMeta(
      '{ "size": "Field", "classes": "h-11", "guard": "tests/unit/a.test.ts: h-11" }',
    );
    const row = JSON.parse(src) as (typeof canon)[number];
    expect(row).toEqual({ size: "Field", classes: "h-11" });
    expect(() => render([row])).not.toThrow();
    expect(render([row])).toContain("h-11");
  });

  it("still shows a guard where a row names one", () => {
    const out = render([
      { size: "Field", classes: "h-11", guard: "a.test.ts:9 holds it" },
      { size: "Card", classes: "p-6" },
    ]);
    expect(out).toContain("<th>Guard</th>");
    expect(out).toContain("kit-guard");
    expect(out).toContain("a.test.ts");
    expect(out).toContain(":1 holds it");
  });
});
