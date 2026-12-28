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
 *                write to GitHub, comments in full (an entry's note is part of
 *                its comment); with --confirm, write it. An issue that changed
 *                on GitHub since `queue` is skipped
 *   node scripts/triage.mjs brief <number> [--decision <index>=<key> …]
 *                [--size s|m|l] [--start]           the brief a builder starts from;
 *                size and decisions are kept in triage.json; --start also
 *                labels the issue state:started
 *   --repo <owner>/<name>                           default: the `origin` remote
 *   --out <dir>                                     default: .triage
 *
 * The script fills in what a machine can know; judgement goes into
 * triage.json. Nothing is written to GitHub without `apply --confirm` or
 * `brief --start`. They run on the maintainer's word, or after a second reader
 * where the standard says `"writes": "reviewed"` (missing: "ask"); the script
 * cannot see either. Both write nothing when GitHub lacks a label they would add. Exit codes: 0 done, 1 a validation
 * failed or `apply --confirm` skipped an issue, 2 usage.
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
/** The key of the text before an issue's first heading. */
const INTRO = "(intro)";
const COMMENT_LIMIT = 4000;
const DEMO_LIMIT = 20 * 1024;
const VERDICTS = {
  ready: "ready to build",
  "needs-info": "needs information",
  duplicate: "duplicate",
  shipped: "already shipped",
  "out-of-scope": "out of scope",
  defer: "deferred",
};
/** The verdicts that close an issue. */
const CLOSING = /** @type {const} */ (["duplicate", "shipped", "out-of-scope"]);
/** How many entries one `gh … list` call returns at most. */
const LIMITS = { issue: 500, pr: 200, label: 500 };
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`;

/**
 * @typedef {{ form: string, label: string, ready: string[], judgement: string[] }} Kind
 * @typedef {{ kinds: Record<string, Kind>, legacy: { labels: Record<string, string>, headings: Record<string, string> } }} Standard
 * @typedef {{ id: number, body: string, at?: string }} Comment
 * @typedef {{ key: string, text: string, recommended: boolean }} Option
 * @typedef {{ question: string, options: Option[] }} Decision
 * @typedef {{ number: number, title: string, body?: string, url: string, createdAt: string,
 *   labels?: { name: string }[], author?: { login?: string } | null,
 *   comments?: RawComment[], triageComment?: Comment | null,
 *   pullRequests?: PullRequest[] }} RawIssue
 * @typedef {{ id?: number | string, body?: string, user?: { login?: string } | null,
 *   author?: { login?: string } | null, author_association?: string,
 *   authorAssociation?: string, created_at?: string, createdAt?: string,
 *   updated_at?: string }} RawComment
 * @typedef {{ author: string, association: string, createdAt: string, body: string }} Remark
 * @typedef {{ number: number, title: string, draft: boolean, url: string }} PullRequest
 * @typedef {{ number: number, title: string, url: string, ageDays: number, author: string,
 *   kind: string, state: string, size: string, priority: string, areas: string[],
 *   decision: boolean, labels: string[], component: string,
 *   sections: Record<string, string>, ready: { section: string, ok: boolean }[],
 *   decisions: Decision[], demo: string, demoSafe: boolean, similar: number[],
 *   triageComment: Comment | null, comments: Remark[],
 *   pullRequests: PullRequest[] }} Issue
 * @typedef {{ verdict: string, scope: string, duplicateOf: number | null, missing: string[],
 *   judgement: boolean[], size: string, benefit: string, dependsOn: number[],
 *   tranche: string, note: string, kind: string, decided: Record<string, string>,
 *   waive?: { section: string, reason: string }[] }} Entry
 *   `decided`: the maintainer's picks, decision index (from 1) → option key
 * @typedef {{ id: string, title: string, why: string }} Tranche
 * @typedef {{ tranches: Tranche[], issues: Record<string, Partial<Entry>> }} Triage
 * @typedef {{ gh: (args: string[]) => string, now: () => Date,
 *   log: (line: string) => void, error: (line: string) => void, root: string }} IO
 * @typedef {{ text: string, args: string[], adds?: string[], body?: string }} Write
 *   `body`: the comment the write makes public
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
    kind: "",
    decided: {},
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
 * heading inside a code fence is code. Empty answers are left out. A `##`
 * without text of its own takes the text of the `###` below it; of those, a
 * heading the standard knows also stays a section of its own.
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
  const known = new Set([
    ...Object.values(standard.kinds).flatMap((k) => k.ready),
    ...Object.values(standard.legacy.headings),
    "Demo",
  ]);
  // nothing is deeper than the intro
  let block = { title: "", heading: INTRO, level: 9, text: "" };
  const blocks = [block];
  /** @type {string[]} */
  let lines = [];
  let fence = "";
  const close = () => {
    const text = lines.join("\n").trim();
    lines = [];
    if (text !== "_No response_") block.text = text;
  };
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = "";
    }
    const head = fence ? null : /^(#{2,3})[ \t]+(.+?)[ \t]*$/.exec(line);
    if (head?.[1] && head[2]) {
      close();
      block = {
        title: head[2],
        heading: renamed.get(head[2].toLowerCase()) ?? head[2],
        level: head[1].length,
        text: "",
      };
      blocks.push(block);
    } else lines.push(line);
  }
  close();

  /** @type {Record<string, string>} */
  const sections = {};
  const folded = new Set();
  blocks.forEach((b, at) => {
    if (folded.has(b)) return;
    let { text } = b;
    if (!text) {
      const rest = blocks.slice(at + 1);
      const end = rest.findIndex((r) => r.level <= b.level);
      const below = rest
        .slice(0, end < 0 ? undefined : end)
        // under a heading nobody knows, a known one is only a section of its own
        .filter(
          (r) => r.text && (known.has(b.heading) || !known.has(r.heading)),
        );
      for (const r of below) if (!known.has(r.heading)) folded.add(r);
      text = below.map((r) => `### ${r.title}\n\n${r.text}`).join("\n\n");
    }
    if (!text) return;
    const before = sections[b.heading];
    sections[b.heading] = before ? `${before}\n\n${text}` : text;
  });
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

