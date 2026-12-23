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
  main,
  parseDecisions,
  queueScript,
  readStandard,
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
    ])
      expect(isSafeDemo(demo), demo.slice(0, 20)).toBe(false);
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
    ).toEqual({ id: 2, body });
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
      /without a size[\s\S]*without a benefit[\s\S]*judgement needs 6/,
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

  const run = (...args: string[]) =>
    main([...args, "--out", dir, "--repo", REPOSITORY], {
      root: dir,
      now: () => NOW,
      log: (l) => out.push(l),
      error: (l) => errors.push(l),
      gh: (a) => {
        calls.push(a);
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

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "triage-"));
    calls = [];
    out = [];
    errors = [];
    comments = [];
    writeFileSync(join(dir, "from.json"), JSON.stringify(RAW));
    expect(run("queue", "--from", join(dir, "from.json"))).toBe(0);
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

  it("reads comments only of issues that have some", () => {
    const listed = [{ ...RAW[0], comments: [{}] }, RAW[1]];
    main(["queue", "--out", dir, "--repo", REPOSITORY], {
      log: () => {},
      gh: (a) => {
        calls.push(a);
        return a[0] === "api" ? "[[]]" : JSON.stringify(listed);
      },
    });
    expect(calls.map((c) => c.slice(0, 2).join(" "))).toEqual([
      "issue list",
      `api repos/${REPOSITORY}/issues/1/comments`,
    ]);
  });

  it("builds the page with safe demos only, and refuses a bad entry", () => {
    expect(run("page", "--lang", "de")).toBe(0);
    expect(read("page/index.html")).toContain("queue-data.js");
    expect(existsSync(join(dir, "page/demos/4.html"))).toBe(true);
    expect(existsSync(join(dir, "page/demos/3.html"))).toBe(false);
    const data = JSON.parse(
      read("page/queue-data.js")
        .replace("window.AURORA_QUEUE = ", "")
        .replace(/;\n$/, ""),
    );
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
    judge(verdicts);
    expect(run("apply")).toBe(0);
    expect(calls).toEqual([]);
    expect(out.join("\n")).toContain("#1: create the triage comment");
    expect(out.join("\n")).toContain(
      "#3: close as not planned, folded into #1",
    );
  });

  it("apply --confirm edits the comment, sets one state and closes a duplicate", () => {
    comments = [{ id: 77, body: `${MARKER}\nold` }];
    judge(verdicts);
    expect(run("apply", "--confirm")).toBe(0);
    const writes = calls.filter((c) => !c[1]?.endsWith("/comments"));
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
    expect(brief).toContain("- Undecided: 1.");
    expect(brief).not.toContain("- Undecided: 2.");
  });

  it("marks the issue started only with --start", () => {
    judge({ 1: ready });
    expect(run("brief", "1")).toBe(0);
    expect(calls).toEqual([]);
    expect(run("brief", "1", "--start")).toBe(0);
    expect(calls).toEqual([
      [
        "issue",
        "edit",
        "1",
        "-R",
        REPOSITORY,
        "--add-label",
        "state:started",
        "--remove-label",
        "state:ready,state:needs-triage",
      ],
    ]);
    expect(out.at(-1)).toContain("add state:started");
  });

  it("refuses to brief an issue that is not ready, and a wrong call", () => {
    expect(run("brief", "2")).toBe(1);
    expect(errors.join()).toContain("not ready");
    expect(run("brief", "1", "--decision", "9=a")).toBe(2);
    expect(run("nonsense")).toBe(2);
  });
});
