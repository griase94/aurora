// @vitest-environment node
/**
 * `aurora-skills learn`: a learning is written once and gathers sightings, a
 * scan finds the signals of an app at its ref and never twice, a verdict
 * needs its proof, nothing kept or dropped disappears from the lists, and
 * what landed goes back to the apps until somebody looked and closed it in
 * each. Apps and library are made-up git repositories in a temp folder; nothing leaves the test.
 */
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as learn from "../../packages/svelte/skills/aurora-learning/scripts/learn.mjs";

// every test runs git, which is slow on a busy machine
vi.setConfig({ testTimeout: 30_000 });

const UI = "packages/svelte/src/lib/components/ui";
/** Split, so that this file holds no home path of its own. */
const HOME = ["", "Users", "somebody", "work"].join("/");

const RULE = `export default {
  id: "field-short",
  level: "review",
  files: "svelte",
  finds: "a DateField is short",
  todo: "let it fill the row",
  from: "a test",
  examples: { bad: ['<DateField class="w-44" />'], good: ["<DateField />"] },
  check: (file) =>
    file.tags("DateField").filter(({ classes }) => classes.includes("w-44")),
};
`;

let root = "";
let output: string[] = [];
let clock = 0;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "aurora-learn-test-"));
  output = [];
  clock = Date.parse("2030-01-02T03:04:05Z");
  const keep = (...a: unknown[]) => void output.push(a.join(" "));
  vi.spyOn(console, "log").mockImplementation(keep);
  vi.spyOn(console, "error").mockImplementation(keep);
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function git(repo: string, ...args: string[]) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")),
  );
  const who = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
  const r = spawnSync("git", ["-C", repo, ...who, ...args], {
    env: { ...env, GIT_CONFIG_GLOBAL: "/dev/null" },
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** Writes files and commits them; a file without a text is removed. */
function commit(name: string, files: Record<string, string | null>) {
  const repo = join(root, name);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    if (text === null) rmSync(join(repo, path));
    else writeFileSync(join(repo, path), text);
  }
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "--allow-empty", "-m", "change");
}

function repo(name: string, files: Record<string, string>) {
  mkdirSync(join(root, name));
  git(join(root, name), "init", "-q", "-b", "main");
  commit(name, files);
}

const pkg = (name: string, version: string) =>
  JSON.stringify({
    name,
    dependencies: {
      "@aurora/svelte": `https://example.com/v${version}/aurora-svelte-${version}.tgz`,
    },
  });
const PAGE = "<h1>Hello</h1>\n";
/** What the shipped rule `field-narrow` finds. */
const NARROW = `<form><DateField class="w-44" /></form>\n`;

/** A library, and two apps, `one` with `files`; the ledger names them. */
function world(files: Record<string, string> = {}) {
  repo("library", {
    "packages/svelte/upgrade-notes/date-row.md": "# DateField fills its row\n",
    "packages/svelte/upgrade-notes/other.md": "# Something else\n",
    [`${UI}/date-field/DateField.mdx`]: "page",
    [`${UI}/button/Button.svelte`]: "<button></button>",
  });
  git(join(root, "library"), "tag", "v0.5.0");
  git(join(root, "library"), "update-ref", "refs/remotes/origin/main", "main");
  repo("app-one", {
    "package.json": pkg("@acme/acme-ledger", "0.4.0"),
    ".aurora/private-terms.txt": "# comment\nZebrafish\n",
    "src/routes/+page.svelte": PAGE,
    ...files,
  });
  repo("app-two", {
    "package.json": pkg("birdhouse", "0.5.0"),
    "src/routes/+page.svelte": PAGE,
  });
  mkdirSync(join(root, "ledger"));
  mkdirSync(join(root, "rules"));
  writeFileSync(join(root, "rules/field-short.mjs"), RULE);
  const app = (id: string, name: string) => ({
    id,
    path: `../app-${id}`,
    ref: "main",
    src: "src",
    names: [name],
  });
  mkdirSync(join(root, "ledger/private-terms"));
  writeFileSync(
    join(root, "ledger/private-terms/two.txt"),
    "# comment\nnestling\n",
  );
  writeFileSync(
    join(root, "ledger/ledger.json"),
    JSON.stringify({
      schema: 1,
      library: "../library",
      apps: [app("one", "Acme Ledger"), app("two", "BirdHouse")],
    }),
  );
}

/** Runs a command; a minute passes between two. */
async function run(...argv: string[]) {
  output = [];
  clock += 60_000;
  return learn.main(argv, root, {
    env: { AURORA_LEDGER: join(root, "ledger") },
    now: () => new Date(clock),
  });
}
/** Changes the library and its origin/main, and tags it when asked to. */
function release(files: Record<string, string>, tag = "") {
  commit("library", files);
  const library = join(root, "library");
  git(library, "update-ref", "refs/remotes/origin/main", "main");
  if (tag) git(library, "tag", tag);
}
const head = (name: string, length = 10) =>
  git(join(root, name), "rev-parse", "HEAD").slice(0, length);
/** A skill of the library, by its folder. */
const skill = (name: string) => ({
  [`packages/svelte/skills/${name}/SKILL.md`]: "A skill",
});
const said = () => output.join("\n");
const nextLine = () => said().split("\n").at(-1) ?? "";

const folder = () => join(root, "ledger/learnings");
const records = () =>
  readdirSync(folder())
    .sort()
    .map((f) => JSON.parse(readFileSync(join(folder(), f), "utf8")));
const only = () => {
  const all = records();
  expect(all).toHaveLength(1);
  return all[0];
};
const bySaw = (part: string) =>
  records().find((r) => String(r.saw).includes(part));
const places = (record: { seen: { at: string }[] }) =>
  record.seen.map((s) => s.at);

const SAW = "The date field stays narrow in the form";
const report = (over: Record<string, string> = {}) =>
  Object.entries({
    part: "date-field",
    saw: SAW,
    right: "Every control fills its row",
    app: "one",
    at: "src/routes/+page.svelte:1",
    ...over,
  }).flatMap(([k, v]) => [`--${k}`, v]);
const WHY = ["--why", "looked at it"];

/** Adds a learning and keeps it. */
async function kept(over: Record<string, string> = {}) {
  await run("add", ...report(over));
  const { id } = bySaw(over.saw ?? SAW);
  await run("judge", id, "new", "--kind", "defect", ...WHY);
  return String(id);
}

/** Says that somebody looked at a learning in an app. */
const close = (id: string, app = "one") =>
  run("close", id, "--app", app, ...WHY);
/** A list of the news, without its heading. */
const section = (title: string) =>
  said().split(`## ${title}\n`)[1]?.split("\n## ")[0] ?? "";
const deletable = () => section("You can delete this");
const toLookAt = () => section("Look, then close");

describe("add", () => {
  it("writes one record with its fields in order", async () => {
    world();
    expect(await run("add", ...report({ impact: "look" }))).toBe(0);
    const record = only();
    expect(Object.keys(record)).toEqual(
      "id part saw right impact seen kind state verdict to landed why print log".split(
        " ",
      ),
    );
    expect(record).toMatchObject({ state: "new", impact: "look" });
    expect(record.seen).toEqual([
      {
        app: "one",
        at: "src/routes/+page.svelte:1",
        aurora: "0.4.0",
        from: "review",
        commit: head("app-one", 40),
      },
    ]);
    expect(nextLine()).toMatch(/^Next: .*learn next$/);
  });

  it("adds a sighting to the same words, and nothing the second time", async () => {
    world();
    await run("add", ...report());
    const again = report({
      app: "two",
      saw: "the date-field stays NARROW, in the form.",
    });
    expect(await run("add", ...again)).toBe(0);
    expect(said()).toContain("says this already");
    const before = only();
    expect(before.seen).toHaveLength(2);
    await run("add", ...again);
    expect(said()).toContain("Nothing changed");
    expect(only()).toEqual(before);
  });

  it("opens a landed one again, unless the app is older than the fix", async () => {
    world({ "src/other.svelte": PAGE });
    const id = await kept();
    await run("land", id, "--to", "note:date-row", "--in", "0.5.0");
    await run("add", ...report({ at: "src/other.svelte:3" }));
    expect(said()).toContain("the upgrade brings it");
    expect(only().state).toBe("landed");
    await run("add", ...report({ app: "two" }));
    expect(said()).toContain("seen again after it landed");
    expect(only()).toMatchObject({ state: "new", landed: "", verdict: "" });
    await run("stats", "--json");
    expect(JSON.parse(said()).seenAgain).toBe(1);
  });

  it("refuses what is missing, too long or unknown", async () => {
    world();
    expect(await run("add", "--part", "button")).toBe(2);
    expect(await run("add", ...report({ saw: "x".repeat(241) }))).toBe(1);
    expect(said()).toContain("--saw");
    expect(await run("add", ...report({ app: "three" }))).toBe(1);
    expect(await run("add", ...report({ at: `${HOME}/a.ts:1` }))).toBe(1);
    expect(await run("add", ...report({ from: "nowhere" }))).toBe(1);
  });
});

