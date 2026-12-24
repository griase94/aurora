/**
 * The Handbuch's `file:line` citations into the kit, pinned to what they say.
 *
 * A page says `button.svelte:143-148` and means the `cta` size. A line count
 * cannot tell whether that is still true: when app#428 added seven lines above it,
 * the citation stayed in bounds and silently started pointing at `link`. So
 * every range cited is pinned to a hash of its lines in
 * apps/docs/tests/kit/citations/, one file per citing page (so two changes
 * conflict only when they pin the same page), and
 * tests/unit/kit-citations.test.ts compares.
 *
 *   CHANGED      the pinned lines are gone: fails. A person re-reads the page.
 *   MOVED        the same block sits elsewhere. The site already renders the
 *                current place (kit-gen writes generated/kit-citations.json,
 *                the blocks and the MDX remark plugin read it). It FAILS the
 *                change that moved it: a moved citation into a file that
 *                differs from the base (`citationsBase`: a pull request's
 *                base in CI, origin/main in a checkout) is that change's to
 *                fix, with `--fix`.
 *                A citation moved by an earlier merge only warns here: it is
 *                not this change's doing, and the Nightly sweeps those with
 *                `--fix` and reports them (app#734). KIT_CITATIONS_STRICT=1 fails
 *                every moved citation, for a local sweep.
 *   unpinned, unresolved, out of bounds, a trivial line (`/**`, `}`), an
 *   orphaned pin: fail.
 *
 * A page cites the kit only: Aurora's packages, the docs app and the root
 * files that move with them (`isKitSource`). The Handbook leaves this repository with the kit, and a
 * citation into an application's code would point at nothing there (and at
 * private code here), so it fails as OUTSIDE: cite the kit's own source, or
 * state the rule in words.
 *
 *   pnpm kit:citations                     check (what the test runs)
 *   pnpm kit:citations --fix               write moved citations into the pages
 *   pnpm kit:citations --pin <page:line>…  pin the citations the check named,
 *                                          after re-reading them
 *   pnpm kit:citations --pin --all         bootstrap: pin everything as it reads
 *   pnpm kit:citations --repath            move the pins with files that moved
 *                                          (scripts/codemods/aurora-workspace.mjs)
 *
 * WHAT COUNTS AS A CITATION. In a page's `.mdx` or `.stories.svelte`, a path
 * with a source extension followed by `:line`, a range `:a-b` (or `a–b`), or a
 * list `:a, b-c`: `src/app.css:182-188`, `$lib/dates/jahr.ts:12`, or a bare
 * `button.svelte:9, 148`. A bare name resolves against the page's own folder
 * first, then against the one tracked file of that name. A name that matches
 * several files and none beside the page is reported, never guessed. A range
 * written as its own code span right after a citation's span
 * (`` `Dialog.svelte:230-259`, `533-542` ``, the form the when/then tables use)
 * cites the same file and is checked like the first (app#817).
 */
import { KIT_ROOT_FILES } from "./kit-tree";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CITE, isCitingPage } from "./kit-citation-syntax.js";
import { moved as movedPath } from "../../../scripts/codemods/aurora-workspace.mjs";

export const REPO = resolve(
  dirname(new URL(import.meta.url).pathname),
  "../../..",
);
export const CITATIONS_DIR = "apps/docs/tests/kit/citations";

/** The pin file of a citing page: its repo path with `/` written as `--`. */
export function pinFileName(page: string): string {
  return `${page.replaceAll("/", "--")}.json`;
}

export type Citation = {
  /** The page file the citation is written in. */
  page: string;
  /** 1-based line of the page where it is written. */
  pageLine: number;
  /** As written: `button.svelte:9, 148`; for a continuation only `533-542`. */
  raw: string;
  /** 0-based column of `raw` in its page line, so a fix edits that spot only. */
  column: number;
  /**
   * Set when the citation is a bare range span after a citation's span
   * (`` `Dialog.svelte:230-259`, `533-542` ``): the path the first span wrote,
   * which this range cites too.
   */
  continues?: string;
  /** The repo path it resolved to, or null. */
  file: string | null;
  /** Why it did not resolve. */
  problem?: string;
  /** Each range, 1-based and inclusive. */
  ranges: { start: number; end: number }[];
};

/**
 * What a walk skips: build output, caches, dependencies, kit:gen's output and
 * the dot folders git and agents keep. Not an exact mirror of git: tracked
 * files under `.claude/` are skipped too (no page cites them), and so is any
 * folder named like a build output at any depth. `.storybook` stays: a page
 * may cite it.
 */
