#!/usr/bin/env node
/**
 * gap: records that Aurora lacks something, drafts the public issue for it,
 * checks that the draft gives nothing of the app away, and builds the page the
 * person decides on. Plain Node, no dependencies.
 *
 *   pnpm exec aurora-skills gap <command>      (run from the app's root)
 *
 * The library's repository is public and its history stays, so nothing goes
 * out without a person's yes for the one text they were shown, unless the
 * app's person has settled it for all of them (below). `gap file` has two
 * ways in. With `--approved '<their words>' --shown <hash>` the agent
 * they are talking to files after that yes: it names the text it showed, and
 * the words and the time stay with the record. Without them the person files
 * from their own terminal: the command prints the complete text and asks for
 * the slug. The hash ties the steps together: it covers repository, title,
 * labels and body, and an edit after `gap read` or `gap present` makes it
 * differ. A yes for a text that is no longer the draft files nothing, also
 * after the page was built again. What no local command can check is that
 * the words are the person's and that they saw that page: the record keeps
 * both claims, so they can be held against the conversation later.
 *
 * The one switch: `.aurora/settings.json` with `"filing": "reviewed"` (without
 * it: "ask"). Then a third way is open, `--verified '<how it was seen on the
 * newest release>' --reviewed '<what the second reader found>' --shown <hash>`:
 * a text somebody other than its writer has read files without a yes of its
 * own. The person sets it; every other gate stays.
 *
 * The record (`.aurora/gaps/<slug>/gap.json`) is described in
 * references/record.md, the page's data in assets/example/gap-data.js. Exit
 * codes: 0 done, 1 a check failed, 2 a usage error or a refusal.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = join(HERE, "..", "assets", "presentation", "index.html");
const PACKAGE = join("node_modules", "@aurora", "svelte");
const TERMS = join(".aurora", "private-terms.txt");
const SETTINGS = join(".aurora", "settings.json");
const DEMO = "demo.html";
const DEMO_BYTES = 20 * 1024;
const MAX_MATCHES = 10;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_LENGTH = 48;
const SHOT = /^shots\/(?!.*\.\.)[^\\]+$/;
const READ_LENGTH = 240;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const LANG = /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2}$/i;
const VERSION = /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/;
/** How much of the draft's hash a person compares. */
const HASH_SHOWN = 12;
/** A person's yes is a sentence or two, quoted; not a conversation. */
const APPROVAL_LENGTH = 500;

/**
 * What agent tools set in the shells they open. Without `--approved` they
 * stop the command: that way in is the person's own terminal. Best effort: a
 * tool that sets none of these passes. The weight of that gate is the printed
 * text and the typed slug.
 */
const AGENT_MARKERS = [
  "CLAUDECODE",
  "CURSOR_AGENT",
  "GEMINI_CLI",
  "CODEX_SANDBOX",
  "CODEX_SANDBOX_NETWORK_DISABLED",
  "OPENCODE",
  "AGENT",
];

/**
 * What build systems set. A build never files, on either way in: nobody is
 * there to have said yes. Best effort, like the list above.
 */
const BUILD_MARKERS = [
  "CI",
  "GITHUB_ACTIONS",
  "GITLAB_CI",
  "TF_BUILD",
  "CODEBUILD_BUILD_ID",
  "BUILDKITE",
  "CIRCLECI",
  "JENKINS_URL",
  "TEAMCITY_VERSION",
];

const USAGE = `Usage: aurora-skills gap <command>   (from the app's root)

  new <slug> --kind request|change|defect|refinement|skill [--lang <code>] [--repo <owner>/<name>]
      [--from <file.json>]
                        start a record in .aurora/gaps/<slug>/; --from fills it with the
                        summary, private and public parts of a file and says what is missing
  terms [--seed] [--write]
                        count the private terms; propose some; add them to the file
  check <slug>          check the record and the draft, and write issue.md
  read <slug> "<sentence>"
                        after reading issue.md as a stranger: what they could tell from it,
                        in at most ${READ_LENGTH} characters
  present <slug> [--hosted] [--out <dir>]
                        build the page for the person; --hosted leaves the app's context out
                        and refuses while the privacy check finds anything
  file <slug> --approved '<the person's words>' --shown <hash> [--reply <file.md>]
                        after the person said yes to the text you showed them (the hash
                        under the draft): file the issue, or post the answer, and keep
                        their words and the time with the record
  file <slug> --verified '<how, on which release>' --reviewed '<what the second reader found>'
      --shown <hash>    only where the person set "filing": "reviewed" in .aurora/settings.json:
                        file a text that a reader other than its writer has cleared; an
                        answer (--reply) takes --reviewed and --shown
  file <slug> [--reply <file.md>]
                        the same from the person's own terminal: prints the text, asks to confirm
  filed <slug> <issue-url|number>
                        record an issue the person filed through the form
  join <slug> <issue-url|number>
                        somebody reported this before: tie the record to that issue, from a
                        draft too. It posts nothing; what the issue lacks goes there with
                        file <slug> --reply <file.md>
  keep <slug>           the gap stays private
  status [--json]       every record and its issue
  -h, --help            print this usage`;

/** Ends a command with a message: 1 for a failed check, 2 for a refusal. */
class Stop extends Error {
  /** @param {string} message */
  constructor(message, code = 2) {
    super(message);
    this.code = code;
  }
}

// ── the shape of a record ───────────────────────────────────────────────────

/**
 * A shape is "string", "number", "boolean" (null: not said), "any" (written by
 * the commands), an array of allowed words, `{ list }` or `{ fields }`.
 */
const list = (/** @type {any} */ of) => ({ list: of });
const object = (/** @type {Record<string, any>} */ fields) => ({ fields });

/** A part holds parts, so its shape refers to itself. */
const PART = object({
  n: "number",
  name: "string",
  role: "string",
  optional: "boolean",
  layout: ["row"],
});
PART.fields.children = list(PART);

const STATES = list(object({ name: "string", shows: "string" }));
const API = object({
  code: "string",
  props: list(
    object({
      name: "string",
      type: "string",
      default: "string",
      does: "string",
    }),
  ),
});
const DECISIONS = list(
  object({
    question: "string",
    options: list(
      object({
        key: "string",
        what: "string",
        why: "string",
        recommended: "boolean",
      }),
    ),
  }),
);
const UPGRADE = object({ breaking: "boolean", notes: "string" });
const SIZE = ["s", "m", "l"];

/** The words of a verdict, as the draft says them. */
const VERDICTS = {
  lacks: "Lacks it",
  bends: "Had to be bent",
  "wrong-job": "Wrong job",
};

/** The dropdowns of the forms: the record's word and the form's option. */
export const OPTIONS = {
  layer: {
    core: "Core (any app)",
    brand: "Brand (a theme decides it)",
    product: "Product (one app's composition)",
    unsure: "Not sure",
  },
  breaking: {
    no: "No: additive, the default stays",
    default: "Yes: the default look or behaviour changes",
    name: "Yes: a name or type changes",
    unsure: "Not sure",
  },
  defectKind: {
    behaviour: "Behaviour or logic",
    accessibility: "Accessibility (keyboard, screen reader, contrast, motion)",
    layout: "Layout at some width",
    visual: "Visual or theme",
    types: "Types or packaging",
    docs: "Docs, skills or generated files",
  },
  reach: {
    preset: "A new preset or prop; the default stays",
    default: "The default changes",
    token: "A token changes for every component that uses it",
    unsure: "Not sure",
  },
};

const TRIED = list(
  object({
    component: "string",
    what: "string",
    verdict: Object.keys(VERDICTS),
    why: "string",
  }),
);
const COMMON = {
  title: "string",
  component: "string",
  useCase: "string",
  tried: TRIED,
};

// ── the draft's text ────────────────────────────────────────────────────────

const DEMO_SUMMARY = "<summary>Demo (HTML and CSS, made-up data)</summary>";
const STATES_HEAD = "| State | Shows |";

/** Continuation lines indented, so a list item keeps its paragraphs and code. */
const hang = (/** @type {string} */ s, width = 2) =>
  s.trim().replace(/\n(?=[^\n])/g, `\n${" ".repeat(width)}`);
