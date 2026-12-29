// @vitest-environment node
/**
 * The agent skills that ship to apps: the `aurora-skills` bin installs the
 * package's own skills into an app's .claude/skills, checks them in CI, and
 * never touches a skill the app wrote itself; the building-screens skill's
 * check-screen script finds the screen-rule breaks it promises to find.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as installer from "../../packages/svelte/skills/install.mjs";
import * as screen from "../../packages/svelte/skills/aurora-building-screens/scripts/check-screen.mjs";

const PKG = resolve("packages/svelte");
const SOURCE = join(PKG, "skills");
const manifest = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8"));

type Finding = { line: number; level: string; id: string };
const check = (text: string, path = "Page.svelte"): Finding[] =>
  screen.checkText(text, path);
const ids = (text: string, path?: string) =>
  check(text, path).map((f) => `${f.level} ${f.id}`);

/** The rules of pinned regions alone: a value in the CSS has a rule of its own. */
const pins = (text: string, path?: string) =>
  ids(text, path).filter((f) => / pin-/.test(f));

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});
function app(): string {
  const d = mkdtempSync(join(tmpdir(), "aurora-skills-"));
  dirs.push(d);
  return d;
}
const quiet = () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
};

describe("the aurora-skills bin", () => {
  it("is declared, has a node shebang, and the skills ship without their evals", () => {
    expect(manifest.bin?.["aurora-skills"]).toBe("./skills/install.mjs");
    expect(readFileSync(join(SOURCE, "install.mjs"), "utf8")).toMatch(
      /^#!\/usr\/bin\/env node\n/,
    );
    expect(manifest.files).toContain("skills");
    expect(manifest.files).toContain("!skills/*/evals");
  });

  it("lists the shipped skills", () => {
    expect(installer.shippedSkills(SOURCE)).toEqual(
      expect.arrayContaining(["aurora-building-screens", "aurora-upgrading"]),
    );
  });

  it("installs every shipped skill without evals, stamps the version, and --check is then green", async () => {
    quiet();
    const root = app();
    expect(await installer.main([], root, SOURCE)).toBe(0);
    const target = join(root, ".claude", "skills");
    for (const name of installer.shippedSkills(SOURCE)) {
      expect(existsSync(join(target, name, "SKILL.md"))).toBe(true);
      expect(existsSync(join(target, name, "evals"))).toBe(false);
    }
    expect(
      existsSync(
        join(target, "aurora-building-screens", "scripts", "check-screen.mjs"),
      ),
    ).toBe(true);
    const stamp = JSON.parse(
      readFileSync(join(target, ".aurora-skills.json"), "utf8"),
    );
    expect(stamp[manifest.name]?.skills).toEqual(
      installer.shippedSkills(SOURCE),
    );
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
  });

  it("--check fails on an edited, a missing and a stale aurora- skill, and installing repairs them", async () => {
    quiet();
    const root = app();
    await installer.main([], root, SOURCE);
    const target = join(root, ".claude", "skills");
    writeFileSync(join(target, "aurora-upgrading", "SKILL.md"), "edited\n");
    rmSync(join(target, "aurora-building-screens"), { recursive: true });
    mkdirSync(join(target, "aurora-retired"));
    // an earlier version of this package installed it: the stamp lists it
    const stamp = JSON.parse(
      readFileSync(join(target, ".aurora-skills.json"), "utf8"),
    );
    for (const entry of Object.values(stamp) as { skills: string[] }[])
      entry.skills.push("aurora-retired");
    writeFileSync(join(target, ".aurora-skills.json"), JSON.stringify(stamp));
    const diff: string[] = installer.differences(SOURCE, target);
    expect(diff).toEqual(
      expect.arrayContaining([
        "aurora-building-screens: not installed",
        "aurora-upgrading/SKILL.md: differs",
        "aurora-retired: no longer shipped",
      ]),
    );
    expect(await installer.main(["--check"], root, SOURCE)).toBe(1);
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(existsSync(join(target, "aurora-retired"))).toBe(false);
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
  });

  it("never touches a skill its stamp does not list, aurora- prefix or not", async () => {
    quiet();
    const root = app();
    for (const name of ["deploying", "aurora-theme-notes"]) {
      const own = join(root, ".claude", "skills", name);
      mkdirSync(own, { recursive: true });
      writeFileSync(join(own, "SKILL.md"), "the app's own\n");
    }
    await installer.main([], root, SOURCE);
    await installer.main([], root, SOURCE);
    for (const name of ["deploying", "aurora-theme-notes"])
      expect(
        readFileSync(join(root, ".claude", "skills", name, "SKILL.md"), "utf8"),
      ).toBe("the app's own\n");
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
  });

  it("refuses to overwrite a folder it did not install, and --check names a version change", async () => {
    quiet();
    const root = app();
    const own = join(root, ".claude", "skills", "aurora-upgrading");
    mkdirSync(own, { recursive: true });
    writeFileSync(join(own, "SKILL.md"), "the app's own\n");
    expect(await installer.main([], root, SOURCE)).toBe(2);
    expect(readFileSync(join(own, "SKILL.md"), "utf8")).toBe("the app's own\n");
    rmSync(own, { recursive: true });
    await installer.main([], root, SOURCE);
    const stampFile = join(root, ".claude", "skills", ".aurora-skills.json");
    const stamp = JSON.parse(readFileSync(stampFile, "utf8"));
    stamp[manifest.name].version = "0.0.0-old";
    stamp[manifest.name].skills.push("aurora-x/../../outside");
    writeFileSync(stampFile, JSON.stringify(stamp));
    mkdirSync(join(root, "outside"));
    expect(await installer.main(["--check"], root, SOURCE)).toBe(1);
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(existsSync(join(root, "outside"))).toBe(true);
  });

  it("--check names a folder it did not install, and the install keeps its stamp across a scope move", async () => {
    quiet();
    const root = app();
    const target = join(root, ".claude", "skills");
    mkdirSync(join(target, "aurora-upgrading"), { recursive: true });
    expect(installer.differences(SOURCE, target)).toContain(
      "aurora-upgrading: exists but was not installed by aurora-skills; rename or remove it, then install",
    );
    rmSync(join(target, "aurora-upgrading"), { recursive: true });
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(readdirSync(target).filter((n) => n.endsWith(".next"))).toEqual([]);
    const stampFile = join(target, ".aurora-skills.json");
    const moved = manifest.name.replace(/^@[^/]+\//, "@another-scope/");
    const stamp = JSON.parse(readFileSync(stampFile, "utf8"));
    writeFileSync(stampFile, JSON.stringify({ [moved]: stamp[manifest.name] }));
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(Object.keys(JSON.parse(readFileSync(stampFile, "utf8")))).toEqual([
      manifest.name,
    ]);
    // two earlier scopes: their lists merge, and the install keeps one entry
    const own = JSON.parse(readFileSync(stampFile, "utf8"))[manifest.name];
    writeFileSync(
      stampFile,
      JSON.stringify({
        [moved]: own,
        [manifest.name.replace(/^@[^/]+\//, "@third-scope/")]: own,
      }),
    );
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(Object.keys(JSON.parse(readFileSync(stampFile, "utf8")))).toEqual([
      manifest.name,
    ]);
    // a copy left over from a failed install is named by --check
    mkdirSync(join(target, ".aurora-upgrading.next"));
    expect(installer.differences(SOURCE, target)).toContain(
      ".aurora-upgrading.next: left over from a failed install; run aurora-skills again",
    );
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(existsSync(join(target, ".aurora-upgrading.next"))).toBe(false);
  });

  it("--check ignores line endings", async () => {
    quiet();
    const root = app();
    await installer.main([], root, SOURCE);
    const f = join(root, ".claude", "skills", "aurora-upgrading", "SKILL.md");
    writeFileSync(f, readFileSync(f, "utf8").replace(/\n/g, "\r\n"));
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
  });

  it("runs the skills' scripts as subcommands", async () => {
    quiet();
    const root = app();
    writeFileSync(join(root, "bad.ts"), 'toast.error("x")');
    expect(await installer.main(["check-screen", "bad.ts"], root, SOURCE)).toBe(
      1,
    );
    expect(await installer.main(["notes"], root, SOURCE)).toBe(2);
    // no release URL to read the repository from: the message says --repo
    const err = vi.mocked(console.error);
    err.mockClear();
    expect(
      await installer.main(["notes", "0.1.0", "0.2.0"], root, SOURCE),
    ).toBe(2);
    expect(err.mock.calls.flat().join(" ")).toContain("names the repository");
    // choose and component share one script, which is told the command
    const catalog = join(root, "node_modules", "@aurora", "svelte");
    mkdirSync(catalog, { recursive: true });
    writeFileSync(
      join(catalog, "catalog.json"),
      JSON.stringify({ components: [], clusters: [] }),
    );
    expect(await installer.main(["choose", "apple"], root, SOURCE)).toBe(0);
    expect(await installer.main(["component", "Apple"], root, SOURCE)).toBe(1);
    expect(await installer.main(["component"], root, SOURCE)).toBe(2);
  });

  it("writes the rule that leads to the skills, keeps it up to date and refuses one of the app's own", async () => {
    quiet();
    const root = app();
    const names = installer.shippedRules(SOURCE);
    expect(names).toEqual(["aurora-screens.md"]);
    const file = join(root, ".claude", "rules", "aurora-screens.md");
    mkdirSync(join(root, ".claude", "rules"), { recursive: true });
    writeFileSync(file, "the app's own\n");
    expect(await installer.main([], root, SOURCE)).toBe(2);
    expect(readFileSync(file, "utf8")).toBe("the app's own\n");
    expect(existsSync(join(root, ".claude", "skills", "aurora-theming"))).toBe(
      false,
    );
    rmSync(file);
    expect(await installer.main([], root, SOURCE)).toBe(0);
    const shipped = readFileSync(file, "utf8");
    expect(shipped).toMatch(/^---\npaths:\n {2}- "\*\*\/\*\.svelte"\n---\n/);
    for (const [, name] of shipped.matchAll(/`(aurora-[a-z]+(?:-[a-z]+)+)`/g))
      expect(installer.shippedSkills(SOURCE)).toContain(name);
    writeFileSync(file, "edited\n");
    expect(installer.differences(SOURCE, join(root, ".claude/skills"))).toEqual(
      ["../rules/aurora-screens.md: differs"],
    );
    const log = vi.mocked(console.log);
    log.mockClear();
    expect(await installer.main(["--check"], root, SOURCE)).toBe(1);
    expect(log.mock.calls.flat().join("\n")).toContain(
      ".claude/rules/aurora-screens.md: differs",
    );
    // the stamp is lost with the skills folder, or written by an older version
    // that knew no rules: the file is still ours
    expect(await installer.main([], root, SOURCE)).toBe(0);
    rmSync(join(root, ".claude", "skills"), { recursive: true });
    expect(await installer.main([], root, SOURCE)).toBe(0);
    const stampFile = join(root, ".claude", "skills", ".aurora-skills.json");
    const older = JSON.parse(readFileSync(stampFile, "utf8"));
    delete older[manifest.name].rules;
    writeFileSync(stampFile, JSON.stringify(older));
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
    expect(await installer.main([], root, SOURCE)).toBe(0);
    // an earlier version's rule goes, a rule of the app's own stays
    const stamp = JSON.parse(readFileSync(stampFile, "utf8"));
    stamp[manifest.name].rules.push("aurora-old.md", "../../outside.md");
    writeFileSync(stampFile, JSON.stringify(stamp));
    for (const at of [".claude/rules/aurora-old.md", ".claude/rules/own.md"])
      writeFileSync(join(root, at), "x\n");
    writeFileSync(join(root, "outside.md"), "x\n");
    expect(await installer.main([], root, SOURCE)).toBe(0);
    expect(readFileSync(file, "utf8")).toBe(shipped);
    expect(readdirSync(join(root, ".claude", "rules")).sort()).toEqual([
      "aurora-screens.md",
      "own.md",
    ]);
    expect(existsSync(join(root, "outside.md"))).toBe(true);
    expect(await installer.main(["--check"], root, SOURCE)).toBe(0);
  });

  it("names the skills whose text another version installed, so they are read again", async () => {
    quiet();
    const root = app();
    const log = vi.mocked(console.log);
    const target = join(root, ".claude", "skills");
    const said = async () => {
      log.mockClear();
      expect(await installer.main([], root, SOURCE)).toBe(0);
      return log.mock.calls.flat().join("\n");
    };
    expect(await said()).not.toContain("read it again");
    const stampFile = join(target, ".aurora-skills.json");
    const older = JSON.parse(readFileSync(stampFile, "utf8"));
    older[manifest.name].version = "0.1.0";
    writeFileSync(stampFile, JSON.stringify(older));
    writeFileSync(join(target, "aurora-upgrading", "SKILL.md"), "older\n");
    const line = (await said()).split("\n").at(-1);
    expect(line).toMatch(
      /changed since Aurora 0\.1\.0: aurora-upgrading\. .*read it again/,
    );
    // the same version once more: nothing changed
    expect(await said()).not.toContain("read it again");
  });

  it("takes --dir, and refuses an unknown option with exit 2", async () => {
    quiet();
    const root = app();
    expect(await installer.main(["--dir", "agents/skills"], root, SOURCE)).toBe(
      0,
    );
    expect(
      existsSync(
        join(root, "agents", "skills", "aurora-upgrading", "SKILL.md"),
      ),
    ).toBe(true);
    // a rule is Claude Code's: it goes beside .claude/skills only
    expect(existsSync(join(root, "agents", "rules"))).toBe(false);
    expect(
      await installer.main(["--check", "--dir", "agents/skills"], root, SOURCE),
    ).toBe(0);
    expect(await installer.main(["--force"], root, SOURCE)).toBe(2);
    expect(await installer.main(["--dir"], root, SOURCE)).toBe(2);
    expect(await installer.main(["lits"], root, SOURCE)).toBe(2);
    // What a hand types first: the word without its dashes.
    expect(await installer.main(["list"], root, SOURCE)).toBe(0);
  });
});

describe("check-screen", () => {
  it("names the token that replaced an old one, and leaves a property the file sets alone", () => {
    const names = { "--muted-foreground": "--au-ink-3", "--ring": "--au-ring" };
    const found = (text: string, path = "a.svelte") =>
      screen.checkText(text, path, names) as { id: string; message: string }[];
    for (const text of [
      "<style>\n  p {\n    color: var(--muted-foreground);\n  }\n</style>",
      '<p class="text-(--muted-foreground)">x</p>',
      '<p class="text-[var( --muted-foreground, red )]">x</p>',
      '<p class="text-(color:--muted-foreground)">x</p>',
      "<style>\n  p {\n    color: var(\n      --muted-foreground\n    );\n  }\n</style>",
      '<a href="https://a.test" class="text-(--muted-foreground)">x</a>',
      '<script>\n  styles.getPropertyValue("--muted-foreground");\n</script>',
      "<style>\n  /* --muted-foreground: red */\n  p {\n    color: var(--muted-foreground);\n  }\n</style>",
    ]) {
      const [one, ...more] = found(text);
      expect(more).toEqual([]);
      expect(one?.id).toBe("old-token");
      expect(one?.message).toContain("--muted-foreground is --au-ink-3 now");
    }
    for (const text of [
      "<style>\n  p {\n    color: var(--au-ink-3);\n  }\n</style>",
      "<style>\n  p {\n    color: var(--muted-foreground-strong);\n  }\n</style>",
      "<style>\n  p {\n    --ring: red;\n    color: var(--ring);\n  }\n</style>",
      // Set by the file in another way than a declaration.
      '<p style:--ring={tone} class="text-(--ring)">x</p>',
      '<p style:--ring class="text-(--ring)">x</p>',
      '<Box --ring="red" /><p class="text-(--ring)">x</p>',
      '<script>\n  node.style.setProperty("--ring", tone);\n</script>\n<p class="text-(--ring)">x</p>',
      "<style>\n  @property --ring {\n    inherits: true;\n  }\n  p {\n    color: var(--ring);\n  }\n</style>",
      // Named in a comment only.
      "<style>\n  p {\n    color: red; /* was var(--ring) */\n  }\n</style>",
      "<style>\n  /* once\n     var(--ring)\n  */\n</style>",
      '<!-- once\n  <p class="text-(--ring)">x</p>\n-->',
      "<script>\n  const a = 1; // was var(--ring)\n</script>",
    ])
      expect(found(text), text).toEqual([]);
    expect(found("a { color: red; /* var(--ring) */ }", "a.css")).toEqual([]);
  });

  it("says when an old name went without a successor", () => {
    const [one] = screen.checkText(".a { color: var(--gone); }", "a.css", {
      "--gone": null,
    }) as { message: string }[];
    expect(one?.message).toContain("--gone has no successor (line 1)");
  });

  it("gives a file one finding for all its old names, with the lines, less a waived one", () => {
    const names = { "--card": "--au-surface-raised", "--ring": "--au-ring" };
    const text = [
      ".a { color: var(--ring); }",
      ".b { background: var(--card); }",
      "/* aurora-check-ignore old-token: set by the shell */",
      ".c { color: var(--ring); }",
      ".d { color: var(--ring); }",
    ].join("\n");
    expect(screen.checkText(text, "a.css", names)).toEqual([
      {
        line: 1,
        level: "review",
        id: "old-token",
        message:
          "old token names a later release removes (leave one the app sets itself): --ring is --au-ring now (line 1, 5); --card is --au-surface-raised now (line 2). Do: write the new name; keep the old one only where the app sets that property itself",
      },
    ]);
  });

  it("reads the old names of the tokens package the app has installed", () => {
    const root = mkdtempSync(join(tmpdir(), "aurora-old-names-"));
    const dist = join(root, "node_modules/@aurora/tokens/dist");
    mkdirSync(dist, { recursive: true });
    mkdirSync(join(root, "src/routes"), { recursive: true });
    writeFileSync(
      join(dist, "deprecated.json"),
      readFileSync("packages/tokens/src/lib/deprecated.json", "utf8"),
    );
    expect(screen.oldTokenNames(join(root, "src/routes"))).toMatchObject({
      "--muted-foreground": "--au-ink-3",
    });
    rmSync(join(root, "node_modules"), { recursive: true });
    expect(screen.oldTokenNames(root)).toBeNull();
    rmSync(root, { recursive: true });
  });

  it("finds that list where only the component package is in the app's reach", () => {
    const root = mkdtempSync(join(tmpdir(), "aurora-old-names-"));
    dirs.push(root);
    const scope = "@example"; // any registry scope
    const store = join(root, "store/node_modules", scope);
    mkdirSync(join(store, "aurora-svelte"), { recursive: true });
    mkdirSync(join(store, "aurora-tokens/dist"), { recursive: true });
    writeFileSync(
      join(store, "aurora-svelte/package.json"),
      JSON.stringify({ dependencies: { [`${scope}/aurora-tokens`]: "1.0.0" } }),
    );
    writeFileSync(
      join(store, "aurora-tokens/dist/deprecated.json"),
      JSON.stringify({ names: { "--ring": { replacedBy: "--au-ring" } } }),
    );
    mkdirSync(join(root, "app/node_modules/@aurora"), { recursive: true });
    symlinkSync(
      join(store, "aurora-svelte"),
      join(root, "app/node_modules/@aurora/svelte"),
    );
    expect(screen.oldTokenNames(join(root, "app"))).toEqual({
      "--ring": "--au-ring",
    });
  });

  it("finds that list from the checked file, and goes on without a readable one", async () => {
    const said: string[] = [];
    vi.spyOn(console, "log").mockImplementation((l) => void said.push(l));
    const root = mkdtempSync(join(tmpdir(), "aurora-old-names-"));
    const dist = join(root, "apps/web/node_modules/@aurora/tokens/dist");
    const page = join(root, "apps/web/src/Page.svelte");
    mkdirSync(dist, { recursive: true });
    mkdirSync(join(root, "apps/web/src"), { recursive: true });
    writeFileSync(
      page,
      '<p class="text-(--ring)">x</p>\n<EmptyState title="None" />',
    );
    const list = join(dist, "deprecated.json");
    writeFileSync(
      list,
      JSON.stringify({ names: { "--ring": { replacedBy: "--au-ring" } } }),
    );
    // Run from the root of a monorepo, which has no tokens package itself.
    expect(await screen.main(["apps/web/src"], root)).toBe(1);
    expect(said.join("\n")).toContain("--ring is --au-ring now");
    expect(said.join("\n")).not.toContain("not checked");

    for (const broken of ["{", "{}"]) {
      said.length = 0;
      writeFileSync(list, broken);
      expect(await screen.main(["apps/web/src"], root)).toBe(1);
      expect(said.join("\n")).toContain("empty-heading");
      expect(said.at(-1)).toContain("old token names not checked");
    }
    rmSync(root, { recursive: true });
  });

  it("fails a translucent or blurred sticky or fixed element, in markup and in CSS", () => {
    expect(
      ids('<div class="sticky top-0 bg-background/80 backdrop-blur">'),
    ).toEqual(["error pin-translucent"]);
    expect(ids('<nav class="fixed bottom-0 bg-transparent">')).toEqual([
      "error pin-translucent",
    ]);
    expect(
      ids(
        "<style>\n  .bar {\n    position: sticky;\n    backdrop-filter: blur(8px);\n  }\n</style>",
      ),
    ).toEqual(["error pin-translucent"]);
    expect(
      pins(
        ".bar { position: fixed; background: rgba(0, 0, 0, 0.5); }",
        "a.css",
      ),
    ).toEqual(["error pin-translucent"]);
  });

  it("reads a class list spread over cn() lines, and skips variants, scrims, inert layers and comments", () => {
    expect(
      ids(
        '<div\n  class={cn("sticky top-0",\n    "bg-background/80 backdrop-blur")}\n>',
      ),
    ).toEqual(["error pin-translucent"]);
    expect(
      ids('<div class="sticky top-0 bg-background [&_tr]:hover:bg-muted/50">'),
    ).toEqual([]);
    expect(ids('<div class="fixed inset-0 bg-black/50">')).toEqual([]);
    expect(
      ids('<div class="fixed bottom-0 bg-transparent pointer-events-none">'),
    ).toEqual([]);
    expect(ids('// was toast.error("x") before 0.17', "a.ts")).toEqual([]);
    expect(
      pins(".bar { position: sticky; background: rgb(0 0 0 / 80%); }", "a.css"),
    ).toEqual(["error pin-translucent"]);
  });

  it("passes opaque surfaces with a shadow colour, a transparent border or an opacity utility, and other attributes' words", () => {
    expect(
      pins(
        ".bar { position: sticky; background: var(--background); box-shadow: 0 1px 2px rgba(0,0,0,.08); border-top: 1px solid transparent; }",
        "a.css",
      ),
    ).toEqual([]);
    expect(ids('<div class="sticky top-0 bg-card opacity-100">')).toEqual([]);
    expect(
      ids('<Popover.Content strategy="fixed" class="bg-popover">'),
    ).toEqual([]);
    expect(ids('<!-- <EmptyState title="x" /> -->')).toEqual([]);
    expect(
      ids(
        '<Dialog.Content>\n<input type="hidden" name="id" />\n</Dialog.Content>',
      ),
    ).toEqual([]);
  });

  it("passes an opaque sticky element, and asks about a shadow on one", () => {
    expect(ids('<div class="sticky top-0 bg-background">')).toEqual([]);
    expect(ids('<div class="sticky top-0 bg-card shadow-sm">')).toEqual([
      "review pin-shadow",
    ]);
    expect(ids('<div class="bg-background/80 backdrop-blur">')).toEqual([]);
  });

  it("fails toast.error and asks about a critical toast without a lifetime", () => {
    expect(ids('toast.error("x");', "a.ts")).toEqual(["error toast-error"]);
    expect(ids('toast.critical("Server down");', "a.ts")).toEqual([
      "review toast-critical",
    ]);
    expect(
      ids(
        'toast.critical("Locked", {\n  duration: FEEDBACK_TOAST_MS,\n});',
        "a.ts",
      ),
    ).toEqual([]);
  });

  it("fails EmptyState and NoResults without headingLevel, across lines and arrow functions", () => {
    expect(ids('<EmptyState title="None" />')).toEqual(["error empty-heading"]);
    expect(
      ids('<NoResults\n  onReset={() => (q = "")}\n  headingLevel={2}\n/>'),
    ).toEqual([]);
    expect(ids('<NoResults onReset={() => (q = "")} />')).toEqual([
      "error empty-heading",
    ]);
    // a commented-out tag is not a finding; a URL's // in markup stays markup
    expect(
      ids(
        '<script>\n  // <EmptyState title="old" />\n  /* <NoResults /> */\n</script>',
      ),
    ).toEqual([]);
    expect(
      ids('<a href="https://x.test">x</a><EmptyState title="n" />'),
    ).toEqual(["error empty-heading"]);
  });

  it("asks about a dialog with typed input that can still be dragged closed", () => {
    const dialog =
      "<Dialog.Root>\n<Dialog.Content>\n<Textarea />\n</Dialog.Content>\n</Dialog.Root>";
    expect(check(dialog)).toEqual([
      expect.objectContaining({ line: 2, level: "review", id: "dialog-drag" }),
    ]);
    expect(
      ids(
        dialog.replace(
          "<Dialog.Content>",
          "<Dialog.Content dragToDismiss={false}>",
        ),
      ),
    ).toEqual([]);
    // each dialog on its own: a decided one does not silence the next, and
    // dragToDismiss={true} or a mention elsewhere is no decision
    const two = `${dialog.replace("<Dialog.Content>", "<Dialog.Content {...NO_DRAG_DISMISS}>")}\n${dialog}`;
    expect(check(two)).toEqual([
      expect.objectContaining({ line: 7, id: "dialog-drag" }),
    ]);
    expect(
      ids(
        `<!-- dragToDismiss -->\n${dialog.replace("<Dialog.Content>", "<Dialog.Content dragToDismiss={true}>")}`,
      ),
    ).toEqual(["review dialog-drag"]);
    // the shorthand passes a decision; the bare attribute means true; a
    // self-closing dialog has no body
    expect(
      ids(
        dialog.replace("<Dialog.Content>", "<Dialog.Content {dragToDismiss}>"),
      ),
    ).toEqual([]);
    expect(
      ids(dialog.replace("<Dialog.Content>", "<Dialog.Content dragToDismiss>")),
    ).toEqual(["review dialog-drag"]);
    expect(
      ids(
        `<Dialog.Content />\n${dialog.replace("<Dialog.Content>", "<Dialog.Content dragToDismiss={false}>")}`,
      ),
    ).toEqual([]);
    // a body that renders a snippet is judged by the file's inputs
    expect(
      ids(
        "{#snippet form()}<Input />{/snippet}\n<Dialog.Content>{@render form()}</Dialog.Content>",
      ),
    ).toEqual(["review dialog-drag"]);
    // every field a person types into counts, the number fields too
    for (const field of ["NumberField", "AmountField"])
      expect(
        ids(dialog.replace("<Textarea />", `<${field} />`)),
        field,
      ).toEqual(["review dialog-drag"]);
  });

  it("fails :dir() and asks about hand-written list parameters beside a list query", () => {
    expect(ids(":global(:dir(rtl)) .x { }", "a.css")).toEqual([
      "error dir-pseudo",
    ]);
    expect(
      ids(
        'const q = createListQuery(def, url, r, o);\nurl.searchParams.set("page", "2");',
        "a.ts",
      ),
    ).toEqual(["review hand-url"]);
  });

  it("skips a finding waived on the line before it", () => {
    expect(
      ids(
        '<!-- aurora-check-ignore pin-translucent: a toast, not a pinned region -->\n<div class="fixed bg-card/90 backdrop-blur">',
      ),
    ).toEqual([]);
  });

  it("walks folders, skips tests and node_modules, and exits 1 only on an error", async () => {
    quiet();
    const root = app();
    mkdirSync(join(root, "src", "node_modules"), { recursive: true });
    writeFileSync(
      join(root, "src", "ok.svelte"),
      '<div class="sticky bg-card">',
    );
    writeFileSync(join(root, "src", "a.test.ts"), 'toast.error("x")');
    writeFileSync(
      join(root, "src", "node_modules", "x.ts"),
      'toast.error("x")',
    );
    expect(await screen.main(["src"], root)).toBe(0);
    writeFileSync(join(root, "src", "bad.ts"), 'toast.error("x")');
    expect(await screen.main(["src"], root)).toBe(1);
    expect(await screen.main(["missing"], root)).toBe(2);
    // What aurora-upgrade writes is nobody's to correct, also when it is named.
    for (const [name, files] of [
      ["own.css", 1],
      ["aurora-keep.css", 0],
    ] as const) {
      writeFileSync(join(root, "src", name), ".a { color: red; }");
      await screen.main([`src/${name}`], root);
      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining(`, ${files} file(s) scanned`),
      );
    }
  });
});

describe("the shipped skills agree with the package (drift guard)", () => {
  const exportsMap: Record<string, unknown> = manifest.exports;
  const charter = readFileSync(join(PKG, "CHARTER.md"), "utf8");
  const docs = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? e.name === "evals"
          ? []
          : docs(join(dir, e.name))
        : e.name.endsWith(".md")
          ? [join(dir, e.name)]
          : [],
    );
  // The upgrade notes ship inside known-changes.md, so they are held too.
  const notes = docs(join(PKG, "upgrade-notes")).filter(
    (f) => !f.endsWith("README.md"),
  );
  const texts = [...docs(SOURCE), ...notes].map((f) => ({
    f,
    text: readFileSync(f, "utf8"),
  }));
  /** The source file an entry resolves to in the repository. */
  const entryFile = (entry: string): string | undefined => {
    const target = exportsMap[`./${entry}`];
    const file =
      typeof target === "string"
        ? target
        : ((target as { svelte?: string; default?: string } | undefined)
            ?.svelte ?? (target as { default?: string } | undefined)?.default);
    return file ? join(PKG, file) : undefined;
  };

  it("every @aurora/svelte entry a skill names is in the exports map", () => {
    const missing = texts.flatMap(({ f, text }) =>
      // node_modules/@aurora/svelte/<file> is a file of the package, not an entry
      [
        ...text.matchAll(
          /(?<!node_modules\/)@aurora\/svelte\/([a-z][\w/.-]*[a-z])/g,
        ),
      ]
        .map((m) => m[1] ?? "")
        .filter((e) => !(`./${e}` in exportsMap))
        .map((e) => `${relative(SOURCE, f)}: @aurora/svelte/${e}`),
    );
    expect(missing).toEqual([]);
  });

  it("every name a skill's example imports is exported by its entry", () => {
    const missing: string[] = [];
    for (const { f, text } of texts)
      for (const m of text.matchAll(
        /import \{([^}]+)\} from "@aurora\/svelte\/([\w/-]+)"/g,
      )) {
        const file = entryFile(m[2] ?? "");
        const source =
          file && existsSync(file) ? readFileSync(file, "utf8") : "";
        for (const name of (m[1] ?? "").split(",").map((n) => n.trim()))
          if (name && !new RegExp(`\\b${name}\\b`).test(source))
            missing.push(`${relative(SOURCE, f)}: ${name} from ${m[2]}`);
      }
    expect(missing).toEqual([]);
  });

  it("every charter rule id a skill cites exists in CHARTER.md", () => {
    const missing = texts.flatMap(({ f, text }) =>
      [...text.matchAll(/\b([CR]-[A-Z0-9]+-\d+)\b/g)]
        .map((m) => m[1] ?? "")
        .filter((id) => !charter.includes(`### ${id}:`))
        .map((id) => `${relative(SOURCE, f)}: ${id}`),
    );
    expect(missing).toEqual([]);
  });

  // A sentence that describes a library fix as pending must go when the fix
  // lands: each row says where the sentence is and how to see the fix.
  // To add rows, add tests/unit/skills-pending/<slug>.json, one file per
  // change: { "landed": { "file": "<repo path>", "includes": "<text the fix
  // adds>" }, "rows": [{ "file": "<path under packages/svelte/skills>",
  // "sentence": "<start of the line>" }] }. Remove the file with the sentences.
  const PENDING_DIR = resolve("tests/unit/skills-pending");
  const read = (p: string) => readFileSync(resolve(p), "utf8");
  const pendingFiles = existsSync(PENDING_DIR)
    ? readdirSync(PENDING_DIR)
        .filter((f) => f.endsWith(".json"))
        .sort()
    : [];
  const shapeProblems: string[] = [];
  const isText = (v: unknown) => typeof v === "string" && v.length > 0;
  const keys = (v: unknown, allowed: string[], where: string) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) {
      shapeProblems.push(`${where}: not an object`);
      return false;
    }
    for (const k of Object.keys(v))
      if (!allowed.includes(k))
        shapeProblems.push(`${where}: unknown key ${k}`);
    for (const k of allowed)
      if (!(k in v)) shapeProblems.push(`${where}: missing ${k}`);
    return true;
  };
  type PendingRow = { file: string; sentence: string; landed: () => boolean };
  const PENDING: PendingRow[] = pendingFiles.flatMap((name) => {
    const json: unknown = JSON.parse(
      readFileSync(join(PENDING_DIR, name), "utf8"),
    );
    if (!keys(json, ["landed", "rows"], name)) return [];
    const { landed, rows } = json as { landed: unknown; rows: unknown };
    if (keys(landed, ["file", "includes"], `${name}: landed`)) {
      const l = landed as Record<string, unknown>;
      if (!isText(l["file"]) || !isText(l["includes"]))
        shapeProblems.push(`${name}: landed.file and landed.includes are text`);
    }
    if (!Array.isArray(rows) || !rows.length) {
      shapeProblems.push(`${name}: rows is not a list with rows`);
      return [];
    }
    const l = landed as { file: string; includes: string };
    return rows.flatMap((row: unknown, i) => {
      const where = `${name}: rows[${i}]`;
      if (!keys(row, ["file", "sentence"], where)) return [];
      const r = row as Record<string, unknown>;
      if (!isText(r["file"]) || !isText(r["sentence"])) {
        shapeProblems.push(`${where}: file and sentence are text`);
        return [];
      }
      return [
        {
          file: String(r["file"]),
          sentence: String(r["sentence"]),
          landed: () => read(l.file).includes(l.includes),
        },
      ];
    });
  });

  it("every pending file has the shape above", () => {
    expect(shapeProblems).toEqual([]);
  });
  it("every row names a sentence its file still has", () => {
    expect(
      PENDING.filter(
        (row) =>
          !readFileSync(join(SOURCE, row.file), "utf8").includes(row.sentence),
      ).map((row) => `${row.file}: ${row.sentence}`),
    ).toEqual([]);
  });
  it("every bullet of a Pending section has a row here", () => {
    const missing = texts.flatMap(({ f, text }) => {
      const section = /^## Pending[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(
        text,
      )?.[1];
      if (!section) return [];
      const file = relative(SOURCE, f);
      return section
        .split("\n")
        .filter((l) => l.startsWith("- "))
        .filter(
          (l) =>
            !PENDING.some(
              (row) => row.file === file && l.startsWith(row.sentence),
            ),
        )
        .map((l) => `${file}: ${l}`);
    });
    expect(missing).toEqual([]);
  });
  it("every pending section of a shipped skill has a row here", () => {
    const sections = texts
      .filter(({ text }) => /^## (Library status|Pending)/m.test(text))
      .map(({ f }) => relative(SOURCE, f));
    expect(
      sections.filter((f) => !PENDING.some((row) => row.file === f)),
    ).toEqual([]);
  });
  it.each(PENDING)("$file: the pending note goes once the fix lands", (row) => {
    const text = readFileSync(join(SOURCE, row.file), "utf8");
    expect(text.includes(row.sentence) && row.landed()).toBe(false);
  });
});