describe("the ledger", () => {
  it("must be named", async () => {
    expect(await learn.main(["status"], root, { env: {} })).toBe(2);
    expect(said()).toContain("AURORA_LEDGER");
    expect(said()).toContain("--ledger");
  });

  it("stops every command at a bad record and names file and field", async () => {
    world();
    await run("add", ...report());
    const record = only();
    const file = join(folder(), `${record.id}.json`);
    for (const [bad, field] of [
      [{ ...record, impact: "huge" }, "impact"],
      [{ ...record, extra: 1 }, "extra"],
      [{ ...record, seen: [] }, "seen"],
      [{ ...record, state: "landed" }, "landed"],
      [{ ...record, id: "ffff" }, "id"],
    ] as const) {
      writeFileSync(file, JSON.stringify(bad));
      for (const command of ["status", "next", "stats", "promoted"]) {
        expect(await run(command)).toBe(1);
        expect(said()).toContain(`${file}: ${field}`);
      }
    }
  });

  it("does not take an app it cannot read for an app without a fault", async () => {
    world();
    const file = join(root, "ledger/ledger.json");
    const config = readFileSync(file, "utf8");
    writeFileSync(file, config.replace('"ref":"main"', '"ref":"gone"'));
    expect(await run("scan", "--all")).toBe(1);
    expect(said()).toContain("no ref gone");
    writeFileSync(file, config.replace('"src":"src"', '"src":"lib"'));
    expect(await run("scan", "--all")).toBe(1);
    expect(said()).toContain("nothing under lib");
  });
});

describe("scan", () => {
  const marker = (what: string, ref: string) =>
    `<!-- aurora-workaround: ${what}; ${ref}; remove when it ships. -->\n`;

  it("finds the markers in comments, one record per slug or ID", async () => {
    world({
      "src/a.svelte": `${marker("typed by\n     hand", "gap date-field-by-hand")}<DateField />\n`,
      "src/b.svelte": marker("typed by hand", "gap date-field-by-hand"),
      "src/c.ts": `// aurora-workaround: a time of day; https://example.com/x/issues/46; remove when it ships.
// The native input has no steps.
export const words = "aurora-workaround: no comment; gap no-comment";\n`,
      "src/d.svelte": `<!-- The name breaks after the dot of the DateField. GAP: G-003 -->
<!-- GAP: G-7 (the row has no slot for a mark). -->\n`,
      "src/e.ts": "/* cannot see a GAP: a user without a row */\n",
      "src/f.test.ts": "// GAP: G-9 a test is no screen\n",
      "src/app.css": "/* GAP: G-8 the head has no lower edge */\n",
      "src/aurora-keep.css": "/* GAP: G-6 an upgrade wrote this file */\n",
    });
    expect(await run("scan", "--app", "one")).toBe(0);
    expect(
      records()
        .map((r) => r.print)
        .sort(),
    ).toEqual([
      "marker:one:G-003",
      "marker:one:G-7",
      "marker:one:G-8",
      "marker:one:date-field-by-hand",
      "marker:one:https://example.com/x/issues/46",
    ]);
    const twice = bySaw("typed by hand");
    expect(twice).toMatchObject({
      part: "date-field",
      to: ["gap:date-field-by-hand"],
      right: "not judged yet",
    });
    expect(places(twice)).toEqual(["src/a.svelte:1", "src/b.svelte:1"]);
    expect(bySaw("a time of day").to).toEqual(["issue:46"]);
    expect(bySaw("a time of day").saw).toContain(
      "The native input has no steps.",
    );
    expect(bySaw("breaks after the dot").part).toBe("date-field");
    expect(bySaw("the row has no slot").saw).toBe(
      "the row has no slot for a mark",
    );
  });

  it("finds the lines of the skill notes", async () => {
    world({
      ".aurora/skill-notes.md": `# Notes
One line each.
- aurora-upgrading, 0.3.0: the list names no number. Right: the heading
  carries it.
- aurora-building-screens and others, 0.3.0: no word on wide screens.\n`,
    });
    await run("scan", "--app", "one");
    expect(bySaw("the list names no number")).toMatchObject({
      part: "aurora-upgrading",
      kind: "skill",
      right: "the heading carries it.",
      seen: [
        {
          app: "one",
          at: ".aurora/skill-notes.md:3",
          aurora: "0.3.0",
          from: "skill-note",
        },
      ],
    });
    expect(bySaw("no word on wide")).toMatchObject({
      part: "aurora-building-screens",
      right: "not judged yet",
    });
  });

  it("finds a class set on the same component in three files", async () => {
    const screen = (classes: string) =>
      `<script>import { Button as B } from "@aurora/svelte/button";
import Own from "./Own.svelte";</script>
<B class="${classes}" /><Own class="uppercase" />\n`;
    const same = "w-full mt-2 self-end md:px-2 uppercase";
    world({
      "src/a.svelte": screen(same),
      "src/b.svelte": screen(same),
      "src/c.svelte": screen(`${same} px-4`),
      "src/d.svelte": screen("px-4"),
    });
    await run("scan", "--app", "one");
    expect(only()).toMatchObject({ part: "button" });
    expect(only().saw).toContain("<Button> gets the class uppercase");
    expect(places(only())).toEqual([
      "src/a.svelte:3",
      "src/b.svelte:3",
      "src/c.svelte:3",
    ]);
  });

  it("takes 15 a run, says how many are left, and goes on from there", async () => {
    const lines = Array.from({ length: 20 }, (_, i) => `// GAP: G-${i} text\n`);
    world({ "src/many.ts": lines.join("\n") });
    await run("scan", "--app", "one", "--dry");
    expect(said()).toContain("Nothing was written");
    await run("scan", "--all");
    expect(records()).toHaveLength(15);
    expect(said()).toContain("15 new");
    expect(said()).toContain("5 left for the next run");
    expect(said()).toMatch(/Take the next ones: .*scan --app one/);
    await run("scan", "--app", "one");
    expect(records()).toHaveLength(20);
    expect(said()).toContain("0 left");
    const before = records();
    await run("scan", "--app", "one");
    expect(said()).toContain("0 new, 0 updated");
    expect(records()).toEqual(before);
  });

  it("follows a marker that moved and leaves a dropped one alone", async () => {
    const text = "// GAP: G-1 no room for a mark\n";
    world({ "src/a.ts": text });
    await run("scan", "--app", "one");
    commit("app-one", { "src/a.ts": `\n\n${text}` });
    await run("scan", "--app", "one");
    expect(places(only())).toEqual(["src/a.ts:3"]);
    await run("judge", only().id, "app-only", ...WHY);
    const dropped = only();
    commit("app-one", { "src/b.ts": text });
    await run("scan", "--app", "one");
    expect(said()).toContain("1 dropped before");
    expect(only()).toEqual(dropped);
  });
});

describe("next", () => {
  it("shows the heaviest one with its place, its likes and the library", async () => {
    const lines = Array.from({ length: 40 }, (_, i) => `<p>${i + 1}</p>`);
    world({ "src/form.svelte": lines.join("\n") });
    await run(
      "add",
      ...report({
        part: "button",
        saw: "The button is grey",
        right: "It is blue",
      }),
    );
    await run("add", ...report({ saw: `${SAW} on a phone` }));
    await run(
      "add",
      ...report({ impact: "loses-input", at: "src/form.svelte:20" }),
    );
    writeFileSync(
      join(root, "ledger/issues.json"),
      JSON.stringify([
        { number: 7, title: "Date field narrow in a form", state: "OPEN" },
        { number: 8, title: "Something else", state: "OPEN" },
      ]),
    );
    expect(await run("next")).toBe(0);
    const { id } = records().find((r) => r.impact === "loses-input");
    expect(said().startsWith(`${id}  date-field`)).toBe(true);
    for (const text of [
      ">   20  <p>20</p>",
      "<p>13</p>",
      `${SAW} on a phone`,
      `page  ${UI}/date-field/DateField.mdx`,
      "rule  field-narrow",
      "note  packages/svelte/upgrade-notes/date-row.md",
      "#7  OPEN",
      "gh issue list --state all --limit 500 --json number,title,state,body",
      ...[
        "same-as",
        "fixed-in",
        "already-rule",
        "issue",
        "app-only",
        "new",
      ].map((v) => `judge ${id} ${v}`),
    ])
      expect(said()).toContain(text);
    for (const text of ["<p>28</p>", "The button is grey", "other.md", "#8"])
      expect(said()).not.toContain(text);
    await run("next", "--json");
    expect(JSON.parse(said()).record.id).toBe(id);
  });

  it("says that a place is gone", async () => {
    world({ "src/gone.ts": "// GAP: G-1 no room\n" });
    await run("scan", "--app", "one");
    commit("app-one", { "src/gone.ts": null });
    await run("next");
    expect(said()).toContain("this place no longer exists");
  });
});

