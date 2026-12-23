// The triage script reads issues by the standard, refuses a judgement that
// does not hold, and writes to GitHub only when told to. Every GitHub call
// goes through a fake runner; the issues are made up.
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MARKER,
  buildIssues,
  entryOf,
  findTriageComment,
  isSafeDemo,
  judgedAs,
  main,
  parseDecisions,
  parseOldDecisions,
  plan,
  queueData,
  queueScript,
  readStandard,
  startOrder,
  triageComment,
  validate,
} from "./triage.mjs";

const standard = readStandard();
const NOW = new Date("2000-01-11T00:00:00Z");
const REPOSITORY = "example-owner/aurora";

const form = (sections: Record<string, string>) =>
  Object.entries(sections)
    .map(([heading, text]) => `### ${heading}\n\n${text}`)
    .join("\n\n");

const complete: Record<string, string> = Object.fromEntries(
  standard.kinds.request!.ready.map((s) => [s, `About ${s}.`]),
);
complete["Layer"] = "Core (any app)";
complete["Decisions for the maintainer"] =
  "1. Where does the chevron sit? a) before the title (recommended: reads first) b) after the title\n2. Does it animate? a) yes b) no";

function raw(
  number: number,
  title: string,
  labels: string[],
  body = "",
  more: object = {},
) {
  return {
    number,
    title,
    body,
    url: `https://github.com/${REPOSITORY}/issues/${number}`,
    createdAt: "2000-01-01T00:00:00Z",
    labels: labels.map((name) => ({ name })),
    author: { login: "someone" },
    ...more,
  };
}

const RAW = [
  raw(
    1,
    "Disclosure: a header that opens a panel",
    ["kind:request", "state:needs-triage"],
    form(complete),
  ),
  raw(
    2,
    "NumberField: steps",
    ["enhancement", "size:l", "priority:p2", "area:forms", "decision"],
    "An intro line.\n\n## Problem\n\nTyping is slow.\n\n## States\n\n_No response_",
  ),
  raw(
    3,
    "Disclosure: open from a link",
    ["aurora-gap"],
    form({
      ...complete,
      States: "_No response_",
      Responsive: "   ",
      Demo: "```html\n<p>x</p><script>1</script>\n```",
    }),
  ),
  raw(
    4,
    "Sticky table header overlaps toolbar",
    [],
    form({ Demo: "```html\n<p>made up </p>\n```" }),
  ),
  raw(5, "Table header overlaps the sticky toolbar", []),
];

const issues = buildIssues(RAW, standard, NOW);
const issue = (n: number) => issues.find((i) => i.number === n)!;

const judged = standard.kinds.request!.judgement.map(() => true);
const ready = entryOf({
  verdict: "ready",
  size: "m",
  benefit: "Long pages get shorter.",
  judgement: judged,
});

describe("reading an issue", () => {
  it("takes kind, state, size and priority from labels, old ones included", () => {
    expect(issue(1)).toMatchObject({
      kind: "request",
      state: "needs-triage",
      size: "",
      ageDays: 10,
      component: "Disclosure",
    });
    expect(issue(2)).toMatchObject({
      kind: "change",
      state: "needs-triage",
      size: "l",
      priority: "p2",
      areas: ["forms"],
      decision: true,
    });
    expect(issue(3).kind).toBe("request");
    expect(issue(4)).toMatchObject({ kind: "unknown", ready: [] });
  });

  it("splits sections, renames old headings and drops empty answers", () => {
    expect(issue(2).sections).toEqual({
      "(intro)": "An intro line.",
      "Use case": "Typing is slow.",
    });
    expect(
      issue(3)
        .ready.filter((r) => !r.ok)
        .map((r) => r.section),
    ).toEqual(["States", "Responsive"]);
  });

  it("reads decisions, their options and the recommended one", () => {
    expect(issue(1).decisions[0]).toEqual({
      question: "Where does the chevron sit?",
      options: [
        {
          key: "a",
          text: "before the title (recommended: reads first)",
          recommended: true,
        },
        { key: "b", text: "after the title", recommended: false },
      ],
    });
    expect(parseDecisions("Which colour?")).toEqual([
      { question: "Which colour?", options: [] },
    ]);
  });

  it("calls a demo with a script or a request unsafe", () => {
    expect(issue(3).demoSafe).toBe(false);
    expect(issue(4).demoSafe).toBe(true);
    for (const demo of [
      '<a onclick="x">',
      "<svg/onload=x>",
      "<style>@import 'x';</style>",
      "<img src=x>",
      "x".repeat(21 * 1024),
      '<video poster="https:/host/x"></video>',
      '<video poster="HTTP:host/x"></video>',
      "<p style=\"background: image-set('https:/host/x' 1x)\">",
    ])
      expect(isSafeDemo(demo), demo.slice(0, 20)).toBe(false);
  });

  it("gives a heading without text the text of the deeper headings below it", () => {
    const body = [
      "## Anatomy\n\n### Parts\n\nA root and a panel.\n\n### States\n\nOpen.",
      "## Request\n\n### Use case\n\nLong pages.\n\n### Extra\n\nMore.",
      "## Responsive\n\n## Reach",
    ].join("\n\n");
    const [built] = buildIssues(
      [raw(7, "Nested", ["kind:request"], body)],
      standard,
      NOW,
    );
    expect(built?.sections).toEqual({
      Anatomy: "### Parts\n\nA root and a panel.\n\n### States\n\nOpen.",
      States: "Open.",
      Request: "### Extra\n\nMore.",
      "Use case": "Long pages.",
    });
    expect(built?.ready.filter((r) => r.ok).map((r) => r.section)).toEqual([
      "Use case",
      "Anatomy",
      "States",
    ]);
  });

  it("finds similar issues by component and by title words", () => {
    expect(issue(1).similar).toEqual([3]);
    expect(issue(4).similar).toEqual([5]);
    expect(issue(2).similar).toEqual([]);
  });

  it("ignores an outsider's triage marker", () => {
    const body = `${MARKER}\nx`;
    expect(
      findTriageComment([{ id: 1, body, author_association: "NONE" }]),
    ).toBeNull();
    expect(
      findTriageComment([{ id: 2, body, author_association: "OWNER" }]),
    ).toEqual({ id: 2, body, at: "" });
  });
});

