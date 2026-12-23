// @vitest-environment node
/**
 * The `aurora-templates` bin: lists the shipped screen templates and copies
 * one into an app without overwriting anything. The cases run on a made-up
 * templates folder, so they do not move with the real templates' content.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as cli from "../../packages/svelte/templates/cli.mjs";

/**
 * The package as an app might have it under another scope. Written in two
 * parts: the repository's scope check reads a whole scoped name as a
 * reference to one of its own packages.
 */
const SCOPED = ["@scope", "aurora-svelte"].join("/");

const PKG = resolve("packages/svelte");
const manifest = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8"));

const dirs: string[] = [];
let out: string[] = [];
let err: string[] = [];
beforeEach(() => {
  out = [];
  err = [];
  vi.spyOn(console, "log").mockImplementation((m) => void out.push(String(m)));
  vi.spyOn(console, "error").mockImplementation(
    (m) => void err.push(String(m)),
  );
});
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});
function temp(): string {
  const d = mkdtempSync(join(tmpdir(), "aurora-templates-"));
  dirs.push(d);
  return d;
}
function write(file: string, text: string) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const read = (file: string) => readFileSync(file, "utf8");

const SCREEN = `<script lang="ts">
\timport { Button } from "@aurora/svelte/button";
\tconst lazy = () => import('@aurora/svelte/dialog');
</script>
`;

function template(root: string, id: string, extra: object = {}) {
  write(
    join(root, id, "template.json"),
    JSON.stringify({
      id,
      title: `Title of ${id}`,
      purpose: "Someone does one thing on this screen and leaves with it.",
      status: "beta",
      frame: "public",
      useWhen: ["A made-up case this template fits."],
      notFor: [{ case: "A case it does not fit.", instead: "another" }],
      files: [
        { path: "Screen.svelte", role: "screen" },
        { path: "parts/words.ts", role: "part" },
        { path: "fixtures.ts", role: "fixtures" },
      ],
      entries: ["@aurora/svelte/button"],
      data: [{ prop: "items", type: "string[]", meaning: "The things shown." }],
      states: [{ id: "default", title: "Empty" }],
      decisions: [{ id: "one", question: "Keep it?", default: "Kept." }],
      gaps: [{ what: "A missing part.", standIn: "A local one." }],
      ...extra,
    }),
  );
  write(join(root, id, "Screen.svelte"), SCREEN);
  write(
    join(root, id, "parts", "words.ts"),
    'export type { X } from "@aurora/svelte/button";\n',
  );
  write(join(root, id, "fixtures.ts"), "export const states = {};\n");
}

/** A templates folder inside `<base>/<at>/templates`, its package at 1.2.3. */
function fake(at = "pkg"): string {
  const pkg = join(temp(), at);
  write(join(pkg, "package.json"), JSON.stringify({ version: "1.2.3" }));
  const root = join(pkg, "templates");
  template(root, "beta-screen");
  template(root, "alpha-screen");
  mkdirSync(join(root, "no-manifest"));
  return root;
}
const run = (argv: string[], cwd: string, root: string) =>
  cli.main(argv, cwd, root, undefined);