describe("judge", () => {
  it("refuses a verdict without its proof and changes nothing", async () => {
    world();
    await run("add", ...report());
    const before = only();
    const refusals: [string[], string][] = [
      [["new", "--kind", "defect"], "--why"],
      [["new", ...WHY], "--kind"],
      [["new", "--kind", "odd", ...WHY], "--kind"],
      [["same-as", ...WHY], "--of"],
      [["same-as", "--of", "ffff", ...WHY], "no learning ffff"],
      [["same-as", "--of", before.id, ...WHY], "itself"],
      [["issue", ...WHY], "--of"],
      [["issue", "--of", "7", ...WHY], "no issues.json"],
      [["already-rule", ...WHY], "--of"],
      [["already-rule", "--of", "nothing", ...WHY], "no rule nothing"],
      [["fixed-in", ...WHY], "--of"],
      [["fixed-in", "--of", "0.9.0", ...WHY], "no tag v0.9.0"],
      [["app-only"], "--why"],
    ];
    for (const [args, missing] of refusals) {
      expect(await run("judge", before.id, ...args)).toBe(1);
      expect(said()).toContain(missing);
      expect(only()).toEqual(before);
    }
    writeFileSync(join(root, "ledger/issues.json"), "[]");
    expect(await run("judge", before.id, "issue", "--of", "7", ...WHY)).toBe(1);
    expect(said()).toContain("no issue 7");
    expect(await run("judge", before.id, "maybe", ...WHY)).toBe(2);
  });

  it("takes each verdict with its proof", async () => {
    world({ "src/routes/+page.svelte": NARROW });
    writeFileSync(
      join(root, "ledger/issues.json"),
      JSON.stringify([{ number: 7, title: "Narrow", state: "OPEN" }]),
    );
    for (const [args, want] of [
      [["issue", "--of", "7"], { state: "kept", to: ["issue:7"] }],
      [
        ["already-rule", "--of", "field-narrow"],
        { state: "kept", to: ["rule:field-narrow"] },
      ],
      [["fixed-in", "--of", "v0.5.0"], { state: "landed", landed: "0.5.0" }],
      [["app-only"], { state: "dropped" }],
    ] as const) {
      const saw = `A fault for ${args[0]}`;
      await run("add", ...report({ saw }));
      expect(await run("judge", bySaw(saw).id, ...args, ...WHY)).toBe(0);
      expect(bySaw(saw)).toMatchObject({ ...want, why: "looked at it" });
    }
  });

  it("corrects a part the record names wrongly, and refuses a word that is none", async () => {
    world();
    await run("add", ...report());
    const { id } = only();
    const verdict = ["judge", id, "new", "--kind", "defect", ...WHY];
    expect(await run(...verdict, "--part", "Date Field")).toBe(1);
    expect(only().state).toBe("new");
    expect(await run(...verdict, "--part", "hero-pair")).toBe(0);
    expect(only()).toMatchObject({ state: "kept", part: "hero-pair" });
  });

  it("merges the sightings of the same fault, now and later", async () => {
    world({ "src/a.ts": "// GAP: G-1 a narrow field for the date\n" });
    await run("add", ...report({ app: "two" }));
    const first = only();
    await run("scan", "--app", "one");
    const { id } = bySaw("a narrow field");
    await run("judge", id, "same-as", "--of", first.id, ...WHY);
    expect(bySaw(SAW).seen).toHaveLength(2);
    expect(bySaw("a narrow field").state).toBe("dropped");
    commit("app-one", { "src/b.ts": "// GAP: G-1 a narrow field\n" });
    await run("scan", "--app", "one");
    expect(bySaw(SAW).seen).toHaveLength(3);
  });
});

describe("what was turned down, and what waits", () => {
  it("names the reason, and only reopen brings one back", async () => {
    world();
    await run("add", ...report());
    const { id } = only();
    await run("judge", id, "app-only", "--why", "only this app's taste");
    await run("status");
    expect(said()).toContain("app-only: only this app's taste");
    await run("status", "--json");
    expect(JSON.parse(said()).why).toEqual({ [id]: "only this app's taste" });
    await run("add", ...report({ app: "two" }));
    expect(said()).toContain("was dropped: only this app's taste");
    expect(said()).toContain("Added the sighting: two");
    expect(only().state).toBe("dropped");
    expect(await run("reopen", id)).toBe(1);
    expect(await run("reopen", id, "--why", "a second app has it")).toBe(0);
    expect(only()).toMatchObject({ state: "new", verdict: "" });
    expect(only().log.at(-1).did).toBe("reopened: a second app has it");
    expect(await run("reopen", id, ...WHY)).toBe(1);
  });

  it("lists every kept one to draft, the heavy ones first, and gates none", async () => {
    world();
    const once = await kept({ saw: "Seen by one of them" });
    const look = report({ saw: "Seen in two of them", impact: "look" });
    await run("add", ...look, "--app", "one");
    await run("add", ...look, "--app", "two");
    const both = String(bySaw("Seen in two").id);
    await run("judge", both, "new", "--kind", "refinement", ...WHY);
    const defect = await kept({ saw: "A fault, no taste" });
    const blocks = await kept({ saw: "No way on from here", impact: "blocks" });
    const loses = await kept({ saw: "Text is gone", impact: "loses-input" });
    const going = await kept({ saw: "On its way", from: "person" });
    await run("judge", once, "new", "--kind", "refinement", ...WHY);
    await run("land", going, "--to", "pr:12");
    expect(await run("promoted")).toBe(0);
    expect(said()).not.toContain("waiting");
    // each stands behind the one before it
    let at = 0;
    for (const text of [
      ...["To draft", loses, "loses-input", blocks, "blocks", defect],
      ...[both, "seen in 2 app(s)", once, "seen in 1 app(s)"],
      ...["on their way", going, "seen in 1 app(s)"],
    ]) {
      expect(said().slice(at)).toContain(text);
      at = said().indexOf(text, at);
    }
    expect(nextLine()).toContain(`land ${loses} --to`);
  });
});

describe("the way back", () => {
  const FIELD = '<DateField class="w-44" />\n';
  const news = (app: string) => run("news", app, "--rules", "rules");

  it("lists what a rule finds that the app does not have yet", async () => {
    world({
      "src/a.svelte": `<!-- ${FIELD.trim()} -->\n${FIELD}`,
      "src/b.svelte": `<!-- aurora-check-ignore field-short: on purpose -->\n${FIELD}`,
    });
    expect(await news("one")).toBe(0);
    const line = "src/a.svelte:2 field-short a DateField is short";
    expect(said()).toContain(line);
    expect(said()).toContain("let it fill the row");
    expect(said()).not.toContain("src/a.svelte:1 ");
    expect(said()).not.toContain("src/b.svelte");
    const file = join(root, "ledger/news/one.md");
    expect(readFileSync(file, "utf8")).toContain(line);
    const own = ".claude/skills/aurora-building-screens/scripts";
    commit("app-one", { [`${own}/rules/field-short.mjs`]: RULE });
    await news("one");
    expect(said()).not.toContain(line);
    // nothing names a script the app does not have
    expect(said()).not.toContain("check-screen");
    commit("app-one", { [`${own}/check-screen.mjs`]: "" });
    await news("one");
    expect(said()).toContain("own check-screen shows about 1 more");
    expect(said()).toContain(`node ${own}/check-screen.mjs src`);
    mkdirSync(join(root, "no-rules"));
    expect(await run("news", "one", "--rules", "no-rules")).toBe(0);
    expect(said()).toContain("Nothing found.");
  });

  it("lists a workaround once it landed, and closes it when it is gone", async () => {
    const text = `<!-- aurora-workaround: a width by hand; gap date-row; remove when it ships. -->\n${NARROW}`;
    world({ "src/a.svelte": text });
    await run("scan", "--app", "one");
    const { id } = only();
    expect(await run("land", id, "--to", "pr:12")).toBe(1);
    await run("judge", id, "new", "--kind", "defect", ...WHY);
    await run("news", "one");
    expect(deletable()).toContain("Nothing yet.");
    await run("land", id, "--to", "pr:12");
    expect(only().state).toBe("kept");
    expect(await run("land", id, "--in", "0.9.0")).toBe(1);
    expect(await run("land", id, "--in", "0.5.0")).toBe(0);
    expect(only()).toMatchObject({ state: "landed", landed: "0.5.0" });
    await run("news", "one");
    expect(deletable()).toContain("src/a.svelte:1 landed in 0.5.0");
    expect(deletable()).toContain("the app has 0.4.0: upgrade first");
    expect(toLookAt()).toContain("Nothing open.");
    commit("app-one", { "src/a.svelte": "<DateField />\n" });
    clock += 2 * 24 * 60 * 60 * 1000;
    // the news shows what is open and changes no record
    const before = only();
    await run("news", "one");
    expect(deletable()).toContain("Nothing yet.");
    expect(toLookAt()).toContain(id);
    expect(only()).toEqual(before);
    expect(await close(id)).toBe(0);
    expect(only().state).toBe("solved");
    await run("stats");
    expect(said()).toContain("From landed to solved, median: 2 days");
    // and it is new again when the marker comes back
    commit("app-one", { "src/a.svelte": text });
    await run("scan", "--app", "one");
    expect(only().state).toBe("new");
    const all = records();
    await run("scan", "--app", "one");
    expect(records()).toEqual(all);
  });
});