const UNTRACKED_DIRS = new Set([
  ".git",
  ".claude",
  ".svelte-kit",
  "node_modules",
  "dist",
  "build",
  "coverage",
  "playwright-report",
  "test-results",
  "storybook-static",
]);
const UNTRACKED_PATHS = new Set(["apps/docs/src/lib/kit/generated"]);

/**
 * The repository's files, relative and sorted: `git ls-files`, or a walk of
 * the folder where git is not installed or the folder is in no work tree (a
 * tree copied out of this repository), or where git tracks none of it. Any
 * other git failure (a refused `safe.directory`, a broken index) throws.
 */
export function repoFiles(root: string): string[] {
  let out: string[] = [];
  try {
    out = execFileSync("git", ["ls-files"], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    })
      .split("\n")
      .filter(Boolean);
  } catch (err) {
    const e = err as { code?: string; stderr?: string };
    const noGit = e.code === "ENOENT";
    const noWorkTree = /not a git repository/i.test(String(e.stderr ?? ""));
    if (!noGit && !noWorkTree) throw err;
  }
  if (out.length) return out;
  console.warn(
    `kit-citations: no git file list for ${root}; walking the folder instead`,
  );
  const files: string[] = [];
  const walk = (rel: string) => {
    for (const d of readdirSync(join(root, rel), { withFileTypes: true })) {
      const path = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) {
        if (!UNTRACKED_DIRS.has(d.name) && !UNTRACKED_PATHS.has(path))
          walk(path);
      } else if (d.isFile() && d.name !== ".DS_Store") files.push(path);
    }
  };
  walk("");
  return files.sort();
}

let tracked: string[] | null = null;
function trackedFiles(): string[] {
  tracked ??= repoFiles(REPO);
  return tracked;
}

/** The pages: every `.mdx` and `.stories.svelte` under src/ and the packages' src/. */
export function pages(): string[] {
  return trackedFiles().filter(isCitingPage);
}

function resolveFile(
  written: string,
  page: string,
): { file: string | null; problem?: string } {
  const path = written.startsWith("$lib/")
    ? `src/lib/${written.slice(5)}`
    : written;
  if (
    path.includes("/") &&
    existsSync(join(REPO, path)) &&
    trackedFiles().includes(path)
  ) {
    return { file: path };
  }
  const beside = join(dirname(page), path).split("\\").join("/");
  if (trackedFiles().includes(beside)) return { file: beside };
  const suffix = `/${path}`;
  const hits = trackedFiles().filter((f) => f === path || f.endsWith(suffix));
  if (hits.length === 1) return { file: hits[0] ?? null };
  if (hits.length === 0)
    return { file: null, problem: "no tracked file has this name" };
  const near = hits.filter((f) => f.startsWith(`${dirname(dirname(page))}/`));
  if (near.length === 1) return { file: near[0] ?? null };
  return {
    file: null,
    problem: `ambiguous — ${hits.length} tracked files match (${hits.slice(0, 3).join(", ")}…); write the path from the repo root`,
  };
}

// ── component names ───────────────────────────────────────────────────

/**
 * A PascalCase name: `EntityList`, and single-hump names
 * too (`Button`, `Badge`, `Callout`), which are most of the kit. All-caps
 * words (`ARIA`, `SEPA`) are not names. Platform and library names a page
 * may mention live in EXTERNAL in tests/unit/kit-component-names.test.ts.
 */
const COMPONENT_NAME = /^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)*$/;

export type NameFinding = { page: string; line: number; name: string };

const declared = new Map<boolean, Set<string>>();
/**
 * Every name a file under src/lib stands for: its own file name, a PascalCase
 * folder, and every exported or declared symbol (component, type, const).
 * `kitOnly` leaves out an application's own `src/lib`: what a kit file may
 * name when the kit stands alone.
 */