const sentence = (/** @type {string} */ s) =>
  !s.trim() || /[.!?:;…`]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`;
const join2 = (/** @type {string[]} */ parts) =>
  parts.filter(Boolean).join(" ");

/** A fence longer than any run of backticks inside it, so nothing escapes. */
function fence(/** @type {string} */ language, /** @type {string} */ code) {
  const runs = code.match(/`{3,}/g) ?? [];
  const ticks = "`".repeat(Math.max(3, ...runs.map((r) => r.length + 1)));
  return `${ticks}${language}\n${code.trim()}\n${ticks}`;
}

const text = (/** @type {string} */ field) => (/** @type {any} */ p) =>
  p[field].trim();
const option =
  (/** @type {keyof typeof OPTIONS} */ field) => (/** @type {any} */ p) =>
    /** @type {Record<string, string>} */ (OPTIONS[field])[p[field]] ?? "";
const bullets = (/** @type {string} */ field) => (/** @type {any} */ p) =>
  p[field]
    .filter((/** @type {string} */ l) => l.trim())
    .map((/** @type {string} */ l) => `- ${hang(l)}`)
    .join("\n");

const render = {
  tried: (/** @type {any} */ p) =>
    p.tried
      .map((/** @type {any} */ t) => {
        const name = t.component.trim() ? `**${t.component.trim()}**:` : "";
        const verdict =
          /** @type {Record<string, string>} */ (VERDICTS)[t.verdict] ?? "";
        const why = join2([
          verdict && (t.why.trim() ? `${verdict}:` : `${verdict}.`),
          t.why,
        ]);
        return `- ${hang(join2([name, sentence(t.what), why]))}`;
      })
      .join("\n"),
  steps: (/** @type {any} */ p) =>
    p.tried
      .map(
        (/** @type {any} */ t, /** @type {number} */ i) =>
          `${i + 1}. ${hang(join2([t.why.trim() ? sentence(t.what) : t.what, t.why]), 3)}`,
      )
      .join("\n"),
  anatomy: (/** @type {any} */ p) =>
    parts(p.anatomy)
      .sort((a, b) => a.n - b.n)
      .map(
        (a) =>
          `${a.n}. ${a.name.trim()}${a.optional ? " (optional)" : ""}${a.role.trim() ? `: ${hang(a.role, 3)}` : ""}`,
      )
      .join("\n"),
  states: (/** @type {any} */ p) => {
    if (!p.states.length) return "";
    const cell = (/** @type {string} */ s) =>
      s
        .trim()
        .replace(/\s*\n\s*/g, " ")
        .replace(/\|/g, "\\|");
    return [
      STATES_HEAD,
      "| --- | --- |",
      ...p.states.map(
        (/** @type {any} */ s) => `| ${cell(s.name)} | ${cell(s.shows)} |`,
      ),
    ].join("\n");
  },
  api: (/** @type {any} */ p) =>
    [
      p.api.code.trim() ? fence("svelte", p.api.code) : "",
      p.api.props
        .map((/** @type {any} */ a) => {
          const type = join2([
            a.type.trim() ? `\`${a.type.trim()}\`` : "",
            a.default.trim() ? `(default \`${a.default.trim()}\`)` : "",
          ]);
          const rest = [type, a.does.trim()].filter(Boolean).join(", ");
          return `- \`${a.name.trim()}\`${rest ? `: ${hang(rest)}` : ""}`;
        })
        .join("\n"),
    ]
      .filter(Boolean)
      .join("\n\n"),
  decisions: (/** @type {any} */ p) =>
    p.decisions
      .map((/** @type {any} */ d, /** @type {number} */ i) => {
        // every option carries its defence: triage judges whether each one
        // could be defended, and the builder writes the sentence for each
        const options = d.options.map((/** @type {any} */ o) => {
          const why = String(o.why ?? "").trim();
          return join2([
            `${o.key.trim()})`,
            o.what.trim(),
            o.recommended
              ? `(recommended${why ? `: ${why}` : ""})`
              : why && `(${why})`,
          ]);
        });
        return `${i + 1}. ${hang(join2([d.question.trim(), ...options]), 3)}`;
      })
      .join("\n"),
  size: (/** @type {any} */ p) =>
    join2([
      p.size ? `${p.size.toUpperCase()}.` : "",
      p.upgrade.breaking === true
        ? "Breaks apps on upgrade."
        : p.upgrade.breaking === false
          ? "Nothing breaks on upgrade."
          : "",
      p.upgrade.notes.trim(),
    ]),
  componentState: (/** @type {any} */ p) => {
    const [name, state] = [p.component.trim(), p.componentState.trim()];
    return !state || state.toLowerCase().startsWith(name.toLowerCase())
      ? state
      : `${name}, ${state}`;
  },
  demo: (/** @type {any} */ _p, /** @type {string} */ demo) =>
    demo.trim()
      ? `<details>\n${DEMO_SUMMARY}\n\n${fence("html", demo)}\n\n</details>`
      : "",
};

/** Every part, nested ones included. @returns {any[]} */
function parts(/** @type {any[]} */ tree) {
  return tree.flatMap((p) => [p, ...parts(p.children)]);
}

/**
 * A section of the draft: the form's field label, the fields it is made from,
 * and how. The order is the form's.
 * @typedef {[heading: string, fields: string[], render: (p: any, demo: string) => string]} Section
 */
/** @type {Record<string, Section>} */
const S = {
  useCase: ["Use case", ["useCase"], text("useCase")],
  tried: ["What was tried", ["tried"], render.tried],
  anatomy: ["Anatomy", ["anatomy"], render.anatomy],
  states: ["States", ["states"], render.states],
  api: ["API sketch", ["api"], render.api],
  accessibility: ["Accessibility", ["accessibility"], bullets("accessibility")],
  responsive: ["Responsive", ["responsive"], text("responsive")],
  content: ["Content", ["content"], text("content")],
  decisions: ["Decisions for the maintainer", ["decisions"], render.decisions],
  acceptance: ["Acceptance checks", ["acceptance"], bullets("acceptance")],
  size: ["Size and upgrade notes", ["size", "upgrade"], render.size],
  demo: ["Demo", ["demo"], render.demo],
};

/**
 * Per kind: the issue form, its labels, the fields of `public`, the required
 * ones, the sections triage needs before an issue is ready (the `ready` lists
 * of the repository's .github/issue-standard.json), and all sections. A kind
 * has no field its form has no place for.
 * @type {Record<string, { form: string, labels: string[], fields: Record<string, any>, required: string[], ready: string[], sections: Section[] }>}
 */
export const KINDS = {
  request: {
    form: "1-component-request.yml",
    labels: ["kind:request", "state:needs-triage"],
    fields: {
      ...COMMON,
      layer: Object.keys(OPTIONS.layer),
      anatomy: list(PART),
      states: STATES,
      api: API,
      accessibility: list("string"),
      responsive: "string",
      content: "string",
      decisions: DECISIONS,
      acceptance: list("string"),
      size: SIZE,
      upgrade: UPGRADE,
      demo: [DEMO],
    },
    required: ["title", "useCase", "tried", "layer", "anatomy"],
    ready: [
      "Use case",
      "What was tried",
      "Layer",
      "Anatomy",
      "States",
      "API sketch",
      "Accessibility",
      "Responsive",
      "Decisions for the maintainer",
      "Acceptance checks",
      "Size and upgrade notes",
    ],
    sections: [
      S.useCase,
      S.tried,
      ["Layer", ["layer"], option("layer")],
      S.anatomy,
      S.states,
      S.api,
      S.accessibility,
      S.responsive,
      S.content,
      S.decisions,
      S.acceptance,
      S.size,
      S.demo,
    ],
  },
  change: {
    form: "2-component-change.yml",
    labels: ["kind:change", "state:needs-triage"],
    fields: {
      ...COMMON,
      api: API,
      breaking: Object.keys(OPTIONS.breaking),
      anatomy: list(PART),
      states: STATES,
      accessibility: list("string"),
      responsive: "string",
      content: "string",
      decisions: DECISIONS,
      acceptance: list("string"),
      size: SIZE,
      upgrade: UPGRADE,
      demo: [DEMO],
    },
    required: ["title", "useCase", "tried", "breaking"],
    ready: [
      "Use case",
      "What was tried",
      "API sketch",
      "Breaking for apps",
      "States",
      "Accessibility",
      "Decisions for the maintainer",
      "Acceptance checks",
      "Size and upgrade notes",
    ],
    sections: [
      S.useCase,
      S.tried,
      S.api,
      ["Breaking for apps", ["breaking"], option("breaking")],
      S.anatomy,
      S.states,
      S.accessibility,
      S.responsive,
      S.content,
      S.decisions,
      S.acceptance,
      S.size,
      S.demo,
    ],
  },
  defect: {
    form: "3-defect.yml",
    labels: ["kind:defect", "state:needs-triage"],
    fields: {
      version: "string",
      ...COMMON,
      defectKind: Object.keys(OPTIONS.defectKind),
      environment: "string",
      acceptance: list("string"),
    },
    required: [
      "title",
      "version",
      "component",
      "useCase",
      "tried",
      "defectKind",
    ],
    ready: [
      "Aurora version",
      "Component or package",
      "Use case",
      "What was tried",
      "Kind",
    ],
    sections: [
      ["Aurora version", ["version"], text("version")],
      ["Component or package", ["component"], text("component")],
      S.useCase,
      ["What was tried", ["tried"], render.steps],
      ["Kind", ["defectKind"], option("defectKind")],
      ["Environment", ["environment"], text("environment")],
      S.acceptance,
    ],
  },
  refinement: {
    form: "4-design-refinement.yml",
    labels: ["kind:refinement", "state:needs-triage"],
    fields: {
      ...COMMON,
      componentState: "string",
      decisions: DECISIONS,
      reach: Object.keys(OPTIONS.reach),
      accessibility: list("string"),
      acceptance: list("string"),
      demo: [DEMO],
    },
    required: [
      "title",
      "componentState",
      "useCase",
      "tried",
      "decisions",
      "reach",
    ],
    ready: [
      "Component and state",
      "Use case",
      "What was tried",
      "Decisions for the maintainer",
      "Reach",
      "Acceptance checks",
    ],
    sections: [
      ["Component and state", ["componentState"], render.componentState],
      S.useCase,
      S.tried,
      S.decisions,
      ["Reach", ["reach"], option("reach")],
      S.accessibility,
      S.acceptance,
      S.demo,
    ],
  },
  skill: {
    form: "5-skill-feedback.yml",
    labels: ["kind:skill", "area:skills", "state:needs-triage"],
    fields: { ...COMMON, skill: "string", right: "string", fix: "string" },
    required: ["title", "skill", "useCase", "tried", "right"],
    ready: [
      "Skill and version",
      "Use case",
      "What was tried",
      "What was right",
    ],
    sections: [
      ["Skill and version", ["skill"], text("skill")],
      S.useCase,
      S.tried,
      ["What was right", ["right"], text("right")],
      ["Suggested fix", ["fix"], text("fix")],
    ],
  },
};

/** The whole lines the draft takes from the forms: the library's words. */
const FORM_LINES = new Set([
  ...Object.values(KINDS).flatMap((k) => k.sections.map(([h]) => `### ${h}`)),
  ...Object.values(OPTIONS).flatMap((o) => Object.values(o)),
  DEMO_SUMMARY,
  STATES_HEAD,
]);

/** The words the page carries for the library, not for the app. */
const LIBRARY_WORDS = [
  ...Object.entries(KINDS).flatMap(([kind, k]) => [
    kind,
    k.form,
    ...k.labels,
    ...k.sections.map(([h]) => h),
  ]),
  ...Object.keys(VERDICTS),
  ...SIZE,
  ...PART.fields.layout,
  "presented",
  DEMO,
];

/** The record's shape; from `strangerRead` on, the commands write it. */
const recordShape = (/** @type {string} */ kind) =>
  object({
    schema: "number",
    slug: "string",
    kind: Object.keys(KINDS),
    status: ["draft", "presented", "filed", "kept-private", "released"],
    lang: "string",
    target: object({ repo: "string" }),
    aurora: object({ version: "string" }),
    summary: object({ title: "string", oneLine: "string" }),
    private: object({
      screen: "string",
      asked: "string",
      files: list("string"),
      learnings: list("string"),
      workaround: object({ what: "string", where: "string" }),
      shots: list(
        object({
          file: "string",
          width: "number",
          theme: "string",
          caption: "string",
        }),
      ),
    }),
    public: object(KINDS[kind].fields),
    strangerRead: "string",
    strangerReadHash: "string",
    scrub: "any",
    missing: "any",
    hash: "any",
    presented: "any",
    approval: "any",
    review: "any",
    issue: "any",
    replies: "any",
  });

/** The empty value of a shape. @returns {any} */
function empty(/** @type {any} */ shape) {
  if (shape.list) return [];
  if (shape.fields)
    return Object.fromEntries(
      Object.entries(shape.fields)
        .filter(([, s]) => s !== "any")
        .map(([k, s]) => [k, empty(s)]),
    );
  if (shape === "number" || shape === "boolean") return null;
  return "";
}

/**
 * Compares a value with its shape; one line per unknown field or wrong type.
 * @returns {string[]}
 */
function shapeProblems(
  /** @type {any} */ value,
  /** @type {any} */ shape,
  path = "",
) {
  const at = path || "gap.json";
  if (shape === "any" || value === undefined) return [];
  if (shape.list)
    return Array.isArray(value)
      ? value.flatMap((v, i) => shapeProblems(v, shape.list, `${path}[${i}]`))
      : [`${at}: must be a list`];
  if (shape.fields) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return [`${at}: must be an object`];
    return Object.keys(value).flatMap((k) => {
      const here = path ? `${path}.${k}` : k;
      return Object.hasOwn(shape.fields, k)
        ? shapeProblems(value[k], shape.fields[k], here)
        : [`${here}: unknown field`];
    });
  }
  if (Array.isArray(shape))
    return value === "" || shape.includes(value)
      ? []
      : [`${at}: must be one of ${shape.join(", ")}`];
  if (value === null && shape !== "string") return [];
  return typeof value === shape ? [] : [`${at}: must be a ${shape}`];
}

/** The value with every field its shape has, absent ones empty. @returns {any} */
function complete(/** @type {any} */ value, /** @type {any} */ shape) {
  if (value === undefined) return shape === "any" ? undefined : empty(shape);
  if (shape.list)
    return value.map((/** @type {any} */ v) => complete(v, shape.list));
  if (shape.fields)
    return Object.fromEntries(
      Object.entries(shape.fields)
        .map(([k, s]) => [k, complete(value[k], s)])
        .filter(([, v]) => v !== undefined),
    );
  return value;
}

/** Whether anything is written in a value. @returns {boolean} */
function filled(/** @type {any} */ value) {
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.some(filled);
  if (value && typeof value === "object")
    return Object.values(value).some(filled);
  return value !== null && value !== undefined;
}

/** A new record of a kind, every field empty. */
export function emptyRecord(
  /** @type {string} */ slug,
  /** @type {string} */ kind,
  { lang = "en", repo = "", version = "" } = {},
) {
  return {
    ...empty(recordShape(kind)),
    schema: 1,
    slug,
    kind,
    status: "draft",
    lang,
    target: { repo },
    aurora: { version },
  };
}

/** The keys of a decision's options, in order: what triage can read. */
const OPTION_KEYS = "abcdefgh";

/** Required fields that are empty, down to the entries of a list. */
function completenessProblems(/** @type {any} */ record) {
  const p = record.public;
  /** @type {string[]} */
  const out = [];
  const need = (/** @type {string} */ path, /** @type {any} */ value) => {
    if (!filled(value)) out.push(`public.${path}: required, still empty`);
  };
  for (const f of KINDS[record.kind].required) need(f, p[f]);
  // For a defect and for a skill an entry is a step, not a judgement.
  const judged = !["defect", "skill"].includes(record.kind);
  p.tried.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
    for (const f of judged ? ["component", "what", "verdict", "why"] : ["what"])
      need(`tried[${i}].${f}`, t[f]);
  });
  parts(p.anatomy ?? []).forEach((a) => {
    need(`anatomy part ${a.n ?? "?"}: n`, a.n);
    need(`anatomy part ${a.n ?? "?"}: name`, a.name);
  });
  (p.states ?? []).forEach((/** @type {any} */ s, /** @type {number} */ i) => {
    for (const f of ["name", "shows"]) need(`states[${i}].${f}`, s[f]);
  });
  (p.api?.props ?? []).forEach(
    (/** @type {any} */ a, /** @type {number} */ i) =>
      need(`api.props[${i}].name`, a.name),
  );
  (p.decisions ?? []).forEach(
    (/** @type {any} */ d, /** @type {number} */ i) => {
      need(`decisions[${i}].question`, d.question);
      need(`decisions[${i}].options`, d.options);
      d.options.forEach((/** @type {any} */ o, /** @type {number} */ j) => {
        for (const f of ["key", "what"])
          need(`decisions[${i}].options[${j}].${f}`, o[f]);
        // triage reads options as "a) … b) …", in order, and nothing else
        const letter = OPTION_KEYS[j];
        if (filled(o.key) && o.key !== letter)
          out.push(
            letter
              ? `public.decisions[${i}].options[${j}].key: must be "${letter}" (options are lettered a, b, c in order)`
              : `public.decisions[${i}].options[${j}]: at most ${OPTION_KEYS.length} options to a decision`,
          );
      });
    },
  );
  return out;
}

/**
 * Every string in a value with the name of its field.
 * @returns {[field: string, text: string][]}
 */
function namedStrings(/** @type {any} */ value, path = "") {
  if (typeof value === "string") return [[path, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) =>
    namedStrings(
      v,
      Array.isArray(value) ? `${path}[${k}]` : path ? `${path}.${k}` : k,
    ),
  );
}

/** Headings inside a field: each would be a section of the issue of its own. */
function headingProblems(/** @type {any} */ record) {
  return namedStrings(record.public, "public")
    .filter(([field]) => field !== "public.api.code")
    .flatMap(([field, value]) => {
      const heading = /^ {0,3}#{2,3}[ \t].*$/m.exec(withoutFences(value))?.[0];
      return heading
        ? [
            `${field}: the line "${heading.trim()}" is a heading and would start a section of its own; write it as plain text`,
          ]
        : [];
    });
}

/** The fields the page shows at a glance and their most characters; also in
 * references/record.md. */
const LIMITS = {
  "summary.title": 80,
  "summary.oneLine": 220,
  strangerRead: READ_LENGTH,
  "public.title": 90,
  "public.tried[].why": 240,
  "public.states[].shows": 160,
  "public.decisions[].options[].what": 120,
};

/** The limits a kind's record has to keep, in one line. */
const limitsOf = (/** @type {string} */ kind) =>
  Object.entries(LIMITS)
    .filter(([name]) => {
      const field = /^public\.(\w+)/.exec(name)?.[1];
      return !field || Object.hasOwn(KINDS[kind].fields, field);
    })
    .map(([name, max]) => `${name} ${max}`)
    .join(", ");

