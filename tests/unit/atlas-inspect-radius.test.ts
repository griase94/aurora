// @vitest-environment node
/**
 * The inspector names a `rounded-*` step by the token the Tailwind theme
 * aliases it to. Its ladder is written by hand, so this test reads the
 * theme's @theme radius lines (packages/tokens/src/lib/tailwind.css)
 * and holds the two together.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { RADIUS_LADDER } from "../../apps/docs/src/lib/kit/showcase/stage/inspect";

const css = readFileSync(
  resolve(__dirname, "../../packages/tokens/src/lib/tailwind.css"),
  "utf8",
);
const theme = new Map(
  [...css.matchAll(/^\s*--radius-(sm|md|lg|xl|2xl|3xl|4xl):\s*([^;]+);/gm)].map(
    (m) => [m[1]!, m[2]!.trim()],
  ),
);

describe("inspector radius ladder", () => {
  it("reads every Tailwind radius step from the Tailwind theme", () => {
    expect([...theme.keys()].sort()).toEqual([
      "2xl",
      "3xl",
      "4xl",
      "lg",
      "md",
      "sm",
      "xl",
    ]);
  });

  it("names the token each step aliases", () => {
    for (const [step, value] of theme) {
      const shown = RADIUS_LADDER[step]!;
      const alias = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
      if (alias) expect(shown, step).toBe(`${alias} (${step})`);
      else if (/^9999px$/.test(value)) expect(shown, step).toBe("full");
      else
        expect(shown.startsWith(`--radius-${step}`), `${step}: ${shown}`).toBe(
          true,
        );
    }
  });
});
