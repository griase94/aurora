// @vitest-environment node
/**
 * A critical row of a Table under a pointer and a critical row of a menu while
 * it is held: the critical text holds 4.5:1 on both grounds, in both modes and
 * every set of status tones. The layers are read from the components.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contrast } from "../../packages/tokens/src/lib/brand/color";
import { brandTokenMaps } from "../../packages/tokens/src/lib/brand/contract";
import {
  flatten,
  resolveColor,
  toHex,
} from "../../packages/tokens/src/lib/brand/resolve";
import { TOKENS } from "../../packages/tokens/src/lib/tokens/index";

const UI = resolve(
  __dirname,
  "..",
  "..",
  "packages/svelte/src/lib/components/ui",
);
/** The value of the one declaration of `name` in the rule that starts with `selector`. */
function layer(file: string, selector: string, name: string): string {
  const rules = readFileSync(resolve(UI, file), "utf8").split(selector);
  expect(rules, selector).toHaveLength(2);
  const value = new RegExp(`${name}:([^;]+);`).exec(rules[1]!.split("}")[0]!);
  return value![1]!.replace(/\s+/g, " ").trim();
}

const ROWS = {
  "a Table's row under a pointer": layer(
    "table/Table.svelte",
    'tr[data-tone="critical"]:not([data-current])) {',
    "--au-table-row-hover",
  ),
  "a menu's row while it is held": layer(
    "dropdown-menu/dropdown-menu.css",
    '[data-menu-row][data-tone="critical"]:active {',
    "--_step",
  ),
};

describe.each(Object.entries(ROWS))("%s", (_, step) => {
  it.each(
    (["classic", "pop"] as const).flatMap((tones) =>
      (["light", "dark"] as const).map((mode) => ({ tones, mode })),
    ),
  )("keeps critical text at 4.5:1: $tones, $mode", ({ tones, mode }) => {
    const map = brandTokenMaps({}, TOKENS, { tones })[mode];
    const at = (value: string) => resolveColor(value, map, mode);
    const ground = flatten(at(step), at("var(--au-critical-tint)"));
    expect(
      contrast(toHex(at("var(--au-critical-text)")), ground),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
