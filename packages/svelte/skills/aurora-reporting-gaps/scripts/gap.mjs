#!/usr/bin/env node
/**
 * gap: records that Aurora lacks something, drafts the public issue for it,
 * checks that the draft gives nothing of the app away, and builds the page the
 * person decides on. Plain Node, no dependencies.
 *
 *   pnpm exec aurora-skills gap <command>      (run from the app's root)
 *
 * The library's repository is public and its history stays, so an agent can
 * prepare everything and only a person can file: `gap file` needs a terminal,
 * a typed confirmation, and the exact text the person was last shown. The
 * hash ties the steps together: it covers repository, title, labels and body,
 * and an edit after `gap read` or `gap present` makes it differ.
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
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = join(HERE, "..", "assets", "presentation", "index.html");
const PACKAGE = join("node_modules", "@aurora", "svelte");
const TERMS = join(".aurora", "private-terms.txt");
const DEMO = "demo.html";
const DEMO_BYTES = 20 * 1024;
const MAX_MATCHES = 10;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_LENGTH = 48;
const READ_LENGTH = 240;
const REPO = /^[\w.-]+\/[\w.-]+$/;

const USAGE = `Usage: aurora-skills gap <command>   (from the app's root)

  new <slug> --kind request|change|defect|refinement|skill [--lang <code>] [--repo <owner>/<name>]
                        start a record in .aurora/gaps/<slug>/
  terms [--seed] [--write]
                        count the private terms; propose some; add them to the file
  check <slug>          check the record and the draft, and write issue.md
  read <slug> "<sentence>"
                        after reading issue.md as a stranger: what they could tell from it
  present <slug> [--hosted] [--out <dir>]
                        build the page for the person; --hosted leaves the app's context out
                        and refuses while the privacy check finds anything
  file <slug> [--reply <file.md>]
                        the person's command: file the issue, or answer on it, from a terminal
  filed <slug> <issue-url>
                        record an issue the person filed through the form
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
    default: "The default changes; the old look stays selectable",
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
        const options = d.options.map((/** @type {any} */ o) =>
          join2([
            `${o.key.trim()})`,
            o.what.trim(),
            o.recommended
              ? `(recommended${o.why.trim() ? `: ${o.why.trim()}` : ""})`
              : "",
          ]),
        );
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
 * ones, and the sections. A kind has no field its form has no place for.
 * @type {Record<string, { form: string, labels: string[], fields: Record<string, any>, required: string[], sections: Section[] }>}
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
    issue: "any",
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
      });
    },
  );
  return out;
}

/** The fields the page shows at a glance, held to references/record.md. */
function lengthProblems(/** @type {any} */ record) {
  const p = record.public;
  /** @type {[string, string, number][]} */
  const limits = [
    ["summary.title", record.summary.title, 80],
    ["summary.oneLine", record.summary.oneLine, 220],
    ["strangerRead", record.strangerRead, READ_LENGTH],
    ["public.title", p.title, 90],
  ];
  p.tried.forEach((/** @type {any} */ t, /** @type {number} */ i) =>
    limits.push([`public.tried[${i}].why`, t.why, 240]),
  );
  (p.states ?? []).forEach((/** @type {any} */ s, /** @type {number} */ i) =>
    limits.push([`public.states[${i}].shows`, s.shows, 160]),
  );
  (p.decisions ?? []).forEach((/** @type {any} */ d, /** @type {number} */ i) =>
    d.options.forEach((/** @type {any} */ o, /** @type {number} */ j) =>
      limits.push([`public.decisions[${i}].options[${j}].what`, o.what, 120]),
    ),
  );
  return limits
    .map(([name, value, max]) => ({ name, max, length: [...value].length }))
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
  s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

/**
 * Finds a word or phrase without case. A hyphen, underscore or space in it
 * stands for any of them or none: `acme-ledger` is also "Acme Ledger".
 */
function termPattern(/** @type {string} */ term) {
  const body = term
    .normalize("NFC")
    .split(/[-_\s]+/)
    .map(escapeRegExp)
    .join("[-_\\s]*");
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "giu");
}

const URLS = /https?:\/\/[^\s<>"'`)\]]+/gi;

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
    if (segments.filter((s) => !isParam(s)).length < 2) continue;
    const source = segments
      .filter((s, i) => !isParam(s) || !isParam(segments[i - 1]))
      .map((s) =>
        isParam(s) ? "(?:\\/[^\\/\\s]+){0,4}" : `\\/${escapeRegExp(s)}`,
      )
      .join("");
    sources.add(`${source}(?![\\p{L}\\p{N}-])`);
  }
  return [...sources].map((s) => new RegExp(s, "giu"));
}