describe("close", () => {
  /** A learning seen in both apps and landed. */
  async function landed() {
    release({}, "v0.6.0");
    await run("add", ...report());
    await run("add", ...report({ app: "two" }));
    const { id } = only();
    await run("judge", id, "new", "--kind", "defect", ...WHY);
    await run("land", id, "--to", "note:date-row", "--in", "0.6.0");
    return String(id);
  }

  it("leaves what landed on the list until somebody looked", async () => {
    world();
    await run("add", ...report());
    const { id } = only();
    await run("judge", id, "new", "--kind", "defect", ...WHY);
    await run("land", id, "--to", "note:date-row", "--in", "0.5.0");
    // the version alone proves nothing: the file is as it was
    commit("app-one", { "package.json": pkg("@acme/acme-ledger", "0.5.0") });
    for (const app of ["one", "two", "one"]) await run("news", app);
    expect(only().state).toBe("landed");
    expect(toLookAt()).toContain("src/routes/+page.svelte:1 landed in 0.5.0:");
    expect(toLookAt()).toContain(SAW);
    expect(toLookAt()).toContain(`(${id})`);
    expect(toLookAt()).toMatch(
      /close <id> --app one --why "<what you looked at>"/,
    );
  });

  it("closes one app after the other, and the last one solves it", async () => {
    world();
    const id = await landed();
    expect(await close(id)).toBe(0);
    expect(said()).toContain("still open in two");
    expect(only().state).toBe("landed");
    expect(only().seen[0].closed).toBe("looked at it");
    expect(only().seen[1].closed).toBeUndefined();
    expect(only().log.at(-1).did).toBe("closed in one");
    await run("news", "one");
    expect(toLookAt()).toContain("Nothing open.");
    expect(await close(id, "two")).toBe(0);
    expect(only().state).toBe("solved");
    expect(
      only()
        .log.slice(-2)
        .map((e: { did: string }) => e.did),
    ).toEqual(["closed in two", "solved"]);
  });

  it("takes many ids, and writes none when one is refused", async () => {
    world({ "src/a.ts": "// GAP: G-1 a narrow field\n" });
    const id = await landed();
    await run("scan", "--app", "one");
    const other = bySaw("a narrow field").id;
    const both = ["close", id, other, "--app", "one", ...WHY];
    const refused = async (args: string[], why: string, code = 1) => {
      const before = records();
      expect(await run(...args)).toBe(code);
      expect(said()).toContain(why);
      expect(records()).toEqual(before);
    };
    await refused(both, `${other} is new`);
    await run("judge", other, "fixed-in", "--of", "0.5.0", ...WHY);
    await refused(both, "src/a.ts:1");
    await refused(["close", other, "--app", "two", ...WHY], "not seen in two");
    await refused(["close", id, "--app", "three", ...WHY], "no app three");
    await refused(["close", id, "--app", "one"], "--why");
    await refused(["close", id, ...WHY], "--app", 2);
    await refused(["close", "--app", "one", ...WHY], "an id", 2);
    commit("app-one", { "src/a.ts": "// nothing\n" });
    expect(await run(...both)).toBe(0);
    expect(records().map((r) => r.seen[0].closed)).toEqual(
      Array(2).fill(WHY[1]),
    );
    await refused(
      ["close", id, "--app", "one", ...WHY],
      "closed in one already",
    );
  });

  it("opens a place again when it is reported again", async () => {
    world();
    const id = await landed();
    await close(id);
    // the app is older than the fix: expected there, but open again
    await run("add", ...report());
    expect(only().state).toBe("landed");
    expect(only().seen).toHaveLength(3);
    await run("news", "one");
    expect(toLookAt()).toContain(id);
    await close(id);
    await close(id, "two");
    expect(only().state).toBe("solved");
    expect(await run("reopen", id, ...WHY)).toBe(0);
    for (const s of only().seen) expect(s.closed).toBeUndefined();
  });

  it("opens a place again when its marker is back, and the record stays landed", async () => {
    const text = "// GAP: G-1 a narrow field\n";
    world({ "src/a.ts": text });
    const id = await landed();
    await run("scan", "--app", "one");
    // merged, so that the other app keeps the record open
    const other = bySaw("a narrow field").id;
    await run("judge", other, "same-as", "--of", id, ...WHY);
    commit("app-one", { "src/a.ts": "// nothing\n" });
    expect(await close(id)).toBe(0);
    commit("app-one", { "src/a.ts": text });
    await run("scan", "--app", "one");
    const back = bySaw(SAW);
    expect(back.state).toBe("landed");
    expect(back.seen.at(-1)).toMatchObject({
      at: "src/a.ts:1",
      from: "marker",
    });
    expect(back.seen.at(-1).closed).toBeUndefined();
    await run("scan", "--app", "one");
    expect(said()).toContain("0 new, 0 updated");
    expect(bySaw(SAW)).toEqual(back);
    expect(await close(id)).toBe(1);
  });

  it("keeps a closed place closed when its record is merged", async () => {
    world();
    const id = await landed();
    await close(id);
    await close(id, "two");
    await run("add", ...report({ app: "two", saw: `${SAW} again` }));
    const other = bySaw("again").id;
    const file = join(folder(), `${other}.json`);
    const record = JSON.parse(readFileSync(file, "utf8"));
    record.seen[0].closed = "looked at it";
    writeFileSync(file, JSON.stringify(record));
    await run("judge", other, "same-as", "--of", id, ...WHY);
    expect(records().find((r) => r.id === id).state).toBe("solved");
  });
});

describe("stats", () => {
  it("proposes and never switches anything off", async () => {
    const lines = Array.from({ length: 12 }, (_, i) => `// GAP: G-${i} text\n`);
    world({ "src/many.ts": lines.join("\n") });
    await run("scan", "--app", "one");
    for (const { id } of records().slice(0, 10))
      await run("judge", id, "app-only", ...WHY);
    clock += 20 * 24 * 60 * 60 * 1000;
    await run("stats");
    expect(said()).toContain("proposal: switch the signal marker off, 0 of 10");
    expect(said()).toMatch(/proposal: scan for markers .* 2 are new.* 20 days/);
    commit("app-one", { "src/new.ts": "// GAP: G-99 one more\n" });
    await run("scan", "--app", "one");
    expect(records()).toHaveLength(13);
  });
});

describe("leak", () => {
  const leak = (text: string) => {
    writeFileSync(join(root, "text.md"), text);
    return run("leak", "text.md");
  };

  it("finds the words of every app in all their spellings", async () => {
    world();
    const text = [
      "A clean line",
      "the acmeLedgerCard",
      "acme_ledger and a zebrafish",
      "bird-house",
      `at ${HOME}/x`,
      "Acme",
      "Ledger",
    ];
    expect(await leak(text.join("\n"))).toBe(1);
    for (const hit of [
      "line 2: a name of app one",
      "line 3: a private term of app one",
      "line 3: the package name of app one",
      "line 4: a name of app two",
      "line 5: a home path",
      "line 6: a name of app one",
    ])
      expect(said()).toContain(hit);
    expect(said()).not.toContain("line 1:");
    expect(nextLine()).toMatch(
      /^Next: correct .* run it again: .*leak text\.md$/,
    );
  });

  it("passes a clean text and says what it cannot find", async () => {
    world();
    expect(await leak("The birdhouses and zebrafishes of a ledger\n")).toBe(0);
    expect(said()).toContain("Clean");
    expect(nextLine()).toBe("Next: nothing");
    expect(await leak(" \n")).toBe(1);
    expect(said()).toContain("nothing to check");
  });
});

describe("a leak check that reads every line", () => {
  const leak = (text: string | Uint8Array) => {
    writeFileSync(join(root, "text.md"), text);
    return run("leak", "text.md");
  };

  it("reads the lines a diff removes or shows, and what quotes a diff", async () => {
    world();
    const hunk = (context: string, removed: string, added: string) =>
      `diff --git a/x.md b/x.md
--- a/x.md
+++ b/x.md
@@ -1,2 +1,2 @@
 ${context}
-${removed}
+${added}
`;
    expect(await leak(hunk("clean", "clean", "clean"))).toBe(0);
    for (const [text, line] of [
      [hunk("zebrafish", "clean", "clean"), 5],
      [hunk("clean", "zebrafish", "clean"), 6],
      [hunk("clean", "clean", "zebrafish"), 7],
      [hunk("clean", "clean", "\x1b[32mze\x1b[mbrafish"), 7],
      [hunk("{+zebrafish+}", "clean", "clean"), 5],
    ] as const) {
      expect(await leak(text)).toBe(1);
      expect(said()).toContain(`line ${line}: a private term of app one`);
    }
  });

  it("finds a name across the marks of lines and words", async () => {
    world({ "package.json": pkg("app", "0.4.0") });
    for (const text of [
      "* the acme\n* ledger",
      "> Acme\n> Ledger",
      "+Acme\n+Ledger",
      "-Acme\n-Ledger",
      "# Acme\n# Ledger",
      "| Acme | Ledger |",
      "**Acme** Ledger",
    ]) {
      expect(await leak(`${text}\n`)).toBe(1);
      expect(said()).toContain("a name of app one");
    }
  });

  it("finds a term as it is listed, whatever stands between its words", async () => {
    world();
    const list = join(root, "ledger/private-terms/one.txt");
    for (const [term, texts] of [
      ["Smith & Partner", ["by Smith & Partner.", "smith-partner"]],
      ["julia@verein.example", ["to <julia@verein.example>"]],
      ["O'Hara Club", ["the O'Hara Club", "O\u2019Hara Club"]],
      ["Foo (Bar)", ["a Foo (Bar) b", "foo_bar"]],
      ["Sky Look", ["+      Sky\n+                    Look", "sky. Look up"]],
      ["Sky Sky", ["whisky Sky Sky"]],
      ["\u{1F98A}", ["the \u{1F98A} app"]],
    ] as const) {
      writeFileSync(list, `${term}\n`);
      for (const text of texts) {
        expect(await leak(`${text}\n`)).toBe(1);
        expect(said()).toContain("a private term of app one");
      }
    }
  });

  it("does not join the words of a term over another word", async () => {
    world();
    writeFileSync(
      join(root, "ledger/private-terms/one.txt"),
      "Sky Look\n\u{20BB7}\u7530\n",
    );
    for (const [text, code] of [
      ["the sky, a look\n", 0],
      ["the sky looks grey, whisky look\n", 0],
      // a letter of two code units at the start, and no whole word
      ["\u{20BB7}\u7530\u5C4B\n", 0],
    ] as const)
      expect(await leak(text)).toBe(code);
    writeFileSync(join(root, "ledger/private-terms/one.txt"), "#skylook\n");
    commit("app-one", { ".aurora/private-terms.txt": null });
    expect(await leak("text\n")).toBe(1);
    expect(said()).toContain("a line that starts with # is a comment");
  });

  it("does not pass what it cannot read, and names it", async () => {
    world();
    for (const [text, name] of [
      ["Binary files /dev/null and b/shot.png differ\n", "b/shot.png"],
      [
        "diff --git a/shot.png b/shot.png\nGIT binary patch\nliteral 9\n",
        "b/shot.png",
      ],
      ["clean\0clean\n", "text.md"],
      [Buffer.from("\ufeffzebrafish\n", "utf16le"), "text.md"],
      [Buffer.from("Mówe\n", "latin1"), "text.md"],
    ] as const) {
      expect(await leak(text)).toBe(1);
      expect(said()).toContain("look at it by eye");
      expect(said()).toContain(name);
      expect(said()).not.toContain("Clean");
    }
  });

  it("reads a file name that git writes in bytes", async () => {
    world();
    writeFileSync(join(root, "ledger/private-terms/one.txt"), "Möwe\n");
    expect(await leak('+++ "b/M\\303\\266we.md"\n')).toBe(1);
  });

  it("does not pass what holds nothing to check", async () => {
    world();
    expect(await leak("\x1b[m\n")).toBe(1);
    expect(said()).toContain("nothing to check");
    expect(said()).not.toContain("Clean");
  });

  it("does not pass an app without a list, and still prints every hit", async () => {
    world();
    const list = join(root, "ledger/private-terms/two.txt");
    expect(await leak("a nestling\n")).toBe(1);
    expect(said()).toContain("a private term of app two");
    for (const empty of ["# nothing yet\n", null]) {
      if (empty) writeFileSync(list, empty);
      else rmSync(list);
      expect(await leak("clean\n")).toBe(1);
      expect(said()).toContain("a pass proves nothing");
      expect(said()).toContain(list);
      expect(said()).not.toContain("Clean");
    }
    expect(await leak("a zebrafish\n")).toBe(1);
    expect(said()).toContain("a private term of app one");
    // both places count
    writeFileSync(list, "nestling\n");
    writeFileSync(join(root, "ledger/private-terms/one.txt"), "Kelp\n");
    expect(await leak("zebrafish\nkelp\n")).toBe(1);
    expect(said()).toContain("2 hit(s)");
  });

  it("knows the scope of a package name", async () => {
    world({ "package.json": pkg("@heronworks/app", "0.4.0") });
    expect(await leak("the app of Heronworks\n")).toBe(1);
    expect(said()).toContain("1 hit(s)");
    expect(said()).toContain("the package name of app one");
  });
});

