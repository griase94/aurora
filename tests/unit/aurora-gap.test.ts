// @vitest-environment node
/**
 * `aurora-skills gap`: the draft of a public issue matches the issue forms,
 * the scrub finds what would give an app away, the page carries exactly the
 * text that would be filed, and nothing is filed without a person at a
 * terminal who was shown that text.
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
/** A terminal that answers `typed`; `git` and `gh` never leave the test. */
function terminal(typed = "", over: Record<string, unknown> = {}) {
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

  it("collects empty optional sections as missing", async () => {
    const root = app();
    await draft(root, "change");
    edit(root, (r) => (r.public.api.code = ""));
    expect(await run(root, ["check", SLUG])).toBe(0);
    expect(read(root).missing).toEqual(
      expect.arrayContaining(["States", "API sketch"]),
    );
    expect(read(root).missing).not.toContain("Size and upgrade notes");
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
    await run(root, ["terms", "--seed", "--write"]);
    await run(root, ["terms", "--seed", "--write"]);
    const lines = readFileSync(
      join(root, ".aurora/private-terms.txt"),
      "utf8",
    ).split("\n");
    for (const t of ["acme-ledger", "Acme Ledger", "clients", "invoices"])
      expect(lines.filter((l) => l === t)).toHaveLength(1);
    expect(lines).not.toContain("faq");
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
      "1. Where does the chevron sit? a) at the end (recommended: calm) b) before the title",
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
    `<p>${"x".repeat(20 * 1024)}</p>`,
  ])("demo: refuses %.40j", (demo) => {
    const of = (d: string) => scrubbed("x", d).find((r) => r.id === "demo");
    expect(of(demo)).toMatchObject({ ok: false });
    expect(of("<style>p{color:#333}</style><p>Made up</p>")).toMatchObject({
      ok: true,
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
    expect(existsSync(join(dir, "demo.html"))).toBe(true);
    expect(readFileSync(join(dir, "index.html"), "utf8")).toContain(
      "<title>Open &#60;in&#62; place</title>",
    );
    expect(read(root)).toMatchObject({
      status: "presented",
      presented: { hash: data.issue.hash, hosted: false },
    });
    expect(said()).toContain("Nothing has been posted.");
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
      r.public.api.code = 'import { Card } from "@aurora/svelte";';
    });
    expect(await present(root, "--hosted"), said()).toBe(0);
    const dir = join(folder(root), "presentation-hosted");
    expect(readdirSync(dir).sort()).toEqual(["gap-data.js", "index.html"]);
    const text = readFileSync(join(dir, "gap-data.js"), "utf8");
    expect(text).not.toMatch(/"private"|Zebrafish|Quokka|phone\.png/);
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
    [
      "field the draft shortens",
      (r) => (r.public.decisions[0].options[1].why = "Zebrafish has it"),
    ],
  ])("--hosted refuses a private term in the %s", async (_name, change) => {
    const root = app();
    await draft(root);
    await run(root, ["read", SLUG, SENTENCE]);
    edit(root, change);
    expect(await run(root, ["present", SLUG, "--hosted"])).toBe(1);
    expect(said()).toContain("on the hosted page: terms");
    expect(existsSync(join(folder(root), "presentation-hosted"))).toBe(false);
  });

  it("voids an earlier yes, and an edit changes the hash", async () => {
    const root = app();
    await draft(root);
    await present(root);
    const { hash } = read(root).presented;
    edit(root, (r) => {
      r.approval = { by: "someone" };
      r.public.useCase += " Every week.";
    });
    expect(await present(root)).toBe(0);
    expect(read(root).approval).toBeUndefined();
    expect(read(root).presented.hash).not.toBe(hash);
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
    [
      "in an agent's shell",
      { env: { CLAUDECODE: "1" } },
      () => {},
      "this shell belongs to an agent session",
    ],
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
      "changed after it was shown",
    ],
    [
      "after a move to another repository",
      {},
      (root) => edit(root, (r) => (r.target.repo = "example-owner/other")),
      "changed after it was shown",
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
    expect(said()).toContain(`should now name ${URL_7}.`);
    expect(await run(root, ["present", SLUG])).toBe(2);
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
    expect(t.calls).toHaveLength(1);
    expect(t.calls[0]?.args.slice(0, 3)).toEqual(["issue", "comment", URL_7]);
    expect(t.calls[0]?.body).toBe("It also happens at 320 px.");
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
    expect(await run(root, ["keep", SLUG])).toBe(2);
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