export function knownNames(kitOnly = false): Set<string> {
  const cached = declared.get(kitOnly);
  if (cached) return cached;
  const names = new Set<string>();
  const pascal = (s: string) =>
    s
      .split(/[-_]/)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join("");
  for (const f of trackedFiles()) {
    // The app's src/lib, Aurora's (packages/<name>/src/lib, app#659) and its
    // docs app's (apps/docs/src/lib, app#663).
    const lib = (
      kitOnly
        ? /^(packages\/[^/]+\/src\/lib|apps\/docs\/src\/lib)\//
        : /^(src\/lib|packages\/[^/]+\/src\/lib|apps\/docs\/src\/lib)\//
    ).exec(f)?.[1];
    if (!lib) continue;
    const base = f.split("/").pop() ?? "";
    names.add(base.replace(/\.(svelte|ts|js)$/, "").replace(/\.stories$/, ""));
    for (const seg of f
      .slice(lib.length + 1)
      .split("/")
      .slice(0, -1))
      names.add(pascal(seg));
    if (!/\.(svelte|ts)$/.test(f)) continue;
    const text = readFileSync(join(REPO, f), "utf8");
    for (const m of text.matchAll(
      /\b(?:export\s+)?(?:default\s+)?(?:const|let|function|class|interface|type|enum)\s+([A-Z][A-Za-z0-9]*)/g,
    ))
      names.add(m[1]!);
    for (const m of text.matchAll(/\bas\s+([A-Z][A-Za-z0-9]*)/g))
      names.add(m[1]!);
  }
  declared.set(kitOnly, names);
  return names;
}

/**
 * Component names a page or a kit JSDoc names that resolve to nothing under
 * src/lib. Read: backticked names (`EntityList`, `<FieldGroup>`) and the target
 * of an "Instead" arrow (`→ SegmentedControl`). A name in running prose
 * without backticks is not read: "Storybook" and "Light" are words.
 * `kitOnly` reads the kit's files only and resolves against the kit's names
 * only: what the Aurora repository would see.
 */
export function unresolvedNames(kitOnly = false): NameFinding[] {
  const known = knownNames(kitOnly);
  const files = trackedFiles().filter(
    (f) =>
      (((!kitOnly && f.startsWith("src/")) ||
        /^(packages|apps)\/[^/]+\/src\//.test(f)) &&
        f.endsWith(".mdx")) ||
      // DESIGN.md is read as normative by agents and design tools: a
      // component it names must exist like one a Handbuch page names.
      (!kitOnly && f === "DESIGN.md") ||
      (/^(apps\/docs\/src\/lib\/kit|packages\/svelte\/src\/lib\/components\/ui)\//.test(
        f,
      ) &&
        /\.(svelte|ts)$/.test(f)),
  );
  const out: NameFinding[] = [];
  for (const file of files) {
    const lines = readFileSync(join(REPO, file), "utf8").split("\n");
    const isMdx = file.endsWith(".mdx") || file.endsWith(".md");
    lines.forEach((line, i) => {
      // In code files only the doc comments speak about components.
      if (!isMdx && !/^\s*(\*|\/\/|\/\*\*)/.test(line)) return;
      const found = new Set<string>();
      // A backticked name, unless the span shows it is something else: a
      // title path (`Composites/X`, read by its last segment below), a
      // placeholder (`<Name>.svelte`, `Product/<Name>`), or quoted copy or
      // a message (`Status · Betrag`, `Saldo ${year}`, `Cannot read …`).
      for (const m of line.matchAll(/`(<?)([A-Z][A-Za-z0-9]*)([^`]*)`/g)) {
        const [, tag, name, rest] = m as unknown as [
          string,
          string,
          string,
          string,
        ];
        if (rest.startsWith("/")) {
          const last = /\/([A-Z][A-Za-z0-9]*)[^/]*$/.exec(rest)?.[1];
          if (last) found.add(last);
          continue;
        }
        if (tag && name === "Name" && rest.startsWith(">")) continue;
        if (!tag && /^\s+[^\s{=>]/.test(rest)) continue;
        found.add(name);
      }
      // An arrow target, by its last path segment (`→ Composites/StatusPill`).
      for (const m of line.matchAll(
        /→\s*`?((?:[A-Z][\w-]*\/)*[A-Z][A-Za-z0-9]*)/g,
      ))
        found.add(m[1]!.split("/").pop()!);
      for (const name of found) {
        if (!COMPONENT_NAME.test(name)) continue;
        if (known.has(name)) continue;
        out.push({ page: file, line: i + 1, name });
      }
    });
  }
  return out;
}

/**
 * A bare range span right after a code span: `` , `533-542` ``. Group 1 is the
 * line part. Matched at the closing backtick of the span before it.
 */