describe("a place in an older commit", () => {
  it("is refused when nothing stands there, and shown when something does", async () => {
    world({ "src/a.svelte": NARROW });
    const before = head("app-one");
    commit("app-one", {
      "src/a.svelte": null,
      "package.json": pkg("@acme/acme-ledger", "0.5.0"),
    });
    for (const [at, why] of [
      ["src/a.svelte:1", "--at <file>:<line>@<commit>"],
      ["src/b.svelte:1@" + before, `no file src/b.svelte at ${before}`],
      ["src/../package.json:1", "--at"],
      ["../app-two/package.json:1", "--at"],
    ] as const) {
      expect(await run("add", ...report({ at }))).toBe(1);
      expect(said()).toContain(why);
    }
    expect(nextLine()).toContain("correct the command");
    const at = `src/a.svelte:1@${before}`;
    expect(await run("add", ...report({ at }))).toBe(0);
    // the version of that commit, not of today
    expect(said()).toContain(`Aurora 0.4.0, read at ${before}`);
    expect(only().seen[0]).toMatchObject({ at, aurora: "0.4.0" });
    await run("next");
    expect(said()).toContain('>    1  <form><DateField class="w-44" />');
    const { id } = only();
    const rule = ["judge", id, "already-rule", "--of"];
    expect(await run(...rule, "toast-error", ...WHY)).toBe(1);
    expect(said()).toContain("the rule does not find this fault");
    expect(only().state).toBe("new");
    expect(await run(...rule, "field-narrow", ...WHY)).toBe(0);
  });
});

describe("what still stands in an app", () => {
  const marker = (ref: string) =>
    `<!-- aurora-workaround: a width by hand${ref}. -->\n`;
  const land = async (to = "note:date-row") => {
    const { id } = records().find((r) => r.state !== "dropped");
    await run("judge", id, "new", "--kind", "defect", ...WHY);
    await run("land", id, "--to", to, "--in", "0.5.0");
    return String(id);
  };
  const state = (id: string) => records().find((r) => r.id === id).state;

  it("is asked for a merged marker too", async () => {
    world({ "src/a.svelte": marker("; gap date-row") });
    await run("scan", "--app", "one");
    commit("app-two", { "src/b.svelte": marker("; gap width-by-hand") });
    await run("scan", "--app", "two");
    const [first, second] = records();
    await run("judge", second.id, "same-as", "--of", first.id, ...WHY);
    const id = await land("pr:12");
    commit("app-one", { "src/a.svelte": PAGE });
    expect(await close(id)).toBe(0);
    await run("news", "two");
    expect(deletable()).toContain("src/b.svelte:1 landed in 0.5.0");
    expect(await close(id, "two")).toBe(1);
    commit("app-two", { "src/b.svelte": PAGE });
    expect(await close(id, "two")).toBe(0);
    expect(state(id)).toBe("solved");
  });

  it("is said for a marker nobody repaired a component for", async () => {
    world({ "src/a.svelte": marker("; gap date-row") });
    await run("scan", "--app", "one");
    const id = await land();
    await run("news", "one");
    expect(deletable()).toContain("Nothing yet.");
    expect(toLookAt()).toContain("the marker still stands");
    commit("app-one", {
      "src/a.svelte": null,
      "src/b.svelte": marker("; gap date-row"),
    });
    await run("news", "one");
    expect(toLookAt()).toContain("the marker still stands in src/b.svelte");
    expect(toLookAt()).toContain("no such file any more");
    expect(await close(id)).toBe(1);
    expect(said()).toContain("src/b.svelte:1");
  });

  it("does not take a rule nobody has for one that found nothing", async () => {
    world({ "src/a.svelte": NARROW });
    await run("add", ...report({ at: "src/a.svelte:1" }));
    const id = await land("rule:field-narrow");
    await run("news", "one", "--rules", "rules");
    expect(toLookAt()).toContain("not checked: no rule field-narrow");
    await run("news", "one");
    expect(toLookAt()).toContain("field-narrow still finds it");
    expect(await close(id)).toBe(1);
    expect(said()).toContain("src/a.svelte:1 (field-narrow)");
  });

  it("reads a record from before a sighting named its marker", async () => {
    world({ "src/a.svelte": marker("; gap date-row") });
    await run("scan", "--app", "one");
    const old = only();
    expect(old.seen[0].print).toBe("marker:one:date-row");
    delete old.seen[0].print;
    writeFileSync(join(folder(), `${old.id}.json`), JSON.stringify(old));
    await run("scan", "--app", "one");
    expect(said()).toContain("0 new, 0 updated");
    const id = await land();
    expect(await close(id)).toBe(1);
    commit("app-one", { "src/a.svelte": PAGE });
    expect(await close(id)).toBe(0);
  });

  it("follows a marker to another file without opening the record again", async () => {
    world({
      "src/a.svelte": marker("; gap date-row"),
      "package.json": pkg("@acme/acme-ledger", "0.5.0"),
    });
    await run("scan", "--app", "one");
    await land();
    commit("app-one", {
      "src/a.svelte": null,
      "src/b.svelte": `\n${marker("; gap date-row")}`,
    });
    await run("scan", "--app", "one");
    expect(only().state).toBe("landed");
    expect(places(only())).toEqual(["src/b.svelte:2"]);
    // a second place is one more the app carries, not a fault that came back
    commit("app-one", { "src/c.svelte": marker("; gap date-row") });
    await run("scan", "--app", "one");
    expect(only().state).toBe("landed");
    expect(places(only())).toEqual(["src/b.svelte:2", "src/c.svelte:1"]);
  });

  it("keeps what a rule saw when the marker moves in its file", async () => {
    const text = `${marker("; gap date-row").trim()}${NARROW}`;
    world({ "src/a.svelte": text });
    await run("scan", "--app", "one");
    const id = await land("rule:field-narrow");
    expect(only().seen[0].rules).toEqual(["field-narrow"]);
    commit("app-one", { "src/a.svelte": `\n${text}` });
    await run("scan", "--app", "one");
    commit("app-one", { "src/a.svelte": NARROW });
    expect(await close(id)).toBe(1);
    expect(said()).toContain("src/a.svelte:1 (field-narrow)");
  });

  it("is landed again when a marker is merged into it", async () => {
    world({ "src/a.svelte": marker("; gap date-row") });
    commit("app-two", { "package.json": pkg("birdhouse", "0.4.0") });
    await run("add", ...report({ app: "two" }));
    const id = await land();
    await close(id, "two");
    expect(state(id)).toBe("solved");
    await run("scan", "--app", "one");
    const other = bySaw("a width by hand").id;
    await run("judge", other, "same-as", "--of", id, ...WHY);
    expect(state(id)).toBe("landed");
  });
});

