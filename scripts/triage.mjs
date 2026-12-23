#!/usr/bin/env node
/**
 * Triage of the open issues against the issue standard
 * (.github/issue-standard.json).
 *
 *   node scripts/triage.mjs queue [--from <file>]   read the open issues into
 *                issues.json and add an empty entry per new issue to triage.json
 *   node scripts/triage.mjs page [--lang en|de]     validate triage.json and
 *                build the maintainer's queue page
 *   node scripts/triage.mjs apply [--confirm]       print what triage would
 *                write to GitHub; with --confirm, write it
 *   node scripts/triage.mjs brief <number> [--decision <index>=<key> …]
 *                [--size s|m|l] [--start]           the brief a builder starts from;
 *                --start also labels the issue state:started
 *   --repo <owner>/<name>                           default: the `origin` remote
 *   --out <dir>                                     default: .triage
 *
 * The script fills in what a machine can know; judgement goes into
 * triage.json. Nothing is written to GitHub without `apply --confirm` or
 * `brief --start`, which are the maintainer's word. Exit codes: 0 done, 1 a validation failed, 2 usage.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { issueForms } from "./issue-labels.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const STANDARD_FILE = join(REPO, ".github", "issue-standard.json");
export const MARKER = "<!-- aurora-triage -->";

/** The page the queue data is shown on, relative to the repository root. */
const TEMPLATE = ".claude/skills/triaging-issues/assets/queue/index.html";
const DEMO_LIMIT = 20 * 1024;
const VERDICTS = {
  ready: "ready to build",
  "needs-info": "needs information",
  duplicate: "duplicate",
  "out-of-scope": "out of scope",
  defer: "deferred",
};

/**
 * @typedef {{ form: string, label: string, ready: string[], judgement: string[] }} Kind
 * @typedef {{ kinds: Record<string, Kind>, legacy: { labels: Record<string, string>, headings: Record<string, string> } }} Standard
 * @typedef {{ id: number, body: string }} Comment
 * @typedef {{ key: string, text: string, recommended: boolean }} Option
 * @typedef {{ question: string, options: Option[] }} Decision
 * @typedef {{ number: number, title: string, body?: string, url: string, createdAt: string,
 *   labels?: { name: string }[], author?: { login?: string } | null,
 *   comments?: unknown[], triageComment?: Comment | null }} RawIssue
 * @typedef {{ number: number, title: string, url: string, ageDays: number, author: string,
 *   kind: string, state: string, size: string, priority: string, areas: string[],
 *   decision: boolean, labels: string[], component: string,
 *   sections: Record<string, string>, ready: { section: string, ok: boolean }[],
 *   decisions: Decision[], demo: string, demoSafe: boolean, similar: number[],
 *   triageComment: Comment | null }} Issue
 * @typedef {{ verdict: string, scope: string, duplicateOf: number | null, missing: string[],
 *   judgement: boolean[], size: string, benefit: string, dependsOn: number[],
 *   tranche: string, note: string, waive?: { section: string, reason: string }[] }} Entry
 * @typedef {{ id: string, title: string, why: string }} Tranche
 * @typedef {{ tranches: Tranche[], issues: Record<string, Partial<Entry>> }} Triage
 * @typedef {{ gh: (args: string[]) => string, now: () => Date,
 *   log: (line: string) => void, error: (line: string) => void, root: string }} IO
 * @typedef {{ text: string, args: string[] }} Write
 */

/** @returns {Standard} */
export function readStandard(file = STANDARD_FILE) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** @param {Partial<Entry>} [raw] @returns {Entry} */
export function entryOf(raw = {}) {
  return {
    verdict: "",
    scope: "",
    duplicateOf: null,
    missing: [],
    judgement: [],
    size: "",
    benefit: "",
    dependsOn: [],
    tranche: "",
    note: "",
    ...raw,
  };
}

/** @param {string[]} labels @param {string} prefix */
function suffixes(labels, prefix) {
  return labels
    .filter((l) => l.startsWith(prefix))
    .map((l) => l.slice(prefix.length));
}

