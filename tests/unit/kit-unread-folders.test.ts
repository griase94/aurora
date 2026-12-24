// @vitest-environment node
/**
 * The folders of the package that no docs build reads (`UNREAD_DIRS` in
 * apps/docs/scripts/kit-tree.ts): its codemods, its skills and its upgrade
 * notes. CI runs no kit, no Atlas and no site for a pull request that only
 * changes those (scripts/ci/kit-units.mjs, kit-select.mjs), so the day a docs
 * build or a spec of those jobs starts to read one, that has to be red here.
 * Then take the folder out of both lists.
 *
 * The three ways one could come to read them: a module a build loads (the
 * guard in both Vite builds), a path in the sources of the builds and the
 * specs, and a walk over the whole package that finds a file there.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, matchesGlob, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { HANDBOOK_STORIES } from "../../apps/docs/.storybook/handbook-stories";
import { countSpecimens } from "../../apps/docs/scripts/atlas-specimens.mjs";
import { fencedFiles } from "../../apps/docs/scripts/kit-safelist";
import {
  insideKit,
  KIT_ROOT_FILES,
  kitTreeGuard,
  UNREAD_DIRS,
} from "../../apps/docs/scripts/kit-tree";
import { UNREAD_BY_DOCS } from "../../scripts/ci/kit-units.mjs";

const REPO = fileURLToPath(new URL("../..", import.meta.url)).replace(
  /\/$/,
  "",
);
const tracked = (...paths: string[]) =>
  execFileSync("git", ["ls-files", "-z", "--", ...paths], {
    cwd: REPO,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
const unread = tracked(...UNREAD_DIRS);
const inUnread = (path: string) =>
  UNREAD_DIRS.some((dir) => path.startsWith(`${dir}/`));

/** What a build's guard says to a module of this repository. */
function guard(path: string): string | null {
  let said: string | null = null;
  const plugin = kitTreeGuard(REPO) as unknown as {
    load: (this: { error: (m: string) => void }, id: string) => null;
  };
  plugin.load.call({ error: (m) => void (said = m) }, `${REPO}/${path}?raw`);
  return said;
}

/** `codemods`, `skills` or `upgrade-notes` as a segment of a path, in a line. */
const names = new RegExp(
  `(?:^|["'\`/ (])(?:${UNREAD_DIRS.map((d) => posix.basename(d)).join("|")})(?=["'\`/)]|$)`,
);
/** The repository's own codemods in scripts/ are another folder. */
const namesOne = (line: string) =>
  names.test(line.replaceAll("scripts/codemods/", ""));

describe("the folders no docs build reads", () => {
  it("are the ones the CI selection leaves the Atlas and the site out for", () => {
    expect([...UNREAD_BY_DOCS].sort()).toEqual([...UNREAD_DIRS].sort());
    for (const dir of UNREAD_DIRS)
      expect(tracked(dir), `${dir} holds no file`).not.toEqual([]);
  });

  it("fail both Vite builds when a module comes from one", () => {
    for (const dir of UNREAD_DIRS) {
      expect(guard(`${dir}/README.md`), dir).toContain("kit-units.mjs");
      expect(insideKit(`${dir}/README.md`), dir).toBe(false);
    }
    expect(guard("packages/svelte/src/lib/index.ts")).toBeNull();
    expect(guard("packages/svelte/templates/cli.mjs")).toBeNull();
  });

  it("are named by no source of the docs builds and of the specs that read them", () => {
    const sources = tracked(
      "apps/docs",
      "packages/*/src/*",
      "tests/_helpers",
      "tests/unit/kit-showcase-*",
      ...KIT_ROOT_FILES,
    ).filter(
      (f) =>
        /\.(?:[cm]?[jt]s|svelte|mdx|css|html|json)$/.test(f) &&
        // Their own list.
        f !== "apps/docs/scripts/kit-tree.ts",
    );
    // A pattern that matches no file would pass without reading a line.
    for (const part of [
      "apps/docs/scripts/",
      "apps/docs/tests/atlas/",
      "packages/svelte/src/",
      "packages/tokens/src/",
      "tests/unit/kit-showcase-",
    ])
      expect(
        sources.some((f) => f.startsWith(part)),
        part,
      ).toBe(true);
    const found = sources.flatMap((file) =>
      readFileSync(`${REPO}/${file}`, "utf8")
        .split("\n")
        .flatMap((line, i) =>
          namesOne(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [],
        ),
    );
    expect(found).toEqual([]);
    // The rule reads what a build would write.
    for (const line of [
      'readdirSync(join(REPO, "packages/svelte/upgrade-notes"))',
      'join(SVELTE, "skills")',
      'import { rules } from "../../../packages/svelte/codemods/run.mjs";',
      '@source "../../../packages/svelte/skills/**/*.md";',
    ])
      expect(namesOne(line), line).toBe(true);
  });

  it("hold no file a walk over the packages collects", () => {
    // kit:gen's Tailwind safelist, and the Atlas's specimen count.
    expect(
      fencedFiles(REPO, null)
        .map((f) => f.slice(REPO.length + 1))
        .filter(inUnread),
    ).toEqual([]);
    for (const dir of UNREAD_DIRS)
      expect(countSpecimens(`${REPO}/${dir}`), dir).toBe(0);
    // kit:gen's guards: the test files under the kit's roots.
    expect(unread.filter((f) => /\.(test|spec)\.(ts|svelte)$/.test(f))).toEqual(
      [],
    );
    // What Tailwind scans, and the stories Storybook collects.
    const globs = [
      ...tracked("apps/docs/**/*.css", "packages/svelte/src/**/*.css").flatMap(
        (css) =>
          [
            ...readFileSync(`${REPO}/${css}`, "utf8").matchAll(
              /^@source\s+["']([^"']+)["']/gm,
            ),
          ].map((m) => posix.join(dirname(css), m[1]!)),
      ),
      ...HANDBOOK_STORIES.map((g) => posix.join("apps/docs/.storybook", g)),
    ];
    expect(globs).toContain("packages/**/*.mdx");
    expect(globs).toContain("packages/svelte/src/lib/");
    expect(
      unread.filter((f) =>
        globs.some(
          (g) => matchesGlob(f, g) || f.startsWith(g.replace(/\/?$/, "/")),
        ),
      ),
    ).toEqual([]);
  });
});