describe("a dropped learning seen by another app", () => {
  it("keeps the sighting, stays dropped and is listed", async () => {
    const note = (version: string) =>
      `- aurora-upgrading, ${version}: the list names no number.\n`;
    world({ ".aurora/skill-notes.md": note("0.4.0") });
    await run("add", ...report());
    await run("judge", only().id, "app-only", ...WHY);
    const heading = "Turned down, and seen again since";
    await run("status");
    expect(said()).not.toContain(heading);
    await run("add", ...report({ app: "two" }));
    expect(only()).toMatchObject({ state: "dropped", verdict: "app-only" });
    expect(only().seen).toHaveLength(2);
    for (const command of ["status", "promoted"]) {
      await run(command);
      expect(said().split(heading)[1]).toContain(only().id);
    }
    await run("status", "--json");
    expect(JSON.parse(said()).seenSince).toEqual([only().id]);

    // the scan does the same; older verdicts could drop a note
    await run("scan", "--app", "one");
    const old = bySaw("names no number");
    Object.assign(old, { state: "dropped", verdict: "app-only", why: "old" });
    old.log.push({ at: "2030-01-03T00:00:00Z", did: "judged app-only" });
    writeFileSync(join(folder(), `${old.id}.json`), JSON.stringify(old));
    commit("app-two", { ".aurora/skill-notes.md": note("0.5.0") });
    await run("scan", "--app", "two");
    expect(said()).toContain(`${old.id}  turned down before`);
    expect(bySaw("names no number").seen).toHaveLength(2);
    expect(bySaw("names no number").state).toBe("dropped");
    const all = records();
    await run("scan", "--app", "two");
    expect(records()).toEqual(all);
  });
});

describe("a verdict that cannot be true", () => {
  it("is refused", async () => {
    const screen = (classes: string) =>
      `<script>import { Button } from "@aurora/svelte/button";</script>
<Button class="${classes}" />\n`;
    world({
      ...Object.fromEntries(
        [..."abcdef"].map((n) => [
          `src/${n}.svelte`,
          screen(n < "d" ? "uppercase" : "italic"),
        ]),
      ),
      ".aurora/skill-notes.md": "- aurora-upgrading, 0.4.0: no number.\n",
    });
    release({ ...skill("aurora-theming"), ...skill("aurora-upgrading") });
    release({}, "v0.4.0");
    await run("add", ...report());
    await run("add", ...report({ part: "aurora-theming", saw: "No ground" }));
    await run("scan", "--app", "one");
    const before = records();
    const [first, second] = before.filter((r) => r.print.startsWith("repeat:"));
    const note = bySaw("no number").id;
    for (const [args, why] of [
      [[bySaw(SAW).id, "fixed-in", "--of", "0.4.0", ...WHY], "seen in 0.4.0"],
      [[bySaw("No ground").id, "app-only", ...WHY], "fault in a skill"],
      [[note, "app-only", ...WHY], "fault in a skill"],
      [[note, "app-only", "--part", "button", ...WHY], "fault in a skill"],
      [
        [first.id, "same-as", "--of", second.id, ...WHY],
        "not in the same places",
      ],
      [
        [bySaw(SAW).id, "app-only", "--why", "<one sentence>"],
        "holds a placeholder",
      ],
    ] as const) {
      expect(await run("judge", ...args)).toBe(1);
      expect(said()).toContain(why);
      expect(nextLine()).toMatch(/^Next: correct the command.* run it again$/);
      expect(records()).toEqual(before);
    }
  });
});

describe("what follows", () => {
  it("names no verdict, and does not end while something waits", async () => {
    world();
    await run("add", ...report());
    await run("next");
    expect(nextLine()).toBe("Next: one of the judge commands above");
    await run("judge", only().id, "new", "--kind", "defect", ...WHY);
    await run("promoted");
    for (const text of ["defect", SAW, "Every control fills", "looked at it"])
      expect(said().split("To draft")[1]).toContain(text);
    expect(nextLine()).toContain(`learn land ${only().id} --to`);
  });

  it("lists the learnings that sound alike when one is added", async () => {
    world();
    await run("add", ...report());
    expect(said()).toContain("Aurora 0.4.0, read at main");
    expect(said()).not.toContain("Tells one of these the same?");
    const first = only().id;
    await run("add", ...report({ saw: `${SAW} on a phone` }));
    const second = bySaw("on a phone").id;
    expect(said()).toContain("Tells one of these the same?");
    expect(said()).toContain(`judge ${second} same-as --of ${first} --why`);
  });

  it("prints every learning under its state", async () => {
    world();
    const long = `${SAW}, ${"and so on ".repeat(12)}`;
    await run("add", ...report({ saw: long }));
    await run("status");
    expect(said()).toContain(
      `new:\n  ${only().id}  date-field  ${long.slice(0, 80)}\nkept: none`,
    );
  });
});

describe("what changed in the library since", () => {
  const FORMS = "packages/svelte/skills/aurora-building-screens";
  it("lists the changes of a part with the version that has each", async () => {
    world();
    release({}, "v0.4.0");
    commit("library", { [`${UI}/date-field/a.ts`]: "older" });
    release({ [`${UI}/date-field/a.ts`]: "first" }, "v0.5.1");
    for (let i = 1; i <= 6; i++)
      commit("library", { [`${UI}/date-field/a.ts`]: `${i}` });
    commit("library", { [`${UI}/button/b.ts`]: "1" });
    release({ [`${UI}/date-field/a.ts`]: "last" });
    await run("add", ...report());
    await run("next");
    const list = said()
      .split("Changed on this part since 0.4.0:\n")[1]
      ?.split("\n\n")[0];
    expect(list?.split("\n").map((l) => l.trim())).toEqual([
      ...Array(7).fill("not released yet  change"),
      "v0.5.1  change",
      "and 1 older one(s)",
    ]);
    await run("next", "--json");
    expect(JSON.parse(said()).changed).toHaveLength(9);
  });

  it("says when it could not look", async () => {
    world();
    await run("add", ...report());
    await run("next");
    expect(said()).toContain("no tag v0.4.0");
    expect(said()).not.toContain("What the note quotes");
  });

  it("holds what a note quotes against the skill", async () => {
    world({
      ".aurora/skill-notes.md":
        '- aurora-building-screens, 0.4.0: it says "tie Back to the\n  open sheet" and `bind:isOpen(x)`, not "short".\n',
    });
    release({ [`${FORMS}/SKILL.md`]: "One\nTie\ntie Back to\nthe open sheet" });
    await run("scan", "--app", "one");
    await run("next");
    expect(said()).toContain(
      `tie Back to the open sheet: ${FORMS}/SKILL.md:3\n  bind:isOpen(x): not there\n`,
    );
    expect(said()).toContain(`page  ${FORMS}/SKILL.md`);
  });
});

describe("what a scan cannot read, and where nothing can land", () => {
  it("prints the notes it cannot read, with a count", async () => {
    world({
      ".aurora/skill-notes.md":
        "# Notes\n- aurora-upgrading, 0.3.0: no number.\n- the theming skill is wrong\n1. another one\n",
    });
    await run("scan", "--app", "one");
    expect(records()).toHaveLength(1);
    expect(said()).toContain("2 note(s) it cannot read");
    expect(said()).toContain(
      ".aurora/skill-notes.md:3  - the theming skill is wrong",
    );
  });

  it("refuses a target that is a learning or no rule", async () => {
    world();
    const id = await kept();
    for (const to of ["learning:abcd", "rule:no-such"])
      expect(await run("land", id, "--to", to)).toBe(1);
    expect(said()).toContain("no rule no-such");
    expect(only().to).toEqual([]);
  });
});

describe("the news of an app", () => {
  it("claims no more than it read", async () => {
    world();
    await run("news", "one");
    expect(said()).toContain("## Found by rules this app does not have yet");
    expect(said()).toContain("leaves the first two lists once it is on main");
    for (const text of ["New for you", "aurora-upgrade offers", "this too"])
      expect(said()).not.toContain(text);
  });
});

