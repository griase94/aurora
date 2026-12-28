/**
 * A neutral button has one ground, `--au-button-secondary-ground`: the card's
 * white in Light, in Dark a layer one step above whatever it stands on. A copy
 * of its look with a fixed ground (`bg-card`, `bg-background`) is a dark box on
 * a dialog and looks like a field there, so the edge that marks a neutral
 * button never goes without the ground.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { buttonVariants } from "@aurora/svelte/button";
import { isHandbuchFile } from "./helpers/kit-source";

const KIT = join(process.cwd(), "packages/svelte/src");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (
      /\.(svelte|ts)$/.test(entry) &&
      !entry.includes(".test.") &&
      !isHandbuchFile(full)
    )
      out.push(full);
  }
  return out;
}

const EDGE = /(^|[\s'"`])border-button-edge(?=[\s'"`]|$)/;
const GROUND = "bg-(--au-button-secondary-ground)";
const HOVER = "hover:bg-(--au-button-secondary-ground-hover)";

describe("the ground of a neutral button", () => {
  const worn = walk(KIT).flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .map((line, i) => ({
        at: `${relative(process.cwd(), file)}:${i + 1}`,
        line,
      }))
      // A comment names the edge; only a line that sets classes wears it.
      .filter(({ line }) => EDGE.test(line) && !/^\s*(\*|\/\/)/.test(line)),
  );

  it("finds the neutral buttons", () => {
    expect(worn.length).toBeGreaterThan(3);
  });

  it.each(worn.map(({ at, line }) => [at, line] as const))(
    "%s wears the ground and its hover",
    (_, line) => {
      expect(line).toContain(GROUND);
      expect(line).toContain(HOVER);
    },
  );

  it("a glyph button that takes the ground has no second hover ground", () => {
    // The sort button of a list: a ghost Button on the neutral ground.
    const classes = buttonVariants({
      variant: "ghost",
      size: "icon-toolbar",
      class: `${GROUND} ${HOVER}`,
    }).split(/\s+/);
    expect(classes.filter((c) => c.startsWith("hover:bg-"))).toEqual([HOVER]);
  });
});