describe("validate", () => {
  const some = [issue(1), issue(3)];
  const check = (first: object, tranches: object[] = []) =>
    validate(
      some,
      { tranches: tranches as never, issues: { 1: first, 3: entryOf() } },
      standard,
    );

  it("accepts an unjudged queue and a complete ready entry", () => {
    expect(check(entryOf())).toEqual([]);
    expect(check(ready)).toEqual([]);
  });

  it("names every problem", () => {
    expect(validate(some, { tranches: [], issues: {} }, standard)).toEqual([
      "#1: no entry in triage.json",
      "#3: no entry in triage.json",
    ]);
    const lines = (entry: object) => check(entry).join("\n");
    expect(lines({ verdict: "maybe" })).toContain('unknown verdict "maybe"');
    expect(lines({ scope: "app" })).toContain('unknown scope "app"');
    expect(lines({ size: "xl" })).toContain('unknown size "xl"');
    expect(lines({ benefit: "x".repeat(141) })).toContain("140 characters");
    expect(lines({ verdict: "ready" })).toMatch(
      /without a size[\s\S]*without a benefit[\s\S]*judgement needs 7/,
    );
    expect(
      lines({ ...ready, judgement: [...judged.slice(1), "yes"] }),
    ).toContain("judgement needs");
    expect(lines({ verdict: "needs-info" })).toContain("nothing in missing");
    for (const duplicateOf of [null, 1, 99])
      expect(lines({ verdict: "duplicate", duplicateOf })).toContain(
        "another open issue",
      );
    expect(lines({ tranche: "t1" })).toContain('tranche "t1" is not defined');
    expect(
      check(entryOf(), [{ id: "t2", title: "T", why: "x".repeat(161) }]),
    ).toEqual([
      "tranche t2: why is longer than 160 characters",
      "tranche t2: no issue uses it",
    ]);
  });

  it("refuses a duplicate of a duplicate, and out of scope without a reason", () => {
    const pair = (first: object, third: object) =>
      validate(
        some,
        { tranches: [], issues: { 1: first, 3: third } },
        standard,
      );
    const folds = (duplicateOf: number) => ({
      verdict: "duplicate",
      duplicateOf,
    });
    expect(pair(folds(3), folds(1))).toEqual([
      "#1: duplicateOf #3 is itself judged a duplicate",
      "#3: duplicateOf #1 is itself judged a duplicate",
    ]);
    expect(pair(ready, folds(1))).toEqual([]);
    expect(check({ verdict: "out-of-scope" })).toEqual([
      "#1: out-of-scope needs a note saying why",
    ]);
    expect(check({ verdict: "out-of-scope", note: "One app's." })).toEqual([]);
  });

  it("holds the decided options against the issue, and comments on them", () => {
    expect(check({ decided: { 1: "b", 2: "a" } })).toEqual([]);
    expect(check({ decided: { 1: "c", 3: "a" } as never })).toEqual([
      "#1: decided names no such option: 1 → c",
      "#1: decided names no such option: 3 → a",
    ]);
    expect(check({ decided: ["a"] })).toHaveLength(1);
    expect(
      triageComment(
        issue(1),
        { ...ready, decided: { 1: "b", 2: "a" } },
        standard,
      ),
    ).toContain("Decided: 1 → b, 2 → a");
  });

  it("lets a missing section pass only when waived with a reason", () => {
    const run = (waive: object[]) =>
      validate(
        [issue(3)],
        { tranches: [], issues: { 3: { ...ready, waive: waive as never } } },
        standard,
      );
    expect(run([{ section: "States", reason: "" }])).toHaveLength(2);
    expect(
      run([
        { section: "States", reason: "none" },
        { section: "Responsive", reason: "inline" },
      ]),
    ).toEqual([]);
  });
});

