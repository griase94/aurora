// @vitest-environment node
/**
 * An Atlas page links its component's Handbuch page. The id is derived
 * from kit:gen's story facts; an entry types one (`handbook: "…"`) only when
 * the naming rule cannot find the story. A typed id goes stale silently after
 * a story is renamed or moved: the link opens Storybook's "not found". Every
 * typed id must be a docs id kit:gen knows (generated/kit-titles.json).
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = join(import.meta.dirname, "../..");

beforeAll(() => ensureKitGen(REPO));

function docsIds(): Set<string> {
  const rows = JSON.parse(
    readFileSync(
      join(REPO, "apps/docs/src/lib/kit/generated/kit-titles.json"),
      "utf8",
    ),
  ) as { docsId?: string }[];
  return new Set(rows.map((r) => r.docsId).filter((d): d is string => !!d));
}

function typedIds(): { file: string; id: string }[] {
  const files = execFileSync("git", ["ls-files", "*.showcase.svelte"], {
    cwd: REPO,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const out: { file: string; id: string }[] = [];
  for (const file of files)
    for (const m of readFileSync(join(REPO, file), "utf8").matchAll(
      /\bhandbook:\s*["'`]([^"'`]+)["'`]/g,
    ))
      out.push({ file, id: m[1]! });
  return out;
}

describe("Atlas's typed Handbuch ids", () => {
  it("kit:gen lists the docs pages", () => {
    expect(docsIds().size).toBeGreaterThan(50);
  });

  it("every typed handbook id is a docs page kit:gen knows", () => {
    const known = docsIds();
    const stale = typedIds()
      .filter((t) => !known.has(t.id))
      .map((t) => `${t.file}: handbook "${t.id}"`);
    expect(
      stale,
      "use the story's docs id from kit-titles.json, or drop the field",
    ).toEqual([]);
  });
});