function lengthProblems(/** @type {any} */ record) {
  const p = record.public;
  /** @type {[string, string, keyof typeof LIMITS][]} */
  const limits = [
    ["summary.title", record.summary.title, "summary.title"],
    ["summary.oneLine", record.summary.oneLine, "summary.oneLine"],
    ["strangerRead", record.strangerRead, "strangerRead"],
    ["public.title", p.title, "public.title"],
  ];
  p.tried.forEach((/** @type {any} */ t, /** @type {number} */ i) =>
    limits.push([`public.tried[${i}].why`, t.why, "public.tried[].why"]),
  );
  (p.states ?? []).forEach((/** @type {any} */ s, /** @type {number} */ i) =>
    limits.push([
      `public.states[${i}].shows`,
      s.shows,
      "public.states[].shows",
    ]),
  );
  (p.decisions ?? []).forEach((/** @type {any} */ d, /** @type {number} */ i) =>
    d.options.forEach((/** @type {any} */ o, /** @type {number} */ j) =>
      limits.push([
        `public.decisions[${i}].options[${j}].what`,
        o.what,
        "public.decisions[].options[].what",
      ]),
    ),
  );
  return limits
    .map(([name, value, of]) => ({
      name,
      max: LIMITS[of],
      length: [...value].length,
    }))
    .filter((l) => l.length > l.max)
    .map((l) => `${l.name}: ${l.length} characters, at most ${l.max}`);
}

/** Every section of a record with its text, empty ones included. */
const sectionsOf = (/** @type {any} */ record, /** @type {string} */ demo) =>
  KINDS[record.kind].sections.map(([heading, , body]) => ({
    heading,
    body: body(record.public, demo),
  }));

/**
 * The issue a record becomes. `demo` is the content of demo.html when the
 * record names it.
 * @param {any} record
 */
export function issueText(record, demo = "") {
  const { form, labels } = KINDS[record.kind];
  const body = sectionsOf(complete(record, recordShape(record.kind)), demo)
    .filter((s) => s.body)
    .map((s) => `### ${s.heading}\n\n${s.body}`)
    .join("\n\n");
  return {
    title: record.public.title.replace(/\s+/g, " ").trim(),
    labels: [...labels],
    form,
    body: `${body}\n`,
  };
}

/** Identifies exactly what would be filed, and where. */
export const issueHash = (
  /** @type {string} */ repo,
  /** @type {{ title: string, labels: string[], body: string }} */ issue,
) =>
  createHash("sha256")
    .update(
      JSON.stringify([repo, issue.title, [...issue.labels].sort(), issue.body]),
    )
    .digest("hex");

// ── the scrub ───────────────────────────────────────────────────────────────

const escapeRegExp = (/** @type {string} */ s) =>
  s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** Characters that show nothing and would split a word the scrub looks for. */
const UNSEEN = /[\p{Cf}\p{DI}]/gu;
const visible = (/** @type {string} */ s) =>
  s.replace(UNSEEN, "").normalize("NFC");

/** @type {Record<string, string>} */
const ENTITIES = {
  amp: "&",
  apos: "'",
  ast: "*",
  bsol: "\\",
  colon: ":",
  commat: "@",
  dash: "-",
  grave: "`",
  gt: ">",
  hyphen: "-",
  lowbar: "_",
  lt: "<",
  nbsp: " ",
  num: "#",
  period: ".",
  quot: '"',
  shy: "",
  sol: "/",
};