describe("verdicts, kinds and order", () => {
  const one = (n: number, entry: object, from = issues) =>
    validate(
      [from.find((i) => i.number === n)!],
      { tranches: [], issues: { [n]: entry } },
      standard,
    ).join("\n");
  const writes = (n: number, entry: object) =>
    plan(issue(n), entry, standard, [], REPOSITORY);
  const data = (entries: Record<number, object>, list = issues) =>
    queueData(
      list,
      {
        tranches: [{ id: "t", title: "T", why: "" }],
        issues: entries,
      },
      standard,
      { lang: "en", repo: REPOSITORY, now: NOW },
    );

  it("closes a shipped issue as completed, and wants to know where", () => {
    expect(one(1, { verdict: "shipped" })).toContain("note saying where");
    const entry = { verdict: "shipped", note: "In release 1.0." };
    expect(one(1, entry)).toBe("");
    expect(writes(1, entry).map((w) => w.args[1])).toEqual([
      "comment",
      "edit",
      "close",
    ]);
    expect(writes(1, entry)[0]?.args.at(-1)).toContain("already shipped");
    expect(writes(1, entry)[1]?.args).toContain("state:needs-triage");
    expect(writes(1, entry)[1]?.args).not.toContain("--add-label");
    expect(writes(1, entry)[2]?.args.at(-1)).toBe("completed");
  });

  it("labels a deferred issue deferred, and nothing else", () => {
    expect(writes(1, { verdict: "defer" })[1]?.args.slice(5)).toEqual([
      "--add-label",
      "state:deferred",
      "--remove-label",
      "state:needs-triage",
    ]);
  });

  it("judges an issue as the kind the entry names", () => {
    expect(one(4, { verdict: "ready" })).toContain("ready needs a kind");
    expect(one(4, { kind: "wish" })).toContain('unknown kind "wish"');
    expect(one(4, { verdict: "ready", kind: "defect" })).toContain(
      '"Aurora version" is missing',
    );
    const entry = { verdict: "needs-info", missing: ["?"], kind: "defect" };
    expect(triageComment(issue(1), entry, standard)).toContain(
      "**Triage** · defect",
    );
    expect(writes(1, entry)[1]?.args).toContain("state:needs-info,kind:defect");
    expect(writes(1, entry)[1]?.args).toContain(
      "kind:request,state:needs-triage",
    );
    expect(judgedAs(issue(1), entry, standard).ready).toHaveLength(
      standard.kinds.defect!.ready.length,
    );
    const page = data({ 1: entry });
    expect(page.issues[0]).toMatchObject({ kind: "defect" });
    expect(page.issues[0]?.ready.judgement).toHaveLength(
      standard.kinds.defect!.judgement.length,
    );
  });

  it("wants the reason for an open judgement line", () => {
    const open = { ...ready, judgement: [false, ...judged.slice(1)] };
    expect(one(1, open)).toContain("needs the reason in note");
    expect(one(1, { ...open, note: "Accepted." })).toBe("");
  });

  it("marks a waived section with its reason", () => {
    const page = data({
      3: { waive: [{ section: "States", reason: "none apply" }] },
    });
    const sections = page.issues.find((i) => i.number === 3)!.ready.sections;
    expect(sections.filter((x) => "waived" in x)).toEqual([
      { section: "States", ok: false, waived: "none apply" },
    ]);
  });

  it("lists what to start first: dependencies, priority, number", () => {
    const list = [
      { number: 9, priority: "p1", after: [2] },
      { number: 4, priority: "", after: [] },
      { number: 3, priority: "p2", after: [] },
      { number: 2, priority: "", after: [] },
    ];
    expect(startOrder(list, (i) => i.after).map((i) => i.number)).toEqual([
      3, 2, 9, 4,
    ]);
    const all = Object.fromEntries(
      issues.map((i) => [i.number, { verdict: "ready" } as object]),
    );
    all[1] = { verdict: "ready", tranche: "t", dependsOn: [3] };
    all[3] = { verdict: "ready", tranche: "t" };
    all[4] = { verdict: "ready", dependsOn: [5] };
    const page = data(all, [...issues].reverse());
    expect(page.tranches[0]?.issues).toEqual([3, 1]);
    expect(page.issues.filter((i) => !i.tranche).map((i) => i.number)).toEqual([
      2, 5, 4,
    ]);
  });

  it("cuts a cycle only at a member, after what the cycle waits for", () => {
    const order = (after: Record<number, number[]>, best = 0) =>
      startOrder(
        Object.keys(after).map((n) => ({
          number: Number(n),
          priority: Number(n) === best ? "p1" : "",
        })),
        (i) => after[i.number] ?? [],
      ).map((i) => i.number);
    expect(order({ 5: [6], 6: [7], 7: [6] })).toEqual([6, 5, 7]);
    expect(order({ 5: [6], 6: [7], 7: [6] }, 7)).toEqual([7, 6, 5]);
    // a cycle that waits for another cycle
    expect(order({ 1: [2, 3], 2: [1], 3: [4], 4: [3] })).toEqual([3, 1, 2, 4]);
    expect(order({ 1: [1], 2: [1] })).toEqual([1, 2]);
  });

  it("reads old decisions only where the shape is plain", () => {
    expect(
      parseOldDecisions(
        "Where does it sit?\n\n- left (recommended)\n- right,\n  below\n\nMore prose.",
      ),
    ).toEqual([
      {
        question: "Where does it sit?",
        options: [
          { key: "a", text: "left (recommended)", recommended: true },
          { key: "b", text: "right, below", recommended: false },
        ],
      },
    ]);
    expect(
      parseOldDecisions("- a) keep\n- b) drop")[0]?.options.map((o) => o.text),
    ).toEqual(["keep", "drop"]);
    for (const text of [
      "Keep it, or drop it.",
      "- one question\n- another question",
      "1. a first way\n2. a second way",
    ])
      expect(parseOldDecisions(text), text).toEqual([]);
    const headings = {
      ...standard.legacy.headings,
      Options: "Decisions for the maintainer",
    };
    const [old] = buildIssues(
      [raw(7, "Old", [], "## Options\n\nKeep it, or drop it.")],
      { ...standard, legacy: { ...standard.legacy, headings } },
      NOW,
    );
    expect(old?.decisions).toEqual([]);
  });

  it("keeps what was said, cut short, without the triage comment", () => {
    const [built] = buildIssues(
      [
        raw(8, "Said", [], "", {
          triageComment: { id: 1, body: MARKER },
          comments: [
            { id: 1, body: MARKER },
            {
              id: 2,
              body: "x".repeat(5000),
              user: { login: "someone" },
              author_association: "NONE",
              created_at: "2000-01-02T00:00:00Z",
            },
          ],
        }),
      ],
      standard,
      NOW,
    );
    expect(built?.comments).toEqual([
      {
        author: "someone",
        association: "NONE",
        createdAt: "2000-01-02T00:00:00Z",
        body: "x".repeat(4000),
      },
    ]);
  });
});

