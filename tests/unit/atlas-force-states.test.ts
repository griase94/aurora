import { describe, expect, it } from "vitest";
import {
  collectForcedRules,
  forceSelector,
  resolveNested,
  type RuleLike,
} from "../../apps/docs/src/lib/kit/showcase/stage/forceStates";

const H = ':is([data-force-state="hover"] *)';
const P = ':is([data-force-state="pressed"] *)';
const F = ':is([data-force-state="focus"] [data-force-target])';

describe("forceSelector", () => {
  it("replaces a plain pseudo-class in place", () => {
    expect(forceSelector(".btn:hover")).toBe(`.btn${H}`);
    expect(forceSelector(".btn:hover::before")).toBe(`.btn${H}::before`);
    expect(forceSelector(".group:hover .icon")).toBe(`.group${H} .icon`);
  });

  it("keeps selectors valid when the pseudo sits inside :is() or :has()", () => {
    expect(forceSelector(":is(:hover, [data-hovered]) > span")).toBe(
      `:is(${H}, [data-hovered]) > span`,
    );
    expect(forceSelector(".row-interactive:has(:focus-visible)::before")).toBe(
      `.row-interactive:has(${F})::before`,
    );
    expect(forceSelector(".press-scale:not(:disabled):active")).toBe(
      `.press-scale:not(:disabled)${P}`,
    );
  });

  it("leaves balanced parentheses in every output", () => {
    const inputs = [
      ".press-scale:not(:disabled):active",
      ":is(:hover, [data-hovered], :focus-visible)",
      ".hover\\:\\[background-position\\:var\\(--c-duo-shift\\)_0\\]:hover",
      'a[title=":hover("]:hover',
    ];
    for (const s of inputs) {
      const out = forceSelector(s)!;
      const open = out
        .replace(/\\./g, "")
        .replace(/"[^"]*"/g, "")
        .split("(").length;
      const close = out
        .replace(/\\./g, "")
        .replace(/"[^"]*"/g, "")
        .split(")").length;
      expect(open, out).toBe(close);
    }
  });

  it("skips selectors whose pseudo is negated, and selectors without one", () => {
    expect(forceSelector(".x:not(:hover)")).toBeNull();
    expect(forceSelector(".x:focus")).toBeNull();
    expect(forceSelector(".x:hover-like")).toBeNull();
    expect(forceSelector(".x")).toBeNull();
  });

  it("handles every member of a selector list", () => {
    expect(forceSelector(".a:hover, .b:active")).toBe(`.a${H}, .b${P}`);
  });
});

describe("resolveNested", () => {
  it("substitutes & and wraps a parent list in :is()", () => {
    expect(resolveNested("&:hover", ".btn")).toBe(".btn:hover");
    expect(resolveNested("&:hover", ".a, .b")).toBe(":is(.a, .b):hover");
    expect(resolveNested(".icon", ".btn")).toBe(".btn .icon");
  });
});

describe("collectForcedRules", () => {
  const style = (sel: string, css: string): RuleLike => ({
    cssText: `${sel} { ${css} }`,
    selectorText: sel,
    style: { cssText: css },
  });
  const group = (
    head: string,
    rules: RuleLike[],
    extra: Partial<RuleLike> = {},
  ): RuleLike => ({
    cssText: `${head} { … }`,
    cssRules: rules,
    ...extra,
  });

  it("keeps a layered rule in its layer, so a utility still beats it", () => {
    const out = collectForcedRules([
      {
        cssRules: [
          group(
            "@layer base",
            [style(":focus-visible", "outline: 2px solid red;")],
            { name: "base" },
          ),
        ],
      },
    ]);
    expect(out).toEqual([
      `@layer base { :is([data-force-state="focus"] [data-force-target]) { outline: 2px solid red; } }`,
    ]);
  });

  it("keeps a container query's condition and name", () => {
    const out = collectForcedRules([
      {
        cssRules: [
          group(
            "@container card (min-width: 20rem)",
            [style(".x:hover", "color: red;")],
            {
              conditionText: "(min-width: 20rem)",
            },
          ),
        ],
      },
    ]);
    expect(out).toEqual([
      `@container card (min-width: 20rem) { .x:is([data-force-state="hover"] *) { color: red; } }`,
    ]);
  });

  it("drops only the (hover: hover) media wrap", () => {
    const out = collectForcedRules([
      {
        cssRules: [
          group("@media (hover: hover)", [style(".x:hover", "color: red;")], {
            conditionText: "(hover: hover)",
          }),
          group(
            "@media (min-width: 40rem)",
            [style(".y:active", "color: blue;")],
            {
              conditionText: "(min-width: 40rem)",
            },
          ),
        ],
      },
    ]);
    expect(out).toEqual([
      `.x:is([data-force-state="hover"] *) { color: red; }`,
      `@media (min-width: 40rem) { .y:is([data-force-state="pressed"] *) { color: blue; } }`,
    ]);
  });
});