/**
 * What the labels say, old labels read through `legacy.labels`.
 * @param {string[]} labels
 * @param {Standard} standard
 */
export function fromLabels(labels, standard) {
  const mapped = [...labels, ...labels.map((l) => standard.legacy.labels[l])];
  const kind = Object.entries(standard.kinds).find(([, k]) =>
    // a `kind:*` label comes first in `mapped`, so it wins over an old one
    mapped.includes(k.label),
  )?.[0];
  const own = Object.entries(standard.kinds).find(([, k]) =>
    labels.includes(k.label),
  )?.[0];
  const one = (/** @type {string} */ prefix, /** @type {string[]} */ values) =>
    suffixes(labels, prefix).find((v) => values.includes(v)) ?? "";
  return {
    kind: own ?? kind ?? "unknown",
    state: suffixes(labels, "state:")[0] ?? "needs-triage",
    size: one("size:", ["s", "m", "l"]),
    priority: one("priority:", ["p1", "p2", "p3"]),
    areas: suffixes(labels, "area:"),
    decision: labels.includes("decision"),
  };
}

/**
 * The body cut at its `##` and `###` headings, old headings renamed. A
 * heading inside a code fence is code. Empty answers are left out.
 * @param {string} body
 * @param {Standard} standard
 * @returns {Record<string, string>}
 */
export function parseSections(body, standard) {
  const renamed = new Map(
    Object.entries(standard.legacy.headings).map(([from, to]) => [
      from.toLowerCase(),
      to,
    ]),
  );
  /** @type {Record<string, string>} */
  const sections = {};
  let heading = "(intro)";
  /** @type {string[]} */
  let lines = [];
  let fence = "";
  const close = () => {
    const text = lines.join("\n").trim();
    lines = [];
    if (!text || text === "_No response_") return;
    sections[heading] = sections[heading]
      ? `${sections[heading]}\n\n${text}`
      : text;
  };
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = "";
    }
    const head = fence ? null : /^#{2,3}[ \t]+(.+?)[ \t]*$/.exec(line);
    if (head?.[1]) {
      close();
      heading = renamed.get(head[1].toLowerCase()) ?? head[1];
    } else lines.push(line);
  }
  close();
  return sections;
}

/**
 * The numbered questions of "Decisions for the maintainer" with their
 * `a) … b) …` options. Best effort: text without a numbered item stays whole.
 * @param {string} text
 * @returns {Decision[]}
 */
export function parseDecisions(text) {
  const raw = text.trim();
  if (!raw) return [];
  const items = raw.split(/^[ \t]*\d+[.)][ \t]+/m);
  if (items.length < 2) return [{ question: raw, options: [] }];
  return items
    .slice(1)
    .map((item) => {
      const flat = item.replace(/\s+/g, " ").trim();
      /** @type {{ key: string, at: number, from: number }[]} */
      const marks = [];
      let from = 0;
      // letters count only in order, so a stray "b)" in the text is not one
      for (const key of "abcdefgh") {
        const m = new RegExp(`(?:^| )${key}\\) `).exec(flat.slice(from));
        if (!m) break;
        const at = from + m.index;
        from = at + m[0].length;
        marks.push({ key, at, from });
      }
      const clean = (/** @type {string} */ s) =>
        s.replace(/(?: [-*]|[;,])?\s*$/, "").trim();
      return {
        question: clean(flat.slice(0, marks[0]?.at ?? flat.length)),
        options: marks.map((mark, i) => {
          const option = clean(flat.slice(mark.from, marks[i + 1]?.at));
          return {
            key: mark.key,
            text: option,
            recommended: /\(recommended/i.test(option),
          };
        }),
      };
    })
    .filter((d) => d.question || d.options.length);
}

