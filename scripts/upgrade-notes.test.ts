// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../tests/_helpers/temp-root.js";
import {
  END,
  START,
  assemble,
  fillRegion,
  gitVersions,
  parseFragment,
  readFragments,
  regionIsEmpty,
  upgradeNotesText,
  versionOf,
} from "./upgrade-notes.mjs";

const TMP = fileTempRoot("upgrade-notes");

const note = (title: string, body = "- What changed.\n- Find: `grep`.") =>
  `# ${title}\n\n${body}\n`;

describe("parseFragment", () => {
  it("refuses an open code fence and a marker of the packed file", () => {
    expect(parseFragment(note("T", "```sh\ngrep"), "t.md").problems).toEqual([
      "t.md: a code fence is not closed",
    ]);
    expect(parseFragment(note("T", `x ${END}`), "t.md").problems).toEqual([
      "t.md: the text contains a marker of the packed file",
    ]);
  });

  it("reads the title and the body", () => {
    expect(
      parseFragment(note("Toasts close sooner"), "toast-close.md"),
    ).toEqual({
      fragment: {
        slug: "toast-close",
        title: "Toasts close sooner",
        body: "- What changed.\n- Find: `grep`.",
        entry: null,
      },
      problems: [],
    });
  });

  it("takes the machine-readable part out of the body", () => {
    const entry = {
      changes: [
        { components: ["toast"], look: "same", why: "Only its clock." },
      ],
    };
    const block = `\`\`\`json aurora-entry\n${JSON.stringify(entry)}\n\`\`\``;
    expect(parseFragment(note("T", `- x.\n\n${block}`), "t.md")).toEqual({
      fragment: { slug: "t", title: "T", body: "- x.", entry },
      problems: [],
    });
  });

  it("names the file in every problem", () => {
    const { fragment, problems } = parseFragment("no title\n", "Bad_Name.md");
    expect(fragment).toBeNull();
    expect(problems.length).toBeGreaterThan(1);
    for (const p of problems) expect(p).toMatch(/^Bad_Name\.md: /);
  });

  it("refuses a version in the title or the body, and a second heading", () => {
    expect(parseFragment(note("0.31: Toasts"), "a.md").problems).toEqual([
      expect.stringContaining("title starts with a version"),
    ]);
    expect(
      parseFragment(note("Toasts", "- From 0.31.0 on."), "a.md").problems,
    ).toEqual([expect.stringContaining("line 3 names a version")]);
    expect(
      parseFragment(note("Toasts", "## Details\n- x"), "a.md").problems,
    ).toEqual([expect.stringContaining('line 3 starts with "#"')]);
  });

  it("allows headings and versions inside a code fence", () => {
    const body = "- Run:\n  ```sh\n  # pin 0.31.0\n  ```";
    expect(parseFragment(note("Toasts", body), "a.md").problems).toEqual([]);
  });

  it("wants a blank line after the title and a body", () => {
    expect(parseFragment("# T\nbody\n", "a.md").problems).toEqual([
      expect.stringContaining("not followed by a blank line"),
    ]);
    expect(parseFragment("# T\n\n", "a.md").problems).toEqual([
      expect.stringContaining("body is empty"),
    ]);
  });
});

describe("versionOf", () => {
  it("is the lowest release tag, without the v", () => {
    expect(
      versionOf(["v0.10.0", "v0.9.1", "nightly", "v0.9.1-rc.1"], "x"),
    ).toBe("0.9.1");
  });
  it("falls back without a release tag", () => {
    expect(versionOf([], "Unreleased")).toBe("Unreleased");
  });
});