/**
 * Decisions written before the standard: a question line followed by
 * bullets, or bullets that carry their own `a)` keys. Any other shape gives
 * nothing: a wrong decision is worse than none.
 * @param {string} text
 * @returns {Decision[]}
 */
export function parseOldDecisions(text) {
  /** @type {{ question: string[], bullets: string[] }[]} */
  const blocks = [];
  let block = {
    question: /** @type {string[]} */ ([]),
    bullets: /** @type {string[]} */ ([]),
  };
  let gap = false;
  for (const line of text.split("\n")) {
    const bullet = /^[-*][ \t]+(.*)$/.exec(line);
    if (!line.trim()) gap = true;
    else if (bullet) {
      if (!block.bullets.length) blocks.push(block);
      block.bullets.push(bullet[1] ?? "");
      gap = false;
    } else if (block.bullets.length && /^\s/.test(line)) {
      block.bullets[block.bullets.length - 1] += ` ${line.trim()}`;
    } else {
      // a new paragraph, or prose after the bullets, starts the next question
      if (block.bullets.length || gap) block = { question: [], bullets: [] };
      block.question.push(line.trim());
      gap = false;
    }
  }
  const decisions = blocks.flatMap(({ question, bullets }) => {
    if (bullets.length < 2) return [];
    const parts = bullets.map((b) => {
      const m = /^(?:\*\*)?\(?([a-h])\)(?:\*\*)?[ \t]+(.*)$/.exec(b.trim());
      return { key: m?.[1] ?? "", text: (m?.[2] ?? b).trim() };
    });
    const keyed = parts.every((p, i) => p.key === "abcdefgh"[i]);
    if (!keyed && (!question.length || bullets.length > 8)) return [];
    return [
      {
        question: question.join(" ") || "Options",
        options: parts.map((p, i) => ({
          key: "abcdefgh"[i] ?? "",
          text: p.text,
          recommended: /\(recommended/i.test(p.text),
        })),
      },
    ];
  });
  if (decisions.length) return decisions;
  // numbered questions count when each brings its own options
  const numbered = parseDecisions(text);
  return numbered.every((d) => d.options.length > 1) ? numbered : [];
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
 * request to anywhere, and small. A browser reads `https:/host` as
 * `https://host`, so the scheme alone is refused.
 * @param {string} demo
 */
export function isSafeDemo(demo) {
  return (
    Buffer.byteLength(demo) <= DEMO_LIMIT &&
    !/<script|[\s/"']on[a-z]+\s*=|https?:|@import|url\(|<(?:img|iframe|object|embed|link)\b/i.test(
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
 * @param {Record<string, string>} sections
 * @param {string} kind
 * @param {Standard} standard
 */
function readySections(sections, kind, standard) {
  return (standard.kinds[kind]?.ready ?? []).map((section) => ({
    section,
    ok: Boolean(sections[section]),
  }));
}

/**
 * The issue as triage judges it: the entry's `kind` wins over the labels', and
 * the ready sections are those of that kind.
 * @param {Issue} issue
 * @param {Partial<Entry>} raw
 * @param {Standard} standard
 * @returns {Issue}
 */
export function judgedAs(issue, raw, standard) {
  const kind =
    raw.kind && Object.hasOwn(standard.kinds, raw.kind) ? raw.kind : issue.kind;
  return {
    ...issue,
    kind,
    ready: readySections(issue.sections, kind, standard),
  };
}

/**
 * What was said on an issue after it was filed, the triage comment left out.
 * Reads the shapes of the REST API and of `gh issue list`.
 * @param {RawComment[]} comments
 * @param {Comment | null} [triage]
 * @returns {Remark[]}
 */
function remarks(comments, triage) {
  return comments
    .filter((c) => c.body && !(triage && c.id === triage.id))
    .map((c) => ({
      author: c.user?.login ?? c.author?.login ?? "",
      association: c.author_association ?? c.authorAssociation ?? "",
      createdAt: c.created_at ?? c.createdAt ?? "",
      body: (c.body ?? "").slice(0, COMMENT_LIMIT),
    }));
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
      ready: readySections(sections, meta.kind, standard),
      decisions: (/^#{2,3}[ \t]+Decisions for the maintainer[ \t\r]*$/im.test(
        r.body ?? "",
      )
        ? parseDecisions
        : parseOldDecisions)(sections["Decisions for the maintainer"] ?? ""),
      demo,
      demoSafe: isSafeDemo(demo),
      similar: /** @type {number[]} */ ([]),
      triageComment: r.triageComment ?? null,
      comments: remarks(r.comments ?? [], r.triageComment),
      pullRequests: r.pullRequests ?? [],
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
 * @param {RawComment[]} comments
 * @returns {Comment | null}
 */
export function findTriageComment(comments) {
  const found = comments.find(
    (c) =>
      c.body?.startsWith(MARKER) &&
      (!c.author_association ||
        ["OWNER", "MEMBER", "COLLABORATOR"].includes(c.author_association)),
  );
  return found
    ? {
        id: Number(found.id),
        body: found.body ?? "",
        // when triage last wrote it: an answer is a comment after that
        at: found.updated_at ?? found.created_at ?? found.createdAt ?? "",
      }
    : null;
}

/**
 * The verdict a triage comment states, when it is one that closes the issue.
 * @param {Comment | null} comment
 */
function closedAs(comment) {
  const said = /^\*\*Triage\*\* · .* · (.+?)\s*$/m.exec(
    comment?.body ?? "",
  )?.[1];
  return CLOSING.map((v) => VERDICTS[v]).find((text) => text === said) ?? "";
}

/**
 * What differs between the issue as the queue read it and as GitHub has it
 * now, in the labels triage writes and in being open. Empty: nothing.
 * @param {string[]} was the labels of the snapshot
 * @param {string[] | undefined} now undefined: no longer among the open issues
 */
function changes(was, now) {
  if (!now) return "closed";
  return ["state:", "size:", "kind:"]
    .flatMap((prefix) => {
      const [a, b] = [was, now].map(
        (labels) =>
          labels
            .filter((l) => l.startsWith(prefix))
            .sort()
            .join(" + ") || `no ${prefix}*`,
      );
      return a === b ? [] : [`${a} → ${b}`];
    })
    .join(", ");
}

/**
 * One `gh … list` call; says so when there may be more than it returned.
 * @param {IO} io @param {keyof typeof LIMITS} what @param {string} repo
 * @param {string} fields @param {string[]} [filter]
 */
function ghList(io, what, repo, fields, filter = []) {
  const limit = LIMITS[what];
  const list = JSON.parse(
    io.gh([
      what,
      "list",
      "-R",
      repo,
      ...filter,
      "--limit",
      String(limit),
      "--json",
      fields,
    ]),
  );
  if (list.length >= limit)
    io.error(
      `triage: warning: \`gh ${what} list\` returned its limit of ${limit}; the rest was not read`,
    );
  return list;
}

/**
 * @param {IO} io @param {string} repo @param {number} number
 * @returns {RawComment[]}
 */
function fetchComments(io, repo, number) {
  const pages = JSON.parse(
    io.gh([
      "api",
      `repos/${repo}/issues/${number}/comments`,
      "--paginate",
      "--slurp",
    ]),
  );
  return pages.flat();
}

/** @param {IO} io @param {string} repo @returns {Map<number, PullRequest[]>} by issue */
function fetchPullRequests(io, repo) {
  /** @type {{ number: number, title: string, isDraft: boolean, url: string,
   *   closingIssuesReferences?: { number: number, url?: string }[] }[]} */
  const list = ghList(
    io,
    "pr",
    repo,
    "number,title,isDraft,url,closingIssuesReferences",
    ["--state", "open"],
  );
  /** @type {Map<number, PullRequest[]>} */
  const by = new Map();
  for (const { number, title, isDraft, url, closingIssuesReferences } of list)
    for (const ref of closingIssuesReferences ?? []) {
      // a reference to another repository's issue of the same number is not ours
      if (ref.url && !ref.url.includes(`/${repo}/`)) continue;
      const pr = { number, title, draft: isDraft, url };
      by.set(ref.number, [...(by.get(ref.number) ?? []), pr]);
    }
  return by;
}

/**
 * Whether GitHub has every label the writes would add; says so when not, as
 * `gh` would fail halfway through.
 * @param {IO} io @param {string} repo @param {Write[]} writes
 */
function labelsExist(io, repo, writes) {
  /** @type {{ name: string }[]} */
  const list = ghList(io, "label", repo, "name");
  const have = new Set(list.map((l) => l.name.toLowerCase()));
  const missing = [...new Set(writes.flatMap((w) => w.adds ?? []))].filter(
    (l) => !have.has(l.toLowerCase()),
  );
  if (!missing.length) return true;
  io.error(`triage: ${repo} lacks the label(s) ${missing.join(", ")}`);
  io.error("create them first: node scripts/issue-labels.mjs --apply");
  return false;
}

/**
 * Whether the issue has the option `key` at its decision `index` (from 1).
 * @param {Issue} issue @param {string | undefined} index @param {unknown} key
 */
function hasOption(issue, index, key) {
  return Boolean(
    issue.decisions[Number(index) - 1]?.options.some((o) => o.key === key),
  );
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
  for (const found of issues) {
    const issue = judgedAs(
      found,
      triage.issues?.[found.number] ?? {},
      standard,
    );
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
    if (e.kind && !Object.hasOwn(standard.kinds, e.kind))
      say(`unknown kind "${e.kind}"`);
    if (!["core", "brand", "product", ""].includes(e.scope))
      say(`unknown scope "${e.scope}"`);
    if (!["s", "m", "l", ""].includes(e.size)) say(`unknown size "${e.size}"`);
    if ((e.benefit ?? "").length > 140)
      say("benefit is longer than 140 characters");
    if (e.verdict === "shipped" && !e.note)
      say("shipped needs a note saying where");
    if (e.verdict === "out-of-scope" && !e.note)
      say("out-of-scope needs a note saying why");
    if (!e.decided || typeof e.decided !== "object" || Array.isArray(e.decided))
      say("decided maps a decision's index to an option's key");
    else
      for (const [index, key] of Object.entries(e.decided))
        if (!hasOption(issue, index, key))
          say(`decided names no such option: ${index} → ${key}`);
    if (e.verdict === "ready") {
      if (!kind) say("ready needs a kind (set kind in the entry)");
      if (Array.isArray(e.judgement) && e.judgement.includes(false) && !e.note)
        say("ready with an open judgement line needs the reason in note");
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
    else if (
      e.verdict === "duplicate" &&
      triage.issues[Number(e.duplicateOf)]?.verdict === "duplicate"
    )
      say(`duplicateOf #${e.duplicateOf} is itself judged a duplicate`);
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
  const { kind, ready } = judgedAs(issue, e, standard);
  const verdict =
    VERDICTS[/** @type {keyof typeof VERDICTS} */ (e.verdict)] ??
    "not yet judged";
  const size = e.size ? e.size.toUpperCase() : "open";
  const box = (/** @type {boolean} */ ok) => (ok ? "- [x]" : "- [ ]");
  const sections = ready.map(({ section, ok }) => {
    if (ok) return `${box(ok)} ${section}`;
    const reason = e.waive?.find((w) => w.section === section)?.reason;
    return `${box(ok)} ${section}: ${reason ? `waived, ${reason}` : "missing"}`;
  });
  const judgement = (standard.kinds[kind]?.judgement ?? []).flatMap(
    (text, i) =>
      typeof e.judgement[i] === "boolean"
        ? [`${box(e.judgement[i])} ${text}`]
        : [],
  );
  const block = (/** @type {string} */ title, /** @type {string[]} */ lines) =>
    lines.length ? [`**${title}**`, ...lines].join("\n") : "";
  const title = tranches.find((t) => t.id === e.tranche)?.title ?? e.tranche;
  const decided = Object.entries(e.decided ?? {}).map((d) => d.join(" → "));
  const facts = [
    decided.length ? `Decided: ${decided.join(", ")}` : "",
    e.verdict === "duplicate" ? `**Folds into** #${e.duplicateOf}` : "",
    e.dependsOn.length
      ? `**Depends on** ${e.dependsOn.map((n) => `#${n}`).join(", ")}`
      : "",
    title ? `**Tranche** ${title}` : "",
  ];
  return [
    `${MARKER}\n**Triage** · ${kind} · size ${size} · ${verdict}`,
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
  if (CLOSING.some((v) => v === verdict)) return "closed";
  if (verdict === "defer") return "deferred";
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
      body,
      args: ["issue", "comment", n, "-R", repo, "--body", body],
    });
  else if (have.body.replace(/\r\n/g, "\n").trim() !== body.trim())
    writes.push({
      text: "edit the triage comment",
      body,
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
  const kind = standard.kinds[judgedAs(issue, e, standard).kind]?.label ?? "";
  const add = [state, size, kind].filter((l) => l && !issue.labels.includes(l));
  const remove = issue.labels.filter(
    (l) =>
      (l.startsWith("state:") && l !== state) ||
      (size && l.startsWith("size:") && l !== size) ||
      (e.kind && kind && l.startsWith("kind:") && l !== kind),
  );
  if (add.length || remove.length)
    writes.push({
      adds: add,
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

  if (proposed === "closed") {
    const reason = e.verdict === "shipped" ? "completed" : "not planned";
    writes.push({
      text:
        e.verdict === "duplicate"
          ? `close as ${reason}, folded into #${e.duplicateOf}`
          : `close as ${reason}`,
      args: ["issue", "close", n, "-R", repo, "--reason", reason],
    });
  }
  return writes;
}

/**
 * The order to start a list in: an issue after those of the list it depends
 * on, then by priority, then the older number. A cycle is cut at its best
 * member, once everything the cycle itself waits for is out.
 * @template {{ number: number, priority: string }} T
 * @param {T[]} list
 * @param {(item: T) => number[]} dependsOn
 * @returns {T[]}
 */
export function startOrder(list, dependsOn) {
  const rank = (/** @type {T} */ i) => i.priority || "p9";
  const left = [...list].sort(
    (a, b) => rank(a).localeCompare(rank(b)) || a.number - b.number,
  );
  /** @type {T[]} */
  const out = [];
  while (left.length) {
    const by = new Map(left.map((i) => [i.number, i]));
    // everything still left that has to land before an item
    const before = (/** @type {T | undefined} */ item) => {
      /** @type {Set<number>} */
      const seen = new Set();
      const todo = item ? [item] : [];
      for (const i of todo)
        for (const n of dependsOn(i)) {
          const next = by.get(n);
          if (!next || seen.has(n)) continue;
          seen.add(n);
          todo.push(next);
        }
      return seen;
    };
    // free, or waiting only for members of its own cycle
    const at = left.findIndex((i) =>
      [...before(i)].every((n) => before(by.get(n)).has(i.number)),
    );
    out.push(...left.splice(at, 1));
  }
  return out;
}

/**
 * What the queue page reads.
 * @param {Issue[]} found
 * @param {Triage} triage
 * @param {Standard} standard
 * @param {{ lang: string, repo: string, now: Date, readAt?: string }} meta
 *   `readAt`: when `queue` read the issues
 */
export function queueData(found, triage, standard, meta) {
  const { lang, repo, now, readAt } = meta;
  const tranches = triage.tranches ?? [];
  const entry = (/** @type {number} */ n) => entryOf(triage.issues[n]);
  const depends = (/** @type {Issue} */ i) => entry(i.number).dependsOn;
  const judged = found.map((i) => judgedAs(i, entry(i.number), standard));
  // the page lists the loose ready issues as they come here: sort those among
  // their own places and leave the rest of the queue as it was
  const loose = (/** @type {Issue} */ i) =>
    entry(i.number).verdict === "ready" && !entry(i.number).tranche;
  const sorted = startOrder(judged.filter(loose), depends);
  const issues = judged.map((i) =>
    loose(i) ? /** @type {Issue} */ (sorted.shift()) : i,
  );
  const entries = issues.map((i) => entry(i.number));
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
    readAt: readAt || now.toISOString(),
    counts: { byState: count("state"), byKind: count("kind") },
    tranches: tranches.map(({ id, title, why }) => ({
      id,
      title,
      why,
      issues: startOrder(
        issues.filter((i) => entry(i.number).tranche === id),
        depends,
      ).map((i) => i.number),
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
          sections: i.ready.map((r) => {
            const reason = e.waive?.find(
              (w) => w.section === r.section,
            )?.reason;
            return !r.ok && reason ? { ...r, waived: reason } : r;
          }),
          judgement: (standard.kinds[i.kind]?.judgement ?? []).map(
            (text, j) => ({ text, ok: e.judgement[j] === true }),
          ),
        },
        decisions: i.decisions,
        decided: e.decided,
        pullRequests: i.pullRequests ?? [],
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

/**
 * The demo as a page that may load nothing. In a full document the policy goes
 * before everything else: the parser opens the head for it, then takes the
 * document's own `<html>` and head into that.
 * @param {string} demo
 */
function demoDocument(demo) {
  if (/^\s*<(?:!doctype|html)\b/i.test(demo))
    return `<!doctype html>\n${CSP}\n${demo.replace(/^\s*<!doctype[^>]*>\s*/i, "")}\n`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${CSP}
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
 */
export function briefText(issue, raw, order) {
  const e = entryOf(raw);
  const s = issue.sections;
  const intro = s[INTRO] ?? "";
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
    const picked = e.decided?.[i + 1];
    // the question may have been rewritten since it was decided
    const key = d.options.some((o) => o.key === picked) ? picked : "";
    const pick = d.options.find((o) => (key ? o.key === key : o.recommended));
    if (pick)
      decided.push(
        `${i + 1}. ${d.question} → ${pick.key}) ${pick.text}${key ? "" : " (recommended, not yet decided)"}`,
      );
    // an option's own text says when it is the recommended one
    if (!key)
      open.push(
        `- Undecided: ${i + 1}. ${d.question}`,
        ...d.options.map((o) => `  - ${o.key}) ${o.text}`),
      );
  });
  const layer = s["Layer"] || e.scope || "open";
  return [
    `# #${issue.number} ${issue.title}\n\n${issue.url}`,
    `Kind: ${issue.kind} · Size: ${(e.size || issue.size).toUpperCase() || "open"} · Layer: ${layer}`,
    section("Goal", s["Use case"] || intro),
    section("From the issue", s["Use case"] ? intro : ""),
    section("What exists and falls short", s["What was tried"] ?? ""),
    section("Triage note", e.note),
    // an answer to a question of triage is a comment, not a section
    section(
      "Said on the issue",
      (issue.comments ?? [])
        .map((c) =>
          [`${c.author || "someone"}, ${c.createdAt.slice(0, 10)}:`]
            .concat(c.body.trim().split("\n"))
            .map((line) => `> ${line}`.trimEnd())
            .join("\n"),
        )
        .join("\n\n"),
    ),
    section(
      "Open pull requests",
      (issue.pullRequests ?? [])
        .map(
          (p) =>
            `- #${p.number} ${p.title}${p.draft ? " (draft)" : ""}: ${p.url}`,
        )
        .join("\n"),
    ),
    ...order
      .filter((h) => !shown.includes(h))
      .map((h) => section(h, s[h] ?? "")),
    section(
      "Also in the issue",
      Object.entries(s)
        .filter(([h]) => h !== INTRO && ![...shown, ...order].includes(h))
        .map(([h, text]) => `### ${h}\n\n${text}`)
        .join("\n\n"),
    ),
    section("Decided", decided.join("\n")),
    // options that could not be read still reach the builder, as written
    issue.decisions.length
      ? ""
      : section(
          "Decisions for the maintainer",
          s["Decisions for the maintainer"] ?? "",
        ),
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
      prints the public writes, comments in full; --confirm writes them.
      An entry's note is part of its public comment.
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
    const readAt = io.now();
    if (values.from) {
      raw = readJson(resolve(values.from));
      for (const r of raw)
        r.triageComment ??= findTriageComment(r.comments ?? []);
    } else {
      const name = repo();
      /** @type {RawIssue[]} */
      const listed = ghList(
        io,
        "issue",
        name,
        // `comments` tells which issues need their comments read
        "number,title,body,labels,createdAt,updatedAt,url,author,comments",
        ["--state", "open"],
      );
      raw = listed;
      const pulls = fetchPullRequests(io, name);
      for (const r of listed) {
        r.comments = r.comments?.length
          ? fetchComments(io, name, r.number)
          : [];
        r.triageComment = findTriageComment(r.comments);
        r.pullRequests = pulls.get(r.number) ?? [];
      }
    }
    const issues = buildIssues(raw, standard, readAt);
    mkdirSync(out, { recursive: true });
    writeJson(issuesFile, { readAt: readAt.toISOString(), issues });
    /** @type {Triage} */
    const triage = existsSync(triageFile)
      ? readJson(triageFile)
      : { tranches: [], issues: {} };
    for (const i of issues) {
      const entry = (triage.issues[i.number] ??= entryOf());
      // triage asked for information, and someone has written since: the
      // verdict stood on what was missing then. What was asked stays in
      // `missing`, so the next judge can hold the answer against it.
      const asked = i.triageComment?.at ?? "";
      if (
        entry.verdict === "needs-info" &&
        asked &&
        i.comments.some((c) => c.createdAt > asked)
      ) {
        entry.verdict = "";
        io.log(
          `#${i.number}: answered since triage asked for information; its verdict is cleared, read its comments and judge it again`,
        );
        continue;
      }
      // open, though triage closed it: a person reopened it, and the entry that
      // closed it must not do so again. Any other verdict is newer than that.
      const said = closedAs(i.triageComment);
      if (!said || !CLOSING.some((v) => v === entry.verdict)) continue;
      entry.verdict = "";
      entry.note = "";
      io.log(
        `#${i.number}: reopened after triage closed it (${said}); its verdict and note are cleared, judge it again`,
      );
    }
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
  /** @type {Issue[] | { readAt: string, issues: Issue[] }} */
  const snapshot = readJson(issuesFile);
  // a file from before `readAt` is the bare list
  const { issues, readAt } = Array.isArray(snapshot)
    ? { issues: snapshot, readAt: "" }
    : snapshot;
  /** @type {Triage} */
  const triage = readJson(triageFile);

  if (command === "brief") {
    const number = Number(String(rest[0]).replace(/^#/, ""));
    const listed = issues.find((i) => i.number === number);
    if (!listed) throw new UsageError(`no open issue ${rest[0]} in the queue`);
    const issue = judgedAs(listed, triage.issues[number] ?? {}, standard);
    if (!["", "s", "m", "l"].includes(values.size))
      throw new UsageError("--size is s, m or l");
    /** @type {Record<string, string>} */
    const chosen = {};
    for (const d of values.decision) {
      const [, index, key] = /^(\d+)=([a-h])$/.exec(d) ?? [];
      if (!hasOption(issue, index, key))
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
    if (
      values.start &&
      !labelsExist(io, name, [{ text: "", args: [], adds: ["state:started"] }])
    )
      return 1;
    // the queue may predate the last apply: ask GitHub which states to remove
    /** @type {{ labels: { name: string }[] }} */
    const current = values.start
      ? JSON.parse(
          io.gh([
            "issue",
            "view",
            String(number),
            "-R",
            name,
            "--json",
            "labels",
          ]),
        )
      : { labels: [] };
    if (values.size || values.decision.length) {
      if (values.size) entry.size = values.size;
      entry.decided = { ...entry.decided, ...chosen };
      triage.issues[number] = entry;
      writeJson(triageFile, triage);
    }
    io.log(briefText(issue, entry, order));
    if (values.start) {
      const remove = current.labels
        .map((l) => l.name)
        .filter((l) => l.startsWith("state:") && l !== "state:started");
      io.gh([
        "issue",
        "edit",
        String(number),
        "-R",
        name,
        "--add-label",
        "state:started",
        ...(remove.length ? ["--remove-label", remove.join(",")] : []),
      ]);
      io.log(
        `\n#${number}: add state:started${remove.length ? `; remove ${remove.join(", ")}` : ""}`,
      );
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
      readAt,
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
  const planned = issues.flatMap((issue) => {
    const entry = entryOf(triage.issues[issue.number]);
    if (!entry.verdict) return [];
    // the queue may be older than the last apply: look again before writing,
    // so there is never a second triage comment
    const current = values.confirm
      ? {
          ...issue,
          triageComment: findTriageComment(
            fetchComments(io, name, issue.number),
          ),
        }
      : issue;
    const writes = plan(current, entry, standard, triage.tranches ?? [], name);
    return writes.length ? [{ issue, current, writes }] : [];
  });

  // the labels and the open state as they are now, read last before writing
  /** @type {Map<number, string[]> | null} */
  let live = null;
  if (planned.length)
    try {
      /** @type {{ number: number, labels: { name: string }[] }[]} */
      const list = ghList(io, "issue", name, "number,labels", [
        "--state",
        "open",
      ]);
      live = new Map(list.map((i) => [i.number, i.labels.map((l) => l.name)]));
    } catch (error) {
      if (values.confirm) throw error;
      io.error("triage: GitHub could not be read; the plan is the queue's");
    }
  /** @type {(Write & { number: number })[]} */
  const writes = [];
  let skipped = 0;
  for (const { issue, current, writes: own } of planned) {
    const { number } = issue;
    const differs = [
      live ? changes(issue.labels, live.get(number)) : "",
      // closed by an apply after the queue was read, and open again
      closedAs(current.triageComment) &&
      current.triageComment?.body !== issue.triageComment?.body
        ? "reopened after triage closed it"
        : "",
    ].filter(Boolean);
    if (differs.length) {
      skipped++;
      io.log(
        `#${number}: skipped (${differs.join(", ")}): changed on GitHub since the queue was read; run queue again`,
      );
    } else writes.push(...own.map((w) => ({ ...w, number })));
  }

  if (values.confirm && !labelsExist(io, name, writes)) return 1;
  for (const w of writes) {
    if (values.confirm) io.gh(w.args);
    io.log(`#${w.number}: ${w.text}`);
    if (!values.confirm && w.body) io.log(w.body.replace(/^(?=.)/gm, "    "));
  }
  const count = writes.length;
  const but = skipped ? `, ${skipped} issue(s) skipped` : "";
  io.log(
    values.confirm
      ? `triage: ${count} write(s) to ${name}${but}`
      : `triage: ${count} write(s) planned for ${name}${but}; nothing written (--confirm writes)`,
  );
  return values.confirm && skipped ? 1 : 0;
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