const CONTINUATION = /^`,\s*`(\d+(?:[-–]\d+)?(?:,\s*\d+(?:[-–]\d+)?)*)(?=`)/;

function rangesOf(part: string): { start: number; end: number }[] {
  return part.split(/,\s*/).map((p) => {
    const [a, b] = p.split(/[-–]/).map(Number);
    return { start: a ?? 0, end: b ?? a ?? 0 };
  });
}

/**
 * Every citation in one page's text. `resolve` maps a written path to a repo
 * file; tests pass their own, the check passes the tracked-file resolver.
 */
export function parseCitations(
  page: string,
  text: string,
  resolve: (
    written: string,
    page: string,
  ) => { file: string | null; problem?: string } = resolveFile,
): Citation[] {
  const out: Citation[] = [];
  text.split("\n").forEach((line, index) => {
    for (const m of line.matchAll(CITE)) {
      const written = m[1] ?? "";
      // A placeholder path (`ui/<name>/index.ts`) documents, it does not claim.
      if (written.includes("<")) continue;
      const resolved = resolve(written, page);
      out.push({
        page,
        pageLine: index + 1,
        raw: m[0],
        column: m.index,
        ranges: rangesOf(m[2] ?? ""),
        ...resolved,
      });
      // The spans after it that carry only lines cite the same file, but
      // only when its own span is the whole citation (`see X:12` is not), as
      // the site's remark plugin reads them.
      if (line[m.index - 1] !== "`") continue;
      let at = m.index + m[0].length;
      for (;;) {
        const next = CONTINUATION.exec(line.slice(at));
        if (!next) break;
        const part = next[1] ?? "";
        const column = at + next[0].length - part.length;
        out.push({
          page,
          pageLine: index + 1,
          raw: part,
          column,
          ranges: rangesOf(part),
          continues: written,
          ...resolved,
        });
        at = column + part.length;
      }
    }
  });
  return out;
}

export function citationsIn(page: string): Citation[] {
  return parseCitations(page, readFileSync(join(REPO, page), "utf8"));
}

function fileLines(file: string): string[] {
  return readFileSync(join(REPO, file), "utf8").split("\n");
}

/** Whitespace at either end of a line is formatting, not content. */
export function blockHash(lines: string[], start: number, end: number): string {
  return createHash("sha256")
    .update(
      lines
        .slice(start - 1, end)
        .map((l) => l.trim())
        .join("\n"),
    )
    .digest("hex")
    .slice(0, 16);
}

/** A citation as a reader would write it whole: a continuation gets its path back. */
export function written(c: Citation): string {
  return c.continues === undefined ? c.raw : `${c.continues}:${c.raw}`;
}

/** One lock key per cited range: page, file and range, as text. */
export function key(c: Citation, r: { start: number; end: number }): string {
  return `${c.page} → ${c.file}:${r.start === r.end ? r.start : `${r.start}-${r.end}`}`;
}

export type Finding = {
  citation: Citation;
  range?: { start: number; end: number };
  kind:
    | "unresolved"
    | "outside"
    | "out-of-bounds"
    | "trivial"
    | "unpinned"
    | "moved"
    | "changed";
  /** For `moved`: the start line the same block is found at now. */
  movedTo?: number;
  /** For `moved`: the hash the lock holds for the block. */
  pinned?: string;
  message: string;
};

/** A plain object, not null and not an array. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** One pin file, or a throw that names it: a pin that is skipped is a pin lost. */
function readPinFile(
  dir: string,
  name: string,
): { page: string; pins: [string, string][] } {
  const at = `${CITATIONS_DIR}/${name}`;
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(join(dir, name), "utf8"));
  } catch (err) {
    throw new Error(`${at}: not JSON (${(err as Error).message})`, {
      cause: err,
    });
  }
  const { page, pins } = isRecord(data) ? data : {};
  if (
    typeof page !== "string" ||
    !isRecord(pins) ||
    !Object.values(pins).every((hash) => typeof hash === "string")
  ) {
    throw new Error(
      `${at}: expected { "page": "<path>", "pins": { "<file>:<range>": "<hash>" } }`,
    );
  }
  if (pinFileName(page) !== name) {
    throw new Error(
      `${at}: holds the pins of ${page}, which belong in ${pinFileName(page)}`,
    );
  }
  return { page, pins: Object.entries(pins) as [string, string][] };
}

/** Every pin, keyed `<page> → <file>:<range>`. */
export function readLock(
  dir = join(REPO, CITATIONS_DIR),
): Record<string, string> {
  const lock: Record<string, string> = {};
  if (!existsSync(dir)) return lock;
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith(".json")) continue;
    const { page, pins } = readPinFile(dir, name);
    for (const [cited, hash] of pins) lock[`${page} → ${cited}`] = hash;
  }
  return lock;
}

/**
 * The files a page may cite, every one of them PINNED: the kit itself,
 * Aurora's packages (the components, styles and tokens), the docs app, and
 * the named root files that move with them (KIT_ROOT_FILES: the contrast
 * pairs, the entry table). A page documents these, and a page that keeps
 * citing a component's old lines is wrong about the component.
 */