describe("the written texts", () => {
  it("keeps a value from closing the script element", () => {
    const script = queueScript({ note: "</script><b>" });
    expect(script).not.toContain("</");
    expect(script).toContain("<\\/script>");
  });

  it("comments on a ready, a needs-info and a duplicate issue", () => {
    const done = triageComment(
      issue(1),
      { ...ready, tranche: "t1", dependsOn: [3, 4] },
      standard,
      [{ id: "t1", title: "Panels", why: "" }],
    );
    expect(done.startsWith(`${MARKER}\n**Triage** · request · size M · `)).toBe(
      true,
    );
    expect(done).toContain("**Sections**\n- [x] Use case");
    expect(done).toContain("**Judgement**\n- [x] The use case stands");
    expect(done).toContain("**Depends on** #3, #4\n**Tranche** Panels");
    expect(done).not.toContain("Asked of the reporter");

    const ask = triageComment(
      issue(3),
      { verdict: "needs-info", missing: ["Which states exist?"] },
      standard,
    );
    expect(ask).toContain("size open · needs information");
    expect(ask).toContain("- [ ] States: missing");
    expect(ask).toContain("**Asked of the reporter**\n- Which states exist?");
    expect(ask).not.toContain("**Judgement**");

    expect(
      triageComment(
        issue(3),
        { verdict: "duplicate", duplicateOf: 1 },
        standard,
      ),
    ).toContain("**Folds into** #1");
  });
});