describe("assemble", () => {
  const f = (slug: string, version: string, order: number) => ({
    slug,
    title: `T ${slug}`,
    body: `- ${slug}`,
    version,
    order,
  });

  it("orders versions ascending with Unreleased last, notes by add order then slug", () => {
    expect(
      assemble([
        f("z", "Unreleased", 9),
        f("b", "0.10.0", 2),
        f("a", "0.10.0", 2),
        f("c", "0.10.0", 1),
        f("d", "0.9.0", 5),
      ]),
    ).toBe(
      [
        "## 0.9.0",
        "",
        "### T d",
        "",
        "- d",
        "",
        "## 0.10.0",
        "",
        "### T c",
        "",
        "- c",
        "",
        "### T a",
        "",
        "- a",
        "",
        "### T b",
        "",
        "- b",
        "",
        "## Unreleased",
        "",
        "### T z",
        "",
        "- z",
      ].join("\n"),
    );
  });

  it("is empty without notes", () => {
    expect(assemble([])).toBe("");
  });
});

describe("fillRegion", () => {
  const text = `# Head\n\n${START}\n${END}\n\n## After\n`;

  it("replaces only what sits between the markers", () => {
    const filled = fillRegion(text, "## 0.1.0\n\n### T\n\n- x");
    expect(filled).toBe(
      `# Head\n\n${START}\n\n## 0.1.0\n\n### T\n\n- x\n\n${END}\n\n## After\n`,
    );
    expect(regionIsEmpty(filled)).toBe(false);
    expect(fillRegion(filled, "")).toBe(text);
    expect(regionIsEmpty(text)).toBe(true);
  });

  it("throws on a missing, doubled or reversed marker", () => {
    expect(() => fillRegion("# x\n", "")).toThrow(
      /no <!-- upgrade-notes:start/,
    );
    expect(() => fillRegion(`${START}${START}${END}`, "")).toThrow(
      /more than once/,
    );
    expect(() => fillRegion(`${END}${START}`, "")).toThrow(/comes before/);
  });
});

describe("the fragment directory", () => {
  it("skips README.md and collects every problem", () => {
    const dir = mkdtempSync(join(TMP, "dir-"));
    writeFileSync(join(dir, "README.md"), "# Rules\n\n## Not a fragment\n");
    writeFileSync(join(dir, "good.md"), note("Good"));
    writeFileSync(join(dir, "bad.md"), "nothing\n");
    const r = readFragments(dir);
    expect(r.fragments.map((f) => f.slug)).toEqual(["good"]);
    expect(r.problems.every((p) => p.startsWith("bad.md: "))).toBe(true);
  });

  it("knows the look that settles another one", () => {
    const dir = mkdtempSync(join(TMP, "dir-"));
    const write = (name: string, keep: object, before: object[] = []) => {
      const change = {
        components: ["row"],
        look: "changed",
        was: "a",
        now: "b",
      };
      const entry = JSON.stringify({
        changes: [...before, { ...change, keep }],
      });
      const block = `\`\`\`json aurora-entry\n${entry}\n\`\`\``;
      writeFileSync(join(dir, `${name}.md`), note(name, `- x.\n\n${block}`));
    };
    // An id counts changed looks: this one is rows.1.
    write("rows", { prop: { component: "Row", name: "size", value: "lg" } }, [
      { components: ["row"], look: "same", why: "Only its markup." },
    ]);
    write("hand", { manual: "Do it." });
    write("a", { manual: "Do it.", settledBy: "rows.1" });
    expect(readFragments(dir).problems).toEqual([]);
    for (const by of ["rows.2", "hand.1", "gone.1"]) {
      write("a", { manual: "Do it.", settledBy: by });
      expect(readFragments(dir).problems).toEqual([
        `a.md: change 1: keep.settledBy names ${by}, which no recipe keeps`,
      ]);
    }
  });
});