export function isKitSource(file: string): boolean {
  return (
    file.startsWith("packages/") ||
    file.startsWith("apps/docs/") ||
    KIT_ROOT_FILES.includes(file)
  );
}

/** A line with three characters or fewer (`/**`, `}`, `</div>` is not) says nothing a hash could hold on to. */
function trivial(lines: string[], start: number, end: number): boolean {
  return lines.slice(start - 1, end).every((l) => l.trim().length <= 3);
}

/** Every citation of every page, checked against the lock. */
export function check(lock = readLock()): {
  findings: Finding[];
  live: Map<string, string>;
} {
  const findings: Finding[] = [];
  const live = new Map<string, string>();
  for (const page of pages()) {
    for (const c of citationsIn(page)) {
      const at = `${c.page}:${c.pageLine} \`${written(c)}\``;
      if (!c.file) {
        findings.push({
          citation: c,
          kind: "unresolved",
          message: `${at}: ${c.problem}`,
        });
        continue;
      }
      if (!isKitSource(c.file)) {
        findings.push({
          citation: c,
          kind: "outside",
          message: `${at}: ${c.file} is not the kit's (packages/, apps/docs) — cite the kit's own source, or state the rule in words`,
        });
        continue;
      }
      const lines = fileLines(c.file);
      for (const r of c.ranges) {
        if (r.start < 1 || r.end < r.start || r.end > lines.length) {
          findings.push({
            citation: c,
            range: r,
            kind: "out-of-bounds",
            message: `${at}: ${c.file} has ${lines.length} lines`,
          });
          continue;
        }
        const k = key(c, r);
        const now = blockHash(lines, r.start, r.end);
        live.set(k, now);
        const pinned = lock[k];
        // A NEW pin on a trivial line is refused; an existing pin is compared
        // first, so a block that moved off a now-trivial line reads as moved.
        if (pinned === undefined && trivial(lines, r.start, r.end)) {
          findings.push({
            citation: c,
            range: r,
            kind: "trivial",
            message: `${at}: ${c.file}:${r.start}${r.end > r.start ? `-${r.end}` : ""} is a line of three characters or fewer — cite the block it opens or closes, so the pin holds something`,
          });
          continue;
        }
        if (pinned === undefined) {
          findings.push({
            citation: c,
            range: r,
            kind: "unpinned",
            message: `${at}: not pinned yet — read what ${c.file}:${r.start}-${r.end} says, then \`pnpm kit:citations --pin ${c.page}:${c.pageLine}\``,
          });
          continue;
        }
        if (pinned === now) continue;
        const span = r.end - r.start;
        let movedTo: number | undefined;
        for (let s = 1; s + span <= lines.length; s += 1) {
          if (blockHash(lines, s, s + span) === pinned) {
            // The nearest copy wins when a block repeats.
            if (
              movedTo === undefined ||
              Math.abs(s - r.start) < Math.abs(movedTo - r.start)
            ) {
              movedTo = s;
            }
          }
        }
        findings.push(
          movedTo !== undefined
            ? {
                citation: c,
                range: r,
                kind: "moved",
                movedTo,
                pinned,
                message: `${at}: the cited lines moved to ${movedTo}${span ? `-${movedTo + span}` : ""} — the site already shows the new place; \`pnpm kit:citations --fix\` writes it into the page`,
              }
            : {
                citation: c,
                range: r,
                kind: "changed",
                message: `${at}: ${c.file}:${r.start}${span ? `-${r.end}` : ""} no longer says what it said when the page was written — re-read, correct the page, then \`pnpm kit:citations --pin ${c.page}:${c.pageLine}\``,
              },
        );
      }
    }
  }
  return { findings, live };
}

/**
 * Writes the pins, one file per citing page: only the files whose content
 * changes, and a page with no pin left loses its file.
 */
export function writeLock(
  entries: Map<string, string>,
  dir = join(REPO, CITATIONS_DIR),
): void {
  const byPage = new Map<string, [string, string][]>();
  for (const [k, hash] of entries) {
    const [page = "", cited] = k.split(" → ");
    if (cited === undefined) throw new Error(`not a pin key: ${k}`);
    byPage.set(page, [...(byPage.get(page) ?? []), [cited, hash]]);
  }
  // `a/b--c.mdx` and `a--b/c.mdx` would share a file: refuse before writing any.
  const kept = new Map<string, string>();
  for (const page of byPage.keys()) {
    const name = pinFileName(page);
    const other = kept.get(name);
    if (other !== undefined)
      throw new Error(`${page} and ${other} would share the pin file ${name}`);
    kept.set(name, page);
  }
  mkdirSync(dir, { recursive: true });
  for (const [page, pins] of byPage) {
    pins.sort(([a], [b]) => a.localeCompare(b));
    const path = join(dir, pinFileName(page));
    const text = `${JSON.stringify({ page, pins: Object.fromEntries(pins) }, null, 2)}\n`;
    if (!existsSync(path) || readFileSync(path, "utf8") !== text) {
      writeFileSync(path, text);
    }
  }
  for (const name of readdirSync(dir)) {
    if (name.endsWith(".json") && !kept.has(name)) rmSync(join(dir, name));
  }
}

