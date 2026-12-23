// @vitest-environment node
/**
 * The upgrade notes of the Svelte package: one file per change under
 * packages/svelte/upgrade-notes/ (scripts/upgrade-notes.mjs). The pack writes
 * them into known-changes.md and restores the file, so the tracked file's
 * region stays empty; an assembly committed by accident fails here, and so
 * does a note that does not parse.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENTRIES,
  KNOWN_CHANGES,
  NOTES_DIR,
  readFragments,
  regionIsEmpty,
} from "../../scripts/upgrade-notes.mjs";

const PKG = resolve("packages/svelte");

describe("the upgrade notes", () => {
  it("leave the region of the tracked known-changes.md empty", () => {
    expect(regionIsEmpty(readFileSync(join(PKG, KNOWN_CHANGES), "utf8"))).toBe(
      true,
    );
  });

  it("leave the tracked entries.json empty", () => {
    expect(JSON.parse(readFileSync(join(PKG, ENTRIES), "utf8"))).toEqual({
      entries: [],
    });
  });

  it("each parse", () => {
    expect(readFragments(resolve(NOTES_DIR)).problems).toEqual([]);
  });

  it("name codemods that exist", () => {
    const rules = readdirSync(join(PKG, "codemods/rules")).map((f) =>
      f.replace(/\.mjs$/, ""),
    );
    const named = readFragments(resolve(NOTES_DIR)).fragments.flatMap(
      (f) => f.entry?.codemods ?? [],
    );
    expect(named.filter((id) => !rules.includes(id))).toEqual([]);
  });

  it("are not shipped as files of their own", () => {
    const files: string[] = JSON.parse(
      readFileSync(join(PKG, "package.json"), "utf8"),
    ).files;
    expect(files.filter((f) => f.includes("upgrade-notes"))).toEqual([]);
  });
});