describe("the commands", () => {
  let dir: string;
  let calls: string[][];
  let out: string[];
  let errors: string[];
  let comments: object[];
  let labels: string[];
  // the open issues as GitHub has them now
  let live: ReturnType<typeof raw>[];
  let clock: Date;

  const run = (...args: string[]) =>
    main([...args, "--out", dir, "--repo", REPOSITORY], {
      root: dir,
      now: () => clock,
      log: (l) => out.push(l),
      error: (l) => errors.push(l),
      gh: (a) => {
        calls.push(a);
        if (a[0] === "label")
          return JSON.stringify(labels.map((name) => ({ name })));
        if (a[0] === "issue" && a[1] === "list") return JSON.stringify(live);
        if (a[0] === "issue" && a[1] === "view")
          return JSON.stringify(live.find((i) => String(i.number) === a[2]));
        return a[0] === "api" && a[1]?.endsWith("/comments")
          ? JSON.stringify([a[1].includes("/issues/1/") ? comments : []])
          : "";
      },
    });
  const read = (file: string) => readFileSync(join(dir, file), "utf8");
  const judge = (entries: Record<number, object>) => {
    const triage = JSON.parse(read("triage.json"));
    Object.assign(triage.issues, entries);
    writeFileSync(join(dir, "triage.json"), JSON.stringify(triage));
  };
  /** The calls that change something on GitHub. */
  const written = () =>
    calls.filter(
      (c) =>
        c.includes("PATCH") ||
        (c[0] === "issue" && !["list", "view"].includes(c[1] ?? "")),
    );
  const relabel = (n: number, ...names: string[]) => {
    live = live.map((i) =>
      i.number === n ? { ...i, labels: names.map((name) => ({ name })) } : i,
    );
  };
  const queueFrom = (list: object[]) => {
    writeFileSync(join(dir, "from.json"), JSON.stringify(list));
    return run("queue", "--from", join(dir, "from.json"));
  };
  const pageData = () =>
    JSON.parse(
      read("page/queue-data.js")
        .replace("window.AURORA_QUEUE = ", "")
        .replace(/;\n$/, ""),
    );

  beforeEach(() => {
    live = RAW;
    clock = NOW;
    dir = mkdtempSync(join(tmpdir(), "triage-"));
    calls = [];
    out = [];
    errors = [];
    comments = [];
    labels = [
      ...JSON.parse(
        readFileSync(
          join(import.meta.dirname, "../.github/labels.json"),
          "utf8",
        ),
      ).map((l: { name: string }) => l.name),
      "state:deferred",
    ];
    expect(queueFrom(RAW)).toBe(0);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("writes the queue and keeps existing entries", () => {
    expect(out.at(-1)).toContain("5 open");
    judge({ 1: ready });
    run("queue", "--from", join(dir, "from.json"));
    const triage = JSON.parse(read("triage.json"));
    expect(triage.issues[1]).toEqual(ready);
    expect(triage.issues[2]).toEqual(entryOf());
    expect(calls).toEqual([]);
  });

  it("reads comments only of issues that have some, and the pull requests", () => {
    const listed = [{ ...RAW[0], comments: [{}] }, RAW[1]];
    const pulls = [
      {
        number: 20,
        title: "Disclosure",
        isDraft: true,
        url: "u",
        closingIssuesReferences: [{ number: 1 }],
      },
    ];
    main(["queue", "--out", dir, "--repo", REPOSITORY], {
      log: () => {},
      gh: (a) => {
        calls.push(a);
        if (a[0] === "pr") return JSON.stringify(pulls);
        return a[0] === "api"
          ? JSON.stringify([[{ id: 5, body: "Also on phones." }]])
          : JSON.stringify(listed);
      },
    });
    expect(calls.map((c) => c.slice(0, 2).join(" "))).toEqual([
      "issue list",
      "pr list",
      `api repos/${REPOSITORY}/issues/1/comments`,
    ]);
    const [first, second] = JSON.parse(read("issues.json")).issues;
    expect(first.pullRequests).toEqual([
      { number: 20, title: "Disclosure", draft: true, url: "u" },
    ]);
    expect(first.comments[0].body).toBe("Also on phones.");
    expect(second.pullRequests).toEqual([]);
  });

  it("briefs the triage note, what was said and the open pull requests", () => {
    const from = [
      {
        ...RAW[0],
        pullRequests: [{ number: 20, title: "Wip", draft: true, url: "u" }],
        comments: [
          {
            id: 4,
            body: "Closed, open\nand disabled.",
            user: { login: "reporter" },
            created_at: "2030-01-03T00:00:00Z",
          },
        ],
      },
    ];
    queueFrom(from);
    judge({ 1: { ...ready, note: "Mind the focus." } });
    out = [];
    expect(run("brief", "1")).toBe(0);
    const brief = out.join("\n");
    expect(brief).toContain(
      "About What was tried.\n\n## Triage note\n\nMind the focus.",
    );
    expect(brief).toContain(
      "## Said on the issue\n\n> reporter, 2030-01-03:\n> Closed, open\n> and disabled.\n\n## Open pull requests\n\n- #20 Wip (draft): u",
    );
    const page = queueData(
      JSON.parse(read("issues.json")).issues,
      JSON.parse(read("triage.json")),
      standard,
      { lang: "en", repo: REPOSITORY, now: NOW },
    );
    expect(page.issues[0]?.pullRequests).toHaveLength(1);
  });

  it("writes nothing when GitHub lacks a label it would add", () => {
    labels = [];
    judge({ 1: ready });
    expect(run("apply", "--confirm")).toBe(1);
    expect(run("brief", "1", "--start")).toBe(1);
    expect(errors.join("\n")).toContain(
      "create them first: node scripts/issue-labels.mjs --apply",
    );
    expect(errors.join("\n")).toContain("state:ready, size:m");
    expect(written()).toEqual([]);
  });

  it("builds the page with safe demos only, and refuses a bad entry", () => {
    expect(run("page", "--lang", "de")).toBe(0);
    expect(read("page/index.html")).toContain("queue-data.js");
    expect(existsSync(join(dir, "page/demos/4.html"))).toBe(true);
    expect(existsSync(join(dir, "page/demos/3.html"))).toBe(false);
    const data = pageData();
    expect(data.lang).toBe("de");
    expect(data.issues[3].demo).toBe("demos/4.html");
    judge({ 1: { verdict: "ready" } });
    expect(run("page")).toBe(1);
    expect(run("apply", "--confirm")).toBe(1);
    expect(calls).toEqual([]);
  });

  const verdicts = {
    1: ready,
    3: { verdict: "duplicate", duplicateOf: 1 },
  };

  it("apply prints the plan and writes nothing without --confirm", () => {
    judge({ ...verdicts, 1: { ...ready, note: "Mind the focus." } });
    out = [];
    expect(run("apply")).toBe(0);
    expect(written()).toEqual([]);
    const text = out.join("\n");
    expect(text).toContain(
      `#1: create the triage comment\n    ${MARKER}\n    **Triage** · request · size M · ready to build\n\n    Long pages`,
    );
    expect(text).toContain("\n    Mind the focus.\n#1: add state:ready");
    expect(text).toContain("#3: close as not planned, folded into #1");
    out = [];
    run("--help");
    expect(out.join("\n")).toContain("note is part of its public comment");
  });

  it("apply skips an issue that changed on GitHub since the queue was read", () => {
    judge({ ...verdicts, 2: { verdict: "defer" } });
    relabel(1, "kind:request", "state:started", "size:l", "area:forms");
    live = live.filter((i) => i.number !== 3);
    const one =
      "#1: skipped (state:needs-triage → state:started, no size:* → size:l): changed on GitHub since the queue was read; run queue again";
    const three =
      "#3: skipped (closed): changed on GitHub since the queue was read; run queue again";
    out = [];
    expect(run("apply")).toBe(0);
    expect(out.slice(0, 2)).toEqual([one, three]);
    expect(out[2]).toBe("#2: create the triage comment");
    expect(written()).toEqual([]);
    out = [];
    expect(run("apply", "--confirm")).toBe(1);
    expect(out).toContain(one);
    expect(out).toContain(three);
    expect(new Set(written().map((c) => c[2]))).toEqual(new Set(["2"]));
  });

  it("apply prints the queue's plan when GitHub cannot be read", () => {
    judge({ 1: ready });
    out = [];
    const code = main(["apply", "--out", dir, "--repo", REPOSITORY], {
      log: (l) => out.push(l),
      error: (l) => errors.push(l),
      gh: () => {
        throw new Error("offline");
      },
    });
    expect(code).toBe(0);
    expect(errors.join("\n")).toContain("could not be read");
    expect(out[0]).toBe("#1: create the triage comment");
  });

  it("judges a reopened issue again instead of closing it a second time", () => {
    const entry = { verdict: "duplicate", duplicateOf: 1, note: "Same need." };
    judge({ 3: entry });
    comments = [];
    const said = {
      id: 9,
      body: triageComment(issue(3), entry, standard),
    };
    // closed and reopened after the queue was read
    const gh = (a: string[]) => {
      calls.push(a);
      if (a[1]?.endsWith("/comments")) return JSON.stringify([[said]]);
      if (a[1] === "list") return JSON.stringify(live);
      return "";
    };
    out = [];
    expect(
      main(["apply", "--confirm", "--out", dir, "--repo", REPOSITORY], {
        log: (l) => out.push(l),
        error: (l) => errors.push(l),
        gh,
      }),
    ).toBe(1);
    expect(out[0]).toContain("#3: skipped (reopened after triage closed it)");
    expect(written()).toEqual([]);

    out = [];
    const reopened = RAW.map((r) =>
      r.number === 3 ? { ...r, comments: [said] } : r,
    );
    queueFrom(reopened);
    expect(out[0]).toContain("#3: reopened after triage closed it (duplicate)");
    const cleared = JSON.parse(read("triage.json")).issues[3];
    expect(cleared).toMatchObject({ verdict: "", note: "" });
    // a verdict given since then stays
    judge({ 3: { verdict: "defer", note: "Later." } });
    queueFrom(reopened);
    expect(JSON.parse(read("triage.json")).issues[3].verdict).toBe("defer");
  });

  it("judges an issue again once its question was answered", () => {
    const entry = {
      verdict: "needs-info",
      missing: ["States"],
      note: "Which?",
    };
    judge({ 3: entry });
    const asked = {
      id: 9,
      body: `${MARKER}\nasked`,
      updated_at: "2030-01-02T00:00:00Z",
    };
    const answer = {
      id: 10,
      body: "Closed, open and disabled.",
      user: { login: "reporter" },
      created_at: "2030-01-03T00:00:00Z",
    };
    const withComments = (comments: object[]) =>
      RAW.map((r) => (r.number === 3 ? { ...r, comments } : r));
    // asked, and silence since: the verdict stands
    queueFrom(withComments([asked]));
    expect(JSON.parse(read("triage.json")).issues[3].verdict).toBe(
      "needs-info",
    );
    out = [];
    queueFrom(withComments([asked, answer]));
    expect(out.join("\n")).toContain(
      "#3: answered since triage asked for information",
    );
    expect(JSON.parse(read("triage.json")).issues[3]).toMatchObject({
      verdict: "",
      missing: ["States"],
    });
  });

  it("warns when a list call returns its limit", () => {
    judge({ 1: ready });
    labels = [
      ...labels,
      ...Array.from({ length: 500 - labels.length }, (_, i) => `x${i}`),
    ];
    const warned = () => errors.filter((l) => l.includes("warning")).join("\n");
    run("brief", "1", "--start");
    expect(warned()).toBe(
      "triage: warning: `gh label list` returned its limit of 500; the rest was not read",
    );
    errors = [];
    const many = (length: number) =>
      Array.from({ length }, (_, i) => raw(i + 1, `Made up ${i}`, []));
    const queue = (issueCount: number, pulls: number) =>
      main(["queue", "--out", dir, "--repo", REPOSITORY], {
        log: () => {},
        error: (l) => errors.push(l),
        gh: (a) => JSON.stringify(many(a[0] === "pr" ? pulls : issueCount)),
      });
    queue(499, 199);
    expect(errors).toEqual([]);
    queue(500, 200);
    expect(errors).toHaveLength(2);
    expect(warned()).toMatch(/issue list.* 500;[^]*pr list.* 200;/);
  });

  it("gives the page the moment GitHub was read", () => {
    clock = new Date("2000-01-12T00:00:00Z");
    expect(run("page")).toBe(0);
    expect(pageData()).toMatchObject({
      readAt: NOW.toISOString(),
      generatedAt: clock.toISOString(),
    });
    // a file from before the moment was kept
    const { issues: list } = JSON.parse(read("issues.json"));
    writeFileSync(join(dir, "issues.json"), JSON.stringify(list));
    expect(run("page")).toBe(0);
    expect(pageData().readAt).toBe(clock.toISOString());
  });

  it("gives every demo the same policy, a full document included", () => {
    const demo = (html: string) =>
      form({ Demo: `\`\`\`html\n${html}\n\`\`\`` });
    queueFrom([
      raw(1, "Fragment", [], demo("<p>made up</p>")),
      raw(
        2,
        "Document",
        [],
        demo(
          '<!DOCTYPE html>\n<!-- <head> --><html lang="de"><head><title>T</title></head><body>x</body></html>',
        ),
      ),
      raw(3, "No doctype", [], demo("<html><body>x</body></html>")),
    ]);
    expect(run("page")).toBe(0);
    const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`;
    for (const n of [1, 2, 3])
      expect(read(`page/demos/${n}.html`)).toContain(policy);
    // before anything the document brings, so no comment can swallow it
    expect(read("page/demos/2.html")).toBe(
      `<!doctype html>\n${policy}\n<!-- <head> --><html lang="de"><head><title>T</title></head><body>x</body></html>\n`,
    );
  });

  it("apply --confirm edits the comment, sets one state and closes a duplicate", () => {
    comments = [{ id: 77, body: `${MARKER}\nold` }];
    judge(verdicts);
    expect(run("apply", "--confirm")).toBe(0);
    const writes = written();
    const of = (n: string) =>
      writes.filter((c) => c[0] === "issue" && c[2] === n);
    expect(writes.some((c) => c[3]?.endsWith("/issues/comments/77"))).toBe(
      true,
    );
    expect(of("1").map((c) => c[1])).toEqual(["edit"]);
    expect(of("1")[0]?.slice(5)).toEqual([
      "--add-label",
      "state:ready,size:m",
      "--remove-label",
      "state:needs-triage",
    ]);
    expect(of("3").map((c) => c[1])).toEqual(["comment", "edit", "close"]);
    expect(of("3")[1]?.slice(5)).toEqual(["--add-label", "kind:request"]);
    expect(of("3")[2]).toContain("not planned");
  });

  it("briefs a ready request with a decision chosen", () => {
    judge({ 1: ready });
    out = [];
    expect(run("brief", "1", "--decision", "2=b", "--size", "l")).toBe(0);
    const brief = out.join("\n");
    expect(brief).toContain("Kind: request · Size: L · Layer: Core (any app)");
    expect(brief).toContain("## Goal\n\nAbout Use case.");
    expect(brief.indexOf("## Anatomy")).toBeLessThan(
      brief.indexOf("## States"),
    );
    expect(brief).toContain("b) no");
    expect(brief).toContain("(recommended, not yet decided)");
    expect(brief).toContain(
      "- Undecided: 1. Where does the chevron sit?\n  - a) before the title (recommended: reads first)\n  - b) after the title",
    );
    expect(brief).not.toContain("- Undecided: 2.");
  });

  it("keeps the size and the decisions of a brief in triage.json", () => {
    judge({ 1: ready });
    run("brief", "1", "--decision", "2=b", "--size", "l");
    run("brief", "1", "--decision", "1=b");
    expect(JSON.parse(read("triage.json")).issues[1]).toEqual({
      ...ready,
      size: "l",
      decided: { 1: "b", 2: "b" },
    });
    out = [];
    run("brief", "1");
    expect(out.join("\n")).not.toContain("Undecided");
    out = [];
    expect(run("apply")).toBe(0);
    expect(out.join("\n")).toContain("Decided: 1 → b, 2 → b");
    expect(out.join("\n")).toContain("#1: add state:ready, size:l");
    run("page");
    expect(pageData().issues[0].decided).toEqual({ 1: "b", 2: "b" });
  });

  it("briefs the intro and the headings the form does not know", () => {
    const brief = (body: string) => {
      queueFrom([raw(1, "Disclosure", ["kind:request"], body)]);
      judge({ 1: ready });
      out = [];
      expect(run("brief", "1")).toBe(0);
      return out.join("\n");
    };
    const full = brief(
      `Seen twice.\n\n${form({ ...complete, "Prior art": "Others do it." })}\n\n## Anatomy\n\n### Parts\n\nA root.`,
    );
    expect(full).toContain("## Goal\n\nAbout Use case.");
    expect(full).toContain("## From the issue\n\nSeen twice.");
    expect(full).toContain(
      "## Also in the issue\n\n### Prior art\n\nOthers do it.",
    );
    expect(full).toContain(
      "## Anatomy\n\nAbout Anatomy.\n\n### Parts\n\nA root.",
    );
    expect(full.match(/### Parts/g)).toHaveLength(1);
    const bare = brief("Long pages need it.");
    expect(bare).toContain("## Goal\n\nLong pages need it.");
    expect(bare).not.toContain("From the issue");
  });

  it("marks the issue started only with --start", () => {
    judge({ 1: ready });
    expect(run("brief", "1")).toBe(0);
    expect(calls).toEqual([]);
    // the labels GitHub has now, not those of the queue
    relabel(1, "kind:request", "state:needs-info", "state:deferred");
    expect(run("brief", "1", "--start")).toBe(0);
    expect(calls).toEqual([
      ["label", "list", "-R", REPOSITORY, "--limit", "500", "--json", "name"],
      ["issue", "view", "1", "-R", REPOSITORY, "--json", "labels"],
      [
        "issue",
        "edit",
        "1",
        "-R",
        REPOSITORY,
        "--add-label",
        "state:started",
        "--remove-label",
        "state:needs-info,state:deferred",
      ],
    ]);
    expect(out.at(-1)).toContain("add state:started; remove state:needs-info");
    relabel(1, "state:started");
    expect(run("brief", "1", "--start")).toBe(0);
    expect(calls.at(-1)).not.toContain("--remove-label");
  });

  it("refuses to brief an issue that is not ready, and a wrong call", () => {
    expect(run("brief", "2")).toBe(1);
    expect(errors.join()).toContain("not ready");
    expect(run("brief", "1", "--decision", "9=a")).toBe(2);
    expect(run("nonsense")).toBe(2);
  });
});