/**
 * Moves the lock's keys with the files (app#659): a key whose page or cited
 * file moved (scripts/codemods/aurora-workspace.mjs) is written under the new
 * paths with its hash unchanged, so the check that follows proves the cited
 * lines still say what they said. Returns one line per moved key.
 */
export function repath(): string[] {
  const lock = readLock();
  const next = new Map<string, string>();
  const done: string[] = [];
  for (const [key, hash] of Object.entries(lock)) {
    const m = /^(.+?) → (.+):([^:]+)$/.exec(key);
    if (!m) {
      next.set(key, hash);
      continue;
    }
    const [, page, file, lines] = m as unknown as [
      string,
      string,
      string,
      string,
    ];
    const moved = `${movedPath(page) ?? page} → ${movedPath(file) ?? file}:${lines}`;
    if (moved !== key) done.push(`${key}\n  → ${moved}`);
    next.set(moved, hash);
  }
  writeLock(next);
  return done;
}

/** The line part a citation's ranges write: `12`, `3-9, 14`. */
function linePart(ranges: { start: number; end: number }[]): string {
  return ranges
    .map((r) => (r.start === r.end ? `${r.start}` : `${r.start}-${r.end}`))
    .join(", ");
}

/** A citation's ranges shifted to where its MOVED findings found them. */
function shifted(
  c: Citation,
  moved: Finding[],
): { start: number; end: number }[] {
  return c.ranges.map((r) => {
    const f = moved.find((x) => x.citation === c && x.range === r);
    const d = f?.movedTo === undefined ? 0 : f.movedTo - r.start;
    return { start: r.start + d, end: r.end + d };
  });
}

/** The same citation, as written, at its current lines. */
function rewritten(c: Citation, moved: Finding[]): string {
  const part = linePart(shifted(c, moved));
  return c.continues === undefined
    ? c.raw.replace(/:[\d,\s–-]+$/, `:${part}`)
    : part;
}

export type FixPlan = {
  /** Each page that changes → its new text. */
  pages: Map<string, string>;
  /** The lock after the fix: every moved range hashed from its source at its new place; every other entry as it was. */
  lock: Record<string, string>;
  /** One line per rewritten citation, as `--fix` prints it. */
  done: string[];
};

/**
 * What `--fix` writes, computed in one pass from the ORIGINAL texts (app#811).
 *
 * Applied one after another, rewrites chain: a page citing `src/app.css:30`,
 * `:36` and `:42`, all moved by six, turned 30 into 36 and then rewrote that
 * fresh 36 as 42, and every renamed lock key took over the hash of the key
 * before it. So every edit is placed by its column in the original line and
 * applied right to left, and every moved range's new lock entry is hashed
 * from the cited file at its new place, never copied from an old key. A
 * range that did not move keeps its lock entry untouched.
 */
export function planFix(
  findings: Finding[],
  lock: Record<string, string>,
  pageText: (page: string) => string,
  sourceLines: (file: string) => string[],
): FixPlan {
  const moved = findings.filter((f) => f.kind === "moved");
  const citations = [...new Set(moved.map((f) => f.citation))];
  const next = { ...lock };
  const done: string[] = [];
  const edits = new Map<string, Citation[]>();
  for (const c of citations) {
    const after = rewritten(c, moved);
    if (after === c.raw || !c.file) continue;
    edits.set(c.page, [...(edits.get(c.page) ?? []), c]);
    done.push(
      `${c.page}:${c.pageLine} ${written(c)} → ${written({ ...c, raw: after })}`,
    );
    // Only a range that MOVED is re-pinned, at its new place. Another range
    // of the same citation keeps its key and its pin: re-hashing it would
    // pin a CHANGED block's unreviewed content, or pin a range nobody pinned.
    const lines = sourceLines(c.file);
    for (const f of moved) {
      if (f.citation !== c || !f.range || f.movedTo === undefined) continue;
      const end = f.movedTo + (f.range.end - f.range.start);
      next[key(c, { start: f.movedTo, end })] = blockHash(
        lines,
        f.movedTo,
        end,
      );
    }
  }
  const pages = new Map<string, string>();
  for (const [page, list] of edits) {
    const lines = pageText(page).split("\n");
    // Right to left within a line: an edit never shifts a column still to come.
    const ordered = [...list].sort(
      (a, b) => b.pageLine - a.pageLine || b.column - a.column,
    );
    for (const c of ordered) {
      const i = c.pageLine - 1;
      const line = lines[i] ?? "";
      if (line.slice(c.column, c.column + c.raw.length) !== c.raw) {
        throw new Error(
          `kit:citations --fix: ${page}:${c.pageLine} no longer reads \`${c.raw}\` at column ${c.column + 1}; nothing was written`,
        );
      }
      lines[i] =
        line.slice(0, c.column) +
        rewritten(c, moved) +
        line.slice(c.column + c.raw.length);
    }
    pages.set(page, lines.join("\n"));
  }
  return { pages, lock: next, done };
}