describe("the aurora-templates bin", () => {
  it("is declared, has a node shebang, and the templates ship without tests", () => {
    expect(manifest.bin?.["aurora-templates"]).toBe("./templates/cli.mjs");
    expect(read(join(PKG, "templates", "cli.mjs"))).toMatch(
      /^#!\/usr\/bin\/env node\n/,
    );
    expect(manifest.files).toContain("templates");
    expect(manifest.files).toContain("!templates/**/*.test.*");
    expect(manifest.files).toContain("!templates/tsconfig.json");
  });

  it("lists the templates by id, as text and as JSON", async () => {
    const root = fake();
    expect(await run(["list", "--json"], temp(), root)).toBe(0);
    const rows = JSON.parse(out.join("\n"));
    expect(rows.map((r: { id: string }) => r.id)).toEqual([
      "alpha-screen",
      "beta-screen",
    ]);
    expect(Object.keys(rows[0])).toEqual([
      "id",
      "title",
      "purpose",
      "useWhen",
      "frame",
    ]);
    out = [];
    expect(await run(["list"], temp(), root)).toBe(0);
    expect(out.join("\n")).toContain("A made-up case this template fits.");
    for (const line of out.join("\n").split("\n"))
      expect(line.length).toBeLessThanOrEqual(100);
  });

  it("shows a manifest, and names the known ids for an unknown one", async () => {
    const root = fake();
    expect(await run(["show", "alpha-screen"], temp(), root)).toBe(0);
    for (const part of [
      "Not for",
      "parts/words.ts (part)",
      "items: string[]",
      "default: Kept.",
      "stand-in: A local one.",
    ])
      expect(out.join("\n")).toContain(part);
    out = [];
    expect(await run(["show", "alpha-screen", "--json"], temp(), root)).toBe(0);
    expect(out.join("\n")).toBe(
      read(join(root, "alpha-screen", "template.json")),
    );
    for (const id of ["nothing", "../alpha-screen"]) {
      err = [];
      expect(await run(["show", id], temp(), root)).toBe(2);
      expect(err.join("\n")).toContain("known: alpha-screen, beta-screen");
    }
  });

  it("ranks the templates for the words, and exits 1 when none matches", async () => {
    const root = fake();
    template(root, "gamma-screen", { keywords: ["Refund"] });
    template(root, "delta-screen", { title: "A refund form" });
    expect(await run(["list", "REFUND", "--json"], temp(), root)).toBe(0);
    expect(JSON.parse(out.join("\n")).map((r: { id: string }) => r.id)).toEqual(
      ["gamma-screen", "delta-screen"],
    );
    out = [];
    expect(await run(["list", "zebra", "quartz"], temp(), root)).toBe(1);
    expect(out).toEqual([]);
    expect(err).toEqual(["aurora-templates: no template matches zebra quartz"]);
  });

  it("shows the keywords and the places to change first", async () => {
    const root = fake();
    template(root, "gamma-screen", {
      keywords: ["refund", "claim"],
      adapt: [{ place: "The headline", change: "Name the app's own thing." }],
    });
    expect(await run(["show", "gamma-screen"], temp(), root)).toBe(0);
    expect(out.join("\n")).toContain("keywords: refund, claim");
    expect(out.join("\n")).toContain(
      "- The headline: Name the app's own thing.",
    );
  });

  it("copies the files with their origin in the first line", async () => {
    const root = fake();
    const app = temp();
    expect(await run(["add", "alpha-screen", "--to", "src/s"], app, root)).toBe(
      0,
    );
    const to = join(app, "src", "s");
    expect(read(join(to, "Screen.svelte"))).toBe(
      `<!-- aurora-template: alpha-screen@1.2.3 -->\n${SCREEN}`,
    );
    expect(read(join(to, "parts", "words.ts"))).toMatch(
      /^\/\/ aurora-template: alpha-screen@1\.2\.3\n/,
    );
    expect(existsSync(join(to, "fixtures.ts"))).toBe(true);
    expect(existsSync(join(to, "template.json"))).toBe(false);
    expect(out.join("\n")).toContain("aurora-skills check-screen");
  });

  it("leaves the fixtures out, and writes nothing on a dry run", async () => {
    const root = fake();
    const app = temp();
    expect(
      await run(
        ["add", "alpha-screen", "--to", "s", "--dry-run", "--no-fixtures"],
        app,
        root,
      ),
    ).toBe(0);
    expect(readdirSync(app)).toEqual([]);
    expect(out.join("\n")).toContain("would write s/Screen.svelte");
    expect(out.join("\n")).not.toContain("fixtures.ts");
    expect(
      await run(
        ["add", "alpha-screen", "--to", "s", "--no-fixtures"],
        app,
        root,
      ),
    ).toBe(0);
    expect(readdirSync(join(app, "s")).sort()).toEqual([
      "Screen.svelte",
      "parts",
    ]);
  });

  it("copies nothing when a destination exists", async () => {
    const root = fake();
    const app = temp();
    write(join(app, "s", "fixtures.ts"), "the app's own\n");
    expect(await run(["add", "alpha-screen", "--to", "s"], app, root)).toBe(2);
    expect(err.join("\n")).toContain("s/fixtures.ts");
    expect(readdirSync(join(app, "s"))).toEqual(["fixtures.ts"]);
    expect(read(join(app, "s", "fixtures.ts"))).toBe("the app's own\n");
    // a file where a folder has to go is in the way too
    write(join(app, "t", "parts"), "");
    expect(await run(["add", "alpha-screen", "--to", "t"], app, root)).toBe(2);
    expect(readdirSync(join(app, "t"))).toEqual(["parts"]);
  });

  it.each([
    [`node_modules/${SCOPED}`, SCOPED],
    ["node_modules/aurora-svelte", "aurora-svelte"],
    ["node_modules/@aurora/svelte", "@aurora/svelte"],
    ["checkout", "@aurora/svelte"],
  ])("installed in %s, the copies import from %s", async (at, name) => {
    const root = fake(at);
    const app = temp();
    expect(await run(["add", "alpha-screen", "--to", "s"], app, root)).toBe(0);
    const screen = read(join(app, "s", "Screen.svelte"));
    expect(screen).toContain(`from "${name}/button"`);
    expect(screen).toContain(`import('${name}/dialog')`);
    expect(read(join(app, "s", "parts", "words.ts"))).toContain(
      `from "${name}/button"`,
    );
  });

  it("takes the alias it was started by over the folder a link leads to", () => {
    expect(
      cli.installedName(
        "/a/node_modules/@aurora/svelte/templates/cli.mjs",
        `/a/node_modules/.pnpm/x/node_modules/${SCOPED}/templates/cli.mjs`,
      ),
    ).toBe("@aurora/svelte");
    expect(
      cli.installedName(
        "/a/node_modules/.bin/aurora-templates",
        "/a/node_modules/@aurora/svelte/templates/cli.mjs",
      ),
    ).toBe("@aurora/svelte");
  });

  it.each(["../out.ts", "a/../../out.ts", "/etc/out.ts"])(
    "refuses a manifest naming %s",
    async (path) => {
      const root = fake();
      template(root, "bad", {
        files: [
          { path: "Screen.svelte", role: "screen" },
          { path, role: "part" },
        ],
      });
      const app = temp();
      expect(await run(["add", "bad", "--to", "s"], app, root)).toBe(2);
      expect(err.join("\n")).toContain("refused file path");
      expect(readdirSync(app)).toEqual([]);
    },
  );

  it("names a manifest that does not parse, without a stack trace", async () => {
    const root = fake();
    const file = join(root, "beta-screen", "template.json");
    writeFileSync(file, "{ nope");
    for (const argv of [["list"], ["show", "beta-screen"]]) {
      err = [];
      expect(await run(argv, temp(), root)).toBe(2);
      expect(err.join("\n")).toContain(`${file}: not valid JSON`);
      expect(err.join("\n")).not.toMatch(/^\s+at /m);
    }
  });

  it("copies under the app's lib folder when no folder is named", async () => {
    const root = fake();
    const app = temp();
    mkdirSync(join(app, "src", "lib"), { recursive: true });
    expect(await run(["add", "alpha-screen"], app, root)).toBe(0);
    const to = join(app, "src", "lib", "screens", "alpha-screen");
    expect(existsSync(join(to, "Screen.svelte"))).toBe(true);
    expect(out.join("\n")).toContain(
      join("src", "lib", "screens", "alpha-screen", "Screen.svelte"),
    );
    // A project without a lib folder is asked where: nothing is guessed.
    const bare = temp();
    expect(await run(["add", "alpha-screen"], bare, root)).toBe(2);
    expect(existsSync(join(bare, "src"))).toBe(false);
  });

  it("prints usage, and refuses what it does not know with exit 2", async () => {
    const root = fake();
    expect(await run(["--help"], temp(), root)).toBe(0);
    expect(out.join("\n")).toContain("Usage: aurora-templates");
    for (const argv of [
      [],
      ["copy"],
      ["list", "--force"],
      ["list", "--to", "s"],
      ["add", "alpha-screen"],
      ["add", "alpha-screen", "--to"],
    ])
      expect(await run(argv, temp(), root)).toBe(2);
  });

  it("lists the templates this package ships", async () => {
    expect(
      await cli.main(["list", "--json"], temp(), join(PKG, "templates")),
    ).toBe(0);
    expect(
      JSON.parse(out.join("\n")).map((r: { id: string }) => r.id),
    ).toContain("public-submission");
  });
});