/** The first fenced `html` block of the section "Demo". @param {string} text */
export function demoOf(text) {
  const m = /^[ \t]*(`{3,}|~{3,})[ \t]*html\b.*\n([\s\S]*?)^[ \t]*\1/im.exec(
    text,
  );
  return m?.[2]?.trim() ?? "";
}

/**
 * A demo is shown to the maintainer, and anyone can write one: no script, no
 * request to anywhere, and small.
 * @param {string} demo
 */
export function isSafeDemo(demo) {
  return (
    Buffer.byteLength(demo) <= DEMO_LIMIT &&
    !/<script|[\s/"']on[a-z]+\s*=|https?:\/\/|@import|url\(|<(?:img|iframe|object|embed|link)\b/i.test(
      demo,
    )
  );
}

/** @param {string} title */
function componentOf(title) {
  const at = title.indexOf(":");
  return at > 0 ? title.slice(0, at).trim() : "";
}

/** @param {string} title */
function words(title) {
  return new Set(title.toLowerCase().match(/\p{L}{4,}/gu) ?? []);
}

/**
 * Whether two open issues may be about the same thing.
 * @param {{ title: string, component: string }} a
 * @param {{ title: string, component: string }} b
 */
export function alike(a, b) {
  if (a.component && a.component.toLowerCase() === b.component.toLowerCase())
    return true;
  const x = words(a.title);
  const y = words(b.title);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared / (x.size + y.size - shared) >= 0.5;
}

/**
 * @param {RawIssue[]} raw
 * @param {Standard} standard
 * @param {Date} now
 * @returns {Issue[]}
 */
export function buildIssues(raw, standard, now) {
  const issues = raw.map((r) => {
    const labels = (r.labels ?? []).map((l) => l.name);
    const meta = fromLabels(labels, standard);
    const sections = parseSections(r.body ?? "", standard);
    const demo = demoOf(sections["Demo"] ?? "");
    return {
      number: r.number,
      title: r.title,
      url: r.url,
      ageDays: Math.max(
        0,
        Math.floor((now.getTime() - Date.parse(r.createdAt)) / 86_400_000),
      ),
      author: r.author?.login ?? "",
      ...meta,
      labels,
      component: componentOf(r.title),
      sections,
      ready: (standard.kinds[meta.kind]?.ready ?? []).map((section) => ({
        section,
        ok: Boolean(sections[section]),
      })),
      decisions: parseDecisions(sections["Decisions for the maintainer"] ?? ""),
      demo,
      demoSafe: isSafeDemo(demo),
      similar: /** @type {number[]} */ ([]),
      triageComment: r.triageComment ?? null,
    };
  });
  for (const a of issues)
    a.similar = issues
      .filter((b) => b.number !== a.number && alike(a, b))
      .map((b) => b.number);
  return issues;
}

/**
 * The triage comment among an issue's comments. The repository is public and
 * apply edits what it finds, so an outsider's marker does not count.
 * @param {{ id: number, body?: string, author_association?: string }[]} comments
 * @returns {Comment | null}
 */
export function findTriageComment(comments) {
  const found = comments.find(
    (c) =>
      c.body?.startsWith(MARKER) &&
      (!c.author_association ||
        ["OWNER", "MEMBER", "COLLABORATOR"].includes(c.author_association)),
  );
  return found ? { id: found.id, body: found.body ?? "" } : null;
}

/** @param {IO} io @param {string} repo @param {number} number */
function fetchTriageComment(io, repo, number) {
  const pages = JSON.parse(
    io.gh([
      "api",
      `repos/${repo}/issues/${number}/comments`,
      "--paginate",
      "--slurp",
    ]),
  );
  return findTriageComment(pages.flat());
}

/**
 * Every problem of triage.json, one line each.
 * @param {Issue[]} issues
 * @param {Triage} triage
 * @param {Standard} standard
 */
export function validate(issues, triage, standard) {
  /** @type {string[]} */
  const problems = [];
  const open = new Set(issues.map((i) => i.number));
  const tranches = triage.tranches ?? [];
  const used = new Set();
  for (const issue of issues) {
    const say = (/** @type {string} */ text) =>
      problems.push(`#${issue.number}: ${text}`);
    const raw = triage.issues?.[issue.number];
    if (!raw) {
      say("no entry in triage.json");
      continue;
    }
    const e = entryOf(raw);
    const kind = standard.kinds[issue.kind];
    if (e.verdict && !Object.hasOwn(VERDICTS, e.verdict))
      say(`unknown verdict "${e.verdict}"`);
    if (!["core", "brand", "product", ""].includes(e.scope))
      say(`unknown scope "${e.scope}"`);
    if (!["s", "m", "l", ""].includes(e.size)) say(`unknown size "${e.size}"`);
    if ((e.benefit ?? "").length > 140)
      say("benefit is longer than 140 characters");
    if (e.verdict === "ready") {
      if (!e.size) say("ready without a size");
      if (!e.benefit) say("ready without a benefit");
      for (const { section, ok } of issue.ready)
        if (!ok && !e.waive?.some((w) => w.section === section && w.reason))
          say(
            `ready, but "${section}" is missing and not waived with a reason`,
          );
      const lines = kind?.judgement.length ?? 0;
      if (
        !Array.isArray(e.judgement) ||
        e.judgement.length !== lines ||
        e.judgement.some((j) => typeof j !== "boolean")
      )
        say(`judgement needs ${lines} booleans, one per line of the kind`);
    }
    if (e.verdict === "needs-info" && !e.missing?.length)
      say("needs-info with nothing in missing");
    if (
      e.verdict === "duplicate" &&
      (e.duplicateOf === null ||
        e.duplicateOf === issue.number ||
        !open.has(e.duplicateOf))
    )
      say("duplicate needs duplicateOf to be another open issue");
    if (e.tranche) {
      used.add(e.tranche);
      if (!tranches.some((t) => t.id === e.tranche))
        say(`tranche "${e.tranche}" is not defined`);
    }
  }
  for (const t of tranches) {
    if ((t.why ?? "").length > 160)
      problems.push(`tranche ${t.id}: why is longer than 160 characters`);
    if (!used.has(t.id)) problems.push(`tranche ${t.id}: no issue uses it`);
  }
  return problems;
}