/** Rewrite every MOVED citation in its page, then re-pin. Returns what it did. */
export function fixMoved(): string[] {
  const { findings } = check();
  const plan = planFix(
    findings,
    readLock(),
    (page) => readFileSync(join(REPO, page), "utf8"),
    fileLines,
  );
  for (const [page, text] of plan.pages) {
    writeFileSync(join(REPO, page), text);
  }
  const { live } = check(plan.lock);
  writeLock(new Map(Object.entries(plan.lock).filter(([k]) => live.has(k))));
  return plan.done;
}

/**
 * The commit a change is compared with, so the check says the same on a laptop
 * as in CI: KIT_CITATIONS_BASE when it is set (empty: no base), the first
 * parent of the merge commit CI checks out for a pull request, else
 * origin/main where the checkout has it. Empty without one: only warn.
 */
export function citationsBase(
  cwd = REPO,
  env: Record<string, string | undefined> = process.env,
): string {
  const set = env["KIT_CITATIONS_BASE"];
  if (set !== undefined) return set;
  if (env["GITHUB_EVENT_NAME"] === "pull_request") return "HEAD^1";
  try {
    execFileSync("git", ["merge-base", "origin/main", "HEAD"], {
      cwd,
      stdio: "ignore",
    });
    return "origin/main";
  } catch {
    return "";
  }
}

/**
 * The files a change touched, edits that are not committed included: the diff
 * from its merge base with `base` to the checkout. Null without a base. A base
 * git cannot resolve throws: a check that silently attributed nothing would let
 * every moved citation through.
 */