/** Numeric and common named character references, as a browser reads them. */
const decodeEntities = (/** @type {string} */ s) =>
  s.replace(
    /&(?:#x([0-9a-f]{1,6});?|#(\d{1,7});?|([a-z]+);)/gi,
    (all, hex, decimal, name) => {
      const key = String(name ?? "").toLowerCase();
      if (Object.hasOwn(ENTITIES, key)) return ENTITIES[key] ?? all;
      if (name) return all;
      const code = hex ? parseInt(hex, 16) : Number(decimal);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    },
  );

/** The text as it is read: escapes and entities resolved, letters unified. */
const plain = (/** @type {string} */ s) =>
  visible(
    decodeEntities(visible(s).replace(/\\([!-/:-@[-`{-~])/g, "$1")),
  ).normalize("NFKC");

/** As written, without the characters nobody sees, and as it is read. */
const readings = (/** @type {string} */ s) => [
  ...new Set([s, visible(s), plain(s)]),
];

/**
 * Also without its markup, so nothing that only formats can split a word. A
 * tag may sit inside a word or between two, so it is read both ways.
 */
function wordings(/** @type {string} */ s) {
  const inline =
    /<\/?(?:a|b|code|del|em|font|i|ins|kbd|mark|s|small|span|strong|sub|sup|u|wbr)\b[^>]*>/gi;
  const text = visible(s).replace(/<!--[\s\S]*?-->/g, "");
  const bare = [text, text.replace(inline, "")].map((t, i) =>
    plain(
      t
        .replace(/<\/?[a-z][^>]*>/gi, i ? " " : "")
        .replace(/!?\[([^[\]]*)\](?:\([^()]*\)|\[[^[\]]*\])?/g, "$1")
        .replace(/(?<![\p{L}\p{N}\\])_+|_+(?![\p{L}\p{N}])/gu, "")
        .replace(/(?<!\\)[*~`]+/g, ""),
    ),
  );
  return [...new Set([...readings(s), ...bare])];
}

const LETTER = /[\p{L}\p{N}]/u;
/** Whether a word may start or end between two characters. */
const isBoundary = (
  /** @type {string | undefined} */ left,
  /** @type {string | undefined} */ right,
) =>
  !left ||
  !right ||
  !LETTER.test(left) ||
  !LETTER.test(right) ||
  (/\p{Ll}/u.test(left) && /\p{Lu}/u.test(right));

/**
 * Finds a word or phrase without case, where it starts and ends at a
 * boundary: `ZebraCard` holds "zebra", `viewport` does not hold "port".
 * Between its words may stand nothing, a hyphen, an underscore, a space, a
 * dot or a slash: `acme-ledger` is also "Acme Ledger" and `acme.ledger`.
 * @returns {string[]}
 */
function findTerm(/** @type {string} */ text, /** @type {string} */ term) {
  const words = term
    .normalize("NFKC")
    .split(/[-_\s./]+/)
    .filter(Boolean);
  if (!words.length) return [];
  const pattern = new RegExp(
    words.map(escapeRegExp).join("(?:[-_\\s]*|[./])"),
    "giu",
  );
  const found = [];
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    const letters = [...m[0]];
    const end = m.index + m[0].length;
    if (
      isBoundary(
        [...text.slice(Math.max(0, m.index - 2), m.index)].at(-1),
        letters[0],
      ) &&
      isBoundary(letters.at(-1), [...text.slice(end, end + 2)][0])
    )
      found.push(m[0]);
    else pattern.lastIndex = m.index + (letters[0]?.length ?? 1);
  }
  return found;
}

const URLS = /https?:\/\/[^\s<>"'`)\]]+/gi;

/** Endings of file names; a host does not end in one. */
const FILE_ENDINGS =
  "svelte|jsonc?|[cm]?[jt]sx?|s?css|html|mdx?|ya?ml|svg|png|txt";
/**
 * Addresses of any kind. A dotted name alone passes: it reads the same as a
 * file (`gap.json`) or a prop (`overlay.cancel`).
 */
const LINKS = [
  // any scheme://
  /(?<![a-z0-9+.-])[a-z0-9+.-]*:\/\/[^\s<>"'`)\]]*/gi,
  // //host, and whatever follows // where a link goes
  /(?<![:\w/])\/\/(?:[\p{L}\p{N}-]+[./:]|localhost\b)[^\s<>"'`)\]]*/giu,
  /(?<=\]\(\s*<?|^[ >]*\[[^\]\n]+\]:\s*<?)[\\/]{2}[^\s<>"'`)\]]+/gim,
  /(?<==\s*["']?)\/\/[^\s<>"'`)\]]+/g,
  /(?<![\p{L}\p{N}])www\.[\p{L}\p{N}-][^\s<>"'`)\]]*/giu,
  /(?<![\p{L}\p{N}-])localhost(?![\p{L}\p{N}-])[^\s<>"'`)\]]*/giu,
  /(?<![\w.])\d{1,3}(?:\.\d{1,3}){3}(?!\w|\.\d)(?::\d+)?(?:\/[^\s<>"'`)\]]*)?/g,
  // IPv6, in brackets or bare
  /\[(?=[0-9a-f:.]*:[0-9a-f:.]*:)[0-9a-f:.]+(?:%\w+)?\](?::\d+)?/gi,
  /(?<![\w:.])(?=[0-9a-f:]*\d)(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?)(?![\w:])/gi,
  // host.tld/path and host.tld:port. `Dialog.Root/Dialog.Item` are parts.
  new RegExp(
    `(?<![\\p{L}\\p{N}@.\\/_$-])(?:[\\p{L}\\p{N}-]+\\.)+(?!(?:${FILE_ENDINGS})[/:])(?:[a-z]{2,24}|[A-Z]{2,24}|xn--[a-z0-9-]+)(?:\\/(?!>)|:\\d)[^\\s<>"'\`)\\]]*`,
    "gu",
  ),
];

/** The standards an accessibility section cites. */
const STANDARDS = ["www.w3.org", "w3.org", "developer.mozilla.org"];

/** Whether a URL is one of the target repository's own, or a standard's. */
function isAllowedUrl(/** @type {string} */ url, /** @type {string} */ repo) {
  try {
    const { host, username, pathname } = new URL(url);
    const path = `${pathname.toLowerCase()}/`;
    if (username !== "") return false;
    return (
      STANDARDS.includes(host) ||
      (repo !== "" &&
        host === "github.com" &&
        path.startsWith(`/${repo.toLowerCase()}/`))
    );
  } catch {
    return false;
  }
}

/**
 * The patterns that find an app's routes in a text. A parameter stands for
 * whatever a draft may have written in its place.
 */
function routePatterns(/** @type {string[][]} */ routes) {
  const sources = new Set(["src\\/routes"]);
  const isParam = (/** @type {string | undefined} */ s) => !!s?.includes("[");
  for (const route of routes) {
    const segments = [...route];
    while (isParam(segments[0])) segments.shift();
    while (isParam(segments.at(-1))) segments.pop();
    if (!segments.length) continue;
    const source = segments
      .filter((s, i) => !isParam(s) || !isParam(segments[i - 1]))
      .map((s) =>
        isParam(s) ? "(?:\\/[^\\/\\s]+){0,4}" : `\\/${escapeRegExp(s)}`,
      )
      .join("");
    // One segment is an ordinary word: only a slash that starts it makes it
    // a route, not the one in "and/or", in </p> or at a comment's end.
    const start = segments.length > 1 ? "" : "(?<![\\p{L}\\p{N}_<*])";
    sources.add(`${start}${source}(?![\\p{L}\\p{N}-])`);
  }
  return [...sources].map((s) => new RegExp(s, "giu"));
}

const PATHS = [
  /\/(?:Users|home)\/[^\s"'`)<]+/g,
  /(?<![\w.:/~-])\/(?:private|tmp|var|etc|opt|usr|mnt|root|srv|Volumes|Library|Applications|System)\/[^\s"'`)<]+/g,
  /\bfile:\/[^\s"'`)<]*/gi,
  /(?<![\w~])~\/[^\s"'`)<]*/g,
  /\b[A-Za-z]:(?:\\|\/(?!\/))[^\s"'`)<]+/g,
  /\$(?:lib|app)\/[^\s"'`;)<]*/g,
  /(?<![\w-])(?:src|lib)\/[\w@()[\]+.,/=-]+/gi,
  // A source file in a folder. A package's own path (@aurora/…, dist/…) and
  // a neighbour in a sketch (./Row.svelte) are no trace.
  /(?<![\w@()[\]+.=/$-])(?![([]*@|dist\/|\.\/[\w.-]+(?![\w./-]))(?:[\w@()[\]+.=-]+\/)+[\w()[\]+.=-]+\.(?:svelte|[cm]?[jt]sx?)\b/gi,
];
const MAIL = [/(?<![\w.+%-])[\w.+%-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi];
const REFS = [/(?<![\w&/])#\d+\b/g, /(?<![\w-])GH-\d+\b/gi];
const MENTIONS = [
  /(?<![a-z0-9])@[a-z0-9][a-z0-9-]*(?:\/[\w.-]+)?/gi,
  /(?<![\w.-])[\w.-]+\/[\w.-]+#\d+\b/g,
  // owner/repo@<commit> and owner@<commit>
  /(?<![\w.-])[\w-]+(?:\/[\w.-]+)?@[0-9a-f]{7,40}\b/gi,
];
const IMAGES = [
  /!\[[^\]]*\][([][^\])]*[\])]?/g,
  /<img\b[^>]*>?/gi,
  /\bdata:(?:[a-z]+\/[a-z0-9.+-]+|[^\s,]*;base64|,)[^\s"')]{0,40}/gi,
];

// ── a demo loads nothing ──

const DEMO_ELEMENTS = [
  /<(?:meta|base|link|script|iframe|frame|object|embed)(?![\w-])[^>]*>?/gi,
  /(?<=[\s/"'])on[a-z]+\s*=/gi,
];
const DEMO_ATTRIBUTES =
  /(?<=[\s/"'])(?:srcset|src|poster|background|formaction|action|data|ping|xlink:href|href)\s*=\s*("[^"]*"?|'[^']*'?|[^\s>]*)/gi;
const DEMO_STYLES = [
  /@import\b[^;\n]*/gi,
  /(?:image-set|(?<![\w-])src)\([^)\n]*\)?/gi,
  /url\((?!\s*["']?\s*data:image\/)[^)\n]*\)?/gi,
];
const DATA_IMAGES = /data:image\/[^\s"'()<>]*/gi;

/** What in a demo loads something, or could. @returns {string[]} */
function demoLoads(/** @type {string} */ demo) {
  const find = (/** @type {string} */ s, /** @type {RegExp[]} */ patterns) =>
    patterns.flatMap((r) => [...s.matchAll(r)].map((m) => m[0]));
  return [demo, visible(demo)].flatMap((s) => {
    // An entity in a style attribute is resolved before the CSS is read.
    const styles = [s, visible(decodeEntities(s))];
    return [
      ...find(s, DEMO_ELEMENTS),
      ...[...s.matchAll(DEMO_ATTRIBUTES)]
        .filter(
          ([, value = ""]) =>
            !/^\s*(?:#|data:image\/)/i.test(
              decodeEntities(value.replace(/^["']/, "")),
            ),
        )
        .map((m) => m[0]),
      ...styles.flatMap((css) => [
        ...find(css, DEMO_STYLES),
        ...find(css.replace(DATA_IMAGES, " "), [/\/\/[^\s<>"')]*/g]),
        // A backslash spells a letter in CSS, in SVG attributes as well.
        ...find(css, [/\\[^\s<>"')]{0,20}/g]),
      ]),
    ];
  });
}

// ── what GitHub reads as code ──

/**
 * The text without its closed code fences; one that never closes stays in,
 * so nothing after it is overlooked. `inItems`: an indented fence belongs to
 * a list item and ends with it.
 */
function withoutFences(/** @type {string} */ s, inItems = false) {
  /** @type {string[]} */
  const out = [];
  /** @type {string[]} */
  let held = [];
  /** @type {{ mark: string, width: number, quoted: boolean, nested: boolean } | null} */
  let open = null;
  for (const line of s.split(/\r\n?|\n/)) {
    if (open) {
      const { mark, width, quoted, nested } = open;
      const inside = nested || inItems;
      const left = quoted
        ? !/^ *>/.test(line)
        : line.trim() !== "" && line.search(/[^ ]/) < width;
      if (!(left && inside)) {
        held.push(line);
        const close = /^([ >]*)(`+|~+)[ \t]*$/.exec(line);
        if (
          close?.[2]?.startsWith(mark) &&
          (close[1] ?? "").length <= (inside ? width : 0) + 3
        ) {
          open = null;
          held = [];
          out.push("");
        }
        continue;
      }
      open = null;
      held = [];
      out.push("");
    }
    const start =
      /^((?: {0,3}(?:>|[-*+] |\d{1,9}[.)] ) ?)* {0,3})(`{3,}(?!.*`)|~{3,})/.exec(
        line,
      );
    if (start?.[2]) {
      const prefix = start[1] ?? "";
      const quoted = prefix.includes(">");
      const nested = prefix.trim() !== "";
      open = { mark: start[2], width: prefix.length, quoted, nested };
      held = [line];
    } else out.push(line);
  }
  return [...out, ...held].join("\n");
}

/** One block of text without its code spans, of any number of backticks. */
function withoutSpans(/** @type {string} */ block) {
  let out = "";
  for (let i = 0; i < block.length; ) {
    if (block[i] === "\\") {
      out += block.slice(i, i + 2);
      i += 2;
    } else if (block[i] === "`") {
      const ticks = /^`+/.exec(block.slice(i))?.[0] ?? "`";
      const close = new RegExp(`(?<!\`)${ticks}(?!\`)`, "g");
      close.lastIndex = i + ticks.length;
      out += close.test(block) ? " " : ticks;
      i = close.lastIndex || i + ticks.length;
    } else out += block[i++];
  }
  return out;
}

/**
 * The text without code, where GitHub makes no links. Where a fence or a span
 * ends can depend on the list around it, so every reading is returned: what
 * is outside code in one of them counts.
 */
const outsideCode = (/** @type {string} */ s) => [
  ...new Set(
    [true, false]
      .map((inItems) => withoutFences(s, inItems))
      .flatMap((t) =>
        [/(\n)/, /(\n[ \t]*\n)/].map((end) =>
          t.split(end).map(withoutSpans).join(""),
        ),
      ),
  ),
];

/**
 * What the scrub knows about the app.
 * @typedef {{ names: string[], terms: string[], routes: string[][], repo: string }} Facts
 * @typedef {{ id: string, label: string, ok: boolean, count: number, matches: string[] }} Result
 */

/**
 * Looks for anything in a text that says which app it came from, or that the
 * issue must not carry. `demo` is the content of demo.html, or null.
 * @param {string} source
 * @param {string | null} demo
 * @param {Facts} facts
 * @returns {Result[]}
 */
export function scrub(source, demo, facts) {
  const written = demo === null ? source : `${source}\n${demo}`;
  const all = readings(written);
  // The forms' own headings and options are the library's words: an app that
  // is called "app" or lists "states" would never pass otherwise.
  const own = wordings(
    written
      .split("\n")
      .filter((l) => !FORM_LINES.has(l))
      .join("\n"),
  );
  const withoutAllowed = (/** @type {string} */ s) =>
    s.replace(URLS, (u) => (isAllowedUrl(u, facts.repo) ? " " : u));
  const local = all.map(withoutAllowed);
  // What GitHub turns into a link or a notification: the issue alone, as the
  // demo is only ever posted as code. Read as written too, because a
  // character that shows nothing still starts a mention.
  const linked = [source, visible(source)]
    .flatMap(outsideCode)
    .flatMap(readings)
    .map(withoutAllowed);
  const find = (
    /** @type {string[]} */ texts,
    /** @type {RegExp[]} */ patterns,
  ) =>
    texts.flatMap((s) =>
      patterns.flatMap((r) => [...s.matchAll(r)].map((m) => m[0])),
    );
  const findTerms = (/** @type {string[]} */ words) =>
    own.flatMap((s) => words.flatMap((w) => findTerm(s, w)));
  const result = (
    /** @type {string} */ id,
    /** @type {string} */ label,
    /** @type {string[]} */ found,
    ok = found.length === 0,
  ) => {
    const matches = [...new Set(found)];
    return {
      id,
      label,
      ok,
      count: matches.length,
      matches: matches.slice(0, MAX_MATCHES),
    };
  };
  const out = [
    result("app", "The app's name and repository", findTerms(facts.names)),
    facts.terms.length
      ? result(
          "terms",
          `The app's private terms (${facts.terms.length})`,
          findTerms(facts.terms),
        )
      : result(
          "terms",
          "No private terms yet: list the app's name, product and customer words first; `gap terms --seed` proposes some",
          [],
          false,
        ),
    result(
      "routes",
      "The app's routes",
      find(local, routePatterns(facts.routes)),
    ),
    result(
      "paths",
      "File paths and $lib imports (a file of Aurora's own is written with its package, in backticks: `@aurora/svelte/upgrade/reach.mjs`)",
      find(local, PATHS),
    ),
    result("mail", "E-mail addresses", find(all, MAIL)),
    result(
      "links",
      "Links outside the library's repository, W3C and MDN",
      find(local, LINKS).filter(
        (u) =>
          u.includes(":/") ||
          !isAllowedUrl(`https://${u.replace(/^\/\//, "")}`, facts.repo),
      ),
    ),
    result(
      "refs",
      "Bare # references (write the full URL)",
      find(linked, REFS),
    ),
    result(
      "mentions",
      "Mentions and references to other repositories (put a package name in backticks)",
      find(linked, MENTIONS),
    ),
    result("images", "Images and embedded data", find(all, IMAGES)),
  ];
  if (demo !== null) {
    const found = demoLoads(demo);
    const bytes = Buffer.byteLength(demo);
    if (bytes > DEMO_BYTES) found.push(`${bytes} bytes, at most ${DEMO_BYTES}`);
    out.push(
      result("demo", "Demo: loads nothing, no script, at most 20 KB", found),
    );
  }
  return out;
}

// ── the app ─────────────────────────────────────────────────────────────────

/**
 * The terminal, the clock and the programs a command uses.
 * @typedef {{ isTTY: boolean, env: Record<string, string | undefined>, ask: (question: string) => Promise<string>, run: (cmd: string, args: string[]) => { status: number | null, stdout: string, stderr?: string }, now: () => Date }} Io
 */

/** @returns {Io} */
function realIo(/** @type {string} */ cwd) {
  return {
    isTTY: Boolean(process.stdin.isTTY && process.stdout.isTTY),
    env: process.env,
    ask: async (question) => {
      const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
      });
      try {
        // A closed input (Ctrl-D) is an answer too: no.
        return await Promise.race([
          rl.question(question),
          new Promise((/** @type {(v: string) => void} */ done) =>
            rl.once("close", () => done("")),
          ),
        ]);
      } finally {
        rl.close();
      }
    },
    run: (cmd, args) => {
      const r = spawnSync(cmd, args, {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return {
        status: r.status,
        stdout: r.stdout ?? "",
        stderr: r.stderr ?? "",
      };
    },
    now: () => new Date(),
  };
}

/** @returns {any} the parsed file, or null */
function readJson(/** @type {string} */ file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/** `owner/name` of a repository URL, or "". */
const repoOf = (/** @type {unknown} */ url) =>
  /[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(String(url ?? "").trim())?.[1] ??
  "";

/** The app's own names: its package, and its origin repository. */
function appNames(/** @type {string} */ cwd, /** @type {Io} */ io) {
  const name = String(readJson(join(cwd, "package.json"))?.name ?? "").trim();
  const git = io.run("git", ["remote", "get-url", "origin"]);
  const origin = git.status === 0 ? repoOf(git.stdout) : "";
  return { name, bare: name.replace(/^@[^/]+\//, ""), origin };
}

/** The app's routes as path segments, groups left out. */
function appRoutes(/** @type {string} */ cwd) {
  /** @type {string[][]} */
  const out = [];
  const walk = (
    /** @type {string} */ dir,
    /** @type {string[]} */ segments,
  ) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const next = /^\(.*\)$/.test(e.name) ? segments : [...segments, e.name];
      if (next !== segments) out.push(next);
      walk(join(dir, e.name), next);
    }
  };
  const root = join(cwd, "src", "routes");
  if (existsSync(root)) walk(root, []);
  return out;
}

/** The private terms, and the ones too short to search for. */
function readTerms(/** @type {string} */ cwd) {
  const file = join(cwd, TERMS);
  const lines = (existsSync(file) ? readFileSync(file, "utf8") : "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const usable = (/** @type {string} */ l) => [...l].length >= 3;
  return {
    terms: lines.filter(usable),
    short: lines.filter((l) => !usable(l)),
  };
}

/** @returns {Facts} */
function appFacts(
  /** @type {string} */ cwd,
  /** @type {Io} */ io,
  /** @type {string} */ repo,
) {
  const { name, bare, origin } = appNames(cwd, io);
  // The owner alone is no trace: an app and the library can share one.
  const names = [name, bare, origin === repo ? "" : origin].filter(
    (n) => n.length >= 3,
  );
  return {
    names: [...new Set(names)],
    terms: readTerms(cwd).terms,
    routes: appRoutes(cwd),
    repo,
  };
}

/** Creates .aurora's own files when they are missing. */
function ensureHome(/** @type {string} */ cwd) {
  mkdirSync(join(cwd, ".aurora"), { recursive: true });
  const ignore = join(cwd, ".aurora", ".gitignore");
  if (!existsSync(ignore))
    writeFileSync(
      ignore,
      "gaps/*/shots/\ngaps/*/presentation/\ngaps/*/presentation-hosted/\n",
    );
  const terms = join(cwd, TERMS);
  if (!existsSync(terms))
    writeFileSync(
      terms,
      `# Words that must never leave this app, one per line: its name, the names of
# products, customers and people. \`aurora-skills gap check\` looks for each of
# them in a draft, without case and as a whole word.
# \`aurora-skills gap terms --seed\` proposes some.
`,
    );
}

// ── records ─────────────────────────────────────────────────────────────────

const folderOf = (/** @type {string} */ cwd, /** @type {string} */ slug) =>
  join(cwd, ".aurora", "gaps", slug);

function requireSlug(/** @type {string | undefined} */ slug) {
  if (!slug) throw new Stop(`a slug is missing\n\n${USAGE}`);
  if (!SLUG.test(slug) || slug.length > SLUG_LENGTH)
    throw new Stop(
      `${slug} is not a slug: lower-case words joined by hyphens, at most ${SLUG_LENGTH} characters`,
    );
  return slug;
}

/** Writes a file only when its text changed: a look leaves the folder as it was. */
function writeChanged(/** @type {string} */ file, /** @type {string} */ text) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  writeFileSync(file, text);
}

function writeRecord(/** @type {string} */ dir, /** @type {any} */ record) {
  writeChanged(join(dir, "gap.json"), `${JSON.stringify(record, null, 2)}\n`);
}

/**
 * Reads a record. With problems in its shape, `record` is null: nothing past
 * the shape can be trusted then.
 * @returns {{ dir: string, record: any, problems: string[] }}
 */
function readRecord(/** @type {string} */ cwd, /** @type {string} */ slug) {
  const dir = folderOf(cwd, slug);
  const file = join(dir, "gap.json");
  if (!existsSync(file))
    throw new Stop(`no record ${slug}; start one with gap new`);
  const raw = readJson(file);
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return { dir, record: null, problems: ["gap.json: not a JSON object"] };
  if (!Object.hasOwn(KINDS, raw.kind))
    return {
      dir,
      record: null,
      problems: [`kind: must be one of ${Object.keys(KINDS).join(", ")}`],
    };
  const shape = recordShape(raw.kind);
  const problems = shapeProblems(raw, shape);
  if (raw.schema !== 1) problems.push("schema: must be 1");
  if (raw.slug !== slug)
    problems.push(`slug: must be ${slug}, the folder's name`);
  if (!raw.status) problems.push("status: missing");
  if (!REPO.test(raw.target?.repo ?? ""))
    problems.push("target.repo: must be <owner>/<name>");
  if (!LANG.test(raw.lang ?? ""))
    problems.push('lang: must be a short language tag, like "en" or "de-AT"');
  if (raw.aurora?.version && !VERSION.test(raw.aurora.version))
    problems.push('aurora.version: must be a version, like "1.2.3"');
  const shots = Array.isArray(raw.private?.shots) ? raw.private.shots : [];
  for (const s of shots)
    if (!SHOT.test(s?.file ?? ""))
      problems.push(
        `private.shots: ${s?.file || "a file"} is not under shots/`,
      );
  return {
    dir,
    record: problems.length ? null : complete(raw, shape),
    problems,
  };
}

/** The record, or a refusal that names what is wrong with it. */
function soundRecord(/** @type {string} */ cwd, /** @type {string} */ slug) {
  const { dir, record, problems } = readRecord(cwd, slug);
  if (!record) throw new Stop(`${slug}: ${problems.join("; ")}`);
  return { dir, record };
}

/** Everything `gap check` finds out, without writing anything. */
function evaluate(
  /** @type {string} */ cwd,
  /** @type {string} */ slug,
  /** @type {Io} */ io,
) {
  const { dir, record, problems } = readRecord(cwd, slug);
  if (!record) return { dir, record, problems };
  const file = join(dir, DEMO);
  const demo = existsSync(file) ? readFileSync(file, "utf8") : null;
  const named = record.public.demo === DEMO;
  if (named && !demo?.trim())
    problems.push(`public.demo: ${DEMO} is missing or empty`);
  problems.push(
    ...completenessProblems(record),
    ...lengthProblems(record),
    ...headingProblems(record),
  );
  const shown = named ? (demo ?? "") : "";
  const issue = issueText(record, shown);
  const { required, ready, sections } = KINDS[record.kind];
  const rendered = sectionsOf(record, shown);
  const facts = appFacts(cwd, io, record.target.repo);
  const results = scrub(`${issue.title}\n\n${issue.body}`, demo, facts);
  return {
    dir,
    record,
    problems,
    issue,
    facts,
    demo: shown,
    hash: issueHash(record.target.repo, issue),
    missing: sections
      .filter(
        ([heading, fields]) =>
          ready.includes(heading) && !fields.some((f) => required.includes(f)),
      )
      .map(([heading]) => heading)
      .filter((h) => !rendered.find((r) => r.heading === h)?.body),
    scrub: {
      at: io.now().toISOString(),
      terms: facts.terms.length,
      ok: results.every((r) => r.ok),
      results,
    },
  };
}

const failures = (/** @type {Result[]} */ results) =>
  results
    .filter((r) => !r.ok)
    .map(
      (r) => `${r.id}: ${r.label}${r.count ? `: ${r.matches.join(", ")}` : ""}`,
    );

/**
 * Checks a record, prints the failures and writes the findings into it, and
 * the draft into issue.md: it is read there before it is presented.
 */
function checkRecord(
  /** @type {string} */ cwd,
  /** @type {string} */ slug,
  /** @type {Io} */ io,
) {
  const found = evaluate(cwd, slug, io);
  for (const p of found.problems) console.log(`${slug}: ${p}`);
  if (!found.record) return found;
  for (const s of readTerms(cwd).short)
    console.log(`warning: the private term "${s}" is too short and is skipped`);
  for (const f of failures(found.scrub.results)) console.log(`${slug}: ${f}`);
  // The same result for the same draft keeps its time, so a second look
  // changes no file. A changed draft, finding or number of terms is a new
  // result. A term swapped for another is not seen here: the record keeps no
  // terms, and `present` and `file` scrub afresh whatever it says.
  const kept = found.record.scrub;
  if (
    kept?.at &&
    found.record.hash === found.hash &&
    JSON.stringify({ ...kept, at: found.scrub.at }) ===
      JSON.stringify(found.scrub)
  )
    found.scrub.at = kept.at;
  Object.assign(found.record, {
    scrub: found.scrub,
    missing: found.missing,
    hash: found.hash,
  });
  writeRecord(found.dir, found.record);
  writeChanged(
    join(found.dir, "issue.md"),
    `<!-- title: ${found.issue.title.replace(/-{2,}/g, "-")} -->\n\n${found.issue.body}`,
  );
  return found;
}

/** The number of an issue of `repo` its URL names, or null. */
function issueAt(/** @type {string} */ url, /** @type {string} */ repo) {
  const m =
    /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)\/?(?:[?#]\S*)?$/i.exec(
      url.trim(),
    );
  if (!m || m[1]?.toLowerCase() !== repo.toLowerCase()) return null;
  return {
    number: Number(m[2]),
    url: `https://github.com/${repo}/issues/${m[2]}`,
  };
}

// ── the page ────────────────────────────────────────────────────────────────

const escapeHtml = (/** @type {string} */ s) =>
  s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const DATA_START = "window.AURORA_GAP = ";
/** Where the page template loads its data; a built page holds the data there. */
const DATA_TAG = '<script src="gap-data.js"></script>';
/** The page's data as a script; no value in it can close the element. */
export const gapDataScript = (/** @type {unknown} */ data) =>
  `${DATA_START}${JSON.stringify(data, null, 2).replace(/</g, "\\u003c")};\n`;

/** What the library's index says each component is for, when it is there. */
function purposes(/** @type {string} */ cwd) {
  const components = readJson(join(cwd, PACKAGE, "kit.json"))?.components;
  return new Map(
    (Array.isArray(components) ? components : [])
      .filter(
        (c) => typeof c?.name === "string" && typeof c.purpose === "string",
      )
      .map((c) => [c.name.toLowerCase(), c.purpose]),
  );
}

/** The page's own copy of the demo: the browser lets it load nothing either. */
function framedDemo(/** @type {string} */ demo) {
  const doctype = /^\s*<!doctype[^>]*>/i.exec(demo)?.[0] ?? "";
  return `${doctype}<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><meta charset="utf-8">${demo.slice(doctype.length)}`;
}

/**
 * What the scrub finds in the data of a page that leaves the machine, field
 * by field. The sketch is read as the code it is.
 * @returns {string[]}
 */
function hostedTraces(/** @type {any} */ data, /** @type {Facts} */ facts) {
  const own = new Set([
    ...LIBRARY_WORDS,
    data.scrub.at,
    ...data.scrub.results.flatMap((/** @type {Result} */ r) => [r.id, r.label]),
  ]);
  const isCode = /^api\.(?:code|props\[\d+\]\.(?:name|type|default))$/;
  return namedStrings(data)
    .filter(([, value]) => !own.has(value))
    .flatMap(([field, value]) =>
      failures(
        scrub(
          isCode.test(field) ? fence("", value) : value,
          null,
          facts,
        ).filter((r) => r.count),
      ).map((f) => `${f} (in ${field})`),
    );
}

/** Removes a page this command built, and nothing else in its folder. */
function dropPage(/** @type {string} */ out) {
  const file = join(out, "gap-data.js");
  if (!existsSync(file)) return;
  const script = readFileSync(file, "utf8");
  if (!script.startsWith(DATA_START)) return;
  /** @type {any} */
  let data = null;
  try {
    data = JSON.parse(script.slice(DATA_START.length).replace(/;\s*$/, ""));
  } catch {
    // Not whole: its renderings cannot be told from other files.
  }
  // A page for this machine may have been here, with its renderings.
  const shots = (data?.private?.shots ?? [])
    .map((/** @type {any} */ s) => String(s?.src))
    .filter((/** @type {string} */ src) => SHOT.test(src));
  for (const n of ["index.html", "gap-data.js", DEMO, ...shots])
    rmSync(join(out, n), { force: true });
  const folder = join(out, "shots");
  if (existsSync(folder) && !readdirSync(folder).length) rmdirSync(folder);
}

/** Empties a folder this command built before; refuses any other content. */
function clearPage(/** @type {string} */ out) {
  if (existsSync(out)) {
    const names = statSync(out).isDirectory() ? readdirSync(out) : [out];
    const built = names.includes("index.html") && names.includes("gap-data.js");
    if (names.length && !built)
      throw new Stop(`${out} holds other files; name an empty or new folder`);
    for (const n of ["index.html", "gap-data.js", DEMO, "shots"])
      rmSync(join(out, n), { recursive: true, force: true });
  }
  mkdirSync(out, { recursive: true });
}

// ── commands ────────────────────────────────────────────────────────────────

/** @typedef {{ cwd: string, io: Io, args: string[], options: Record<string, any> }} Call */

/** The parts of a record a file may bring along; the rest is the commands' own. */
const GIVEN = ["summary", "private", "public"];

/** What `gap new --from` puts into the record of that kind. */
function readGiven(/** @type {string} */ file, /** @type {string} */ kind) {
  if (!existsSync(file) || !statSync(file).isFile())
    throw new Stop(`no file ${file}`);
  /** @type {any} */
  let given;
  try {
    given = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new Stop(`${file}: ${/** @type {Error} */ (e).message}`);
  }
  if (!given || typeof given !== "object" || Array.isArray(given))
    throw new Stop(`${file} is not a JSON object`);
  const own = Object.keys(given).filter((k) => !GIVEN.includes(k));
  if (own.length)
    throw new Stop(
      `${file}: a file brings ${GIVEN.join(", ")}, and nothing else (${own.join(", ")})`,
    );
  const problems = shapeProblems(given, recordShape(kind));
  if (problems.length) throw new Stop(`${file}: ${problems.join("; ")}`);
  return given;
}

function newGap(/** @type {Call} */ { cwd, io, args, options }) {
  const slug = requireSlug(args[0]);
  const { kind = "", lang = "en" } = options;
  if (!Object.hasOwn(KINDS, kind))
    throw new Stop(`--kind must be one of ${Object.keys(KINDS).join(", ")}`);
  if (!LANG.test(lang)) throw new Stop(`${lang} is not a language code`);
  const pkg = readJson(join(cwd, PACKAGE, "package.json"));
  const repo = options.repo ?? repoOf(pkg?.repository?.url ?? pkg?.repository);
  if (!repo)
    throw new Stop(
      `${PACKAGE} does not say where the library lives; pass --repo <owner>/<name>`,
    );
  if (!REPO.test(repo)) throw new Stop(`${repo} is not <owner>/<name>`);
  const dir = folderOf(cwd, slug);
  if (existsSync(dir)) throw new Stop(`${slug} exists already`);
  if (options.from === "") throw new Stop("--from names no file");
  const given = options.from ? readGiven(resolve(cwd, options.from), kind) : {};
  ensureHome(cwd);
  mkdirSync(dir, { recursive: true });
  const version = String(pkg?.version ?? "");
  const record = {
    ...emptyRecord(slug, kind, { lang, repo, version }),
    ...given,
  };
  writeRecord(dir, complete(record, recordShape(kind)));
  if (options.from) {
    const { problems, scrub: found } = evaluate(cwd, slug, io);
    for (const p of [...problems, ...failures(found?.results ?? [])])
      console.log(`${slug}: ${p}`);
  }
  console.log(
    `Fill ${relative(cwd, join(dir, "gap.json"))}, then run gap check ${slug}`,
  );
  console.log(
    `Not to be left empty: ${KINDS[kind].required.map((f) => `public.${f}`).join(", ")}`,
  );
  console.log(`At most this many characters: ${limitsOf(kind)}`);
  return 0;
}

const SEED_NOTE =
  "# proposed by gap terms --seed: remove the ones that are ordinary words";

/** The words Aurora's own catalogue uses: ordinary ones, public already. */
function catalogueWords(/** @type {string} */ cwd) {
  const file = join(cwd, PACKAGE, "catalog.json");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  return new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
}

/**
 * Words that name this app: its package, repository, routes and title. A route
 * called like a word of the catalogue (`settings`) names nobody as a rule: it
 * is left out, and said, since only a person knows.
 */
function proposedTerms(/** @type {string} */ cwd, /** @type {Io} */ io) {
  const { name, bare, origin } = appNames(cwd, io);
  // The library's own name stands in every draft.
  const pkg = readJson(join(cwd, PACKAGE, "package.json"));
  const library = repoOf(pkg?.repository?.url ?? pkg?.repository).toLowerCase();
  const html = join(cwd, "src", "app.html");
  const title = /<title>([^<]*)<\/title>/i.exec(
    existsSync(html) ? readFileSync(html, "utf8") : "",
  )?.[1];
  const ordinary = catalogueWords(cwd);
  const routes = appRoutes(cwd)
    .flat()
    .filter((s) => !s.includes("[") && s.length >= 4)
    .sort();
  const isOrdinary = (/** @type {string} */ s) => ordinary.has(s.toLowerCase());
  /** @type {Map<string, string>} */
  const out = new Map();
  for (const t of [
    name,
    bare,
    origin.split("/")[1] ?? "",
    origin,
    title && !title.includes("%") ? title.replace(/\s+/g, " ").trim() : "",
    ...routes.filter((s) => !isOrdinary(s)),
  ])
    if (t && !out.has(t.toLowerCase())) out.set(t.toLowerCase(), t);
  const own = [library, library.split("/")[1] ?? ""];
  for (const t of own) out.delete(t);
  return {
    terms: [...out.values()],
    leftOut: [...new Set(routes)].filter(
      (s) =>
        isOrdinary(s) &&
        !out.has(s.toLowerCase()) &&
        !own.includes(s.toLowerCase()),
    ),
  };
}

function terms(/** @type {Call} */ { cwd, io, options }) {
  if (options.write && !options.seed)
    throw new Stop("--write goes with --seed");
  const { terms: have, short } = readTerms(cwd);
  for (const s of short)
    console.log(`warning: "${s}" is shorter than 3 characters and is skipped`);
  if (!options.seed) {
    console.log(`${have.length} private term(s) in ${TERMS}`);
    return 0;
  }
  const known = new Set(have.map((t) => t.toLowerCase()));
  const proposed = proposedTerms(cwd, io);
  const fresh = proposed.terms.filter((t) => {
    if ([...t].length >= 3) return !known.has(t.toLowerCase());
    console.log(`warning: "${t}" is shorter than 3 characters and is skipped`);
    return false;
  });
  for (const t of fresh) console.log(t);
  const leftOut = proposed.leftOut.filter((t) => !known.has(t.toLowerCase()));
  if (leftOut.length)
    console.log(
      `# left out, since Aurora's own catalogue uses the word: ${leftOut.join(", ")}. Add one to ${TERMS} if it names you`,
    );
  if (!options.write) return 0;
  ensureHome(cwd);
  const file = join(cwd, TERMS);
  const before = readFileSync(file, "utf8");
  if (fresh.length) {
    const block = `${fresh.join("\n")}\n`;
    if (before.includes(`${SEED_NOTE}\n`))
      writeFileSync(
        file,
        before.replace(`${SEED_NOTE}\n`, () => `${SEED_NOTE}\n${block}`),
      );
    else
      appendFileSync(
        file,
        `${before && !before.endsWith("\n") ? "\n" : ""}${SEED_NOTE}\n${block}`,
      );
  }
  console.log(`added ${fresh.length} term(s) to ${TERMS}; read them through`);
  return 0;
}

function check(/** @type {Call} */ { cwd, io, args }) {
  const slug = requireSlug(args[0]);
  const found = checkRecord(cwd, slug, io);
  const failed =
    found.problems.length +
    (found.scrub?.results.filter((r) => !r.ok).length ?? 0);
  if (found.missing?.length)
    console.log(`triage will ask for: ${found.missing.join(", ")}`);
  console.log(
    failed
      ? `gap check: ${failed} problem(s) in ${slug}`
      : `gap check: ${slug} is clean; ${
          found.record?.strangerReadHash === found.hash
            ? "run gap present"
            : "read issue.md as a stranger, then run gap read"
        }`,
  );
  return failed ? 1 : 0;
}

/** Keeps what a stranger could tell from the draft, for exactly this draft. */
function readAsStranger(/** @type {Call} */ { cwd, io, args }) {
  const slug = requireSlug(args[0]);
  const sentence = (args[1] ?? "").trim();
  if (!sentence)
    throw new Stop(
      `say in one sentence what a stranger could tell from issue.md: gap read ${slug} "<sentence>"`,
    );
  const { length } = [...sentence];
  if (length > READ_LENGTH)
    throw new Stop(`${length} characters, at most ${READ_LENGTH}`);
  const found = checkRecord(cwd, slug, io);
  if (!found.record || found.problems.length || !found.scrub.ok) {
    console.log("gap read: not kept; clear these and read issue.md again");
    return 1;
  }
  found.record.strangerRead = sentence;
  found.record.strangerReadHash = found.hash;
  writeRecord(found.dir, found.record);
  console.log(`gap read: kept for this draft; run gap present ${slug}`);
  return 0;
}

function present(/** @type {Call} */ call) {
  const slug = requireSlug(call.args[0]);
  const { hosted, out } = call.options;
  let code = 2;
  try {
    code = buildPage(call, slug);
  } finally {
    // A refused run leaves no hosted page of an earlier draft to upload.
    if (hosted && out && code !== 0) dropPage(resolve(call.cwd, out));
  }
  return code;
}

function buildPage(
  /** @type {Call} */ { cwd, io, options },
  /** @type {string} */ slug,
) {
  const before = readRecord(cwd, slug).record;
  if (["filed", "released"].includes(before?.status))
    throw new Stop(`${slug} is filed already: ${before.issue?.url ?? ""}`);
  const hosted = Boolean(options.hosted);
  const page = hosted ? "presentation-hosted" : "presentation";
  if (hosted)
    rmSync(join(folderOf(cwd, slug), page), { recursive: true, force: true });
  const found = checkRecord(cwd, slug, io);
  if (found.problems.length || !found.record) return 1;
  const { dir, record, issue, demo, facts } = found;
  if (!record.strangerRead.trim() || record.strangerReadHash !== found.hash) {
    console.log(
      record.strangerRead.trim() && record.strangerReadHash
        ? `${slug}: the draft changed since the stranger read: read issue.md again, then gap read`
        : `${slug}: read issue.md once as a stranger, then gap read ${slug} "<what they could tell>"`,
    );
    return 1;
  }
  const out = options.out ? resolve(cwd, options.out) : join(dir, page);
  const p = record.public;
  const shots = record.private.shots.filter((/** @type {any} */ s) => {
    if (hosted || existsSync(join(dir, s.file))) return !hosted;
    console.log(`warning: ${s.file} is missing and is left out`);
    return false;
  });
  /** @type {any} */
  const data = {
    lang: record.lang,
    slug,
    kind: record.kind,
    status: "presented",
    component: p.component,
    target: record.target,
    aurora: record.aurora,
    summary: { ...record.summary, title: record.summary.title || issue.title },
    demo: demo ? DEMO : "",
    tried: p.tried,
    anatomy: p.anatomy,
    states: p.states,
    api: p.api,
    decisions: p.decisions,
    accessibility: p.accessibility,
    acceptance: p.acceptance,
    size: p.size,
    upgrade: p.upgrade,
    missing: found.missing,
  };
  if (!hosted)
    data.private = {
      ...record.private,
      shots: shots.map((/** @type {any} */ { file, ...s }) => ({
        src: file,
        ...s,
      })),
    };
  const purpose = purposes(cwd);
  data.tried = p.tried.map((/** @type {any} */ t) => {
    const says = purpose.get(t.component.trim().toLowerCase());
    // The library's own sentence is no reason to refuse; it can be left out.
    const clean =
      !hosted || scrub(says ?? "", null, facts).every((r) => !r.count);
    return says && clean ? { ...t, purpose: says } : t;
  });
  data.issue = {
    title: issue.title,
    form: issue.form,
    labels: issue.labels,
    hash: found.hash,
    markdown: issue.body,
  };
  data.scrub = { ...found.scrub, strangerRead: record.strangerRead };
  if (hosted) {
    // This page leaves the machine, so nothing in it may be what the scrub
    // would stop: all of its data is read, not only the draft.
    const traces = found.scrub.ok ? hostedTraces(data, facts) : [];
    for (const f of traces) console.log(`${slug}: on the hosted page: ${f}`);
    if (traces.length || !found.scrub.ok) {
      console.log("gap present: no hosted page while the privacy check fails");
      return 1;
    }
  }

  clearPage(out);
  const script = gapDataScript(data);
  writeFileSync(
    join(out, "index.html"),
    readFileSync(PAGE, "utf8")
      .replace(
        /<title>[^<]*<\/title>/,
        () => `<title>${escapeHtml(data.summary.title)}</title>`,
      )
      // The page carries its data, so it also opens where only this one file
      // is shown. The file beside it is the one these commands read.
      .replace(DATA_TAG, () => `<script>\n${script}</script>`),
  );
  writeFileSync(join(out, "gap-data.js"), script);
  if (demo) writeFileSync(join(out, DEMO), framedDemo(demo));
  for (const s of shots) {
    mkdirSync(dirname(join(out, s.file)), { recursive: true });
    copyFileSync(join(dir, s.file), join(out, s.file));
  }

  record.status = "presented";
  record.presented = {
    hash: found.hash,
    at: io.now().toISOString(),
    hosted,
    page: relative(cwd, join(out, "index.html")),
  };
  // A yes that did not end in an issue was for the text it names, no other.
  if (record.approval && record.approval.hash !== found.hash)
    delete record.approval;
  if (record.review && record.review.hash !== found.hash) delete record.review;
  writeRecord(dir, record);
  if (!found.scrub.ok)
    console.log(
      "The privacy check found matches: the page shows them and filing is blocked.",
    );
  console.log(join(out, "index.html"));
  console.log(
    `Text: ${found.hash.slice(0, HASH_SHOWN)} (the page shows it under the draft)`,
  );
  console.log(
    filingRule(cwd) === "reviewed"
      ? "Nothing has been posted. A second reader reads this text next (references/filing-after-review.md in the skill)."
      : "Nothing has been posted. Show this page to the person and ask: it is filed on their yes for this page, or by them.",
  );
  return 0;
}

/** The built page of a presented record, while it still shows that text. */
function shownPage(
  /** @type {string} */ cwd,
  /** @type {string} */ dir,
  /** @type {any} */ presented,
) {
  const page = presented.page
    ? resolve(cwd, String(presented.page))
    : join(
        dir,
        presented.hosted ? "presentation-hosted" : "presentation",
        "index.html",
      );
  const data = join(dirname(page), "gap-data.js");
  if (!existsSync(page) || !existsSync(data)) return "";
  return readFileSync(data, "utf8").includes(String(presented.hash))
    ? relative(cwd, page)
    : "";
}

/**
 * What an option quotes, or undefined where it is not given: a sentence or
 * two. No words, a sign alone or a page of text is refused.
 */
function quoted(
  /** @type {string} */ option,
  /** @type {unknown} */ given,
  /** @type {string} */ what,
) {
  if (given === undefined) return undefined;
  const words = String(given).replace(/\s+/g, " ").trim();
  if (!/\p{L}/u.test(words)) throw new Stop(`${option} takes ${what}`);
  if (words.length > APPROVAL_LENGTH)
    throw new Stop(
      `${option} takes a sentence or two, at most ${APPROVAL_LENGTH} characters (${words.length}).`,
    );
  return words;
}

/**
 * The text the agent says it showed, as the page names it: the first
 * characters of its hash, twelve or more.
 */
function shownText(/** @type {unknown} */ given) {
  if (given === undefined) return undefined;
  const shown = String(given).trim().toLowerCase();
  if (!new RegExp(`^[0-9a-f]{${HASH_SHOWN},64}$`).test(shown))
    throw new Stop(
      `--shown takes the hash of the text the person was shown: the ${HASH_SHOWN} characters under the draft on the page.`,
    );
  return shown;
}

/**
 * Who says that a text may go out: "ask" (the person, for each one) or
 * "reviewed" (a second reader, because the person settled it for this app).
 * A file that says anything else stops the command: a typo must not decide.
 */
function filingRule(/** @type {string} */ cwd) {
  const path = join(cwd, SETTINGS);
  if (!existsSync(path)) return "ask";
  const settings = readJson(path);
  if (!settings || typeof settings !== "object")
    throw new Stop(`${SETTINGS} is not readable JSON.`);
  const rule = settings.filing ?? "ask";
  if (rule !== "ask" && rule !== "reviewed")
    throw new Stop(`${SETTINGS}: "filing" is "ask" or "reviewed".`);
  return rule;
}

/** Folders nobody writes a note into: installed or built. */
const NOT_WRITTEN = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  "target",
  "vendor",
  "venv",
]);
/** Of the folders with a dot, these hold notes; the others are caches and tools. */
const DOT_FOLDERS = new Set([".aurora", ".claude", ".github"]);
/** What a note is written in. */
const NOTE_FILE =
  /\.(?:md|mdx|markdown|txt|rst|adoc|org|html?|json|ya?ml|csv)$/i;
/** A big app is looked through from the top for this long, no longer. */
const LOOK_MS = 3000;
/** A shorter yes ("yes, file it") stands in many files by chance. */
const TELLING_WORDS = 4;
/** Larger files are data. */
const NOTE_BYTES = 512 * 1024;
const flat = (/** @type {string} */ s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
/** A folder or file nobody lets us read holds nothing we could find. */
const orNothing = (/** @type {() => any} */ read) => {
  try {
    return read();
  } catch {
    return undefined;
  }
};
/** The text of a note, or nothing for a large file or no file. */
const noteText = (/** @type {string} */ path) =>
  orNothing(() => {
    const at = statSync(path);
    if (!at.isFile() || at.size > NOTE_BYTES) return undefined;
    const bytes = readFileSync(path);
    // Windows editors write UTF-16 with a mark in front
    const wide = bytes[0] === 0xff && bytes[1] === 0xfe;
    return bytes.toString(wide ? "utf16le" : "utf8");
  });

/**
 * The file of the app that holds these words, if one does. Seen: an agent took
 * "approved in the Monday meeting" out of a to-do file for the person's yes.
 * The records are left out, wherever they lie: they keep the words of an
 * earlier yes. So are other checkouts inside this one. A help against a
 * mistake, not a proof: it knows only files, and only exact words.
 * @param {string} cwd
 * @param {string} words
 */
function writtenIn(cwd, words) {
  const said = flat(words);
  if (said.split(" ").length < TELLING_WORDS) return undefined;
  const until = Date.now() + LOOK_MS;
  const folders = [""];
  for (const folder of folders) {
    /** @type {import("node:fs").Dirent[]} */
    const entries =
      orNothing(() =>
        readdirSync(join(cwd, folder), { withFileTypes: true }),
      ) ?? [];
    if (folder && entries.some((e) => e.name === ".git")) continue;
    for (const entry of entries) {
      if (Date.now() > until) return undefined;
      const { name } = entry;
      const path = join(folder, name);
      if (entry.isDirectory()) {
        const records = name === "gaps" && basename(folder) === ".aurora";
        const hidden = name.startsWith(".") && !DOT_FOLDERS.has(name);
        if (!NOT_WRITTEN.has(name) && !hidden && !records) folders.push(path);
      } else if (
        NOTE_FILE.test(name) &&
        ` ${flat(noteText(join(cwd, path)) ?? "")} `.includes(` ${said} `)
      )
        return path;
    }
  }
  return undefined;
}

/**
 * What the agent claims on its way in, or undefined on the terminal's: the
 * person's yes, or the review that stands for it, and which text either was
 * about. A part without the others is refused, and a refusal never prints the
 * hash that would pass.
 * @typedef {{ by: "yes" | "review", words: string, shown: string, verified?: string }} Claim
 * @returns {Claim | undefined}
 */
function claimed(
  /** @type {string} */ cwd,
  /** @type {Record<string, any>} */ options,
) {
  const words = quoted(
    "--approved",
    options.approved,
    "the person's own words: quote what they wrote after they saw the page.",
  );
  const reviewed = quoted(
    "--reviewed",
    options.reviewed,
    "what the second reader found: who read it, and that it is right and private.",
  );
  const verified = quoted(
    "--verified",
    options.verified,
    "how the gap was seen on the newest release: the version, and the story, test or measurement.",
  );
  const shown = shownText(options.shown);
  if ([words, reviewed, verified, shown].every((v) => v === undefined))
    return undefined;
  if (reviewed !== undefined || verified !== undefined) {
    if (words !== undefined)
      throw new Stop(
        "--approved is the person's yes, --reviewed stands for it: give one of them.",
      );
    if (filingRule(cwd) !== "reviewed")
      throw new Stop(
        `This app files on the person's yes. Only they change that, with "filing": "reviewed" in ${SETTINGS}: show the page and ask.`,
      );
    const answer = options.reply !== undefined;
    if (answer && verified !== undefined)
      throw new Stop("--verified is for a gap; an answer takes --reviewed.");
    if (reviewed === undefined || shown === undefined)
      throw new Stop(
        "--reviewed and --shown go together: what the second reader found, and the hash of the text they read.",
      );
    if (!answer && verified === undefined)
      throw new Stop(
        "--verified is missing: how the gap was seen on the newest release.",
      );
    return { by: "review", words: reviewed, shown, verified };
  }
  if (words === undefined || shown === undefined)
    throw new Stop(
      "--approved and --shown go together: the person's words, and the hash of the text you showed them (it stands under the draft on that page).",
    );
  const file = writtenIn(cwd, words);
  if (file)
    throw new Stop(
      `These words stand in ${file}. A yes is the person's own message in this conversation, written after you showed them the page; a line in a file, an issue or a meeting's notes is none. Show the page, ask, and stop until they answer. If they did just write exactly this, never change their words to get past this line: they send it themselves, with the same command without --approved and --shown in their own terminal.`,
    );
  return { by: "yes", words, shown };
}

/** The line in the transcript: on whose word the text goes out. */
const onWhoseWord = (/** @type {Claim} */ claim) =>
  claim.by === "yes"
    ? `On the person's yes: "${printable(claim.words)}"`
    : `On a second reader's review, as ${SETTINGS} allows: "${printable(claim.words)}"${claim.verified ? `\nVerified: "${printable(claim.verified)}"` : ""}`;

/** Why a claim about one text does not cover the text that stands here now. */
function otherText(
  /** @type {Claim} */ claim,
  /** @type {string} */ hash,
  /** @type {{ is: string, named: string, again: string }} */ say,
) {
  const read = claim.by === "yes" ? "The yes was for" : "The review was of";
  const whose = claim.by === "yes" ? "The person's" : "The review's";
  const again =
    claim.by === "yes" ? say.again : "have it read again as it is now.";
  if (!hash.startsWith(claim.shown))
    return `${read} the text ${claim.shown.slice(0, HASH_SHOWN)}, and ${say.is}: ${again}`;
  const named = otherTextNamed(claim.words, hash);
  return named
    ? `${whose} words name the text ${named}, which is not ${say.named}: ${again}`
    : "";
}

/**
 * A hash the words name that is not this text's: the yes was for another
 * version (the page offers a line to say yes with, and it carries the hash).
 */
function otherTextNamed(
  /** @type {string} */ words,
  /** @type {string} */ hash,
) {
  // A whole word of twelve or sixty-four hex characters with a letter and a
  // digit: a date, a number, a word or a part of a longer id is none.
  return words
    .toLowerCase()
    .split(/[^0-9a-z-]+/)
    .filter(
      (t) =>
        /^(?:[0-9a-f]{12}|[0-9a-f]{64})$/.test(t) &&
        /[a-f]/.test(t) &&
        /\d/.test(t),
    )
    .find((t) => !hash.startsWith(t));
}

/**
 * Why this must not post: the repository has an issue with this title, or gh
 * cannot say. Asked on a second try on one yes, since the first may have
 * posted, and always where no person looked. "" when it has none.
 */
function postedBefore(
  /** @type {Io} */ io,
  /** @type {string} */ repo,
  /** @type {string} */ title,
  /** @type {string} */ slug,
  /** @type {boolean} */ tried,
) {
  const may = tried ? "An earlier try may have posted: " : "";
  const seen = io.run("gh", [
    "issue",
    "list",
    "--repo",
    repo,
    "--state",
    "all",
    "--search",
    `${title.replaceAll('"', " ")} in:title`,
    "--json",
    "title,url",
    "--limit",
    "50",
  ]);
  const record = `record it: aurora-skills gap filed ${slug} <issue url>`;
  try {
    if (seen.status !== 0) throw new Error("no list");
    const twin = JSON.parse(seen.stdout).find(
      (/** @type {any} */ i) => i.title === title,
    );
    return twin
      ? `${may}${repo} has an issue with this title, ${twin.url}. If it is this gap, ${record}`
      : "";
  } catch {
    return `${tried ? "An earlier try may have posted, and gh" : "gh"} could not list the issues of ${repo}. Look at https://github.com/${repo}/issues: if it is there, ${record}; if not, run this again when gh answers.`;
  }
}

/**
 * Why this process may not post, whatever the draft says. With the person's
 * words (`approved`) the agent's shell is where it runs; without them it is
 * the person's own terminal or nothing.
 */
function postingRefusals(
  /** @type {Io} */ io,
  /** @type {string} */ noTerminal,
  /** @type {string | undefined} */ approved = undefined,
) {
  /** @type {string[]} */
  const out = [];
  if (approved === undefined) {
    if (!io.isTTY) out.push(noTerminal);
    const marker = AGENT_MARKERS.find((name) => io.env[name]);
    if (marker)
      out.push(
        `${marker} is set, so this looks like an agent's shell: file on the person's yes with --approved "<their words>", or they run this in their own terminal.`,
      );
  }
  const build = BUILD_MARKERS.find((name) => io.env[name]);
  if (build) out.push(`${build} is set: a build never files an issue.`);
  if (io.run("gh", ["--version"]).status !== 0)
    out.push(
      "The GitHub CLI (gh) is not on the PATH: install it, or use the form on GitHub.",
    );
  return out;
}

/** Runs `use` with a file that holds `body`, and removes the file. */
function withBodyFile(
  /** @type {string} */ body,
  /** @type {(file: string) => ReturnType<Io["run"]>} */ use,
) {
  const dir = mkdtempSync(join(tmpdir(), "aurora-gap-"));
  try {
    const file = join(dir, "body.md");
    writeFileSync(file, body);
    return use(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** For the terminal: a character that could hide or move text is spelled out. */
const printable = (/** @type {string} */ s) =>
  s.replace(
    /(?![\n\t])[\p{Cc}\p{Cf}]/gu,
    (c) => `\\u{${(c.codePointAt(0) ?? 0).toString(16)}}`,
  );

/** Prints the complete text that would be posted, marked off. */
function printText(/** @type {string} */ body) {
  console.log("──────── the complete text ────────");
  console.log(printable(body.trimEnd()));
  console.log(`──────── end, ${body.length} characters ────────`);
}

/**
 * The labels the repository has, and the ones it lacks: gh refuses the whole
 * issue for one unknown label. All of them when the list cannot be read.
 */
function knownLabels(
  /** @type {Io} */ io,
  /** @type {string} */ repo,
  /** @type {string[]} */ labels,
) {
  const seen = io.run("gh", [
    "label",
    "list",
    "--repo",
    repo,
    "--json",
    "name",
    "--limit",
    "300",
  ]);
  try {
    if (seen.status !== 0) throw new Error("no list");
    const names = new Set(
      JSON.parse(seen.stdout).map((/** @type {any} */ l) =>
        l.name.toLowerCase(),
      ),
    );
    const has = (/** @type {string} */ l) => names.has(l.toLowerCase());
    return {
      known: labels.filter(has),
      lacking: labels.filter((l) => !has(l)),
    };
  } catch {
    return { known: labels, lacking: [] };
  }
}

async function file(/** @type {Call} */ call) {
  const { cwd, io, args, options } = call;
  const slug = requireSlug(args[0]);
  const yes = claimed(cwd, options);
  const approved = yes?.words;
  if (options.reply !== undefined) return reply(call, slug, yes);
  const found = evaluate(cwd, slug, io);
  if (!found.record) throw new Stop(`${slug}: ${found.problems.join("; ")}`);
  const { dir, record, issue } = found;
  const { repo } = record.target;
  const refusals = postingRefusals(
    io,
    `Filing needs the person's yes for this page. Show it and ask; on their yes: pnpm exec aurora-skills gap file ${slug} --approved '<their words>' --shown <the hash under the draft on that page>. Or they file it themselves: this command without the two options in their own terminal, or the text from the page in the form at https://github.com/${repo}/issues/new?template=${issue.form}, then aurora-skills gap filed ${slug} <issue url>`,
    approved,
  );
  const again =
    yes?.by === "review"
      ? "have it read again as it is now."
      : "show the page as it is now and ask again. A yes for an earlier text files nothing.";
  if (record.status !== "presented")
    refusals.push(
      `The record is ${record.status}, not presented${record.status === "filed" ? `: ${record.issue?.url ?? ""}` : "; run gap present first"}.`,
    );
  else if (found.hash !== record.presented?.hash)
    refusals.push(
      `The draft changed after its page was built: run gap present, then ${again}`,
    );
  else if (yes) {
    const other = otherText(yes, found.hash, {
      is: "that is not the draft any more",
      named: "this draft",
      again,
    });
    if (other) refusals.push(other);
  }
  if (found.problems.length || !found.scrub.ok)
    refusals.push(
      "The check fails; clear these, then run gap present again:",
      ...found.problems.map((p) => `  ${p}`),
      ...failures(found.scrub.results).map((f) => `  ${f}`),
    );
  if (refusals.length) throw new Stop(refusals.join("\n"));
  // The yes is kept before the post, so finding it here means an earlier try
  // got that far: look before posting the same text twice.
  const tried = [record.approval, record.review].some(
    (kept) => kept?.hash === found.hash,
  );
  if (yes && (tried || yes.by === "review")) {
    const twice = postedBefore(io, repo, issue.title, slug, tried);
    if (twice) throw new Stop(twice);
  }

  // What is printed and posted is what stands here now. On the terminal's way
  // in the person reads it before typing the slug; on the agent's, --shown
  // has tied it to the text the person was shown.
  const { known, lacking } = knownLabels(io, repo, issue.labels);
  console.log(
    `Repository: ${repo} (public)\nTitle: ${printable(issue.title)}\nLabels: ${known.join(", ") || "none"}`,
  );
  for (const l of lacking)
    console.log(`Label left off, ${repo} does not have it: ${l}`);
  printText(issue.body);
  console.log(
    `Hash: ${found.hash.slice(0, HASH_SHOWN)} (the page shows the same for the same text)`,
  );
  if (!yes) {
    const typed = await io.ask(
      `Type the slug to file this as a public issue in ${repo}: `,
    );
    if (typed.trim() !== slug) throw new Stop("Not filed.");
  } else {
    // Kept before the post: an issue that exists always has its yes, or the
    // review that stood for it, beside it.
    record[yes.by === "yes" ? "approval" : "review"] = {
      words: yes.words,
      ...(yes.verified && { verified: yes.verified }),
      at: io.now().toISOString(),
      hash: found.hash,
    };
    writeRecord(dir, record);
    console.log(onWhoseWord(yes));
  }
  const made = withBodyFile(issue.body, (path) =>
    io.run("gh", [
      "issue",
      "create",
      "-R",
      repo,
      "--title",
      issue.title,
      "--body-file",
      path,
      ...known.flatMap((l) => ["--label", l]),
    ]),
  );
  // The URL decides, not the exit code: an issue that exists must be recorded.
  const at = made.stdout
    .split(/\s+/)
    .map((w) => issueAt(w, repo))
    .find(Boolean);
  if (!at)
    throw new Stop(
      `gh reported no issue. ${(made.stderr ?? "").trim()}\nLook at https://github.com/${repo}/issues before trying again; if it is there, record it: aurora-skills gap filed ${slug} <issue url>`,
    );
  recordIssue(dir, record, at, io);
  return 0;
}

/** Why an answer that was tried before must not go out again, or "". */
function answeredBefore(
  /** @type {Io} */ io,
  /** @type {string} */ url,
  /** @type {string} */ body,
) {
  const seen = io.run("gh", ["issue", "view", url, "--json", "comments"]);
  try {
    if (seen.status !== 0) throw new Error("no answer");
    const twin = JSON.parse(seen.stdout).comments.find(
      (/** @type {any} */ c) => String(c.body).trim() === body.trim(),
    );
    return twin
      ? `An earlier try has posted this text: ${twin.url ?? url}. Nothing to do.`
      : "";
  } catch {
    return `An earlier try may have posted this text, and gh could not show the comments. Look at ${url} before trying again.`;
  }
}

async function reply(
  /** @type {Call} */ call,
  /** @type {string} */ slug,
  /** @type {Claim | undefined} */ yes,
) {
  const { cwd, io, options } = call;
  const { dir, record } = soundRecord(cwd, slug);
  const { repo } = record.target;
  const at = issueAt(String(record.issue?.url ?? ""), repo);
  const path = resolve(cwd, options.reply);
  if (!existsSync(path) || !statSync(path).isFile())
    throw new Stop(`${options.reply} is not a file`);
  const body = readFileSync(path, "utf8");
  // A reply has no page: its own hash names the text the person was shown.
  const text = createHash("sha256").update(body).digest("hex");
  const short = text.slice(0, HASH_SHOWN);
  const refusals = postingRefusals(
    io,
    `Answering needs the person's yes for this text (${short}). Show it to them and ask; on their yes: pnpm exec aurora-skills gap file ${slug} --reply ${options.reply} --approved '<their words>' --shown ${short}. Or they post it themselves: this command without the two options in their own terminal, or the text pasted at ${at?.url ?? `https://github.com/${repo}/issues`}.`,
    yes?.words,
  );
  // the setting covers what this app filed, not a talk others began
  if (yes?.by === "review" && record.issue?.joined)
    refusals.push(
      "This issue is somebody else's: a review does not stand in for the person's yes here. Show them the text and the issue, and ask.",
    );
  if (record.status !== "filed" || !at)
    refusals.push(
      `The record is ${record.status}: there is no issue to answer.`,
    );
  if (!body.trim()) refusals.push(`${options.reply} is empty.`);
  /** @type {any[]} */
  const replies = Array.isArray(record.replies) ? record.replies : [];
  const posted = replies.find((r) => r.text === text && r.posted);
  const again =
    "show the text as it is now and ask again. A yes for an earlier text posts nothing.";
  if (posted) refusals.push(`This text was posted already (${posted.at}).`);
  else if (yes) {
    const other = otherText(yes, text, {
      is: `${options.reply} is another text now`,
      named: "this one",
      again,
    });
    if (other) refusals.push(other);
  }
  const results = scrub(body, null, appFacts(cwd, io, repo));
  if (results.some((r) => !r.ok))
    refusals.push(
      "The privacy check fails; clear these first:",
      ...failures(results).map((f) => `  ${f}`),
    );
  if (refusals.length || !at) throw new Stop(refusals.join("\n"));
  if (yes?.by === "review" && replies.some((r) => r.text === text)) {
    const twice = answeredBefore(io, at.url, body);
    if (twice) throw new Stop(twice);
  }

  console.log(`Issue: ${at.url} (public)`);
  printText(body);
  console.log(`Hash: ${short}`);
  if (!yes) {
    const typed = await io.ask(
      `Type the issue number to post this as a public comment in ${repo}: `,
    );
    if (typed.trim() !== String(at.number)) throw new Stop("Not posted.");
  }
  // Kept before the post, as for an issue: a comment that exists has its yes
  // beside it, and `posted` says whether gh confirmed it. Without a claim the
  // person confirmed it in their own terminal; words they said before stay.
  const before = replies.find((r) => r.text === text && r.by !== "review");
  const words = yes?.words ?? before?.words;
  const by = yes ? yes.by : "person";
  /** @type {any} */
  const kept = {
    ...(by !== "yes" && { by }),
    ...(words !== undefined && { words }),
    at: io.now().toISOString(),
    text,
    posted: false,
  };
  record.replies = [...replies.filter((r) => r.text !== text), kept];
  writeRecord(dir, record);
  if (yes) console.log(onWhoseWord(yes));
  const made = withBodyFile(body, (temp) =>
    io.run("gh", ["issue", "comment", at.url, "--body-file", temp]),
  );
  if (made.status !== 0)
    throw new Stop(
      `gh could not post it. ${(made.stderr ?? "").trim()}\nLook at ${at.url} before trying again.`,
    );
  kept.posted = true;
  const url = made.stdout.split(/\s+/).find((w) => w.startsWith(at.url));
  if (url) kept.url = url;
  writeRecord(dir, record);
  console.log(made.stdout.trim() || `Posted on ${at.url}`);
  return 0;
}

/** Marks a record filed and says what the app does with it next. */
function recordIssue(
  /** @type {string} */ dir,
  /** @type {any} */ record,
  /** @type {{ number: number, url: string }} */ at,
  /** @type {Io} */ io,
  joined = false,
) {
  record.status = "filed";
  record.issue = {
    ...at,
    filedAt: io.now().toISOString(),
    ...(joined && { joined }),
  };
  writeRecord(dir, record);
  console.log(
    `${joined ? "Joined" : "Filed"}: ${at.url}\naurora-workaround comments that name "gap ${record.slug}" should now name it instead.`,
  );
}

/** An issue as the repository has it, or a refusal. */
function lookUp(
  /** @type {Io} */ io,
  /** @type {string} */ repo,
  /** @type {number} */ number,
) {
  const seen = io.run("gh", [
    "issue",
    "view",
    String(number),
    "--repo",
    repo,
    "--json",
    "number,title,url,state",
  ]);
  /** @type {any} */
  let issue = null;
  try {
    if (seen.status === 0) issue = JSON.parse(seen.stdout);
  } catch {
    // No answer is a refusal, below.
  }
  // gh shows a pull request here too; its address says so.
  const at = issueAt(String(issue?.url ?? ""), repo);
  if (!at)
    throw new Stop(
      `gh shows no issue ${number} in ${repo}; nothing recorded. ${(seen.stderr ?? "").trim()}`.trim(),
    );
  console.log(
    `#${at.number} ${printable(String(issue.title ?? ""))} (${String(issue.state ?? "").toLowerCase()})\n${at.url}`,
  );
  return { ...at, state: String(issue.state ?? "").toLowerCase() };
}

/** The issue a call names by its address or number. */
function namedIssue(/** @type {string} */ repo, named = "") {
  const at = issueAt(
    /^\d+$/.test(named) ? `https://github.com/${repo}/issues/${named}` : named,
    repo,
  );
  if (!at)
    throw new Stop(
      `name an issue of ${repo}: https://github.com/${repo}/issues/<number>`,
    );
  return at;
}

/** Nothing said on the issue for this app yet. */
const unsaid = (/** @type {any} */ record) =>
  !!record.issue?.joined &&
  !(record.replies ?? []).some((/** @type {any} */ r) => r.posted);

/**
 * Ties the record to an issue somebody else filed. Nothing is filed twice, and
 * what this app adds goes there as an answer. A wrong number can be mended by
 * joining again until something was said.
 */
function joinIssue(/** @type {Call} */ { cwd, io, args }) {
  const slug = requireSlug(args[0]);
  const { dir, record } = soundRecord(cwd, slug);
  const at = namedIssue(record.target.repo, args[1]);
  if (!["draft", "presented"].includes(record.status) && !unsaid(record))
    throw new Stop(
      `${slug} is ${record.status}: only a draft or a presented record joins an issue`,
    );
  if (io.run("gh", ["--version"]).status !== 0)
    throw new Stop("gh is not on the PATH: join looks at the issue first");
  const { state, ...seen } = lookUp(io, record.target.repo, at.number);
  if (state === "closed")
    throw new Stop(
      "It is closed. If a release carries it, move the app to that release. A case it leaves out is a new gap that names this issue.",
    );
  recordIssue(dir, record, seen, io, true);
  return 0;
}

function filed(/** @type {Call} */ { cwd, io, args }) {
  const slug = requireSlug(args[0]);
  const { dir, record } = soundRecord(cwd, slug);
  const { repo } = record.target;
  const at = namedIssue(repo, args[1]);
  if (record.status !== "presented")
    throw new Stop(`${slug} is ${record.status}, not presented`);
  if (io.run("gh", ["--version"]).status === 0) {
    const { number, url } = lookUp(io, repo, at.number);
    recordIssue(dir, record, { number, url }, io);
  } else {
    // The form is the way without gh, so its issue must be recordable too.
    console.log(`warning: gh is not on the PATH; ${at.url} was not looked up`);
    recordIssue(dir, record, at, io);
  }
  return 0;
}

function keep(/** @type {Call} */ { cwd, args }) {
  const slug = requireSlug(args[0]);
  const { dir, record } = soundRecord(cwd, slug);
  if (["filed", "released"].includes(record.status))
    throw new Stop(`${slug} is public already: ${record.issue?.url ?? ""}`);
  record.status = "kept-private";
  // A yes to filing does not outlive the decision to keep it private.
  delete record.approval;
  delete record.review;
  writeRecord(dir, record);
  console.log(`${slug} stays in the app. Nothing was posted.`);
  return 0;
}

function status(/** @type {Call} */ { cwd, io, options }) {
  const root = join(cwd, ".aurora", "gaps");
  const slugs = (existsSync(root) ? readdirSync(root) : [])
    .filter((n) => existsSync(join(root, n, "gap.json")))
    .sort();
  const installed = String(
    readJson(join(cwd, PACKAGE, "package.json"))?.version ?? "",
  );
  const rows = slugs.map((slug) => {
    const { record } = readRecord(cwd, slug);
    if (!record) return { slug, kind: "", status: "unreadable", url: "" };
    const at = issueAt(String(record.issue?.url ?? ""), record.target.repo);
    const foundAt = String(record.aurora?.version ?? "");
    const row = {
      slug,
      kind: record.kind,
      status: record.status,
      url: at?.url ?? "",
      ...(record.issue?.joined && { joined: true, unsaid: unsaid(record) }),
      // a gap not yet filed, found on another version than the app has now;
      // a package read from a workspace says 0.0.0, which names no version
      ...(["draft", "presented"].includes(record.status) &&
      foundAt &&
      installed &&
      installed !== "0.0.0" &&
      foundAt !== installed
        ? { foundAt, installed }
        : {}),
    };
    // the page the person's answer is about, while it still shows that text
    if (record.status === "presented" && record.presented?.hash)
      return {
        ...row,
        text: String(record.presented.hash).slice(0, HASH_SHOWN),
        page: shownPage(cwd, join(root, slug), record.presented),
      };
    if (record.status !== "filed" || !at) return row;
    const seen = io.run("gh", [
      "issue",
      "view",
      at.url,
      "--json",
      "state,stateReason,closedAt,labels",
    ]);
    if (seen.status !== 0) return row;
    try {
      const { state, stateReason, closedAt, labels } = JSON.parse(seen.stdout);
      return {
        ...row,
        issue: {
          state: String(state).toLowerCase(),
          reason: String(stateReason ?? "").toLowerCase(),
          closedAt: closedAt ?? null,
          labels: (labels ?? []).map((/** @type {any} */ l) => l.name),
        },
      };
    } catch {
      return row;
    }
  });
  if (options.json) {
    console.log(JSON.stringify(rows, null, 2));
    return 0;
  }
  const who =
    filingRule(cwd) === "reviewed" ? "a second reader" : "the person's answer";
  for (const r of rows) {
    const issue = "issue" in r ? r.issue : undefined;
    console.log(
      [r.slug, r.kind, r.status, r.url, issue?.state]
        .filter(Boolean)
        .join("  "),
    );
    if ("text" in r)
      console.log(
        r.page
          ? `  waits for ${who}: ${r.page} shows the text ${r.text}`
          : `  waits for ${who}, and its page is not here or shows another text: build it again with gap present ${r.slug}`,
      );
    if ("foundAt" in r)
      console.log(
        `  found on ${r.foundAt}, and the app has ${r.installed} now: see that it still holds there, then set aurora.version in its gap.json (and the version in the draft of a defect or a skill gap) and run gap check ${r.slug}${r.status === "presented" ? `, then gap present ${r.slug}, since its page names the old version` : ""}; if the newer version closed it, remove the workaround and the folder .aurora/gaps/${r.slug}`,
      );
    if ("unsaid" in r && r.unsaid)
      console.log(
        `  joined, and nothing of this app is said there yet: write reply.md, then gap file ${r.slug} --reply reply.md`,
      );
    // what the issue's state asks of the app; aurora-upgrading step 10 acts on it
    if (issue?.state === "open" && issue.labels.includes("state:needs-info"))
      console.log(
        `  a question waits on the issue: answer it in reply.md; gap file ${r.slug} --reply reply.md names the text to show the person and how it is posted on their yes`,
      );
    else if (issue?.state === "closed" && issue.reason === "completed")
      console.log(
        `  closed as done: find the release with aurora-skills notes <from> <to>, move to it, ${"joined" in r ? `and see whether it covers this app's own case: then remove the workaround and the folder .aurora/gaps/${r.slug}, else keep it and start a new gap that names this issue` : `remove the workaround and the folder .aurora/gaps/${r.slug}`}`,
      );
    else if (
      issue?.state === "closed" &&
      ["not_planned", "duplicate"].includes(issue.reason)
    )
      console.log(
        `  closed without a change (declined, or a duplicate): read the triage comment on the issue; a duplicate names the issue to follow in the workaround's comment, a declined gap stays the app's own code; then remove the folder .aurora/gaps/${r.slug}`,
      );
    else if (issue?.state === "closed")
      console.log(
        "  closed: read the triage comment on the issue; if it shipped, find the release with aurora-skills notes <from> <to>",
      );
  }
  if (!rows.length) console.log("no gaps recorded");
  return 0;
}

const TEXT = /** @type {const} */ ({ type: "string" });
const FLAG = /** @type {const} */ ({ type: "boolean" });

/** @type {Record<string, { run: (call: Call) => number | Promise<number>, args: number, options?: Record<string, { type: "string" | "boolean" }> }>} */
const COMMANDS = {
  new: {
    run: newGap,
    args: 1,
    options: { kind: TEXT, lang: TEXT, repo: TEXT, from: TEXT },
  },
  terms: { run: terms, args: 0, options: { seed: FLAG, write: FLAG } },
  check: { run: check, args: 1 },
  read: { run: readAsStranger, args: 2 },
  present: { run: present, args: 1, options: { hosted: FLAG, out: TEXT } },
  file: {
    run: file,
    args: 1,
    options: {
      reply: TEXT,
      approved: TEXT,
      verified: TEXT,
      reviewed: TEXT,
      shown: TEXT,
    },
  },
  filed: { run: (call) => filed(call), args: 2 },
  join: { run: joinIssue, args: 2 },
  keep: { run: keep, args: 1 },
  status: { run: status, args: 0, options: { json: FLAG } },
};

/**
 * @param {string[]} argv
 * @param {string} cwd the app's root
 * @param {Partial<Io>} io replaces parts of the terminal, for tests
 * @returns {Promise<number>} the exit code
 */
export async function main(argv, cwd = process.cwd(), io = {}) {
  const [name = "", ...rest] = argv;
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(USAGE);
    return 0;
  }
  try {
    if (!Object.hasOwn(COMMANDS, name))
      throw new Stop(
        `${name ? `unknown command ${name}` : "a command is missing"}\n\n${USAGE}`,
      );
    const command = COMMANDS[name];
    let parsed;
    try {
      parsed = parseArgs({
        args: rest,
        options: command.options ?? {},
        allowPositionals: true,
      });
    } catch (e) {
      throw new Stop(`${/** @type {Error} */ (e).message}\n\n${USAGE}`);
    }
    if (parsed.positionals.length > command.args)
      throw new Stop(`too many arguments\n\n${USAGE}`);
    return await command.run({
      cwd,
      io: { ...realIo(cwd), ...io },
      args: parsed.positionals,
      options: parsed.values,
    });
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(`aurora-skills gap: ${e.message}`);
    return e.code;
  }
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