const PATHS = [
  /\/(?:Users|home)\/[^\s"'`)<]+/g,
  /(?<![\w~])~\/[^\s"'`)<]*/g,
  /\b[A-Za-z]:(?:\\|\/(?!\/))[^\s"'`)<]+/g,
  /\$(?:lib|app)\/[^\s"'`;)<]*/g,
  /(?<![\w-])src\/[\w@()[\]+.,/=-]*\.[a-z0-9]+\b/gi,
];
const MAIL = [/[\w.+%-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi];
const REFS = [/(?<![\w&/])#\d+\b/g];
const MENTIONS = [
  /(?<![a-z0-9])@[a-z0-9][a-z0-9-]*(?:\/[\w.-]+)?/gi,
  /[\w.-]+\/[\w.-]+#\d+\b/g,
];
/** Characters that show nothing and would split a word the scrub looks for. */
const ZERO_WIDTH = /\u200B|\u200C|\u200D|\u2060|\uFEFF/g;
const IMAGES = [
  /!\[[^\]]*\][([][^\])]*[\])]?/g,
  /<img\b[^>]*>?/gi,
  /\bdata:(?:[a-z]+\/[a-z0-9.+-]+|[^\s,]*;base64|,)[^\s"')]{0,40}/gi,
];
const DEMO_RULES = [
  /<(?:script|img|image|iframe|object|embed|link)\b[^>]*>?/gi,
  /(?<=[\s/"'])on[a-z]+\s*=/gi,
  /https?:\/\/[^\s<>"')]*/gi,
  /@import\b[^;\n]*/gi,
  /url\([^)\n]*\)?/gi,
];

/** The text without code, where GitHub makes no links. */
const withoutCode = (/** @type {string} */ s) =>
  s
    .replace(/^[ ]*(`{3,})[^`\n]*\n[\s\S]*?^[ ]*\1`*[ ]*$/gm, "")
    .replace(/(?<!\\)`[^`\n]+`/g, "");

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
  const visible = (/** @type {string} */ s) =>
    s.replace(ZERO_WIDTH, "").normalize("NFC");
  const all = visible(demo === null ? source : `${source}\n${demo}`);
  // The forms' own headings and options are the library's words: an app that
  // is called "app" or lists "states" would never pass otherwise.
  const own = all
    .split("\n")
    .filter((l) => !FORM_LINES.has(l))
    .join("\n");
  const withoutAllowed = (/** @type {string} */ s) =>
    s.replace(URLS, (u) => (isAllowedUrl(u, facts.repo) ? " " : u));
  const local = withoutAllowed(all);
  // What GitHub turns into a link or a notification: the issue alone, as the
  // demo is only ever posted as code. Read as written too, because a
  // character that shows nothing still starts a mention.
  const linked = [visible(source), source]
    .map((s) => withoutAllowed(withoutCode(s)))
    .join("\n");
  const find = (/** @type {string} */ s, /** @type {RegExp[]} */ patterns) =>
    patterns.flatMap((r) => [...s.matchAll(r)].map((m) => m[0]));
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
    result(
      "app",
      "The app's name and repository",
      find(own, facts.names.map(termPattern)),
    ),
    facts.terms.length
      ? result(
          "terms",
          `The app's private terms (${facts.terms.length})`,
          find(own, facts.terms.map(termPattern)),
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
    result("paths", "File paths and $lib imports", find(local, PATHS)),
    result("mail", "E-mail addresses", find(all, MAIL)),
    result(
      "links",
      "Links outside the library's repository, W3C and MDN",
      find(all, [URLS]).filter((u) => !isAllowedUrl(u, facts.repo)),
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
    const found = find(visible(demo), DEMO_RULES);
    const bytes = Buffer.byteLength(demo);
    if (bytes > DEMO_BYTES) found.push(`${bytes} bytes, at most ${DEMO_BYTES}`);
    out.push(
      result("demo", "Demo: no script, no addresses, at most 20 KB", found),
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

function writeRecord(/** @type {string} */ dir, /** @type {any} */ record) {
  writeFileSync(join(dir, "gap.json"), `${JSON.stringify(record, null, 2)}\n`);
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
  const shots = Array.isArray(raw.private?.shots) ? raw.private.shots : [];
  for (const s of shots)
    if (!/^shots\/(?!.*\.\.)[^\\]+$/.test(s?.file ?? ""))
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
  problems.push(...completenessProblems(record), ...lengthProblems(record));
  const shown = named ? (demo ?? "") : "";
  const issue = issueText(record, shown);
  const { required, sections } = KINDS[record.kind];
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
      .filter(([, fields]) => !fields.some((f) => required.includes(f)))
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
  Object.assign(found.record, {
    scrub: found.scrub,
    missing: found.missing,
    hash: found.hash,
  });
  writeRecord(found.dir, found.record);
  writeFileSync(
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

/** The page's data as a script; no value in it can close the element. */
export const gapDataScript = (/** @type {unknown} */ data) =>
  `window.AURORA_GAP = ${JSON.stringify(data, null, 2).replace(/</g, "\\u003c")};\n`;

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

/** The strings anywhere in a value. @returns {string[]} */
const strings = (/** @type {any} */ value) =>
  typeof value === "string"
    ? [value]
    : value && typeof value === "object"
      ? Object.values(value).flatMap(strings)
      : [];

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

function newGap(/** @type {Call} */ { cwd, args, options }) {
  const slug = requireSlug(args[0]);
  const { kind = "", lang = "en" } = options;
  if (!Object.hasOwn(KINDS, kind))
    throw new Stop(`--kind must be one of ${Object.keys(KINDS).join(", ")}`);
  if (!/^[a-z]{2,3}(?:-[a-z0-9]+)*$/i.test(lang))
    throw new Stop(`${lang} is not a language code`);
  const pkg = readJson(join(cwd, PACKAGE, "package.json"));
  const repo = options.repo ?? repoOf(pkg?.repository?.url ?? pkg?.repository);
  if (!repo)
    throw new Stop(
      `${PACKAGE} does not say where the library lives; pass --repo <owner>/<name>`,
    );
  if (!REPO.test(repo)) throw new Stop(`${repo} is not <owner>/<name>`);
  const dir = folderOf(cwd, slug);
  if (existsSync(dir)) throw new Stop(`${slug} exists already`);
  ensureHome(cwd);
  mkdirSync(dir, { recursive: true });
  const version = String(pkg?.version ?? "");
  writeRecord(dir, emptyRecord(slug, kind, { lang, repo, version }));
  console.log(
    `Fill ${relative(cwd, join(dir, "gap.json"))}, then run gap check ${slug}`,
  );
  return 0;
}

const SEED_NOTE =
  "# proposed by gap terms --seed: remove the ones that are ordinary words";

/** Words that name this app: its package, repository, routes and title. */
function proposedTerms(/** @type {string} */ cwd, /** @type {Io} */ io) {
  const { name, bare, origin } = appNames(cwd, io);
  const html = join(cwd, "src", "app.html");
  const title = /<title>([^<]*)<\/title>/i.exec(
    existsSync(html) ? readFileSync(html, "utf8") : "",
  )?.[1];
  const segments = appRoutes(cwd)
    .flat()
    .filter((s) => !s.includes("[") && s.length >= 4)
    .sort();
  /** @type {Map<string, string>} */
  const out = new Map();
  for (const t of [
    name,
    bare,
    origin.split("/")[1] ?? "",
    origin,
    title && !title.includes("%") ? title.replace(/\s+/g, " ").trim() : "",
    ...segments,
  ])
    if (t && !out.has(t.toLowerCase())) out.set(t.toLowerCase(), t);
  return [...out.values()];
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
  const fresh = proposedTerms(cwd, io).filter((t) => {
    if ([...t].length >= 3) return !known.has(t.toLowerCase());
    console.log(`warning: "${t}" is shorter than 3 characters and is skipped`);
    return false;
  });
  for (const t of fresh) console.log(t);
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

function present(/** @type {Call} */ { cwd, io, args, options }) {
  const slug = requireSlug(args[0]);
  const before = readRecord(cwd, slug).record;
  if (["filed", "released"].includes(before?.status))
    throw new Stop(`${slug} is filed already: ${before.issue?.url ?? ""}`);
  const hosted = Boolean(options.hosted);
  const page = hosted ? "presentation-hosted" : "presentation";
  // A refused run leaves no hosted page of an earlier draft to upload.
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
  if (hosted) {
    // This page leaves the machine, so it holds nothing the scrub would stop.
    // Beyond the draft it carries the summary, the stranger's sentence and
    // fields the draft shortens; the sketch is read as the code it is.
    const { api, ...fields } = p;
    const shown = [
      ...strings(record.summary),
      ...strings(fields),
      api ? render.api(p) : "",
      record.strangerRead,
    ];
    const traces = failures(scrub(shown.join("\n"), null, facts));
    for (const f of traces) console.log(`${slug}: on the hosted page: ${f}`);
    if (traces.length || !found.scrub.ok) {
      console.log("gap present: no hosted page while the privacy check fails");
      return 1;
    }
  } else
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
    return says ? { ...t, purpose: says } : t;
  });
  data.issue = {
    title: issue.title,
    form: issue.form,
    labels: issue.labels,
    hash: found.hash,
    markdown: issue.body,
  };
  data.scrub = { ...found.scrub, strangerRead: record.strangerRead };

  clearPage(out);
  writeFileSync(
    join(out, "index.html"),
    readFileSync(PAGE, "utf8").replace(
      /<title>[^<]*<\/title>/,
      () => `<title>${escapeHtml(data.summary.title)}</title>`,
    ),
  );
  writeFileSync(join(out, "gap-data.js"), gapDataScript(data));
  if (demo) writeFileSync(join(out, DEMO), demo);
  for (const s of shots) {
    mkdirSync(dirname(join(out, s.file)), { recursive: true });
    copyFileSync(join(dir, s.file), join(out, s.file));
  }

  // A new page voids every earlier yes.
  delete record.approval;
  record.status = "presented";
  record.presented = { hash: found.hash, at: io.now().toISOString(), hosted };
  writeRecord(dir, record);
  if (!found.scrub.ok)
    console.log(
      "The privacy check found matches: the page shows them and filing is blocked.",
    );
  console.log(join(out, "index.html"));
  console.log(
    "Nothing has been posted. Show this page to the person; only they can file.",
  );
  return 0;
}

/** Why this process may not post, whatever the draft says. */
function postingRefusals(
  /** @type {Io} */ io,
  /** @type {string} */ noTerminal,
) {
  /** @type {string[]} */
  const out = [];
  if (!io.isTTY) out.push(noTerminal);
  if (io.env.CLAUDECODE)
    out.push(
      "CLAUDECODE is set: this shell belongs to an agent session: run it in your own terminal.",
    );
  if (io.env.CI) out.push("CI is set: a build never files an issue.");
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

async function file(/** @type {Call} */ call) {
  const { cwd, io, args, options } = call;
  const slug = requireSlug(args[0]);
  if (options.reply !== undefined) return reply(call, slug);
  const found = evaluate(cwd, slug, io);
  if (!found.record) throw new Stop(`${slug}: ${found.problems.join("; ")}`);
  const { dir, record, issue } = found;
  const { repo } = record.target;
  const refusals = postingRefusals(
    io,
    `Filing is the person's own act. Ask them to run this in a terminal: pnpm exec aurora-skills gap file ${slug}  (or to copy the text from the page into the form at https://github.com/${repo}/issues/new?template=${issue.form}). Then record it: aurora-skills gap filed ${slug} <issue url>`,
  );
  if (record.status !== "presented")
    refusals.push(
      `The record is ${record.status}, not presented${record.status === "filed" ? `: ${record.issue?.url ?? ""}` : "; run gap present first"}.`,
    );
  else if (found.hash !== record.presented?.hash)
    refusals.push(
      "The draft changed after it was shown: run gap present again.",
    );
  if (found.problems.length || !found.scrub.ok)
    refusals.push(
      "The check fails; clear these, then run gap present again:",
      ...found.problems.map((p) => `  ${p}`),
      ...failures(found.scrub.results).map((f) => `  ${f}`),
    );
  if (refusals.length) throw new Stop(refusals.join("\n"));

  console.log(
    `Repository: ${repo} (public)\nTitle: ${issue.title}\nLabels: ${issue.labels.join(", ")}\nText: ${issue.body.length} characters`,
  );
  const typed = await io.ask(
    `Type the slug to file this as a public issue in ${repo}: `,
  );
  if (typed.trim() !== slug) throw new Stop("Not filed.");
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
      ...issue.labels.flatMap((l) => ["--label", l]),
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

async function reply(/** @type {Call} */ call, /** @type {string} */ slug) {
  const { cwd, io, options } = call;
  const { record } = soundRecord(cwd, slug);
  const { repo } = record.target;
  const at = issueAt(String(record.issue?.url ?? ""), repo);
  const path = resolve(cwd, options.reply);
  if (!existsSync(path) || !statSync(path).isFile())
    throw new Stop(`${options.reply} is not a file`);
  const body = readFileSync(path, "utf8");
  const refusals = postingRefusals(
    io,
    `Answering is the person's own act. Ask them to run this in a terminal: pnpm exec aurora-skills gap file ${slug} --reply ${options.reply}  (or to paste the text at ${at?.url ?? `https://github.com/${repo}/issues`}).`,
  );
  if (record.status !== "filed" || !at)
    refusals.push(
      `The record is ${record.status}: there is no issue to answer.`,
    );
  if (!body.trim()) refusals.push(`${options.reply} is empty.`);
  const results = scrub(body, null, appFacts(cwd, io, repo));
  if (results.some((r) => !r.ok))
    refusals.push(
      "The privacy check fails; clear these first:",
      ...failures(results).map((f) => `  ${f}`),
    );
  if (refusals.length || !at) throw new Stop(refusals.join("\n"));

  console.log(`Issue: ${at.url} (public)\nText: ${body.length} characters`);
  const typed = await io.ask(
    `Type the issue number to post this as a public comment in ${repo}: `,
  );
  if (typed.trim() !== String(at.number)) throw new Stop("Not posted.");
  const made = withBodyFile(body, (temp) =>
    io.run("gh", ["issue", "comment", at.url, "--body-file", temp]),
  );
  if (made.status !== 0)
    throw new Stop(`gh could not post it. ${(made.stderr ?? "").trim()}`);
  console.log(made.stdout.trim() || `Posted on ${at.url}`);
  return 0;
}

/** Marks a record filed and says what the app does with it next. */
function recordIssue(
  /** @type {string} */ dir,
  /** @type {any} */ record,
  /** @type {{ number: number, url: string }} */ at,
  /** @type {Io} */ io,
) {
  record.status = "filed";
  record.issue = { ...at, filedAt: io.now().toISOString() };
  writeRecord(dir, record);
  console.log(
    `aurora-workaround comments that name "gap ${record.slug}" should now name ${at.url}.`,
  );
}

function filed(/** @type {Call} */ { cwd, io, args }) {
  const slug = requireSlug(args[0]);
  const { dir, record } = soundRecord(cwd, slug);
  const { repo } = record.target;
  const at = issueAt(args[1] ?? "", repo);
  if (!at)
    throw new Stop(
      `name an issue of ${repo}: https://github.com/${repo}/issues/<number>`,
    );
  if (record.status !== "presented")
    throw new Stop(`${slug} is ${record.status}, not presented`);
  recordIssue(dir, record, at, io);
  return 0;
}

function keep(/** @type {Call} */ { cwd, args }) {
  const slug = requireSlug(args[0]);
  const { dir, record } = soundRecord(cwd, slug);
  if (["filed", "released"].includes(record.status))
    throw new Stop(`${slug} is public already: ${record.issue?.url ?? ""}`);
  record.status = "kept-private";
  writeRecord(dir, record);
  console.log(`${slug} stays in the app. Nothing was posted.`);
  return 0;
}

function status(/** @type {Call} */ { cwd, io, options }) {
  const root = join(cwd, ".aurora", "gaps");
  const slugs = (existsSync(root) ? readdirSync(root) : [])
    .filter((n) => existsSync(join(root, n, "gap.json")))
    .sort();
  const rows = slugs.map((slug) => {
    const { record } = readRecord(cwd, slug);
    if (!record) return { slug, kind: "", status: "unreadable", url: "" };
    const at = issueAt(String(record.issue?.url ?? ""), record.target.repo);
    const row = {
      slug,
      kind: record.kind,
      status: record.status,
      url: at?.url ?? "",
    };
    if (record.status !== "filed" || !at) return row;
    const seen = io.run("gh", [
      "issue",
      "view",
      at.url,
      "--json",
      "state,closedAt,labels",
    ]);
    if (seen.status !== 0) return row;
    try {
      const { state, closedAt, labels } = JSON.parse(seen.stdout);
      return {
        ...row,
        issue: {
          state: String(state).toLowerCase(),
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
  for (const r of rows) {
    const issue = "issue" in r ? r.issue : undefined;
    console.log(
      [r.slug, r.kind, r.status, r.url, issue?.state]
        .filter(Boolean)
        .join("  "),
    );
    if (issue?.state === "closed")
      console.log(
        "  closed: read the releases since with aurora-skills notes <from> <to>",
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
    options: { kind: TEXT, lang: TEXT, repo: TEXT },
  },
  terms: { run: terms, args: 0, options: { seed: FLAG, write: FLAG } },
  check: { run: check, args: 1 },
  read: { run: readAsStranger, args: 2 },
  present: { run: present, args: 1, options: { hosted: FLAG, out: TEXT } },
  file: { run: file, args: 1, options: { reply: TEXT } },
  filed: { run: filed, args: 2 },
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
  main(process.argv.slice(2)).then((code) => process.exit(code));