describe("the proof of a rule, for each sighting", () => {
  const rows = [
    "<form>",
    "  <DateField",
    '    name="day"',
    '    class="w-44"',
    "  />",
    "  <p>x</p>",
    "</form>",
    "",
  ].join("\n");
  const byRule = () => only().seen.map((s: { rules?: string[] }) => s.rules);
  const judged = (id: string) =>
    run("judge", id, "already-rule", "--of", "field-narrow", ...WHY);

  it("counts only a hit at the place itself or on its tag", async () => {
    world({ "src/a.svelte": rows, "src/b.svelte": PAGE });
    await run("add", ...report({ at: "src/a.svelte:6" }));
    const { id } = only();
    expect(await judged(id)).toBe(1);
    expect(said()).toContain("the rule does not find this fault");
    await run("add", ...report({ at: "src/a.svelte:3" }));
    expect(await judged(id)).toBe(0);
    expect(byRule()).toEqual([undefined, ["field-narrow"]]);
    expect(said()).toContain("field-narrow does not see one src/a.svelte:6");
    // a later sighting is asked too
    await run("add", ...report({ at: "src/a.svelte:4" }));
    expect(byRule()[2]).toEqual(["field-narrow"]);
  });

  it("says for each sighting what the rule finds there now", async () => {
    world({ "src/a.svelte": rows, "src/b.svelte": PAGE });
    await run("add", ...report({ at: "src/a.svelte:3" }));
    await run("add", ...report({ at: "src/b.svelte:1" }));
    const { id } = only();
    await judged(id);
    await run("land", id, "--in", "0.5.0");
    commit("app-one", { "src/a.svelte": PAGE });
    await run("news", "one");
    const [first, second] = toLookAt().trim().split("\n");
    expect(first).toContain(
      "src/a.svelte:3 landed in 0.5.0 (the app has 0.4.0",
    );
    expect(first).toContain("field-narrow finds nothing there any more");
    expect(second).toContain("src/b.svelte:1");
    expect(second).toContain("field-narrow never saw this place");
    await run("news", "one", "--json");
    const json = JSON.parse(said());
    expect(json.look.map((l: { at: string }) => l.at)).toEqual(places(only()));
    expect(json.look[1]).toMatchObject({ id, saw: SAW });
    expect(json.solved).toBeUndefined();
  });

  it("holds after the app has fixed the file, and asks the file wherever it is", async () => {
    world({ "lib/a.svelte": rows });
    await run("add", ...report({ at: "lib/a.svelte:3" }));
    const { id } = only();
    commit("app-one", { "lib/a.svelte": PAGE });
    expect(await judged(id)).toBe(0);
    await run("land", id, "--in", "0.5.0");
    commit("app-one", { "lib/a.svelte": rows });
    expect(await close(id)).toBe(1);
    expect(said()).toContain("lib/a.svelte:2 (field-narrow)");
    // moved with its fault: the old place is gone, the fault is not
    commit("app-one", { "lib/a.svelte": null, "src/b.svelte": rows });
    await run("news", "one");
    expect(toLookAt()).toContain("no such file any more");
    expect(toLookAt()).toContain("field-narrow finds it at src/b.svelte:2");
    expect(await close(id)).toBe(1);
    expect(said()).toContain("src/b.svelte:2 (field-narrow)");
    commit("app-one", { "src/b.svelte": null });
    expect(await close(id)).toBe(0);
    expect(only().state).toBe("solved");
  });

  it("does not take a rule without its list for one that found nothing", async () => {
    world({ "src/a.svelte": '<p class="text-(--ring)">x</p>\n' });
    const names = "node_modules/@aurora/tokens/dist/deprecated.json";
    const list = join(root, "app-one", names);
    await run("add", ...report({ at: "src/a.svelte:1" }));
    const { id } = only();
    const rule = ["judge", id, "already-rule", "--of", "old-token", ...WHY];
    expect(await run(...rule)).toBe(1);
    expect(said()).toContain("not checked");
    mkdirSync(dirname(list), { recursive: true });
    writeFileSync(
      list,
      JSON.stringify({ names: { "--ring": { replacedBy: "--au-ring" } } }),
    );
    expect(await run(...rule)).toBe(0);
    await run("land", id, "--in", "0.5.0");
    await run("news", "one");
    expect(said()).toContain("src/a.svelte:1 old-token");
    rmSync(list);
    commit("app-one", { "src/a.svelte": PAGE });
    await run("news", "one");
    expect(said()).toContain("old-token: not checked");
    expect(toLookAt()).toContain("not checked: ");
    expect(toLookAt()).not.toContain("finds nothing");
    expect(await close(id)).toBe(0);
    expect(said()).toContain("old-token was not checked");
  });
});

describe("repeated overrides", () => {
  const screen = (title: string, content = "") =>
    `<script>import * as Dialog from "@aurora/svelte/dialog";</script>
<Dialog.Content class="${content}"><Dialog.Title class="${title}">x</Dialog.Title></Dialog.Content>\n`;
  const all = (text: string, names = "abc") =>
    Object.fromEntries([...names].map((n) => [`src/${n}.svelte`, text]));
  const scan = () => run("scan", "--app", "one");

  it("makes one record of the classes that stand in the same places", async () => {
    world({ ...all(screen("text-lg italic")), ...all(screen("px-1"), "def") });
    await scan();
    expect(records().map((r) => r.saw)).toHaveLength(2);
    const { id } = bySaw("italic");
    expect(bySaw("italic").saw).toBe(
      "<Dialog.Title> gets the classes italic, text-lg in 3 or more files of one app",
    );
    // a class joins, another leaves
    for (const classes of ["text-lg italic uppercase", "uppercase text-lg"]) {
      commit("app-one", all(screen(classes)));
      await scan();
      expect(said()).toContain("0 new");
      const before = records();
      expect(before).toHaveLength(2);
      await scan();
      expect(said()).toContain("0 new, 0 updated");
      expect(records()).toEqual(before);
    }
    commit("app-one", all(screen("uppercase")));
    await scan();
    expect(records()).toHaveLength(2);
    expect(records().find((r) => r.id === id).seen).toHaveLength(3);
  });

  it("knows an old record of one class again", async () => {
    world(all(screen("italic text-lg")));
    await scan();
    const old = only();
    old.print = "repeat:Dialog.Title:text-lg";
    for (const s of old.seen) delete s.print;
    writeFileSync(join(folder(), `${old.id}.json`), JSON.stringify(old));
    await scan();
    expect(only().id).toBe(old.id);
    await scan();
    expect(said()).toContain("0 new, 0 updated");
  });

  it("are the same when they stand in the same files, else not", async () => {
    world({
      ...all(screen("italic", "px-1")),
      ...all(screen("", "py-9"), "def"),
    });
    await scan();
    const [title, near, far] = ["italic", "px-1", "py-9"].map(
      (c) => bySaw(c).id,
    );
    const same = (id: string) =>
      run("judge", id, "same-as", "--of", title, ...WHY);
    expect(await same(far)).toBe(1);
    expect(said()).toContain("not in the same places");
    expect(await same(near)).toBe(0);
    const before = records();
    await scan();
    expect(said()).toContain("0 new, 0 updated");
    expect(records()).toEqual(before);
  });

  it("can be deleted once the fix is out, and are closed when they are gone", async () => {
    world({
      ...all(screen("italic")),
      "package.json": pkg("@acme/acme-ledger", "0.5.0"),
    });
    await scan();
    const { id } = only();
    // what an app carries does not say in which version it was seen last
    expect(await run("judge", id, "fixed-in", "--of", "0.5.0", ...WHY)).toBe(0);
    commit("app-one", all(PAGE, "ab"));
    await run("news", "one");
    expect(deletable()).toContain("src/c.svelte:2 landed in 0.5.0");
    // what to take instead stands in the verdict
    expect(said()).toContain(`-> ${WHY[1]} (${id})`);
    expect(await close(id)).toBe(1);
    expect(said()).toContain("src/c.svelte:2 (override)");
    commit("app-one", all(PAGE));
    expect(await close(id)).toBe(0);
    expect(only().state).toBe("solved");
    commit("app-one", all(screen("italic")));
    await scan();
    expect(only().state).toBe("new");
  });

  it("are asked with every class the record ever named", async () => {
    world(all(screen("italic text-lg")));
    await scan();
    const { id } = only();
    await run("judge", id, "fixed-in", "--of", "0.5.0", ...WHY);
    // one class leaves two files, so that the scan no longer counts it
    commit("app-one", all(screen("italic"), "ab"));
    await scan();
    expect(only().seen[0].print).toBe("repeat:Dialog.Title:italic");
    commit("app-one", { ...all(PAGE, "ab"), ...all(screen("text-lg"), "c") });
    await scan();
    await run("news", "one");
    expect(deletable()).toContain("src/c.svelte:2 landed in 0.5.0");
    expect(await close(id)).toBe(1);
    commit("app-one", all(PAGE));
    expect(await close(id)).toBe(0);
  });

  it("keep a verdict to the classes it was given for", async () => {
    world({
      ...all(screen("italic")),
      "package.json": pkg("@acme/acme-ledger", "0.5.0"),
    });
    await scan();
    const { id } = only();
    await run("judge", id, "fixed-in", "--of", "0.5.0", ...WHY);
    // the same files get one more class, and others get that one alone
    commit("app-one", all(screen("italic uppercase")));
    commit("app-one", all(screen("uppercase"), "de"));
    await scan();
    const fresh = bySaw("uppercase");
    expect(fresh).toMatchObject({ state: "new" });
    expect(fresh.seen).toHaveLength(5);
    expect(records().find((r) => r.id === id).seen).toHaveLength(3);
    await run("news", "one");
    expect(deletable()).toContain("src/c.svelte:2 landed in 0.5.0");
    expect(deletable()).not.toContain("src/d.svelte");
    const before = records();
    await scan();
    expect(said()).toContain("0 new, 0 updated");
    expect(records()).toEqual(before);
  });

  it.each(["aaaa", "ffff"])(
    "keep their own record when a judged one is open again (%s)",
    async (own) => {
      world({
        ...all(screen("italic")),
        "package.json": pkg("@acme/acme-ledger", "0.5.0"),
      });
      await scan();
      // which of two records is read first hangs on the id
      const { id: made, ...rest } = only();
      rmSync(join(folder(), `${made}.json`));
      writeFileSync(
        join(folder(), `${own}.json`),
        JSON.stringify({ id: own, ...rest }),
      );
      await run("judge", own, "fixed-in", "--of", "0.5.0", ...WHY);
      commit("app-one", all(screen("italic uppercase")));
      commit("app-one", all(screen("uppercase"), "def"));
      await scan();
      const other = bySaw("uppercase").id;
      await run("reopen", own, ...WHY);
      const before = records();
      await scan();
      expect(said()).toContain("0 new, 0 updated");
      expect(records()).toEqual(before);
      const places = (id: string) =>
        records().find((r) => r.id === id).seen.length;
      expect([own, other].map(places)).toEqual([3, 6]);
    },
  );

  it("stay dropped for the classes that were judged, and only for those", async () => {
    world(all(screen("italic")));
    await scan();
    const { id } = only();
    await run("judge", id, "app-only", ...WHY);
    const dropped = only();
    commit("app-one", all(screen("italic uppercase text-lg")));
    // too few to say something
    commit("app-one", all(screen("italic uppercase"), "a"));
    await scan();
    expect(said()).toContain("1 new, 0 updated, 1 dropped before");
    const fresh = bySaw("uppercase");
    expect(fresh).toMatchObject({
      print: "repeat:Dialog.Title:uppercase",
      state: "new",
    });
    expect(fresh.saw).not.toContain("italic");
    expect(records().find((r) => r.id === id)).toEqual(dropped);
    const before = records();
    await scan();
    expect(said()).toContain("0 new, 0 updated");
    expect(records()).toEqual(before);
    // the other app is noted with the judged class alone
    commit("app-two", all(screen("italic uppercase")));
    await run("scan", "--app", "two");
    const prints = (r: { seen: { app: string; print: string }[] }) => [
      ...new Set(r.seen.filter((s) => s.app === "two").map((s) => s.print)),
    ];
    const [was, now] = [id, fresh.id].map((i) =>
      records().find((r) => r.id === i),
    );
    expect(prints(was)).toEqual(["repeat:Dialog.Title:italic"]);
    expect(prints(now)).toEqual(["repeat:Dialog.Title:uppercase"]);
  });
});