/**
 * The one comment triage leaves on an issue.
 * @param {Issue} issue
 * @param {Partial<Entry>} raw
 * @param {Standard} standard
 * @param {Tranche[]} [tranches] for the tranche's title
 */
export function triageComment(issue, raw, standard, tranches = []) {
  const e = entryOf(raw);
  const verdict =
    VERDICTS[/** @type {keyof typeof VERDICTS} */ (e.verdict)] ??
    "not yet judged";
  const size = e.size ? e.size.toUpperCase() : "open";
  const box = (/** @type {boolean} */ ok) => (ok ? "- [x]" : "- [ ]");
  const sections = issue.ready.map(({ section, ok }) => {
    if (ok) return `${box(ok)} ${section}`;
    const reason = e.waive?.find((w) => w.section === section)?.reason;
    return `${box(ok)} ${section}: ${reason ? `waived, ${reason}` : "missing"}`;
  });
  const judgement = (standard.kinds[issue.kind]?.judgement ?? []).flatMap(
    (text, i) =>
      typeof e.judgement[i] === "boolean"
        ? [`${box(e.judgement[i])} ${text}`]
        : [],
  );
  const block = (/** @type {string} */ title, /** @type {string[]} */ lines) =>
    lines.length ? [`**${title}**`, ...lines].join("\n") : "";
  const title = tranches.find((t) => t.id === e.tranche)?.title ?? e.tranche;
  const facts = [
    e.verdict === "duplicate" ? `**Folds into** #${e.duplicateOf}` : "",
    e.dependsOn.length
      ? `**Depends on** ${e.dependsOn.map((n) => `#${n}`).join(", ")}`
      : "",
    title ? `**Tranche** ${title}` : "",
  ];
  return [
    `${MARKER}\n**Triage** · ${issue.kind} · size ${size} · ${verdict}`,
    e.benefit,
    block("Sections", sections),
    block("Judgement", judgement),
    block(
      "Asked of the reporter",
      e.verdict === "needs-info" ? e.missing.map((m) => `- ${m}`) : [],
    ),
    facts.filter(Boolean).join("\n"),
    e.note,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** The state `apply` leaves an issue in. @param {Issue} issue @param {string} verdict */
function proposedState(issue, verdict) {
  // work under way stays under way
  if (verdict === "ready" && issue.state === "started") return "started";
  if (verdict === "ready" || verdict === "needs-info") return verdict;
  if (verdict === "duplicate" || verdict === "out-of-scope") return "closed";
  return issue.state;
}

/**
 * The public writes for one issue, in order: comment, labels, close.
 * @param {Issue} issue
 * @param {Partial<Entry>} raw
 * @param {Standard} standard
 * @param {Tranche[]} tranches
 * @param {string} repo
 * @returns {Write[]}
 */
export function plan(issue, raw, standard, tranches, repo) {
  const e = entryOf(raw);
  if (!e.verdict) return [];
  const n = String(issue.number);
  /** @type {Write[]} */
  const writes = [];

  const body = triageComment(issue, e, standard, tranches);
  const have = issue.triageComment;
  if (!have)
    writes.push({
      text: "create the triage comment",
      args: ["issue", "comment", n, "-R", repo, "--body", body],
    });
  else if (have.body.replace(/\r\n/g, "\n").trim() !== body.trim())
    writes.push({
      text: "edit the triage comment",
      args: [
        "api",
        "--method",
        "PATCH",
        `repos/${repo}/issues/comments/${have.id}`,
        "-f",
        `body=${body}`,
      ],
    });

  const proposed = proposedState(issue, e.verdict);
  // a closed issue carries no state
  const state = proposed === "closed" ? "" : `state:${proposed}`;
  const size = e.size ? `size:${e.size}` : "";
  const kind = standard.kinds[issue.kind]?.label ?? "";
  const add = [state, size, kind].filter((l) => l && !issue.labels.includes(l));
  const remove = issue.labels.filter(
    (l) =>
      (l.startsWith("state:") && l !== state) ||
      (size && l.startsWith("size:") && l !== size),
  );
  if (add.length || remove.length)
    writes.push({
      text: [
        add.length ? `add ${add.join(", ")}` : "",
        remove.length ? `remove ${remove.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("; "),
      args: [
        "issue",
        "edit",
        n,
        "-R",
        repo,
        ...(add.length ? ["--add-label", add.join(",")] : []),
        ...(remove.length ? ["--remove-label", remove.join(",")] : []),
      ],
    });

  if (proposed === "closed")
    writes.push({
      text:
        e.verdict === "duplicate"
          ? `close as not planned, folded into #${e.duplicateOf}`
          : "close as not planned",
      args: ["issue", "close", n, "-R", repo, "--reason", "not planned"],
    });
  return writes;
}

/**
 * What the queue page reads.
 * @param {Issue[]} issues
 * @param {Triage} triage
 * @param {Standard} standard
 * @param {{ lang: string, repo: string, now: Date }} meta
 */
export function queueData(issues, triage, standard, { lang, repo, now }) {
  const tranches = triage.tranches ?? [];
  const entries = issues.map((i) => entryOf(triage.issues[i.number]));
  const count = (/** @type {"state" | "kind"} */ field) => {
    /** @type {Record<string, number>} */
    const out = {};
    for (const i of issues) out[i[field]] = (out[i[field]] ?? 0) + 1;
    return out;
  };
  return {
    lang,
    repo,
    generatedAt: now.toISOString(),
    counts: { byState: count("state"), byKind: count("kind") },
    tranches: tranches.map(({ id, title, why }) => ({
      id,
      title,
      why,
      issues: issues
        .filter((_, at) => entries[at]?.tranche === id)
        .map((i) => i.number),
    })),
    issues: issues.map((i, at) => {
      const e = /** @type {Entry} */ (entries[at]);
      return {
        number: i.number,
        url: i.url,
        title: i.title,
        component: i.component,
        kind: i.kind,
        state: i.state,
        proposed: proposedState(i, e.verdict),
        verdict: e.verdict,
        scope: e.scope,
        size: e.size || i.size,
        priority: i.priority,
        areas: i.areas,
        ageDays: i.ageDays,
        benefit: e.benefit,
        duplicateOf: e.duplicateOf,
        missing: e.missing,
        dependsOn: e.dependsOn,
        tranche: e.tranche,
        note: e.note,
        ready: {
          sections: i.ready,
          judgement: (standard.kinds[i.kind]?.judgement ?? []).map(
            (text, j) => ({ text, ok: e.judgement[j] === true }),
          ),
        },
        decisions: i.decisions,
        demo: i.demo && i.demoSafe ? `demos/${i.number}.html` : "",
        changes: plan(i, e, standard, tranches, repo).map((w) => w.text),
      };
    }),
  };
}

/** A script that sets the data; no value can close the element. @param {unknown} data */
export function queueScript(data) {
  return `window.AURORA_QUEUE = ${JSON.stringify(data).replaceAll("</", "<\\/")};\n`;
}

/** @param {string} demo */
function demoDocument(demo) {
  if (/^\s*<(?:!doctype|html)\b/i.test(demo)) return demo;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Demo</title>
</head>
<body>
${demo}
</body>
</html>
`;
}

/**
 * The brief a builder starts from, made only from the issue and its entry.
 * @param {Issue} issue
 * @param {Partial<Entry>} raw
 * @param {string[]} order the headings of the kind's form
 * @param {Record<number, string>} [chosen] decision index (from 1) → option key
 * @param {string} [size]
 */
export function briefText(issue, raw, order, chosen = {}, size = "") {
  const e = entryOf(raw);
  const s = issue.sections;
  const section = (/** @type {string} */ title, /** @type {string} */ text) =>
    text ? `## ${title}\n\n${text}` : "";
  // shown elsewhere in the brief
  const shown = [
    "Use case",
    "What was tried",
    "Layer",
    "Decisions for the maintainer",
    "Acceptance checks",
  ];
  /** @type {string[]} */
  const decided = [];
  /** @type {string[]} */
  const open = issue.ready
    .filter((r) => !r.ok)
    .map((r) => {
      const reason = e.waive?.find((w) => w.section === r.section)?.reason;
      return `- Missing: ${r.section}${reason ? ` (waived: ${reason})` : ""}`;
    });
  issue.decisions.forEach((d, i) => {
    const key = chosen[i + 1];
    const pick = d.options.find((o) => (key ? o.key === key : o.recommended));
    if (pick)
      decided.push(
        `${i + 1}. ${d.question} → ${pick.key}) ${pick.text}${key ? "" : " (recommended, not yet decided)"}`,
      );
    if (!key) open.push(`- Undecided: ${i + 1}. ${d.question}`);
  });
  const layer = s["Layer"] || e.scope || "open";
  return [
    `# #${issue.number} ${issue.title}\n\n${issue.url}`,
    `Kind: ${issue.kind} · Size: ${(size || e.size || issue.size).toUpperCase() || "open"} · Layer: ${layer}`,
    section("Goal", s["Use case"] ?? ""),
    section("What exists and falls short", s["What was tried"] ?? ""),
    ...order
      .filter((h) => !shown.includes(h))
      .map((h) => section(h, s[h] ?? "")),
    section("Decided", decided.join("\n")),
    section("Acceptance checks", s["Acceptance checks"] ?? ""),
    section("Still open", open.join("\n")),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** `owner/name` of the `origin` remote, so a rename needs no edit here. */
function originRepo() {
  const url = execFileSync("git", ["remote", "get-url", "origin"], {
    cwd: REPO,
    encoding: "utf8",
  }).trim();
  const m = /[/:]([^/:]+\/[^/]+?)(?:\.git)?$/.exec(url);
  if (!m) throw new Error(`cannot read owner/name from the origin remote`);
  return m[1] ?? "";
}

/** @param {string} file */
function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** @param {string} file @param {unknown} value */
function writeJson(file, value) {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

const USAGE = `Usage: node scripts/triage.mjs <command> [--repo <owner>/<name>] [--out <dir>]
  queue [--from <file>]
  page [--lang en|de]
  apply [--confirm]
  brief <number> [--decision <index>=<key> …] [--size s|m|l] [--start]`;

class UsageError extends Error {}

/** @param {string[]} argv */
function parse(argv) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        repo: { type: "string" },
        out: { type: "string" },
        from: { type: "string" },
        lang: { type: "string", default: "en" },
        confirm: { type: "boolean", default: false },
        decision: { type: "string", multiple: true, default: [] },
        size: { type: "string", default: "" },
        start: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (error) {
    throw new UsageError(
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** @param {string[]} argv @param {IO} io */
function run(argv, io) {
  const { values, positionals } = parse(argv);
  const [command, ...rest] = positionals;
  if (values.help) {
    io.log(USAGE);
    return 0;
  }
  if (
    !["queue", "page", "apply", "brief"].includes(command ?? "") ||
    rest.length !== (command === "brief" ? 1 : 0)
  )
    throw new UsageError(USAGE);
  if (!["en", "de"].includes(values.lang)) throw new UsageError(USAGE);

  const standard = readStandard();
  const out = values.out ? resolve(values.out) : join(io.root, ".triage");
  const issuesFile = join(out, "issues.json");
  const triageFile = join(out, "triage.json");
  const repo = () => values.repo ?? originRepo();

  if (command === "queue") {
    /** @type {RawIssue[]} */
    let raw;
    if (values.from) {
      raw = readJson(resolve(values.from));
      for (const r of raw)
        r.triageComment ??= findTriageComment(
          /** @type {{ id: number, body?: string }[]} */ (r.comments ?? []),
        );
    } else {
      const name = repo();
      raw = JSON.parse(
        io.gh([
          "issue",
          "list",
          "-R",
          name,
          "--state",
          "open",
          "--limit",
          "500",
          "--json",
          // `comments` tells which issues need their comments read
          "number,title,body,labels,createdAt,updatedAt,url,author,comments",
        ]),
      );
      for (const r of raw)
        r.triageComment = r.comments?.length
          ? fetchTriageComment(io, name, r.number)
          : null;
    }
    const issues = buildIssues(raw, standard, io.now());
    mkdirSync(out, { recursive: true });
    writeJson(issuesFile, issues);
    /** @type {Triage} */
    const triage = existsSync(triageFile)
      ? readJson(triageFile)
      : { tranches: [], issues: {} };
    for (const i of issues) triage.issues[i.number] ??= entryOf();
    writeJson(triageFile, triage);
    const tally = (/** @type {"state" | "kind"} */ field) =>
      [...new Set(issues.map((i) => i[field]))]
        .map((v) => `${v} ${issues.filter((i) => i[field] === v).length}`)
        .join(", ");
    io.log(
      `triage: ${issues.length} open · state: ${tally("state") || "none"} · kind: ${tally("kind") || "none"}`,
    );
    return 0;
  }

  if (!existsSync(issuesFile) || !existsSync(triageFile)) {
    io.error(`triage: run \`queue\` first; ${out} has no queue`);
    return 1;
  }
  /** @type {Issue[]} */
  const issues = readJson(issuesFile);
  /** @type {Triage} */
  const triage = readJson(triageFile);

  if (command === "brief") {
    const number = Number(String(rest[0]).replace(/^#/, ""));
    const issue = issues.find((i) => i.number === number);
    if (!issue) throw new UsageError(`no open issue ${rest[0]} in the queue`);
    if (!["", "s", "m", "l"].includes(values.size))
      throw new UsageError("--size is s, m or l");
    /** @type {Record<number, string>} */
    const chosen = {};
    for (const d of values.decision) {
      const [, index, key] = /^(\d+)=([a-h])$/.exec(d) ?? [];
      if (
        !issue.decisions[Number(index) - 1]?.options.some((o) => o.key === key)
      )
        throw new UsageError(`no such decision option: ${d}`);
      chosen[Number(index)] = String(key);
    }
    const entry = entryOf(triage.issues[number]);
    if (entry.verdict !== "ready") {
      io.error(`triage: #${number} is not ready`);
      return 1;
    }
    const form = issueForms().find(
      (f) => f.file === standard.kinds[issue.kind]?.form,
    );
    const order = form?.fields.map((f) => f.label) ?? [];
    const name = values.start ? repo() : "";
    io.log(briefText(issue, entry, order, chosen, values.size));
    if (values.start) {
      // the queue may predate the last apply, so `state:ready` goes either way
      const remove = [
        "state:ready",
        ...issue.labels.filter((l) => l === "state:needs-triage"),
      ];
      io.gh([
        "issue",
        "edit",
        String(number),
        "-R",
        name,
        "--add-label",
        "state:started",
        "--remove-label",
        remove.join(","),
      ]);
      io.log(`\n#${number}: add state:started; remove ${remove.join(", ")}`);
    }
    return 0;
  }

  const problems = validate(issues, triage, standard);
  if (problems.length) {
    for (const p of problems) io.error(p);
    return 1;
  }

  if (command === "page") {
    const data = queueData(issues, triage, standard, {
      lang: values.lang,
      repo: repo(),
      now: io.now(),
    });
    const page = join(out, "page");
    // a demo that has gone or turned unsafe must not stay behind
    rmSync(join(page, "demos"), { recursive: true, force: true });
    mkdirSync(join(page, "demos"), { recursive: true });
    const template = join(io.root, TEMPLATE);
    if (existsSync(template)) copyFileSync(template, join(page, "index.html"));
    else
      writeFileSync(
        join(page, "index.html"),
        `<!doctype html>\n<meta charset="utf-8">\n<title>Triage queue</title>\n<p>The queue page template is missing: ${TEMPLATE}</p>\n<script src="queue-data.js"></script>\n`,
      );
    writeFileSync(join(page, "queue-data.js"), queueScript(data));
    for (const i of issues)
      if (i.demo && i.demoSafe)
        writeFileSync(
          join(page, "demos", `${i.number}.html`),
          demoDocument(i.demo),
        );
    io.log(`triage: page written to ${join(page, "index.html")}`);
    return 0;
  }

  const name = repo();
  let count = 0;
  for (const issue of issues) {
    const entry = entryOf(triage.issues[issue.number]);
    if (!entry.verdict) continue;
    // the queue may be older than the last apply: look again before writing,
    // so there is never a second triage comment
    const current = values.confirm
      ? {
          ...issue,
          triageComment: fetchTriageComment(io, name, issue.number),
        }
      : issue;
    for (const w of plan(
      current,
      entry,
      standard,
      triage.tranches ?? [],
      name,
    )) {
      if (values.confirm) io.gh(w.args);
      io.log(`#${issue.number}: ${w.text}`);
      count++;
    }
  }
  io.log(
    values.confirm
      ? `triage: ${count} write(s) to ${name}`
      : `triage: ${count} write(s) planned for ${name}; nothing written (--confirm writes)`,
  );
  return 0;
}

/**
 * @param {string[]} argv the arguments after the script's name
 * @param {Partial<IO>} [io]
 * @returns {number} the exit code
 */
export function main(argv, io = {}) {
  /** @type {IO} */
  const full = {
    gh: (args) =>
      execFileSync("gh", args, {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      }),
    now: () => new Date(),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
    root: REPO,
    ...io,
  };
  try {
    return run(argv, full);
  } catch (error) {
    full.error(
      `triage: ${error instanceof Error ? error.message : String(error)}`,
    );
    return error instanceof UsageError ? 2 : 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = main(process.argv.slice(2));
