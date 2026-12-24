// @vitest-environment node
/**
 * A stage control's hint says what the control changes. One that repeats its
 * key ("open · open", "offline · offline") told the reader nothing.
 */
import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { KIT_SRC } from "./helpers/source-dirs";

const REPO = resolve(__dirname, "../..");
// The app's components and Aurora's, in its package.
const FILES = globSync(
  [
    "src/lib/components/**/*.showcase.svelte",
    `${KIT_SRC}/lib/components/**/*.showcase.svelte`,
  ],
  { cwd: REPO },
);
const CONTROL =
  /(["']?)([\w-]+)\1:\s*\{\s*type:\s*"(?:select|boolean|text|number)"[^\n]*?label:\s*\{\s*en:\s*"([^"]+)"/g;

describe("stage control hints", () => {
  it("reads the specimens", () => {
    expect(FILES.length).toBeGreaterThan(40);
  });

  it("never repeat the control's key", () => {
    const bad: string[] = [];
    for (const f of FILES) {
      const src = readFileSync(resolve(REPO, f), "utf8");
      for (const m of src.matchAll(CONTROL))
        if (m[3]!.trim().toLowerCase() === m[2]!.toLowerCase())
          bad.push(`${f}: ${m[2]}`);
    }
    expect(
      bad,
      "the label of a control says what it changes, not the control's own name",
    ).toEqual([]);
  });
});