describe("what a release made needless", () => {
  const MARKER = "// GAP: G-1 a narrow field\n";
  it("is a component that changed, not a rule or a note", async () => {
    world({ "src/a.ts": MARKER });
    await run("scan", "--app", "one");
    const { id } = only();
    const land = async (...to: string[]) => {
      await run("judge", id, "new", "--kind", "pitfall", ...WHY);
      await run("land", id, ...to, "--in", "0.5.0");
      const hint = said();
      await run("news", "one");
      const isOffered = deletable().includes("src/a.ts:1 landed in 0.5.0");
      expect(toLookAt().includes(id)).toBe(!isOffered);
      await run("reopen", id, ...WHY);
      return { hint, isOffered };
    };
    for (const to of ["note:date-row", "rule:field-narrow", "issue:7"]) {
      const { hint, isOffered } = await land("--to", to);
      expect(isOffered).toBe(false);
      expect(hint).toContain("nothing for deletion");
      expect(hint).toContain("--to pr:<n>");
    }
    const both = await land("--to", "pr:12", "--to", "note:date-row");
    expect(both.isOffered).toBe(false);
    expect(both.hint).toContain("nothing for deletion");
    const repaired = await land("--to", "pr:12", "--to", "issue:7");
    expect(repaired.isOffered).toBe(true);
    expect(repaired.hint).not.toContain("deletion");
  });

  it("holds the version of a landing against the sightings", async () => {
    world();
    const id = await kept({ app: "two" });
    expect(await run("land", id, "--to", "pr:12", "--in", "0.5.0")).toBe(1);
    expect(said()).toContain("seen in 0.5.0");
    expect(only().to).toEqual([]);
  });

  it("shows every change of the part for a marker", async () => {
    world({ "src/a.ts": "// GAP: G-1 the DateField is narrow\n" });
    await run("scan", "--app", "one");
    await run("next");
    expect(said()).toContain(
      "Changed on this part, newest first:\n  v0.5.0  change",
    );
  });
});

describe("a skill note", () => {
  const FILE = ".aurora/skill-notes.md";
  const note = (version: string) =>
    `- aurora-upgrading, ${version}: the list names no number.\n`;

  it("that names a newer version is seen again, not corrected", async () => {
    world({ [FILE]: note("0.4.0") });
    release({}, "v0.4.0");
    release({}, "v0.6.0");
    await run("scan", "--app", "one");
    const { id } = only();
    await run("judge", id, "fixed-in", "--of", "0.5.0", ...WHY);
    // a line above it moves the note, nothing else
    commit("app-one", { [FILE]: `# Notes\n${note("0.4.0")}` });
    await run("scan", "--app", "one");
    expect(places(only())).toEqual([`${FILE}:2`]);
    commit("app-one", { [FILE]: `# Notes\n${note("0.4.0")}${note("0.5.0")}` });
    await run("scan", "--app", "one");
    const versions = () => only().seen.map((s: { aurora: string }) => s.aurora);
    expect(versions()).toEqual(["0.4.0", "0.5.0"]);
    expect(only()).toMatchObject({ state: "new", landed: "" });
    const before = only();
    await run("scan", "--app", "one");
    expect(said()).toContain("0 new, 0 updated");
    expect(only()).toEqual(before);
    // both still follow their lines
    commit("app-one", { [FILE]: `${note("0.4.0")}\n${note("0.5.0")}` });
    await run("scan", "--app", "one");
    expect(places(only())).toEqual([`${FILE}:1`, `${FILE}:3`]);
    // answered and closed, it stays so while its line stays
    await run("judge", id, "fixed-in", "--of", "0.6.0", ...WHY);
    await close(id);
    await run("scan", "--app", "one");
    expect(only().state).toBe("solved");
  });

  it("takes one line of the news for each version", async () => {
    world({
      [FILE]: `${note("0.4.0")}- aurora-theming, 0.4.0: no ground.\n`,
    });
    await run("scan", "--app", "one");
    const ids = ["names no number", "no ground"].map((s) => bySaw(s).id);
    for (const id of ids)
      await run("judge", id, "fixed-in", "--of", "0.5.0", ...WHY);
    await run("news", "one");
    expect(toLookAt().trim().split("\n")[0]).toBe(
      `- ${FILE}: answered in 0.5.0 (the app has 0.4.0: upgrade first): line 1 (${ids[0]}), line 2 (${ids[1]})`,
    );
    await run("news", "one", "--json");
    expect(JSON.parse(said()).look).toHaveLength(2);
  });
});

describe("a judgement taken back", () => {
  it("reopens what landed, without targets and proofs", async () => {
    world({ "src/routes/+page.svelte": NARROW });
    const id = await kept();
    expect(await run("reopen", id, ...WHY)).toBe(1);
    await run("land", id, "--to", "rule:field-narrow", "--in", "0.5.0");
    expect(only().seen[0].rules).toEqual(["field-narrow"]);
    expect(await run("reopen", id, "--why", "not in every app")).toBe(0);
    expect(only()).toMatchObject({
      ...{ state: "new", verdict: "", landed: "", why: "", to: [] },
    });
    expect(only().seen[0].rules).toBeUndefined();
    expect(only().log.at(-1).did).toBe("reopened: not in every app");
  });

  it("replaces the target of the judgement before, and no other", async () => {
    world({ "src/routes/+page.svelte": NARROW });
    writeFileSync(
      join(root, "ledger/issues.json"),
      JSON.stringify([{ number: 7, title: "Narrow", state: "OPEN" }]),
    );
    await run("add", ...report());
    const { id } = only();
    await run("judge", id, "issue", "--of", "#7", ...WHY);
    await run("land", id, "--to", "pr:12");
    await run("judge", id, "already-rule", "--of", "field-narrow", ...WHY);
    expect(only().to).toEqual(["pr:12", "rule:field-narrow"]);
    await run("judge", id, "new", "--kind", "defect", ...WHY);
    expect(only().to).toEqual(["pr:12"]);
  });
});

describe("the smaller rules", () => {
  it("raises the impact with a second app, on a dropped one too", async () => {
    world();
    await run("add", ...report({ impact: "look" }));
    await run("add", ...report({ app: "two", impact: "blocks" }));
    expect(only().impact).toBe("blocks");
    await run("add", ...report({ saw: "Turned down", impact: "look" }));
    await run("judge", bySaw("Turned down").id, "app-only", ...WHY);
    const second = report({ saw: "Turned down", impact: "loses-input" });
    await run("add", ...second, "--app", "two");
    expect(bySaw("Turned down")).toMatchObject({
      ...{ impact: "loses-input", state: "dropped" },
    });
  });

  it("lets a fault in an app's own skill be of that app only", async () => {
    world({ ".aurora/skill-notes.md": "- house-style, 0.4.0: no number.\n" });
    await run("scan", "--app", "one");
    expect(await run("judge", only().id, "app-only", ...WHY)).toBe(0);
  });

  it("stops at a file name with a line break", async () => {
    world({ "src/a\nb.svelte": PAGE });
    expect(await run("scan", "--app", "one")).toBe(1);
    expect(said()).toContain("line break");
    expect(said()).toContain(JSON.stringify("src/a\nb.svelte"));
  });

  it("needs no --right for words that are there already", async () => {
    world();
    const right = (args: string[]) => {
      const i = args.indexOf("--right");
      return [...args.slice(0, i), ...args.slice(i + 2)];
    };
    expect(await run("add", ...right(report()))).toBe(2);
    expect(said()).toContain("--right");
    await run("add", ...report());
    expect(await run("add", ...right(report({ app: "two" })))).toBe(0);
    expect(only().seen).toHaveLength(2);
  });
});
