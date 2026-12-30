// @vitest-environment node
/**
 * `aurora-skills gap`: the draft of a public issue matches the issue forms,
 * the scrub finds what would give an app away, the page carries exactly the
 * text that would be filed, and nothing is filed without a person's yes for
 * that text: their quoted words on the agent's way in, the typed slug at
 * their own terminal.
 */
import { createHash } from "node:crypto";
import {
  chmodSync,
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
import { dirname, join, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse } from "yaml";
import * as installer from "../../packages/svelte/skills/install.mjs";
import * as gap from "../../packages/svelte/skills/aurora-reporting-gaps/scripts/gap.mjs";
import { FORMS_DIR, issueForms } from "../../scripts/issue-labels.mjs";

const REPO = "example-owner/aurora";
const SLUG = "open-in-place";
const URL_7 = `https://github.com/${REPO}/issues/7`;
const KINDS = Object.keys(gap.KINDS);

const dirs: string[] = [];
let output: string[] = [];
beforeEach(() => {
  output = [];
  const keep = (...a: unknown[]) => void output.push(a.join(" "));
  vi.spyOn(console, "log").mockImplementation(keep);
  vi.spyOn(console, "error").mockImplementation(keep);
});
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});
const said = () => output.join("\n");

function write(root: string, path: string, content: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** A made-up app with the library installed and one private term. */
function app(): string {
  const root = mkdtempSync(join(tmpdir(), "aurora-gap-test-"));
  dirs.push(root);
  write(root, "package.json", JSON.stringify({ name: "@acme/acme-ledger" }));
  write(
    root,
    "node_modules/@aurora/svelte/package.json",
    JSON.stringify({
      version: "1.2.3",
      repository: { url: `git+https://github.com/${REPO}.git` },
    }),
  );
  write(
    root,
    "node_modules/@aurora/svelte/kit.json",
    JSON.stringify({
      components: [{ name: "Tabs", purpose: "Switch views." }],
    }),
  );
  write(root, "src/app.html", "<title>Acme Ledger</title>");
  for (const d of ["(app)/clients/[id]/invoices", "(app)/faq", "clients/new"])
    mkdirSync(join(root, "src/routes", d), { recursive: true });
  write(root, ".aurora/private-terms.txt", "# comment\nZebrafish\n");
  return root;
}

type Call = { cmd: string; args: string[]; body?: string };
type Answer = { status: number | null; stdout: string; stderr?: string };
const KNOWN_LABELS = ["Kind:Request", "state:needs-triage", "area:skills"];
/**
 * A terminal that answers `typed`; `git` and `gh` never leave the test.
 * `calls` holds what would write, `answers` replaces what gh reads.
 */
function terminal(
  typed = "",
  over: Record<string, unknown> = {},
  answers: { labels?: Answer; view?: Answer; list?: Answer } = {},
) {
  const calls: Call[] = [];
  const questions: string[] = [];
  const io = {
    isTTY: true,
    env: {} as Record<string, string | undefined>,
    now: () => new Date("2030-01-02T03:04:05Z"),
    ask: async (q: string) => {
      questions.push(q);
      return typed;
    },
    run: (cmd: string, args: string[]) => {
      if (cmd === "git")
        return {
          status: 0,
          stdout: "git@github.com:example-owner/acme-ledger.git\n",
        };
      if (args[0] === "label")
        return (
          answers.labels ?? {
            status: 0,
            stdout: JSON.stringify(KNOWN_LABELS.map((name) => ({ name }))),
          }
        );
      if (args[0] === "issue" && args[1] === "list")
        return answers.list ?? { status: 0, stdout: "[]" };
      if (args[1] === "view")
        return (
          answers.view ?? {
            status: 0,
            stdout: JSON.stringify({
              number: 7,
              title: "Open in place",
              url: URL_7,
              state: "OPEN",
            }),
          }
        );
      if (args[0] !== "--version") {
        const at = args.indexOf("--body-file");
        const file = args[at + 1];
        calls.push({
          cmd,
          args,
          ...(at >= 0 && file ? { body: readFileSync(file, "utf8") } : {}),
        });
      }
      return { status: 0, stdout: args[1] === "create" ? `${URL_7}\n` : "" };
    },
    ...over,
  };
  return { io, calls, questions };
}
const run = (root: string, args: string[], io = terminal().io) =>
  gap.main(args, root, io) as Promise<number>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a record is free JSON here
type Json = any;
const folder = (root: string) => join(root, ".aurora/gaps", SLUG);
const read = (root: string): Json =>
  JSON.parse(readFileSync(join(folder(root), "gap.json"), "utf8"));
function edit(root: string, change: (record: Json) => void) {
  const record = read(root);
  change(record);
  write(folder(root), "gap.json", JSON.stringify(record));
}

const decisions = [
  {
    question: "Where does the chevron sit?",
    options: [
      { key: "a", what: "at the end", why: "calm", recommended: true },
      { key: "b", what: "before the title", why: "like a tree" },
    ],
  },
];
const DRAFTS: Record<string, Json> = {
  request: {
    layer: "core",
    anatomy: [
      {
        n: 1,
        name: "Root",
        role: "the group",
        children: [{ n: 2, name: "Label", role: "the title", optional: true }],
      },
    ],
    states: [{ name: "open", shows: "the panel | the chevron" }],
    api: {
      code: "<Disclosure.Root />",
      props: [{ name: "value", type: "string", does: "the open item" }],
    },
    accessibility: ["Enter toggles"],
    responsive: "Holds at 320 px.",
    content: "No default copy.",
    decisions,
    acceptance: ["A story at 320 px"],
    size: "m",
    upgrade: { breaking: false, notes: "Additive." },
  },
  change: { api: { code: "<Card open />" }, breaking: "no", size: "s" },
  defect: {
    version: "1.2.3",
    defectKind: "behaviour",
    environment: "A phone, 390 px",
  },
  refinement: {
    componentState: "outlined variant",
    reach: "preset",
    decisions,
  },
  skill: {
    skill: "aurora-building-screens, 1.2.3",
    right: "The page of the component says so.",
    fix: "Name the component.",
  },
};

/** Starts a record of a kind and fills everything a draft needs. */
async function draft(root: string, kind = "request") {
  expect(await run(root, ["new", SLUG, "--kind", kind])).toBe(0);
  edit(root, (r) => {
    r.summary = { title: "Open <in> place", oneLine: "Nothing folds." };
    r.private.screen = "The Quokka settings";
    Object.assign(r.public, DRAFTS[kind], {
      title: "Disclosure: open rarely needed groups in place",
      component: "Disclosure",
      useCase: "A settings page has groups that most people never open.",
      tried: [
        {
          component: "Tabs",
          what: "One tab per group",
          verdict: "wrong-job",
          why: "exactly one group stays open.",
        },
      ],
    });
  });
}
const SENTENCE = "A settings page; nothing about where it came from.";
/** Reads the draft as a stranger, then presents it. */
async function present(root: string, ...args: string[]) {
  expect(await run(root, ["read", SLUG, SENTENCE]), said()).toBe(0);
  return run(root, ["present", SLUG, ...args]);
}
const scrubbed = (
  text: string,
  demo: string | null = null,
  facts: Json = {},
): Json[] =>
  gap.scrub(text, demo, {
    names: ["@acme/acme-ledger", "acme-ledger", "example-owner/acme-ledger"],
    terms: ["Zebrafish", "Blue Heron"],
    routes: [["clients"], ["clients", "[id]", "invoices"], ["clients", "new"]],
    repo: REPO,
    ...facts,
  });

describe("gap new and gap check", () => {
  it.each(KINDS)(
    "a new %s fails only for its empty required fields",
    async (kind) => {
      const root = app();
      expect(await run(root, ["new", SLUG, "--kind", kind])).toBe(0);
      expect(read(root)).toMatchObject({
        schema: 1,
        status: "draft",
        strangerRead: "",
        target: { repo: REPO },
        aurora: { version: "1.2.3" },
      });
      output = [];
      expect(await run(root, ["check", SLUG])).toBe(1);
      expect(output.filter((l) => l.startsWith(`${SLUG}: `))).toEqual(
        gap.KINDS[kind].required.map(
          (f: string) => `${SLUG}: public.${f}: required, still empty`,
        ),
      );
    },
  );

  it.each(KINDS)(
    "a filled %s passes, and issue.md is written",
    async (kind) => {
      const root = app();
      await draft(root, kind);
      expect(await run(root, ["check", SLUG]), said()).toBe(0);
      expect(read(root)).toMatchObject({ scrub: { ok: true, terms: 1 } });
      expect(readFileSync(join(folder(root), "issue.md"), "utf8")).toMatch(
        /^<!-- title: Disclosure: open .* -->\n\n### /,
      );
    },
  );

  it("a second look at an unchanged draft changes no file", async () => {
    const root = app();
    await draft(root);
    expect(await run(root, ["check", SLUG]), said()).toBe(0);
    const files = () =>
      ["gap.json", "issue.md"].map((name) =>
        readFileSync(join(folder(root), name), "utf8"),
      );
    const first = files();
    const at = (day: string) =>
      terminal("", { now: () => new Date(`2030-01-${day}T00:00:00Z`) }).io;
    expect(await run(root, ["check", SLUG], at("03"))).toBe(0);
    expect(files()).toEqual(first);
    // A changed draft is a new result, with its own time.
    edit(root, (r) => (r.public.useCase += " One more sentence."));
    expect(await run(root, ["check", SLUG], at("04"))).toBe(0);
    expect(read(root).scrub.at).toBe("2030-01-04T00:00:00.000Z");
    // So is the same draft against a longer list of private terms.
    write(root, ".aurora/private-terms.txt", "Zebrafish\nNarwhal\n");
    expect(await run(root, ["check", SLUG], at("05"))).toBe(0);
    expect(read(root).scrub).toMatchObject({
      at: "2030-01-05T00:00:00.000Z",
      terms: 2,
    });
  });

  it("holds a decision's options to the letters triage reads, in order", async () => {
    const root = app();
    await draft(root);
    edit(root, (r) => (r.public.decisions[0].options[1].key = "B"));
    expect(await run(root, ["check", SLUG])).toBe(1);
    expect(said()).toContain(
      'public.decisions[0].options[1].key: must be "b" (options are lettered a, b, c in order)',
    );
    edit(root, (r) => (r.public.decisions[0].options[1].key = "b"));
    expect(await run(root, ["check", SLUG]), said()).toBe(0);
  });

  it("refuses an existing slug, a bad slug, and a missing repository", async () => {
    const root = app();
    await draft(root);
    expect(await run(root, ["new", SLUG, "--kind", "request"])).toBe(2);
    expect(await run(root, ["new", "../out", "--kind", "request"])).toBe(2);
    rmSync(join(root, "node_modules"), { recursive: true });
    expect(await run(root, ["new", "other", "--kind", "request"])).toBe(2);
    expect(
      await run(root, ["new", "other", "--kind", "request", "--repo", REPO]),
    ).toBe(0);
    expect(readFileSync(join(root, ".aurora/.gitignore"), "utf8")).toBe(
      "gaps/*/shots/\ngaps/*/presentation/\ngaps/*/presentation-hosted/\n",
    );
  });

  it("starts a record from a file, and says what the draft still misses", async () => {
    const root = app();
    const from = (given: unknown) => {
      write(root, "seed.json", JSON.stringify(given));
      return run(root, [
        "new",
        SLUG,
        "--kind",
        "defect",
        "--from",
        "seed.json",
      ]);
    };
    // It is held against the fields of its own kind.
    write(
      root,
      "change.json",
      JSON.stringify({ public: { anatomy: [{ n: 1, name: "Title" }] } }),
    );
    for (const [kind, code] of [
      ["defect", 2],
      ["change", 0],
    ] as const)
      expect(
        await run(root, [
          "new",
          `a-${kind}`,
          "--kind",
          kind,
          "--from",
          "change.json",
        ]),
        kind,
      ).toBe(code);
    // A file never brings what the commands keep themselves: a state, a hash,
    // an approval, the place the issue goes to.
    for (const own of [
      { status: "filed" },
      { hash: "abc" },
      { target: { repo: "x/y" } },
      { approval: { words: "yes" } },
    ]) {
      expect(await from({ summary: { title: "x" }, ...own })).toBe(2);
      expect(existsSync(folder(root))).toBe(false);
    }
    for (const wrong of [
      [],
      "text",
      { public: { titel: "x" } },
      { private: { learnings: "a-note" } },
      { private: { learnings: [1] } },
    ])
      expect(await from(wrong)).toBe(2);
    write(root, "torn.json", '{ "summary": ');
    for (const file of ["gone.json", "torn.json", ""])
      expect(
        await run(root, ["new", SLUG, "--kind", "defect", "--from", file]),
        file,
      ).toBe(2);
    expect(existsSync(folder(root))).toBe(false);

    output = [];
    expect(
      await from({
        summary: { title: "Second click is lost" },
        private: { screen: "The Quokka settings", learnings: ["tabs-3f2a"] },
        public: { title: "Tabs: a second click is lost", component: "Tabs" },
      }),
    ).toBe(0);
    // What it asks for stands there before the text is written, only this kind's.
    expect(said()).toContain("Not to be left empty: public.title, public.");
    expect(said()).toContain("summary.title 80, summary.oneLine 220");
    expect(said()).not.toContain("public.states");
    expect(read(root)).toMatchObject({
      status: "draft",
      summary: { title: "Second click is lost", oneLine: "" },
      private: {
        screen: "The Quokka settings",
        learnings: ["tabs-3f2a"],
        files: [],
      },
      public: { title: "Tabs: a second click is lost", useCase: "" },
      target: { repo: REPO },
    });
    const missing = output.filter((l) => l.startsWith(`${SLUG}: `));
    expect(missing).not.toContain(
      `${SLUG}: public.title: required, still empty`,
    );
    expect(missing.length).toBeGreaterThan(0);
    // What it says is what the check says.
    output = [];
    expect(await run(root, ["check", SLUG])).toBe(1);
    expect(output.filter((l) => l.includes("still empty"))).toEqual(
      missing.filter((l) => l.includes("still empty")),
    );
  });

  it("fails on an unknown field anywhere and on text over its limit", async () => {
    const root = app();
    await draft(root);
    edit(root, (r) => (r.public.anatomy[0].children[0].rolle = "x"));
    expect(await run(root, ["check", SLUG])).toBe(1);
    expect(said()).toContain(
      "public.anatomy[0].children[0].rolle: unknown field",
    );
    edit(root, (r) => {
      delete r.public.anatomy[0].children[0].rolle;
      r.public.tried[0].why = "x".repeat(241);
    });
    expect(await run(root, ["check", SLUG])).toBe(1);
    expect(said()).toContain(
      "public.tried[0].why: 241 characters, at most 240",
    );
  });

  it.each<[string, string, boolean]>([
    ["lang", "en", true],
    ["lang", "de-AT", true],
    ["lang", "the language of Zebrafish", false],
    ["lang", "", false],
    ["version", "1.2.3", true],
    ["version", "1.2.3-next.4+build.5", true],
    ["version", "", true],
    ["version", "Zebrafish 1", false],
  ])("%s %j: accepted %s", async (field, value, accepted) => {
    const root = app();
    await draft(root);
    edit(root, (r) => {
      if (field === "lang") r.lang = value;
      else r.aurora.version = value;
    });
    expect(await run(root, ["check", SLUG]), said()).toBe(accepted ? 0 : 1);
    if (!accepted)
      expect(said()).toMatch(/lang: must be a|aurora\.version: must be a/);
  });

  it("finds a heading line inside a field and names the field", async () => {
    const root = app();
    await draft(root);
    edit(root, (r) => {
      r.public.useCase += "\n\n### Layer\n\nCore";
      r.public.tried[0].why = "## Not so";
      r.public.responsive = "```md\n### in code\n```\nand #1f2937, ###x";
      r.public.api.code = "### in the sketch";
    });
    expect(await run(root, ["check", SLUG])).toBe(1);
    expect(said()).toContain('public.useCase: the line "### Layer"');
    expect(said()).toContain('public.tried[0].why: the line "## Not so"');
    expect(said().match(/is a heading/g)).toHaveLength(2);
  });

  it("collects empty sections triage needs as missing", async () => {
    const root = app();
    await draft(root, "change");
    edit(root, (r) => (r.public.api.code = ""));
    expect(await run(root, ["check", SLUG])).toBe(0);
    expect(read(root).missing).toEqual([
      "API sketch",
      "States",
      "Accessibility",
      "Decisions for the maintainer",
      "Acceptance checks",
    ]);
  });

  it("a filled defect leaves nothing for triage to ask", async () => {
    const root = app();
    await draft(root, "defect");
    edit(root, (r) => (r.public.environment = ""));
    expect(await run(root, ["check", SLUG])).toBe(0);
    expect(said()).not.toContain("triage will ask for");
  });

  it("the example of the reference is a whole request", async () => {
    const root = app();
    const text = readFileSync(
      "packages/svelte/skills/aurora-reporting-gaps/references/record.md",
      "utf8",
    );
    const example = /```json\n([\s\S]*?)\n```/.exec(text)?.[1] ?? "";
    write(root, "example.json", example);
    expect(
      await run(root, [
        "new",
        SLUG,
        "--kind",
        "request",
        "--from",
        "example.json",
      ]),
      said(),
    ).toBe(0);
    // a problem starts with the slug
    expect(output.filter((l) => l.startsWith(`${SLUG}: `))).toEqual([]);
  });

  it("accepts a layer nobody is sure of", async () => {
    const root = app();
    await draft(root);
    edit(root, (r) => (r.public.layer = "unsure"));
    expect(await run(root, ["check", SLUG])).toBe(0);
    expect(gap.issueText(read(root)).body).toContain("### Layer\n\nNot sure");
  });

  it.each(["defect", "skill"])("a %s has no demo field", async (kind) => {
    const root = app();
    await draft(root, kind);
    edit(root, (r) => (r.public.demo = "demo.html"));
    expect(await run(root, ["check", SLUG])).toBe(1);
    expect(said()).toContain("public.demo: unknown field");
  });

  it("proposes private terms from the app and adds them once", async () => {
    const root = app();
    // called like the library itself: no word of the app's, catalogue or not
    mkdirSync(join(root, "src/routes/aurora"), { recursive: true });
    // "invoices" is a word of the catalogue, "clients" only a part of one.
    const says = { components: [{ job: "A list of Invoices, subclients." }] };
    write(
      root,
      "node_modules/@aurora/svelte/catalog.json",
      JSON.stringify(says),
    );
    await run(root, ["terms", "--seed", "--write"]);
    // what it leaves out is said: only a person knows whether it names them
    expect(output.filter((l) => l.startsWith("# left out"))).toEqual([
      expect.stringContaining(": invoices. Add one to"),
    ]);
    await run(root, ["terms", "--seed", "--write"]);
    const lines = readFileSync(
      join(root, ".aurora/private-terms.txt"),
      "utf8",
    ).split("\n");
    for (const t of ["acme-ledger", "Acme Ledger", "clients"])
      expect(lines.filter((l) => l === t)).toHaveLength(1);
    expect(lines).not.toContain("invoices");
    expect(lines).not.toContain("faq");
    // The library's name stands in every draft.
    expect(lines).not.toContain(REPO.split("/")[1]);
  });
});

describe("the draft and the issue forms", () => {
  const forms = issueForms();
  it.each(KINDS)("%s: headings, labels and options are the form's", (kind) => {
    const { form, labels, sections } = gap.KINDS[kind];
    const own = forms.find((f) => f.file === form);
    if (!own) throw new Error(`no form ${form}`);
    const headings = sections.map(([h]: [string]) => h);
    const fields = own.fields.map((f) => f.label);
    // The form's order, and nothing it has no field for.
    expect(headings).toEqual(fields.filter((f) => headings.includes(f)));
    for (const f of own.fields.filter((x) => x.required))
      expect(headings).toContain(f.label);
    expect(labels).toEqual(own.labels);

    const body: Json[] = parse(
      readFileSync(join(FORMS_DIR, form), "utf8"),
    ).body;
    for (const field of body.filter((b) => b.type === "dropdown")) {
      const name = field.id === "kind" ? "defectKind" : field.id;
      expect(
        Object.values(gap.OPTIONS[name as keyof typeof gap.OPTIONS]),
      ).toEqual(field.attributes.options);
    }
  });

  it.each(KINDS)("%s: triage asks for what the standard needs", (kind) => {
    const standard = JSON.parse(
      readFileSync(resolve(".github/issue-standard.json"), "utf8"),
    );
    expect([...KINDS].sort()).toEqual(Object.keys(standard.kinds).sort());
    const { ready, sections } = gap.KINDS[kind];
    expect(ready).toEqual(standard.kinds[kind].ready);
    expect(sections.map(([h]: [string]) => h)).toEqual(
      expect.arrayContaining(ready),
    );
  });

  it("renders every section of a request", async () => {
    const root = app();
    await draft(root);
    const demo = "<p>```</p>";
    const { body } = gap.issueText(read(root), demo);
    expect([...body.matchAll(/^### (.*)$/gm)].map((m) => m[1])).toEqual(
      gap.KINDS.request?.sections.map(([h]: [string]) => h),
    );
    expect(body).toContain(
      "- **Tabs**: One tab per group. Wrong job: exactly one group stays open.",
    );
    expect(body).toContain(
      "1. Root: the group\n2. Label (optional): the title",
    );
    expect(body).toContain("| open | the panel \\| the chevron |");
    expect(body).toContain("```svelte\n<Disclosure.Root />\n```");
    expect(body).toContain(
      "1. Where does the chevron sit? a) at the end (recommended: calm) b) before the title (like a tree)",
    );
    // The demo's own backticks cannot close its fence.
    expect(body).toContain(`\`\`\`\`html\n${demo}\n\`\`\`\``);
  });
});

describe("the scrub", () => {
  const bad: [string, string, string][] = [
    ["app", "Used in Acme Ledger today", "example-owner has another library"],
    ["app", "See example-owner/acme-ledger", "A general ledger page"],
    ["terms", "The blue-heron import", "A bluish heronry"],
    ["routes", "Open /clients/42/invoices", "Open the invoices of clients"],
    ["routes", "In src/routes", "In the routes"],
    ["paths", "At /Users/someone/x", "At the users page"],
    ["paths", "At ~/x and C:\\x", "About ~5 or C: a grade"],
    ["paths", 'import x from "$lib/x"', "A $library"],
    ["paths", "In src/components/Fold.svelte", "In the src folder"],
    ["mail", "Ask someone@example.com", "import from @aurora/svelte"],
    ["links", "https://example.com/a", `https://github.com/${REPO}/pull/3`],
    [
      "links",
      `https://github.com/${REPO}-other/x`,
      `(https://github.com/${REPO})`,
    ],
    ["refs", "Like #12", `Like ${URL_7}, colour \`#123456\`, #abc`],
    [
      "links",
      "https://w3.org.example.com/x",
      "https://www.w3.org/WAI/ARIA/apg/",
    ],
    ["links", "https://user@w3.org/x", "https://w3.org/TR/"],
    ["links", "https://mozilla.org/x", "https://developer.mozilla.org/en-US/"],
    [
      "mentions",
      "Ask @someone",
      "Ask someone@example.com, or `@aurora/svelte`",
    ],
    ["mentions", "Like example-owner/other#12", `Like ${URL_7}`],
    ["mentions", "Not code: \\`@someone\\`", "```css\n@media print {}\n```"],
    ["mentions", "a\u200B@someone", "at someone"],
    ["terms", "The Zebra\u200Bfish page", "The zebra page"],
    ["mail", "some\u2060one@exam\uFEFFple.com", "someone at example.com"],
    // A term split or joined by what a reader does not see.
    ["terms", "Ze**bra**fish", "The zebra **fish** page"],
    ["terms", "**Blue** **Heron**", "**Blue** and **heron**"],
    ["terms", "Blue\\_Heron", "Blue\\_sky"],
    ["terms", "Zebra<b></b>fish", "Zebra<br>stripes"],
    ["terms", "<td>the</td><td>Zebra<b>fish</b></td>", "<td>fish</td>"],
    ["terms", "Zebra<!-- -->fish", "<!-- a zebra -->"],
    ["terms", "&#90;ebrafish", "&#90;ebra"],
    ["terms", "&#x5a;ebrafish", "&#x5a;ebra"],
    ["terms", "Zebra&shy;fish", "Zebra&nbsp;fishing"],
    ["terms", "Zebra\u00ADfish", "Zebra\u00AD"],
    ["terms", "Zebra\u200Efish", "Zebra\u200E"],
    ["terms", "Zebra\u180Efish", "Zebra\u180E"],
    ["terms", "Zebra\u2062fish", "Zebra\u2062"],
    [
      "terms",
      "\uFF3A\uFF45\uFF42\uFF52\uFF41\uFF46\uFF49\uFF53\uFF48",
      "\uFF3A\uFF45",
    ],
    ["terms", "ZebrafishCard", "Zebrafishes"],
    ["terms", "BlueHeronCard", "BlueHerons"],
    ["terms", "In blue.heron", "In blue.sky"],
    ["terms", "blue/heron", "blue/sky"],
    // Addresses of any kind.
    ["links", "ftp://intra/x", "gap.json"],
    ["links", "See //intra.example.com/x", "// a comment"],
    ["links", "[a](//intra/x)", "Button.svelte"],
    ["links", "[a]: //intra/x", "overlay.cancel"],
    ["links", "www.example.com", "version 1.2.3 or v0.31.0-next.1"],
    ["links", "http://localhost:3000", "Button.svelte:12"],
    ["links", "localhost:5173/x", "gap.json/issue.md"],
    ["links", "10.0.0.1:8080", "Dialog.Root/Dialog.Item"],
    ["links", "At 10.0.0.1", "At 12:30, 1.5/2"],
    ["links", "[::1]:8080", "summary::after"],
    ["links", "intra.example.com/path", "and/or"],
    ["links", "intra.example.com:8080", "`@aurora/svelte/button`"],
    ["links", "https&#58;//example.com", "https and more"],
    ["mail", "someone&#64;example.com", "a &#64; b"],
    // What GitHub links or notifies.
    ["refs", "Like GH-12", "Like `GH-12`"],
    ["mentions", "example-owner/other@1a2b3c4d", "`x/y@1a2b3c4d`"],
    ["mentions", "&#64;someone", "`&#64;someone`"],
    ["mentions", "``a ` b`` @someone", "``a ` @someone``"],
    [
      "mentions",
      "~~~\ncode\n~~~\n@someone",
      "~~~css\n@media print {}\n~~~\nmore",
    ],
    [
      "mentions",
      "- ```\n  a\n  ```\n@someone\n\n```\nb\n```",
      "- a\n\n  ```css\n  @media print {}\n  ```",
    ],
    [
      "mentions",
      "- a\n\n  ```\n  b\n@someone\n\n```\nc\n```",
      "```\n@media\n```",
    ],
    ["mentions", "a ` b\n\n@someone ` c", "a `@b` c"],
    ["mentions", "```\n@never-closed", "```\n@closed\n```"],
    // Paths and routes.
    [
      "paths",
      "lib/components/OrderList.svelte",
      "import x from './Row.svelte'",
    ],
    ["paths", "In src/lib/orders", "dist/index.d.ts"],
    // a file of the library passes with its package's name in front
    ["paths", "In upgrade/reach.mjs", "`@aurora/svelte/upgrade/reach.mjs`"],
    ["paths", "/private/tmp/x", "a private/public pair"],
    ["paths", "file:///x", "a file: made up"],
    ["routes", "Open /clients now", "and/clients, </clients>"],
    ["images", "![shot](x.png)", "An image of data: made up"],
    ["images", "Inline data:image/png;base64,AAAA", "a ! [b]"],
  ];
  it.each(bad)("%s: finds %j, passes %j", (id, positive, negative) => {
    const of = (text: string) => scrubbed(text).find((r) => r.id === id);
    expect(of(positive)).toMatchObject({ ok: false });
    expect(of(positive).count).toBeGreaterThan(0);
    expect(of(positive).matches.length).toBeGreaterThan(0);
    expect(of(negative)).toMatchObject({ ok: true, count: 0, matches: [] });
  });

  it("starts and ends a term at a boundary", () => {
    const of = (text: string) =>
      scrubbed(text, null, { terms: ["Port"] }).find((r) => r.id === "terms");
    for (const text of ["viewport", "import", "ports", "PORTAL"])
      expect(of(text)).toMatchObject({ ok: true });
    for (const text of ["port", "a-port", "myPort", "portName", "(PORT)"])
      expect(of(text)?.ok, text).toBe(false);
  });

  it("reads a route with a hyphen", () => {
    const facts = { routes: [["open-orders", "by-month"]] };
    const of = (text: string) =>
      scrubbed(text, null, facts).find((r) => r.id === "routes")?.ok;
    expect(of("At /open-orders/by-month")).toBe(false);
    expect(of("At /open-orders")).toBe(true);
  });

  it("fails while no private term is listed", () => {
    const of = (terms: string[]) =>
      scrubbed("x", null, { terms }).find((r) => r.id === "terms");
    expect(of([])).toMatchObject({ ok: false });
    expect(of([]).label).toContain("gap terms --seed");
    expect(of(["Zebrafish"])).toMatchObject({ ok: true });
  });

  it("does not trip over the forms' own words", () => {
    const text = "### Layer\n\nCore (any app)";
    expect(scrubbed(text, null, { names: ["app"] }).every((r) => r.ok)).toBe(
      true,
    );
    expect(scrubbed(`${text}\n\nOur app`, null, { names: ["app"] })[0].ok).toBe(
      false,
    );
  });

  it.each([
    "<script>1</script>",
    '<p onclick="x()">',
    '<a href="https://example.com">',
    '@import "x.css"',
    "a { background: url(x) }",
    '<img src="x">',
    '<iframe src="x">',
    '<link href="x">',
    '<video src="//example.com/x">',
    '<input type=image src="//example.com/x">',
    '<body background="//example.com/x">',
    '<style>a { background: image-set("//example.com/x" 1x) }</style>',
    "<style>a { background: u\\72l(//example.com/x) }</style>",
    '<meta http-equiv=refresh content="0;url=//example.com">',
    '<base href="#">',
    '<object data="x">',
    '<embed src="x">',
    '<video poster="x">',
    '<form action="x">',
    '<button formaction="x">',
    '<a href="#x" ping="x">',
    '<use xlink:href="x.svg#a">',
    '<source srcset="x 2x">',
    "<a href=&#47;&#47;example.com>",
    '<p style="background: &#117;rl(x)">',
    '<p title="//example.com">',
    `<p>${"x".repeat(20 * 1024)}</p>`,
  ])("demo: refuses %.60j", (demo) => {
    const of = (d: string) => scrubbed("x", d).find((r) => r.id === "demo");
    expect(of(demo)).toMatchObject({ ok: false });
    expect(of("<style>p{color:#333}</style><p>Made up</p>")).toMatchObject({
      ok: true,
    });
  });

  it.each([
    '<a href="#x">y</a>',
    '<svg><use href="#x" xlink:href="#x" /></svg>',
    '<img src="data:image/png;base64,AA//BB">',
    "<style>a[href] { background: url(data:image/png;base64,A//B) }</style>",
    "<p data-src=x>1 / 2</p>",
  ])("demo: lets %.60j pass its own rule", (demo) => {
    expect(scrubbed("x", demo).find((r) => r.id === "demo")).toMatchObject({
      ok: true,
      matches: [],
    });
  });

  it("reads the demo for private terms too, and has no demo check without one", () => {
    const results = scrubbed("x", "<p>Zebrafish</p>");
    expect(results.find((r) => r.id === "terms")?.ok).toBe(false);
    expect(scrubbed("x").some((r) => r.id === "demo")).toBe(false);
  });

  it("lets a demo's CSS use at-rules and digit-only colours", () => {
    const css = "<style>@media print { p { color: #333 } }</style>";
    expect(scrubbed("x", css).filter((r) => !r.ok)).toEqual([]);
    expect(
      scrubbed("x", "<scr\u200Bipt>").find((r) => r.id === "demo")?.ok,
    ).toBe(false);
  });
});

describe("gap present", () => {
  const pageData = (dir: string): Json => {
    const window: Json = {};
    runInNewContext(readFileSync(join(dir, "gap-data.js"), "utf8"), { window });
    return window.AURORA_GAP;
  };

  it("builds the page around exactly the text of the draft", async () => {
    const root = app();
    await draft(root);
    write(folder(root), "demo.html", "<p>Made up</p>");
    write(folder(root), "shots/phone.png", "x");
    edit(root, (r) => {
      r.public.demo = "demo.html";
      r.private.shots = [{ file: "shots/phone.png", width: 390 }];
    });
    expect(await present(root), said()).toBe(0);
    const dir = join(folder(root), "presentation");
    const data = pageData(dir);
    const { body } = gap.issueText(read(root), "<p>Made up</p>");
    expect(data.issue.markdown).toBe(body);
    expect(readFileSync(join(folder(root), "issue.md"), "utf8")).toContain(
      `-->\n\n${body}`,
    );
    expect(data.tried[0].purpose).toBe("Switch views.");
    expect(data.scrub.strangerRead).toBe(SENTENCE);
    expect(data.private.shots[0].src).toBe("shots/phone.png");
    expect(existsSync(join(dir, "shots/phone.png"))).toBe(true);
    // The page's copy may load nothing, whatever it holds.
    expect(readFileSync(join(dir, "demo.html"), "utf8")).toMatch(
      /^<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">.*<p>Made up<\/p>$/,
    );
    expect(readFileSync(join(dir, "index.html"), "utf8")).toContain(
      "<title>Open &#60;in&#62; place</title>",
    );
    expect(read(root)).toMatchObject({
      status: "presented",
      presented: { hash: data.issue.hash, hosted: false },
    });
    expect(said()).toContain("Nothing has been posted.");
  });

  it("the page carries its data, so it opens where only that file is shown", async () => {
    const tag = '<script src="gap-data.js"></script>';
    const template = readFileSync(
      resolve(
        "packages/svelte/skills/aurora-reporting-gaps/assets/presentation/index.html",
      ),
      "utf8",
    );
    expect(template.split(tag)).toHaveLength(2);
    const root = app();
    await draft(root);
    expect(await present(root), said()).toBe(0);
    const dir = join(folder(root), "presentation");
    const html = readFileSync(join(dir, "index.html"), "utf8");
    expect(html).not.toContain(tag);
    // The title holds "<in>": no value can end the element it stands in.
    const inline =
      /<script>\n(window\.AURORA_GAP = [\s\S]*?)<\/script>/.exec(html)?.[1] ??
      "";
    expect(inline).toBe(readFileSync(join(dir, "gap-data.js"), "utf8"));
    const window: Json = {};
    runInNewContext(inline, { window });
    expect(window.AURORA_GAP.summary.title).toBe("Open <in> place");
    expect(window.AURORA_GAP.issue.hash).toBe(read(root).presented.hash);
  });

  it("the page reads an escaped pipe as part of its cell", async () => {
    const root = app();
    await draft(root);
    // The draft escapes a pipe in its states table; the page's reader of a row comes from its source.
    const { body } = gap.issueText(read(root));
    const row = /^\| open .*$/m.exec(body)?.[0] ?? "";
    expect(row).toContain("\\|");
    const source = readFileSync(
      resolve(
        "packages/svelte/skills/aurora-reporting-gaps/assets/presentation/index.html",
      ),
      "utf8",
    );
    const reader = /const cells = (\(row\) =>[\s\S]*?);\n/.exec(source)?.[1];
    expect(reader).toBeDefined();
    const cells = (text: string) => [
      ...runInNewContext(`(${reader})(row)`, { row: text }),
    ];
    expect(cells(row)).toEqual(["open", "the panel | the chevron"]);
    // An empty cell keeps its place, and an escaped pipe may end the last one.
    expect(cells("|  | b |")).toEqual(["", "b"]);
    expect(cells("| a |  |  ")).toEqual(["a", ""]);
    expect(cells("| `x \\| y` | z \\| |")).toEqual(["`x | y`", "z |"]);
  });

  it("carries every field the page's example has", async () => {
    const root = app();
    await draft(root);
    await present(root);
    const window: Json = {};
    runInNewContext(
      readFileSync(
        resolve(
          "packages/svelte/skills/aurora-reporting-gaps/assets/example/gap-data.js",
        ),
        "utf8",
      ),
      { window },
    );
    const data = pageData(join(folder(root), "presentation"));
    for (const part of [
      (d: Json) => d,
      (d: Json) => d.issue,
      (d: Json) => d.scrub,
      (d: Json) => d.private,
    ])
      expect(Object.keys(part(data))).toEqual(
        expect.arrayContaining(Object.keys(part(window.AURORA_GAP))),
      );
  });

  it("refuses until this very draft was read as a stranger", async () => {
    const root = app();
    await draft(root);
    const refused = async (message: string) => {
      output = [];
      expect(await run(root, ["present", SLUG])).toBe(1);
      expect(said()).toContain(message);
      expect(existsSync(join(folder(root), "presentation"))).toBe(false);
    };
    await refused("read issue.md once as a stranger");
    // A sentence written by hand is tied to no draft.
    edit(root, (r) => (r.strangerRead = SENTENCE));
    await refused("read issue.md once as a stranger");
    expect(await run(root, ["read", SLUG, SENTENCE])).toBe(0);
    const { strangerRead, strangerReadHash, hash } = read(root);
    expect(strangerRead).toBe(SENTENCE);
    expect(strangerReadHash).toBe(hash);
    edit(root, (r) => (r.public.useCase += " Every week."));
    await refused("the draft changed since the stranger read");
    expect(read(root).status).toBe("draft");
  });

  it("gap read keeps nothing without a sentence, over its length, or on a failed check", async () => {
    const root = app();
    await draft(root);
    expect(await run(root, ["read", SLUG])).toBe(2);
    expect(await run(root, ["read", SLUG, "x".repeat(241)])).toBe(2);
    edit(root, (r) => (r.public.useCase = "The Zebrafish page"));
    expect(await run(root, ["read", SLUG, SENTENCE])).toBe(1);
    expect(read(root)).toMatchObject({
      strangerRead: "",
      strangerReadHash: "",
    });
  });

  it("--hosted leaves out the app's context and its renderings", async () => {
    const root = app();
    await draft(root);
    write(folder(root), "shots/phone.png", "x");
    edit(root, (r) => {
      r.private.shots = [{ file: "shots/phone.png" }];
      r.private.asked = "Fold the Zebrafish list";
      r.private.learnings = ["row-count-3f2a"];
      r.public.api.code = 'import { Card } from "@aurora/svelte";';
    });
    expect(await present(root, "--hosted"), said()).toBe(0);
    const dir = join(folder(root), "presentation-hosted");
    expect(readdirSync(dir).sort()).toEqual(["gap-data.js", "index.html"]);
    const text = readFileSync(join(dir, "gap-data.js"), "utf8");
    expect(text).not.toMatch(/"private"|Zebrafish|Quokka|phone\.png|3f2a/);
    // The page holds the same data, and nothing more.
    expect(readFileSync(join(dir, "index.html"), "utf8")).not.toMatch(
      /"private"|Zebrafish|Quokka|phone\.png|3f2a/,
    );
  });

  it("--hosted builds nothing while the scrub fails; the local page shows the matches", async () => {
    const root = app();
    await draft(root);
    expect(await present(root, "--hosted")).toBe(0);
    write(root, ".aurora/private-terms.txt", "settings\n");
    expect(await run(root, ["present", SLUG, "--hosted"])).toBe(1);
    expect(said()).toContain("private terms (1): settings");
    // Not even the page of the run before.
    expect(existsSync(join(folder(root), "presentation-hosted"))).toBe(false);
    expect(await run(root, ["present", SLUG])).toBe(0);
    const { results } = pageData(join(folder(root), "presentation")).scrub;
    expect(results.find((r: Json) => r.id === "terms").matches).toEqual([
      "settings",
    ]);
  });

  it.each<[string, (r: Json) => void]>([
    ["summary", (r) => (r.summary.oneLine = "Zebrafish folds nothing.")],
    ["stranger's sentence", (r) => (r.strangerRead = "It is Zebrafish.")],
  ])("--hosted refuses a private term in the %s", async (_name, change) => {
    const root = app();
    await draft(root);
    await run(root, ["read", SLUG, SENTENCE]);
    edit(root, change);
    expect(await run(root, ["present", SLUG, "--hosted"])).toBe(1);
    expect(said()).toContain("on the hosted page: terms");
    expect(existsSync(join(folder(root), "presentation-hosted"))).toBe(false);
  });

  it("finds a private term in the defence of an option that is not recommended", async () => {
    // every option's defence is in the draft, so the draft's own scrub sees it
    const root = app();
    await draft(root);
    await run(root, ["read", SLUG, SENTENCE]);
    edit(
      root,
      (r) => (r.public.decisions[0].options[1].why = "Zebrafish has it"),
    );
    expect(await run(root, ["present", SLUG, "--hosted"])).toBe(1);
    expect(said()).toContain("private terms (1): Zebrafish");
    expect(existsSync(join(folder(root), "presentation-hosted"))).toBe(false);
  });

  it("--hosted refuses a private slug and version, and names the field", async () => {
    const slug = "zebrafish-page";
    const root = app();
    await draft(root);
    const dir = join(root, ".aurora/gaps", slug);
    write(
      dir,
      "gap.json",
      JSON.stringify({
        ...read(root),
        slug,
        aurora: { version: "1.2.3-Zebrafish" },
      }),
    );
    expect(await run(root, ["read", slug, SENTENCE]), said()).toBe(0);
    expect(await run(root, ["present", slug, "--hosted"])).toBe(1);
    expect(said()).toMatch(
      /on the hosted page: terms: .*zebrafish \(in slug\)/,
    );
    expect(said()).toMatch(/Zebrafish \(in aurora\.version\)/);
    expect(existsSync(join(dir, "presentation-hosted"))).toBe(false);
    expect(await run(root, ["present", slug])).toBe(0);
  });

  it("--hosted leaves out a purpose the scrub would stop", async () => {
    const root = app();
    write(root, ".aurora/private-terms.txt", "views\n");
    await draft(root);
    expect(await present(root, "--hosted"), said()).toBe(0);
    const { tried } = pageData(join(folder(root), "presentation-hosted"));
    expect(tried[0].purpose).toBeUndefined();
  });

  it("a refused --hosted --out removes its own earlier page and nothing else", async () => {
    const root = app();
    await draft(root);
    write(folder(root), "shots/phone.png", "x");
    edit(root, (r) => (r.private.shots = [{ file: "shots/phone.png" }]));
    // The page for this machine first: its renderings go too.
    expect(await present(root, "--out", "out")).toBe(0);
    write(root, "out/shots/mine.png", "x");
    write(root, "out/mine.txt", "x");
    write(root, "site/index.html", "mine");
    write(root, ".aurora/private-terms.txt", "settings\n");
    for (const out of ["out", "site"])
      expect(await run(root, ["present", SLUG, "--hosted", "--out", out])).toBe(
        1,
      );
    expect(readdirSync(join(root, "out")).sort()).toEqual([
      "mine.txt",
      "shots",
    ]);
    expect(readdirSync(join(root, "out/shots"))).toEqual(["mine.png"]);
    expect(readdirSync(join(root, "site"))).toEqual(["index.html"]);
  });

  it("an edit changes the hash the page and the record hold", async () => {
    const root = app();
    await draft(root);
    await present(root);
    const { hash } = read(root).presented;
    edit(root, (r) => (r.public.useCase += " Every week."));
    expect(await present(root)).toBe(0);
    const page = pageData(join(folder(root), "presentation"));
    expect(read(root).presented.hash).not.toBe(hash);
    expect(page.issue.hash).toBe(read(root).presented.hash);
  });

  it("never clears a folder it did not build", async () => {
    const root = app();
    await draft(root);
    expect(await present(root, "--out", ".")).toBe(2);
    expect(existsSync(join(root, "package.json"))).toBe(true);
  });

  it("escapes a closing script tag inside a value", () => {
    const script = gap.gapDataScript({ a: "</script><!--" });
    expect(script).not.toContain("<");
    const window: Json = {};
    runInNewContext(script, { window });
    expect(window.AURORA_GAP.a).toBe("</script><!--");
  });
});

describe("gap file", () => {
  async function presented() {
    const root = app();
    await draft(root);
    expect(await present(root)).toBe(0);
    output = [];
    return root;
  }

  it("refuses without a terminal and says what the person does", async () => {
    const root = await presented();
    const t = terminal(SLUG, { isTTY: false });
    expect(await run(root, ["file", SLUG], t.io)).toBe(2);
    expect(said()).toContain(`pnpm exec aurora-skills gap file ${SLUG}`);
    expect(said()).toContain(
      `https://github.com/${REPO}/issues/new?template=1-component-request.yml`,
    );
    expect(t.calls).toEqual([]);
  });

  it.each<[string, Json, (root: string) => void, string]>([
    ["under CI", { env: { CI: "true" } }, () => {}, "CI is set"],
    ...[
      "CLAUDECODE",
      "CURSOR_AGENT",
      "GEMINI_CLI",
      "CODEX_SANDBOX",
      "OPENCODE",
      "AGENT",
    ].map((name): [string, Json, (root: string) => void, string] => [
      `with ${name} set`,
      { env: { [name]: "1" } },
      () => {},
      `${name} is set, so this looks like an agent's shell`,
    ]),
    [
      "without gh",
      { run: () => ({ status: null, stdout: "" }) },
      () => {},
      "not on the PATH",
    ],
    [
      "after an edit",
      {},
      (root) => edit(root, (r) => (r.public.useCase += " More.")),
      "changed after its page was built",
    ],
    [
      "after a move to another repository",
      {},
      (root) => edit(root, (r) => (r.target.repo = "example-owner/other")),
      "changed after its page was built",
    ],
    [
      "on a failed scrub",
      {},
      (root) => write(root, ".aurora/private-terms.txt", "settings\n"),
      "private terms (1): settings",
    ],
    [
      "before it was presented",
      {},
      (root) => edit(root, (r) => (r.status = "draft")),
      "not presented",
    ],
  ])("refuses %s", async (_name, over, change, message) => {
    const root = await presented();
    change(root);
    const t = terminal(SLUG, over);
    expect(await run(root, ["file", SLUG], t.io)).toBe(2);
    expect(said()).toContain(message);
    expect(t.questions).toEqual([]);
    expect(t.calls).toEqual([]);
  });

  it("files nothing on a wrong answer", async () => {
    const root = await presented();
    const t = terminal("yes");
    expect(await run(root, ["file", SLUG], t.io)).toBe(2);
    expect(t.questions).toHaveLength(1);
    expect(t.calls).toEqual([]);
    expect(read(root).status).toBe("presented");
  });

  it("files the shown text once the slug is typed", async () => {
    const root = await presented();
    const t = terminal(SLUG);
    expect(await run(root, ["file", SLUG], t.io)).toBe(0);
    const issue = gap.issueText(read(root));
    expect(t.calls).toEqual([
      {
        cmd: "gh",
        args: [
          "issue",
          "create",
          "-R",
          REPO,
          "--title",
          issue.title,
          "--body-file",
          expect.any(String),
          "--label",
          "kind:request",
          "--label",
          "state:needs-triage",
        ],
        body: issue.body,
      },
    ]);
    expect(read(root)).toMatchObject({
      status: "filed",
      issue: { number: 7, url: URL_7, filedAt: "2030-01-02T03:04:05.000Z" },
    });
    expect(said()).toContain(
      `\nFiled: ${URL_7}\naurora-workaround comments that name "gap ${SLUG}" should now name it`,
    );
    expect(await run(root, ["present", SLUG])).toBe(2);
  });

  describe("on the person's yes (--approved)", () => {
    const YES = "Ja, passt so. Reich es ein.";
    /** An agent's shell: no terminal to type into, and it says what it is. */
    const agent = (
      over: Record<string, unknown> = {},
      answers: { list?: Answer } = {},
    ) =>
      terminal(
        "",
        { isTTY: false, env: { CLAUDECODE: "1" }, ...over },
        answers,
      );
    /** The text the page of this record shows, as the page names it. */
    const shownOf = (root: string) =>
      String(read(root).presented.hash).slice(0, 12);
    const approve = (
      root: string,
      words: string,
      io = agent().io,
      shown = shownOf(root),
    ) => run(root, ["file", SLUG, "--approved", words, "--shown", shown], io);
    const textOf = (body: string) =>
      createHash("sha256").update(body).digest("hex");

    it("files the shown text from an agent's shell and keeps the words and the time", async () => {
      const root = await presented();
      const shown = read(root).presented.hash;
      const t = agent();
      expect(await approve(root, `  ${YES}\n`, t.io), said()).toBe(0);
      const issue = gap.issueText(read(root));
      expect(t.questions).toEqual([]);
      expect(t.calls).toHaveLength(1);
      expect(t.calls[0]?.args.slice(0, 2)).toEqual(["issue", "create"]);
      expect(t.calls[0]?.body).toBe(issue.body);
      expect(read(root)).toMatchObject({
        status: "filed",
        issue: { number: 7, url: URL_7 },
        approval: { words: YES, at: "2030-01-02T03:04:05.000Z", hash: shown },
      });
      // The transcript shows what went out, and on whose word.
      expect(said()).toContain(`Repository: ${REPO} (public)`);
      expect(said()).toContain(issue.body.trimEnd());
      expect(said()).toContain(`Hash: ${shown.slice(0, 12)} `);
      expect(said()).toContain(`On the person's yes: "${YES}"`);
    });

    it("takes a yes that names this text by the hash the page shows", async () => {
      const root = await presented();
      const shown = read(root).presented.hash.slice(0, 12);
      const words = `Yes, file ${SLUG} as shown (${shown}).`;
      expect(await approve(root, words), said()).toBe(0);
      expect(read(root).approval.words).toBe(words);
    });

    it.each<[string, string, Json, (root: string) => void, string]>([
      ["without words", "  ", {}, () => {}, "the person's own words"],
      ["on a sign for words", "-", {}, () => {}, "the person's own words"],
      ["on a page of text", "ja ".repeat(200), {}, () => {}, "at most 500"],
      ["under CI", YES, { env: { CI: "true" } }, () => {}, "CI is set"],
      [
        "under a build that sets another name",
        YES,
        { env: { TF_BUILD: "True" } },
        () => {},
        "TF_BUILD is set",
      ],
      [
        "without gh",
        YES,
        { run: () => ({ status: null, stdout: "" }) },
        () => {},
        "not on the PATH",
      ],
      [
        "after an edit",
        YES,
        {},
        (root) => edit(root, (r) => (r.public.useCase += " More.")),
        "The draft changed after its page was built",
      ],
      [
        "once the gap is kept private",
        YES,
        {},
        (root) => edit(root, (r) => (r.status = "kept-private")),
        "The record is kept-private, not presented",
      ],
      [
        "on a failed scrub",
        YES,
        {},
        (root) => write(root, ".aurora/private-terms.txt", "settings\n"),
        "private terms (1): settings",
      ],
      [
        "before it was presented",
        YES,
        {},
        (root) => edit(root, (r) => (r.status = "draft")),
        "not presented",
      ],
      [
        "when the words name another text",
        `Yes, file ${SLUG} as shown (0123456789ab).`,
        {},
        () => {},
        "The person's words name the text 0123456789ab",
      ],
      [
        "when the words name another text by its whole hash",
        `Yes to ${"0123456789abcdef".repeat(4)}.`,
        {},
        () => {},
        `The person's words name the text ${"0123456789abcdef".repeat(4)}`,
      ],
    ])("refuses %s", async (_name, words, over, change, message) => {
      const root = await presented();
      change(root);
      const before = read(root).status;
      const t = agent(over);
      expect(await approve(root, words, t.io)).toBe(2);
      expect(said()).toContain(message);
      expect(t.calls).toEqual([]);
      expect(read(root).status).toBe(before);
      expect(read(root).approval).toBeUndefined();
    });

    it("a date, a word of twelve letters or a part of a longer id in the yes is no hash", async () => {
      const root = await presented();
      const words =
        "Ja, am 202612230810 gelesen, abcdefabcdef, Ticket 123e4567-e89b-12d3-a456-426614174abc.";
      expect(await approve(root, words), said()).toBe(0);
    });

    it("the words and the shown text go together, and the shown text is a hash", async () => {
      const root = await presented();
      const shown = shownOf(root);
      const t = agent();
      for (const args of [
        ["--approved", YES],
        ["--shown", shown],
      ]) {
        output = [];
        expect(await run(root, ["file", SLUG, ...args], t.io)).toBe(2);
        expect(said()).toContain("--approved and --shown go together");
        // A refusal never hands out the hash that would pass.
        if (args[0] === "--approved") expect(said()).not.toContain(shown);
      }
      output = [];
      expect(await approve(root, YES, t.io, "the-page")).toBe(2);
      expect(said()).toContain("--shown takes the hash of the text");
      expect(t.calls).toEqual([]);
      expect(read(root).approval).toBeUndefined();
    });

    it("a yes for an earlier text files nothing after the page was built again", async () => {
      const root = await presented();
      const first = shownOf(root);
      edit(root, (r) => (r.public.useCase += " One more sentence."));
      expect(await present(root)).toBe(0);
      const second = shownOf(root);
      expect(second).not.toBe(first);
      output = [];
      const t = agent();
      // The person saw the first page and said yes; the page is another now.
      expect(await approve(root, YES, t.io, first)).toBe(2);
      expect(said()).toContain(`The yes was for the text ${first}`);
      expect(said()).toContain("A yes for an earlier text files nothing");
      expect(said()).not.toContain(second);
      expect(t.calls).toEqual([]);
      expect(read(root)).toMatchObject({ status: "presented" });
      expect(read(root).approval).toBeUndefined();
      // Their words carry the first text's hash, the agent names the second.
      output = [];
      const copied = `Yes, file ${SLUG} as shown (${first}).`;
      expect(await approve(root, copied, t.io, second)).toBe(2);
      expect(said()).toContain(`The person's words name the text ${first}`);
      // Naming both does not make it this one.
      expect(
        await approve(root, `Yes to ${second}, like ${first}.`, t.io, second),
      ).toBe(2);
      expect(t.calls).toEqual([]);
      // Shown the new page and asked again, the new yes files the new text.
      expect(await approve(root, YES, t.io, second), said()).toBe(0);
      expect(t.calls[0]?.body).toBe(gap.issueText(read(root)).body);
    });

    it("a yes that ended in no issue does not carry over to a changed text", async () => {
      const root = await presented();
      const t = agent();
      const run_ = t.io.run;
      const failing = {
        ...t.io,
        run: (cmd: string, args: string[]) =>
          args[1] === "create"
            ? { status: 1, stdout: "", stderr: "no network" }
            : run_(cmd, args),
      };
      expect(await approve(root, YES, failing)).toBe(2);
      expect(said()).toContain("gh reported no issue");
      expect(read(root)).toMatchObject({
        status: "presented",
        approval: { words: YES },
      });
      edit(root, (r) => (r.public.useCase += " One more sentence."));
      expect(await present(root)).toBe(0);
      expect(read(root).approval).toBeUndefined();
    });

    it("a second try on one yes looks for the issue before it posts again", async () => {
      const root = await presented();
      const silent = (list?: Answer) => {
        const t = agent({}, list ? { list } : {});
        const run_ = t.io.run;
        return {
          ...t,
          io: {
            ...t.io,
            // gh made the issue and never said so.
            run: (cmd: string, args: string[]) =>
              args[1] === "create"
                ? { status: 1, stdout: "", stderr: "timeout" }
                : run_(cmd, args),
          },
        };
      };
      expect(await approve(root, YES, silent().io)).toBe(2);
      expect(read(root).approval.words).toBe(YES);
      const title = gap.issueText(read(root)).title;
      output = [];
      const twin = agent(
        {},
        {
          list: { status: 0, stdout: JSON.stringify([{ title, url: URL_7 }]) },
        },
      );
      expect(await approve(root, YES, twin.io)).toBe(2);
      expect(said()).toContain(`has an issue with this title, ${URL_7}`);
      expect(said()).toContain(`gap filed ${SLUG} <issue url>`);
      expect(twin.calls.filter((c) => c.args[1] === "create")).toEqual([]);
      output = [];
      const blind = agent({}, { list: { status: 1, stdout: "" } });
      expect(await approve(root, YES, blind.io)).toBe(2);
      expect(said()).toContain("gh could not list the issues");
      expect(blind.calls).toEqual([]);
      // Another title in the list is another issue: the try goes through.
      const clear = agent(
        {},
        { list: { status: 0, stdout: '[{"title":"Else","url":"x"}]' } },
      );
      expect(await approve(root, YES, clear.io), said()).toBe(0);
      expect(read(root).status).toBe("filed");
    });

    it("keeping a gap private drops a yes that ended in no issue", async () => {
      const root = await presented();
      const none = { status: null, stdout: "" };
      const t = agent();
      const run_ = t.io.run;
      const failing = {
        ...t.io,
        run: (cmd: string, args: string[]) =>
          args[1] === "create" ? none : run_(cmd, args),
      };
      expect(await approve(root, YES, failing)).toBe(2);
      expect(read(root).approval).toBeDefined();
      expect(await run(root, ["keep", SLUG])).toBe(0);
      expect(read(root).approval).toBeUndefined();
    });

    it("posts an answer on the person's yes and keeps it with the record", async () => {
      const root = await presented();
      await run(root, ["filed", SLUG, URL_7]);
      const ANSWER = "It also happens at 320 px.";
      write(root, "answer.md", ANSWER);
      const shown = textOf(ANSWER).slice(0, 12);
      const reply = (words: string, text: string, io = agent().io) =>
        run(
          root,
          [
            "file",
            SLUG,
            "--reply",
            "answer.md",
            "--approved",
            words,
            "--shown",
            text,
          ],
          io,
        );
      // Asked without a yes, the command names the text to show and the way.
      const asked = agent();
      expect(
        await run(root, ["file", SLUG, "--reply", "answer.md"], asked.io),
      ).toBe(2);
      expect(said()).toContain(`yes for this text (${shown})`);
      expect(said()).toContain(`--approved '<their words>' --shown ${shown}`);
      expect(asked.calls).toEqual([]);

      const t = agent();
      expect(await reply(YES, shown, t.io), said()).toBe(0);
      expect(t.questions).toEqual([]);
      expect(t.calls).toHaveLength(1);
      expect(t.calls[0]?.args.slice(0, 3)).toEqual(["issue", "comment", URL_7]);
      expect(t.calls[0]?.body).toBe(ANSWER);
      expect(read(root).replies).toEqual([
        {
          words: YES,
          at: "2030-01-02T03:04:05.000Z",
          text: textOf(ANSWER),
          posted: true,
        },
      ]);
      // One yes posts one text once.
      output = [];
      const twice = agent();
      expect(await reply(YES, shown, twice.io)).toBe(2);
      expect(said()).toContain("This text was posted already");
      expect(twice.calls).toEqual([]);
    });

    it.each<[string, string, Json, string]>([
      [
        "a text that changed after the yes",
        "It also happens at 320 px. And one more detail.",
        {},
        "is another text now",
      ],
      [
        "a text with a private word",
        "The Zebrafish page.",
        {},
        "private terms (1): Zebrafish",
      ],
      ["under CI", "", { env: { CI: "1" } }, "CI is set"],
      [
        "without gh",
        "",
        { run: () => ({ status: null, stdout: "" }) },
        "not on the PATH",
      ],
    ])("posts no answer for %s", async (_name, changed, over, message) => {
      const root = await presented();
      await run(root, ["filed", SLUG, URL_7]);
      const ANSWER = "It also happens at 320 px.";
      write(root, "answer.md", ANSWER);
      // The person saw ANSWER and said yes; what stands in the file counts.
      const seen = textOf(ANSWER).slice(0, 12);
      // A private word is refused whichever text the yes was for.
      const shown = changed.includes("Zebrafish")
        ? textOf(changed).slice(0, 12)
        : seen;
      if (changed) write(root, "answer.md", changed);
      output = [];
      const t = agent(over);
      expect(
        await run(
          root,
          [
            "file",
            SLUG,
            "--reply",
            "answer.md",
            "--approved",
            YES,
            "--shown",
            shown,
          ],
          t.io,
        ),
      ).toBe(2);
      expect(said()).toContain(message);
      expect(t.calls).toEqual([]);
      expect(read(root).replies).toBeUndefined();
    });

    it("an answer gh could not post stays marked so, and a second try posts it", async () => {
      const root = await presented();
      await run(root, ["filed", SLUG, URL_7]);
      const ANSWER = "It also happens at 320 px.";
      write(root, "answer.md", ANSWER);
      const args = [
        "file",
        SLUG,
        "--reply",
        "answer.md",
        "--approved",
        YES,
        "--shown",
        textOf(ANSWER),
      ];
      const t = agent();
      const run_ = t.io.run;
      const down = {
        ...t.io,
        run: (cmd: string, args: string[]) =>
          args[1] === "comment"
            ? { status: 1, stdout: "", stderr: "no network" }
            : run_(cmd, args),
      };
      expect(await run(root, args, down)).toBe(2);
      expect(said()).toContain("gh could not post it. no network");
      expect(read(root).replies).toMatchObject([
        { words: YES, text: textOf(ANSWER), posted: false },
      ]);
      const up = agent({
        run: (cmd: string, args: string[]) =>
          args[1] === "comment"
            ? { status: 0, stdout: `${URL_7}#issuecomment-1\n` }
            : run_(cmd, args),
      });
      expect(await run(root, args, up.io), said()).toBe(0);
      expect(read(root).replies).toMatchObject([
        { posted: true, url: `${URL_7}#issuecomment-1` },
      ]);
      expect(read(root).replies).toHaveLength(1);
    });
  });

  describe("where the person lets a review stand for the yes (--reviewed)", () => {
    const REVIEWED = "A fresh reader found nothing left: right, and private.";
    const VERIFIED =
      "Release 0.36.0: the story of Input shows no name or size.";
    const LIST: Answer = { status: 0, stdout: "[]" };
    const agent = (
      over: Record<string, unknown> = {},
      answers: { list?: Answer } = { list: LIST },
    ) =>
      terminal(
        "",
        { isTTY: false, env: { CLAUDECODE: "1" }, ...over },
        answers,
      );
    const allowed = (root: string, settings = '{ "filing": "reviewed" }') =>
      write(root, ".aurora/settings.json", settings);
    const claims = (root: string, over: Record<string, string> = {}) =>
      Object.entries({
        verified: VERIFIED,
        reviewed: REVIEWED,
        shown: String(read(root).presented.hash).slice(0, 12),
        ...over,
      }).flatMap(([option, words]) => (words ? [`--${option}`, words] : []));

    it("files the reviewed text and keeps both sentences, not a yes", async () => {
      const root = await presented();
      allowed(root);
      const t = agent();
      expect(
        await run(root, ["file", SLUG, ...claims(root)], t.io),
        said(),
      ).toBe(0);
      expect(t.calls.at(-1)?.args.slice(0, 2)).toEqual(["issue", "create"]);
      expect(t.calls.at(-1)?.body).toBe(gap.issueText(read(root)).body);
      expect(read(root)).toMatchObject({
        status: "filed",
        review: {
          words: REVIEWED,
          verified: VERIFIED,
          at: "2030-01-02T03:04:05.000Z",
          hash: read(root).presented.hash,
        },
      });
      expect(read(root).approval).toBeUndefined();
      expect(said()).not.toContain("On the person's yes");
      expect(said()).toContain(`"${REVIEWED}"`);
    });

    it.each<[string, string | null]>([
      ["without the setting", null],
      ["where the setting says ask", '{ "filing": "ask" }'],
      ["where the setting is about something else", "{}"],
    ])("files nothing %s", async (_name, settings) => {
      const root = await presented();
      if (settings) allowed(root, settings);
      const t = agent();
      expect(await run(root, ["file", SLUG, ...claims(root)], t.io)).toBe(2);
      expect(said()).toContain("This app files on the person's yes");
      expect(t.calls).toEqual([]);
      expect(read(root).status).toBe("presented");
    });

    it.each(['{ "filing": "always" }', '{ "filing": tru', "null"])(
      "a setting it cannot read files nothing: %s",
      async (settings) => {
        const root = await presented();
        allowed(root, settings);
        const t = agent();
        expect(await run(root, ["file", SLUG, ...claims(root)], t.io)).toBe(2);
        expect(said()).toContain("settings.json");
        expect(t.calls).toEqual([]);
      },
    );

    it.each<[string, Record<string, string>, string]>([
      ["no word on how it was seen", { verified: "" }, "--verified is missing"],
      ["no review", { reviewed: "" }, "--reviewed and --shown go together"],
      ["no text named", { shown: "" }, "--reviewed and --shown go together"],
      ["a yes beside it", { approved: "Yes." }, "give one of them"],
      [
        "a yes with a check for a review",
        { approved: "Yes.", reviewed: "" },
        "give one of them",
      ],
      ["another text", { shown: "0123456789ab" }, "The review was of the text"],
      [
        "a review that names another text",
        { reviewed: "Nothing left in 0123456789ab." },
        "The review's words name the text 0123456789ab",
      ],
    ])("refuses %s", async (_name, over, message) => {
      const root = await presented();
      allowed(root);
      const t = agent();
      expect(await run(root, ["file", SLUG, ...claims(root, over)], t.io)).toBe(
        2,
      );
      expect(said()).toContain(message);
      expect(t.calls.filter((c) => c.args[1] === "create")).toEqual([]);
    });

    it("keeps every other gate: an edit, the scrub, a build", async () => {
      const root = await presented();
      allowed(root);
      const args = ["file", SLUG, ...claims(root)];
      const build = agent({ env: { CI: "true" } });
      expect(await run(root, args, build.io)).toBe(2);
      expect(said()).toContain("CI is set");
      write(root, ".aurora/private-terms.txt", "settings\n");
      expect(await run(root, args, agent().io)).toBe(2);
      expect(said()).toContain("private terms (1): settings");
      write(root, ".aurora/private-terms.txt", "Zebrafish\n");
      edit(root, (r) => (r.public.useCase += " More."));
      expect(await run(root, args, agent().io)).toBe(2);
      expect(said()).toContain("changed after its page was built");
      expect(said()).toContain("have it read again as it is now");
    });

    it("a review of an earlier text goes with the next page, and with a gap kept private", async () => {
      const root = await presented();
      const kept = { words: REVIEWED, hash: "0".repeat(64) };
      edit(root, (r) => (r.review = kept));
      expect(await present(root), said()).toBe(0);
      expect(read(root).review).toBeUndefined();
      edit(root, (r) => (r.review = kept));
      expect(await run(root, ["keep", SLUG])).toBe(0);
      expect(read(root).review).toBeUndefined();
    });

    it("a second try after gh failed looks first", async () => {
      const root = await presented();
      allowed(root);
      const args = ["file", SLUG, ...claims(root)];
      const run_ = agent().io.run;
      const down = agent({
        run: (cmd: string, a: string[]) =>
          a[1] === "create"
            ? { status: 1, stdout: "", stderr: "no network" }
            : run_(cmd, a),
      });
      expect(await run(root, args, down.io)).toBe(2);
      expect(read(root).review.words).toBe(REVIEWED);
      const { title } = gap.issueText(read(root));
      const stdout = JSON.stringify([{ title, url: URL_7 }]);
      const again = agent({}, { list: { status: 0, stdout } });
      expect(await run(root, args, again.io)).toBe(2);
      expect(said()).toContain("An earlier try may have posted");
    });

    it("looks for a twin at the first try, and files nothing when gh cannot say", async () => {
      const root = await presented();
      allowed(root);
      const { title } = gap.issueText(read(root));
      const args = ["file", SLUG, ...claims(root)];
      const twin = agent(
        {},
        {
          list: { status: 0, stdout: JSON.stringify([{ title, url: URL_7 }]) },
        },
      );
      expect(await run(root, args, twin.io)).toBe(2);
      expect(said()).toContain(`has an issue with this title, ${URL_7}`);
      expect(said()).not.toContain("An earlier try");
      const mute = agent({}, { list: { status: 1, stdout: "" } });
      expect(await run(root, args, mute.io)).toBe(2);
      expect(said()).toContain("gh could not list the issues");
      expect(read(root).status).toBe("presented");
    });

    it("posts a reviewed answer, and marks it as reviewed", async () => {
      const root = await presented();
      await run(root, ["filed", SLUG, URL_7]);
      allowed(root);
      const ANSWER = "It also happens at 320 px.";
      write(root, "answer.md", ANSWER);
      const shown = createHash("sha256").update(ANSWER).digest("hex");
      const args = claims(root, { verified: "", shown });
      const t = agent();
      expect(
        await run(root, ["file", SLUG, "--reply", "answer.md", ...args], t.io),
        said(),
      ).toBe(0);
      expect(read(root).replies).toMatchObject([
        { by: "review", words: REVIEWED, text: shown, posted: true },
      ]);
      // gh failed, and the person sends it: the reader's words are not theirs
      edit(root, (r) => (r.replies[0].posted = false));
      const own = terminal("7");
      const again = ["file", SLUG, "--reply", "answer.md"];
      expect(await run(root, again, own.io), said()).toBe(0);
      expect(read(root).replies).toEqual([
        expect.objectContaining({ by: "person", posted: true }),
      ]);
      expect(read(root).replies[0]).not.toHaveProperty("words");
    });

    it("an answer needs the setting, takes no --verified and is never posted twice", async () => {
      const root = await presented();
      await run(root, ["filed", SLUG, URL_7]);
      const ANSWER = "It also happens at 320 px.";
      write(root, "answer.md", ANSWER);
      const text = createHash("sha256").update(ANSWER).digest("hex");
      const reply = (over: Record<string, string>, io = agent().io) =>
        run(
          root,
          [
            "file",
            SLUG,
            "--reply",
            "answer.md",
            ...claims(root, { shown: text, ...over }),
          ],
          io,
        );
      expect(await reply({ verified: "" })).toBe(2);
      expect(said()).toContain("This app files on the person's yes");
      allowed(root);
      expect(await reply({})).toBe(2);
      expect(said()).toContain("an answer takes --reviewed");
      edit(root, (r) => (r.replies = [{ text, posted: false }]));
      const shows = (stdout: string, status = 0) => {
        const t = agent();
        const run_ = t.io.run;
        t.io.run = (cmd: string, a: string[]) =>
          a.includes("comments") ? { status, stdout } : run_(cmd, a);
        return t;
      };
      const there = shows(
        JSON.stringify({ comments: [{ body: `${ANSWER}\n`, url: URL_7 }] }),
      );
      expect(await reply({ verified: "" }, there.io)).toBe(2);
      expect(said()).toContain("An earlier try has posted this text");
      const mute = shows("", 1);
      expect(await reply({ verified: "" }, mute.io)).toBe(2);
      expect(said()).toContain("may have posted this text");
      expect([...there.calls, ...mute.calls]).toEqual([]);
      const free = shows(JSON.stringify({ comments: [] }));
      expect(await reply({ verified: "" }, free.io), said()).toBe(0);
      expect(free.calls).toHaveLength(1);
    });

    it("the status names who a presented gap waits for", async () => {
      const root = await presented();
      await run(root, ["status"]);
      expect(said()).toContain("waits for the person's answer");
      allowed(root);
      output = [];
      await run(root, ["status"]);
      expect(said()).toContain("waits for a second reader");
      output = [];
      expect(await present(root)).toBe(0);
      expect(said()).toContain("A second reader reads this text next");
      expect(said()).not.toContain("on their yes");
    });
  });

  it("prints repository, title, labels, the complete text and the hash before it asks", async () => {
    const root = await presented();
    // An agent built the page again, and hid a line from a terminal.
    edit(root, (r) => (r.public.useCase += "\n\nUnseen.\u001b[8m Hidden."));
    expect(await present(root)).toBe(0);
    output = [];
    let before = "";
    const t = terminal(SLUG);
    const ask = async (q: string) => {
      before = said();
      t.questions.push(q);
      return "no";
    };
    expect(await run(root, ["file", SLUG], { ...t.io, ask })).toBe(2);
    const issue = gap.issueText(read(root));
    expect(before).toContain(`Repository: ${REPO} (public)`);
    expect(before).toContain(`Title: ${issue.title}`);
    expect(before).toContain("Labels: kind:request, state:needs-triage");
    expect(before).toContain(issue.body.trimEnd().replace("\u001b", "\\u{1b}"));
    expect(before).toContain(
      `Hash: ${read(root).presented.hash.slice(0, 12)} `,
    );
    expect(before).not.toContain("\u001b");
    expect(t.questions[0]).toContain("Type the slug");
  });

  it("files without the labels the repository lacks, and says so", async () => {
    const root = await presented();
    const t = terminal(
      SLUG,
      {},
      {
        labels: { status: 0, stdout: '[{"name":"kind:request"}]' },
      },
    );
    expect(await run(root, ["file", SLUG], t.io)).toBe(0);
    expect(said()).toContain(
      `Label left off, ${REPO} does not have it: state:needs-triage`,
    );
    const args = t.calls[0]?.args ?? [];
    expect(args.slice(args.indexOf("--label"))).toEqual([
      "--label",
      "kind:request",
    ]);
  });

  it.each<[string, Answer]>([
    ["fails", { status: 1, stdout: "" }],
    ["is not JSON", { status: 0, stdout: "?" }],
  ])("tries every label when the list %s", async (_name, labels) => {
    const root = await presented();
    const t = terminal(SLUG, {}, { labels });
    expect(await run(root, ["file", SLUG], t.io)).toBe(0);
    expect(t.calls[0]?.args.filter((a) => a === "--label")).toHaveLength(2);
    expect(said()).not.toContain("Label left off");
  });

  it("--reply asks for the issue number and runs the same gates", async () => {
    const root = await presented();
    write(root, "answer.md", "It also happens at 320 px.");
    const args = ["file", SLUG, "--reply", "answer.md"];
    expect(await run(root, args, terminal("7").io)).toBe(2);
    await run(root, ["filed", SLUG, URL_7]);
    expect(await run(root, args, terminal("7", { isTTY: false }).io)).toBe(2);
    expect(await run(root, args, terminal(SLUG).io)).toBe(2);
    const agent = terminal("7", { env: { CLAUDECODE: "1" } });
    expect(await run(root, args, agent.io)).toBe(2);
    expect(agent.calls).toEqual([]);
    const t = terminal("7");
    expect(await run(root, args, t.io)).toBe(0);
    expect(t.questions[0]).toContain("issue number");
    expect(said()).toContain("────\nIt also happens at 320 px.\n────");
    expect(t.calls).toHaveLength(1);
    expect(t.calls[0]?.args.slice(0, 3)).toEqual(["issue", "comment", URL_7]);
    expect(t.calls[0]?.body).toBe("It also happens at 320 px.");
    expect(read(root).replies).toEqual([
      expect.objectContaining({ by: "person", posted: true }),
    ]);
    write(root, "answer.md", "The Zebrafish page.");
    const again = terminal("7");
    expect(await run(root, args, again.io)).toBe(2);
    expect(again.calls).toEqual([]);
  });

  it("records an issue filed by hand, of the target repository only", async () => {
    const root = await presented();
    const other = "https://github.com/example-owner/other/issues/7";
    expect(await run(root, ["filed", SLUG, other])).toBe(2);
    expect(read(root).status).toBe("presented");
    expect(await run(root, ["filed", SLUG, URL_7])).toBe(0);
    expect(read(root).issue).toMatchObject({ number: 7, url: URL_7 });
    expect(said()).toContain(`#7 Open in place (open)\n${URL_7}`);
    expect(await run(root, ["keep", SLUG])).toBe(2);
  });

  it("takes no words out of a file for the person's yes", async () => {
    const root = await presented();
    const shown = read(root).presented.hash;
    const yes = (
      words: string,
      t = terminal("", { env: { CLAUDECODE: "1" } }),
    ) =>
      run(
        root,
        ["file", SLUG, "--approved", words, "--shown", shown],
        t.io,
      ).then((code) => ({ code, calls: t.calls }));
    write(
      root,
      "docs/TODO.md",
      "- [ ] File the gap (**approved** in the\n  Monday meeting).\n- yes, file it\n",
    );
    expect(await yes("Approved in the Monday meeting")).toEqual({
      code: 2,
      calls: [],
    });
    expect(said()).toContain("These words stand in docs/TODO.md");
    expect(read(root).status).toBe("presented");
    // a letter written as two characters, and a link to a file elsewhere
    const german = "Ja, bitte für alle Apps melden";
    write(root, "docs/notes.txt", german.normalize("NFD"));
    expect((await yes(german)).code).toBe(2);
    write(root, "node_modules/x/plan.md", "Please do file this one");
    symlinkSync(join(root, "node_modules/x/plan.md"), join(root, "plan.md"));
    expect((await yes("Please do file this one")).code).toBe(2);
    expect(said()).toContain("These words stand in plan.md");
    // a short yes stands in many files by chance
    expect((await yes("Yes, file it")).code).toBe(0);
  });

  it("takes a real yes beside records, checkouts and folders it cannot read", async () => {
    const root = await presented();
    const shown = read(root).presented.hash;
    const words = "Yes, please file it as shown";
    // an earlier yes in a package's records, and a checkout inside this one
    write(
      root,
      "packages/a/.aurora/gaps/b/gap.json",
      JSON.stringify({ words }),
    );
    write(root, ".claude/worktrees/c/.git", "gitdir: elsewhere");
    write(root, ".claude/worktrees/c/notes.md", words);
    write(root, "data/keep.md", "nothing");
    chmodSync(join(root, "data"), 0o000);
    try {
      const t = terminal("", { env: { CLAUDECODE: "1" } });
      const args = ["file", SLUG, "--approved", words, "--shown", shown];
      expect(await run(root, args, t.io)).toBe(0);
    } finally {
      chmodSync(join(root, "data"), 0o755);
    }
  });

  describe("join, for an issue somebody else filed", () => {
    const view = (state: string): Answer => ({
      status: 0,
      stdout: JSON.stringify({ number: 7, title: "One", url: URL_7, state }),
    });

    it("takes an empty draft, posts nothing, and answers there on a yes", async () => {
      const root = app();
      await run(root, ["new", SLUG, "--kind", "change"]);
      expect(await run(root, ["filed", SLUG, URL_7])).toBe(2);
      const quiet = terminal("");
      expect(await run(root, ["join", SLUG, URL_7], quiet.io)).toBe(0);
      expect(quiet.calls).toEqual([]);
      expect(read(root)).toMatchObject({
        status: "filed",
        issue: { number: 7, url: URL_7, joined: true },
      });
      await run(root, ["status"]);
      expect(said()).toContain("nothing of this app is said there yet");
      for (const again of [
        ["present", SLUG],
        ["file", SLUG],
        ["keep", SLUG],
      ])
        expect(await run(root, again, terminal(SLUG).io)).toBe(2);

      write(root, "answer.md", "It also happens at 320 px.");
      const args = ["file", SLUG, "--reply", "answer.md"];
      const t = terminal("7");
      expect(await run(root, args, t.io)).toBe(0);
      expect(t.calls[0]?.args.slice(0, 3)).toEqual(["issue", "comment", URL_7]);
      // once something was said there, the record stays with that issue
      expect(await run(root, ["join", SLUG, URL_7])).toBe(2);
    });

    it("never answers there on a review alone", async () => {
      const root = await presented();
      write(root, ".aurora/settings.json", '{ "filing": "reviewed" }');
      expect(await run(root, ["join", SLUG, "7"])).toBe(0);
      const text = "It also happens at 320 px.";
      write(root, "answer.md", text);
      const hash = createHash("sha256").update(text).digest("hex");
      const t = terminal("7", { env: { CLAUDECODE: "1" } });
      const by = (word: string) =>
        run(
          root,
          [
            ...["file", SLUG, "--reply", "answer.md", word],
            ...["A second reader found it right and private.", "--shown", hash],
          ],
          t.io,
        );
      expect(await by("--reviewed")).toBe(2);
      expect(said()).toContain("does not stand in for the person's yes");
      expect(t.calls).toEqual([]);
      expect(await by("--approved")).toBe(0);
      expect(t.calls).toHaveLength(1);
    });

    it("refuses a closed issue, and to join without a look at it", async () => {
      const root = app();
      await run(root, ["new", SLUG, "--kind", "change"]);
      const closed = terminal("", {}, { view: view("CLOSED") });
      expect(await run(root, ["join", SLUG, URL_7], closed.io)).toBe(2);
      const none = terminal("", { run: () => ({ status: null, stdout: "" }) });
      expect(await run(root, ["join", SLUG, URL_7], none.io)).toBe(2);
      expect(read(root).status).toBe("draft");
    });
  });

  it("records an issue by its number", async () => {
    const root = await presented();
    expect(await run(root, ["filed", SLUG, "7"])).toBe(0);
    expect(read(root).issue).toMatchObject({ number: 7, url: URL_7 });
  });

  it.each<[string, Answer]>([
    ["that does not exist", { status: 1, stdout: "", stderr: "not found" }],
    [
      "that is a pull request",
      {
        status: 0,
        stdout: JSON.stringify({ url: `https://github.com/${REPO}/pull/9` }),
      },
    ],
  ])("refuses to record a number %s", async (_name, view) => {
    const root = await presented();
    const { io } = terminal("", {}, { view });
    expect(await run(root, ["filed", SLUG, "9"], io)).toBe(2);
    expect(said()).toContain(`gh shows no issue 9 in ${REPO}`);
    expect(read(root).status).toBe("presented");
  });

  it("records an issue unseen when there is no gh, and says so", async () => {
    const root = await presented();
    const { io } = terminal("", { run: () => ({ status: null, stdout: "" }) });
    expect(await run(root, ["filed", SLUG, URL_7], io)).toBe(0);
    expect(said()).toContain(`${URL_7} was not looked up`);
  });

  it("status shows the state of a filed issue and survives gh failing", async () => {
    const root = await presented();
    await run(root, ["filed", SLUG, URL_7]);
    const closed = {
      status: 0,
      stdout: '{"state":"CLOSED","closedAt":"2030-02-01","labels":[]}',
    };
    output = [];
    expect(
      await run(root, ["status"], terminal("", { run: () => closed }).io),
    ).toBe(0);
    expect(said()).toContain(`${SLUG}  request  filed  ${URL_7}  closed`);
    expect(said()).toContain("aurora-skills notes");
    output = [];
    const seen = (issue: Json) => ({
      status: 0,
      stdout: JSON.stringify({ closedAt: null, labels: [], ...issue }),
    });
    const declined = seen({ state: "CLOSED", stateReason: "NOT_PLANNED" });
    await run(root, ["status"], terminal("", { run: () => declined }).io);
    expect(said()).toContain("closed without a change");
    output = [];
    const done = seen({ state: "CLOSED", stateReason: "COMPLETED" });
    await run(root, ["status"], terminal("", { run: () => done }).io);
    expect(said()).toContain("closed as done");
    expect(said()).toContain(`the folder .aurora/gaps/${SLUG}`);
    expect(said()).toContain("aurora-skills notes");
    output = [];
    const asked = seen({
      state: "OPEN",
      labels: [{ name: "state:needs-info" }],
    });
    await run(root, ["status"], terminal("", { run: () => asked }).io);
    expect(said()).toContain(`gap file ${SLUG} --reply reply.md`);
    output = [];
    const down = { status: 1, stdout: "" };
    expect(
      await run(
        root,
        ["status", "--json"],
        terminal("", { run: () => down }).io,
      ),
    ).toBe(0);
    expect(JSON.parse(said())).toEqual([
      { slug: SLUG, kind: "request", status: "filed", url: URL_7 },
    ]);
  });

  it("status names the page and the text a presented record waits with", async () => {
    const root = await presented();
    output = [];
    expect(await run(root, ["status"])).toBe(0);
    expect(said()).toContain(`${SLUG}  request  presented`);
    expect(said()).toContain(
      `.aurora/gaps/${SLUG}/presentation/index.html shows the text ${String(read(root).presented.hash).slice(0, 12)}`,
    );
    output = [];
    await run(root, ["status", "--json"]);
    expect(JSON.parse(said())[0].page).toBe(
      `.aurora/gaps/${SLUG}/presentation/index.html`,
    );
    // A page built somewhere else is the one that shows the text now: the
    // first folder still holds the earlier text and is not named.
    edit(root, (r) => (r.public.useCase += " One more sentence."));
    expect(await present(root, "--out", "desk/page")).toBe(0);
    output = [];
    await run(root, ["status"]);
    const now = String(read(root).presented.hash).slice(0, 12);
    expect(said()).toContain(`desk/page/index.html shows the text ${now}`);
    expect(said()).not.toContain("presentation/index.html");
    // The page is not kept in git: on another clone it has to be built again.
    rmSync(join(root, "desk"), { recursive: true });
    output = [];
    await run(root, ["status"]);
    expect(said()).toContain(`build it again with gap present ${SLUG}`);
    expect(said()).not.toContain("index.html");
  });

  it("status says when a gap not yet filed was found on another version", async () => {
    const root = await presented();
    const install = (version: string) =>
      write(
        root,
        "node_modules/@aurora/svelte/package.json",
        JSON.stringify({
          version,
          repository: { url: `git+https://github.com/${REPO}.git` },
        }),
      );
    // A package read from a workspace has a placeholder for a version.
    install("0.0.0");
    expect(await run(root, ["status"])).toBe(0);
    expect(said()).not.toContain("found on");
    output = [];
    install("1.3.0");
    expect(await run(root, ["status"])).toBe(0);
    expect(said()).toContain(
      `found on 1.2.3, and the app has 1.3.0 now: see that it still holds there`,
    );
    // The page the person reads names the old version until it is built again.
    expect(said()).toContain(`then gap present ${SLUG}, since its page names`);
    output = [];
    await run(root, ["status", "--json"]);
    expect(JSON.parse(said())[0]).toMatchObject({
      foundAt: "1.2.3",
      installed: "1.3.0",
    });
    // Once the record names the version the app has, the line is gone.
    edit(root, (r) => (r.aurora.version = "1.3.0"));
    output = [];
    await run(root, ["status"]);
    expect(said()).not.toContain("found on");
    // A gap that stays private is nobody's to check again.
    edit(root, (r) => (r.aurora.version = "1.2.3"));
    expect(await run(root, ["keep", SLUG])).toBe(0);
    output = [];
    await run(root, ["status"]);
    expect(said()).not.toContain("found on");
  });

  it("keep marks a record private", async () => {
    const root = await presented();
    expect(await run(root, ["keep", SLUG])).toBe(0);
    expect(read(root).status).toBe("kept-private");
  });
});

describe("through the bin", () => {
  it("aurora-skills gap --help prints the usage", async () => {
    expect(await installer.main(["gap", "--help"], app())).toBe(0);
    expect(said()).toContain("Usage: aurora-skills gap <command>");
  });
});