export function touchedFiles(
  base = citationsBase(),
  cwd = REPO,
): Set<string> | null {
  if (!base) return null;
  let out: string;
  try {
    out = execFileSync("git", ["diff", "--name-only", "--merge-base", base], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    throw new Error(
      `the citations' base ${base}: git cannot diff the checkout with it (${String(err).split("\n")[0]}); fetch it, or set KIT_CITATIONS_BASE= to only warn`,
      { cause: err },
    );
  }
  return new Set(out.split("\n").filter(Boolean));
}

/**
 * Whether a moved block still stood where the page cites it at the base: only
 * then did this change move it. A file the base does not have counts as moved
 * by this change.
 */
export function stoodAtBase(
  f: Finding,
  base = citationsBase(),
  cwd = REPO,
): boolean {
  if (!f.range || !f.pinned || !f.citation.file || !base) return true;
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  try {
    const from = git("merge-base", base, "HEAD").trim();
    const lines = git("show", `${from}:${f.citation.file}`).split("\n");
    return blockHash(lines, f.range.start, f.range.end) === f.pinned;
  } catch {
    return true;
  }
}

/**
 * What fails. A MOVED block fails only the change that moved it: its cited
 * file is in `touched`, the files this change touched, and the block stood in
 * its cited place before (`stoodAtBase`). Moved by anybody else,
 * it is no failure: the content is intact, the site renders the current place
 * (`currentCitations`), and the Nightly sweeps the numbers with `--fix`.
 * `strict` (KIT_CITATIONS_STRICT=1) fails every moved block, for a local sweep.
 */
export function failures(
  findings: Finding[],
  {
    strict = process.env["KIT_CITATIONS_STRICT"] === "1",
    touched = touchedFiles(),
    stood = (f) => stoodAtBase(f),
  }: {
    strict?: boolean;
    touched?: Set<string> | null;
    stood?: (f: Finding) => boolean;
  } = {},
): Finding[] {
  return findings.filter(
    (f) =>
      f.kind !== "moved" ||
      strict ||
      (f.citation.file !== null &&
        touched?.has(f.citation.file) === true &&
        stood(f)),
  );
}

/**
 * The raw text of every MOVED citation → the same citation at its current
 * lines. kit-gen writes it to apps/docs/src/lib/kit/generated/kit-citations.json, and
 * the site renders through it, so a reader sees the right line even before
 * anybody ran `--fix`. A raw text that two pages resolve differently is left
 * out rather than guessed.
 */
export function currentCitations(): Record<string, string> {
  const { findings } = check();
  const moved = findings.filter((x) => x.kind === "moved");
  const out = new Map<string, string | null>();
  for (const c of new Set(moved.map((f) => f.citation))) {
    // A continuation is keyed with its path, as if written whole: the MDX
    // plugin reads the path from the span before it (app#817).
    const was = written(c);
    const now = written({ ...c, raw: rewritten(c, moved) });
    const seen = out.get(was);
    out.set(was, seen === undefined || seen === now ? now : null);
  }
  return Object.fromEntries(
    [...out].filter((e): e is [string, string] => e[1] !== null),
  );
}

/**
 * Pin the citations a person names (`page:line`, as the check prints them),
 * and drop orphans. `--all` pins everything as it reads now: for bootstrapping
 * the lock, never as the answer to a finding.
 */
export function pin(targets: string[] | "all"): string[] {
  const lock = readLock();
  const { live } = check(lock);
  const pinned: string[] = [];
  const wanted =
    targets === "all"
      ? null
      : new Set(
          targets.flatMap((t) => {
            const m = t.match(/^(.+):(\d+)$/);
            return m ? [`${m[1]}:${m[2]}`] : [];
          }),
        );
  // Lock keys carry the page, not the page line: map each named page line to
  // the keys its citations produce.
  const keysAt = new Map<string, string[]>();
  for (const page of pages()) {
    for (const c of citationsIn(page)) {
      if (!c.file || !isKitSource(c.file)) continue;
      const at = `${c.page}:${c.pageLine}`;
      keysAt.set(at, [
        ...(keysAt.get(at) ?? []),
        ...c.ranges.map((r) => key(c, r)),
      ]);
    }
  }
  for (const [at, keys] of keysAt) {
    if (wanted && !wanted.has(at)) continue;
    for (const k of keys) {
      const now = live.get(k);
      if (now !== undefined && lock[k] !== now) {
        lock[k] = now;
        pinned.push(`${at} → ${k.split(" → ")[1]}`);
      }
    }
  }
  if (wanted) {
    for (const t of wanted) {
      if (!keysAt.has(t))
        pinned.push(`(nothing to pin at ${t} — not a kit citation)`);
    }
  }
  writeLock(new Map(Object.entries(lock).filter(([k]) => live.has(k))));
  return pinned;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) ===
    resolve(REPO, "apps/docs/scripts/kit-citations.ts")
) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === "--pin") {
    if (rest.length === 0) {
      console.error(
        "kit:citations --pin needs the citations to pin, as the check prints them (`page:line …`), or --all to bootstrap the lock",
      );
      process.exitCode = 64;
    } else {
      const done = pin(rest[0] === "--all" ? "all" : rest);
      console.log(
        done.length ? done.join("\n") : "kit:citations: nothing to pin",
      );
    }
  } else if (mode === "--repath") {
    const done = repath();
    console.log(
      done.length
        ? `${done.join("\n")}\nkit:citations: ${done.length} pins moved with their files`
        : "kit:citations: nothing had moved",
    );
  } else if (mode === "--fix") {
    const done = fixMoved();
    console.log(
      done.length ? done.join("\n") : "kit:citations: nothing had moved",
    );
  } else {
    const { findings, live } = check();
    const lock = readLock();
    const orphans = Object.keys(lock).filter((k) => !live.has(k));
    const failing = failures(findings);
    for (const f of findings) {
      const label = !failing.includes(f)
        ? `${f.kind} (warning)`
        : f.kind === "moved"
          ? "moved (this change)"
          : f.kind;
      console.log(`${label.padEnd(20)} ${f.message}`);
    }
    for (const k of orphans)
      console.log(
        `${"orphan".padEnd(20)} ${k} — no page cites it any more; \`--pin <any page:line>\` drops it`,
      );
    console.log(
      `kit:citations: ${live.size} pinned ranges, ${failing.length + orphans.length} failing, ${findings.length - failing.length} warnings`,
    );
    process.exitCode = failing.length + orphans.length > 0 ? 1 : 0;
  }
}