describe("the git reader", () => {
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8" });
  const DIR = "notes";

  /** Three notes: a in v0.1.0, b in v0.2.0, c in no tag. */
  function repo() {
    const root = mkdtempSync(join(TMP, "repo-"));
    git(root, "init", "-q", "-b", "main");
    mkdirSync(join(root, DIR));
    writeFileSync(join(root, DIR, "README.md"), "# Rules\n");
    const add = (slug: string, tag?: string) => {
      writeFileSync(join(root, DIR, `${slug}.md`), note(`Note ${slug}`));
      git(root, "add", "-A");
      git(root, "commit", "-q", "-m", `add ${slug}`);
      if (tag) git(root, "tag", tag);
    };
    add("a", "v0.1.0");
    add("b", "v0.2.0");
    add("c");
    return root;
  }

  it("places each note at the lowest tag that contains its add commit", () => {
    const root = repo();
    const r = gitVersions({ repo: root, dir: DIR, env: {} });
    expect(Object.fromEntries(r.placed)).toEqual({
      a: { version: "0.1.0", order: 1 },
      b: { version: "0.2.0", order: 2 },
      c: { version: "Unreleased", order: 3 },
    });
    expect(r.note).toBeNull();
    const text = upgradeNotesText({
      repo: root,
      dir: DIR,
      env: { AURORA_RELEASE_VERSION: "0.3.0" },
    });
    expect(text.fragments).toBe(3);
    expect(text.versions).toBe(3);
    expect(text.text).toMatch(
      /^## 0\.1\.0\n\n### Note a[\s\S]*## 0\.2\.0\n\n### Note b[\s\S]*## 0\.3\.0\n\n### Note c/,
    );
    const { entries } = JSON.parse(text.entries);
    expect(
      entries.map((e: { slug: string; version: string }) => [
        e.slug,
        e.version,
      ]),
    ).toEqual([
      ["a", "0.1.0"],
      ["b", "0.2.0"],
      ["c", "0.3.0"],
    ]);
  });

  it("leaves a silent note out of the text and keeps it in the entries", () => {
    const root = mkdtempSync(join(TMP, "silent-"));
    mkdirSync(join(root, DIR), { recursive: true });
    const entry = {
      changes: [{ components: ["table"], look: "same", why: "Moved." }],
      silent: true,
    };
    writeFileSync(
      join(root, DIR, "quiet.md"),
      note(
        "Quiet",
        `- x.\n\n\`\`\`json aurora-entry\n${JSON.stringify(entry)}\n\`\`\``,
      ),
    );
    writeFileSync(join(root, DIR, "loud.md"), note("Loud"));
    git(root, "init", "-q");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "notes");
    const r = upgradeNotesText({ repo: root, dir: DIR, env: {} });
    expect(r.text).toMatch(/### Loud/);
    expect(r.text).not.toMatch(/Quiet/);
    expect(JSON.parse(r.entries).entries).toHaveLength(2);
  });

  it("a renamed note, and a new one that resembles a deleted one, belong to the release that brought them", () => {
    const root = repo();
    git(root, "mv", `${DIR}/a.md`, `${DIR}/renamed.md`);
    git(root, "commit", "-q", "-m", "rename a");
    git(root, "rm", "-q", `${DIR}/b.md`);
    writeFileSync(join(root, DIR, "fresh.md"), note("Note b, again"));
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "replace b");
    git(root, "tag", "v0.3.0");
    const { placed } = gitVersions({
      repo: root,
      dir: DIR,
      env: { AURORA_RELEASE_VERSION: "0.4.0" },
    });
    expect(placed.get("renamed")?.version).toBe("0.3.0");
    expect(placed.get("fresh")?.version).toBe("0.3.0");
  });

  it("a shallow clone labels every note Unreleased, and fails the release build", () => {
    const root = repo();
    const shallow = join(mkdtempSync(join(TMP, "shallow-")), "clone");
    git(TMP, "clone", "-q", "--depth", "1", `file://${root}`, shallow);
    const r = gitVersions({ repo: shallow, dir: DIR, env: {} });
    expect(r.placed.size).toBe(0);
    expect(r.fallback).toBe("Unreleased");
    expect(r.note).toMatch(/shallow/);
    expect(() =>
      gitVersions({
        repo: shallow,
        dir: DIR,
        env: { AURORA_RELEASE_VERSION: "0.3.0" },
      }),
    ).toThrow(/shallow clone/);
  });
});
