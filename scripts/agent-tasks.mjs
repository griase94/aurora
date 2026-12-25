#!/usr/bin/env node
/**
 * Agent tasks: real jobs on this repository and on an app that uses Aurora,
 * each with a check a script runs. They answer one question: does an agent,
 * a small model above all, get the job right from what the repository and the
 * package tell it? Run them before and after a change to a skill, a doc, a
 * command or a message, and compare.
 *
 *   node scripts/agent-tasks.mjs list
 *   node scripts/agent-tasks.mjs prepare <task> <dir> [--pack <dir>] [--ref <ref>] [--reuse]
 *       a fresh copy to work in: one commit of history, nothing that gives
 *       the answer away. App tasks install the tarballs in --pack
 *       (`pnpm aurora:pack --out <dir>` writes them), so --pack says what is
 *       measured there; --ref does so for toolkit tasks. --reuse fills a copy
 *       an earlier `prepare` made again, for this or another task of its side:
 *       it is emptied first, but for the node_modules of a toolkit copy
 *   node scripts/agent-tasks.mjs prompt <task>
 *       the words to give the agent, and nothing else
 *   node scripts/agent-tasks.mjs check <task> <dir> [--json <file>]
 *       judge the copy; exit 0 when every check holds
 *   node scripts/agent-tasks.mjs prove <task> <dir> [--pack <dir>]
 *       prepare, expect red, apply the task's own solution, expect green:
 *       a task that cannot tell the two apart measures nothing. Then the
 *       task's other answers (`also`), each on the state handed over: the right
 *       ones have to pass, the wrong ones to fail
 *   node scripts/agent-tasks.mjs report <results dir>
 *       the pass rate per task from the files `check --json` wrote
 *
 * Who runs the agent is not this script's business: start it in <dir> with
 * the prompt, then call `check`. How to: tests/agent-tasks/README.md.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { REPO } from "./lib/packages.mjs";

const TASKS = join(REPO, "tests/agent-tasks");
/** A repository that does not exist: nothing a run does can reach a real one. */
const NOWHERE = "https://github.com/example/aurora.git";
const HANDED_OVER = "The state before the task";

/**
 * @typedef {{ name: string, ok: boolean, detail?: string }} Result
 * @typedef {{ code: number, out: string }} Ran
 * @typedef {ReturnType<typeof helpers>} Helpers
 * @typedef {{
 *   id: string, side: "toolkit" | "app", title: string, prompt: string,
 *   skills: string[],
 *   repository?: string,
 *   seed?: (h: Helpers) => void,
 *   solve: (h: Helpers) => void,
 *   also?: { name: string, right: boolean, solve: (h: Helpers) => void }[],
 *   check: (h: Helpers) => Result[] | Promise<Result[]>,
 * }} Task
 */

/** What a task's functions work with, bound to one copy. @param {string} dir */
export function helpers(dir) {
  const at = (/** @type {string} */ p) => join(dir, p);
  const read = (/** @type {string} */ p) =>
    existsSync(at(p)) ? readFileSync(at(p), "utf8") : "";
  const write = (/** @type {string} */ p, /** @type {string} */ text) => {
    mkdirSync(dirname(at(p)), { recursive: true });
    writeFileSync(at(p), text);
  };
  /** @param {string} cmd @param {string[]} args @returns {Ran} */
  const run = (cmd, args) => {
    const r = spawnSync(cmd, args, {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, CI: "1", NO_COLOR: "1" },
    });
    return { code: r.status ?? 1, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
  };
  /** The commit `prepare` made: an agent may have committed on top of it, or amended it. */
  const start = () =>
    run("git", ["rev-parse", "refs/remotes/origin/main"]).out.trim();
  return {
    dir,
    repo: REPO,
    read,
    write,
    run,
    exists: (/** @type {string} */ p) => existsSync(at(p)),
    /** A file of the task's own answer. */
    solution: (/** @type {string} */ name) =>
      readFileSync(join(TASKS, "solutions", name), "utf8"),
    remove: (/** @type {string} */ p) =>
      rmSync(at(p), { recursive: true, force: true }),
    /** Replaces text, or what a pattern finds, that must be there exactly once. */
    swap(
      /** @type {string} */ p,
      /** @type {string | RegExp} */ from,
      /** @type {string} */ to,
    ) {
      const text = read(p);
      const hits =
        typeof from === "string"
          ? text.split(from).length - 1
          : [...text.matchAll(new RegExp(from, `${from.flags}g`))].length;
      if (hits !== 1)
        throw new Error(
          `${p}: expected exactly one "${String(from).slice(0, 60)}"`,
        );
      write(
        p,
        text.replace(from, () => to),
      );
    },
    /** A file as the copy was handed over, "" when it is new. */
    before: (/** @type {string} */ p) => {
      const r = run("git", ["show", `${start()}:${p}`]);
      return r.code ? "" : r.out;
    },
    /** Files changed, added or gone since the copy was handed over, committed or not. */
    changed: () =>
      [
        ["diff", "--name-only", "--no-renames", "-z", start()],
        ["ls-files", "--others", "--exclude-standard", "-z"],
      ]
        .flatMap((args) => run("git", args).out.split("\0"))
        .filter(Boolean),
    /** A command as a check: its last lines are the detail when it fails. */
    passes(
      /** @type {string} */ name,
      /** @type {string} */ cmd,
      /** @type {string[]} */ args,
    ) {
      const r = run(cmd, args);
      return { name, ok: r.code === 0, detail: r.code ? tail(r.out) : "" };
    },
    /** @returns {Result} */
    is: (
      /** @type {string} */ name,
      /** @type {unknown} */ ok,
      /** @type {string} */ detail = "",
    ) => ({ name, ok: Boolean(ok), detail: ok ? "" : detail }),
  };
}

const tail = (/** @type {string} */ out) =>
  out.trim().split("\n").slice(-25).join("\n");

/** @returns {Promise<Task[]>} */
export async function loadTasks() {
  const files = readdirSync(TASKS).filter((f) => f.endsWith(".task.mjs"));
  const tasks = [];
  for (const f of files.sort())
    tasks.push((await import(pathToFileURL(join(TASKS, f)).href)).default);
  return tasks;
}

/** Without the `._*` files macOS adds to an archive: a folder of rules would load them. @param {string[]} args */
const tar = (...args) =>
  execFileSync("tar", args, { env: { ...process.env, COPYFILE_DISABLE: "1" } });

/**
 * AGENTS.md without what it says about the agent tasks: a copy has none, and
 * an agent does its job differently once it knows it is measured.
 * @param {string} text
 */
export const withoutTasks = (text) =>
  text
    // a command, with the comment lines below it
    .replace(/^node scripts\/agent-tasks\.mjs.*\n(?: +#.*\n)*/gm, "")
    // a paragraph
    .replace(
      /^(?:[^\n`#-][^\n]*\n)*[^\n]*agent-tasks[^\n]*\n(?:[^\n]+\n)*\n/gm,
      "",
    );

/**
 * A skill's text without the sentences about the agent tasks: the copy lacks
 * the files they name, and its own test of the skills would fail on them. It
 * works on running prose and refuses what would take a list, a table, a
 * heading, a code block or the front matter with it.
 * @param {string} text
 */
export function withoutTaskSentences(text) {
  const about = /agent-tasks|skill-evals/;
  if (!about.test(text)) return text;
  const end = /(?<=(?<!\b(?:e\.g|i\.e))[.!?][)"`*_]*\s+|\n\n\s*)(?=\S)/;
  const structure = /(?:^|\n)[ \t]*(?:[-*+] |\||#+ |\d+\. |```|---)/;
  return text
    .split(end)
    .filter((sentence, i, all) => {
      if (!about.test(sentence)) return true;
      // a line that follows directly would move up to the sentence before
      const next = /[^\n]\n[ \t]*$/.test(sentence) ? all[i + 1] : "";
      if (structure.test(sentence) || structure.test(next?.slice(0, 5) ?? ""))
        throw new Error(
          `name the agent tasks in a sentence of running text, not in: ${sentence.slice(0, 80)}`,
        );
      return false;
    })
    .join("");
}

/** What a copy lacks: the tasks and the evals with their answers, and the tests that read them. */
export const LEFT_OUT = [
  "tests/agent-tasks",
  "scripts/agent-tasks.mjs",
  "scripts/agent-tasks.test.ts",
  "tests/skill-evals",
  "scripts/skill-evals.mjs",
  "scripts/skill-evals.test.ts",
  "scripts/lib/skill-cases.mjs",
  "tests/unit/skill-evals-gap.test.ts",
];

/** The library at a commit, without the tasks. @param {string} dir @param {string} ref */
export function copyToolkit(dir, ref) {
  const archive = join(mkdtempSync(join(tmpdir(), "agent-task-")), "repo.tar");
  execFileSync("git", ["archive", "-o", archive, ref], { cwd: REPO });
  tar("-xf", archive, "-C", dir);
  rmSync(dirname(archive), { recursive: true });
  for (const p of LEFT_OUT)
    rmSync(join(dir, p), { recursive: true, force: true });
  // nor are the skills' own cases: they spell out what a good answer holds
  for (const set of [".claude/skills", "packages/svelte/skills"])
    if (existsSync(join(dir, set)))
      for (const skill of readdirSync(join(dir, set)))
        rmSync(join(dir, set, skill, "evals"), {
          recursive: true,
          force: true,
        });
  const notes = join(dir, "AGENTS.md");
  writeFileSync(notes, withoutTasks(readFileSync(notes, "utf8")));
  const skills = join(dir, ".claude/skills");
  if (!existsSync(skills)) return;
  for (const f of readdirSync(skills, { recursive: true, encoding: "utf8" })) {
    if (!f.endsWith(".md")) continue;
    const text = readFileSync(join(skills, f), "utf8");
    const left = withoutTaskSentences(text);
    if (left !== text) writeFileSync(join(skills, f), left);
  }
}

/** The version the next release would carry: what an app would install. */
export function nextVersion() {
  const tags = execFileSync("git", ["tag", "--list", "v*"], {
    cwd: REPO,
    encoding: "utf8",
  })
    .split("\n")
    .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const [major, minor] = (tags.at(-1) ?? "v0.0.0").slice(1).split(".");
  return `${major}.${Number(minor) + 1}.0`;
}

/** @param {string} pack @param {string} name */
function tarball(pack, name) {
  const file =
    existsSync(pack) &&
    readdirSync(pack).find((f) => f.includes(`aurora-${name}-`));
  if (!file)
    throw new UsageError(
      `no aurora-${name} tarball in ${pack}. Run: pnpm aurora:pack --out ${pack}`,
    );
  return file;
}

/**
 * The packed tarball as a release would name it: a version instead of 0.0.0,
 * its notes under that version, and the repository a task asks for.
 * @param {string} pack @param {string} name @param {string} to @param {string} version
 * @param {string} [repository]
 */
export function stamp(pack, name, to, version, repository) {
  const file = tarball(pack, name);
  const work = mkdtempSync(join(tmpdir(), "agent-task-"));
  tar("-xzf", join(pack, file), "-C", work);
  const root = join(work, "package");
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  pkg.version = version;
  for (const dep of Object.keys(pkg.dependencies ?? {}))
    if (dep.endsWith("/aurora-tokens")) pkg.dependencies[dep] = version;
  if (repository) pkg.repository = { type: "git", url: repository };
  writeFileSync(
    join(root, "package.json"),
    `${JSON.stringify(pkg, null, 2)}\n`,
  );
  const notes = join(
    root,
    "skills/aurora-upgrading/references/known-changes.md",
  );
  if (existsSync(notes))
    writeFileSync(
      notes,
      readFileSync(notes, "utf8").replace(/^## Unreleased$/m, `## ${version}`),
    );
  mkdirSync(to, { recursive: true });
  const out = join(to, `aurora-${name}-${version}.tgz`);
  tar("-czf", out, "-C", work, "package");
  rmSync(work, { recursive: true });
  return { out, scoped: String(pkg.name) };
}

/** @param {string} dir @param {string} pack @param {string} [repository] */
function copyApp(dir, pack, repository) {
  cpSync(join(TASKS, "app"), dir, { recursive: true });
  const version = nextVersion();
  const vendor = join(dir, "vendor");
  const svelte = stamp(resolve(pack), "svelte", vendor, version, repository);
  const tokens = stamp(resolve(pack), "tokens", vendor, version, repository);
  const example = JSON.parse(
    readFileSync(join(REPO, "examples/sveltekit/package.json"), "utf8"),
  );
  /** The version the workspace has installed. @param {string} dep */
  const installed = (dep) => {
    for (const from of [
      "examples/sveltekit",
      ".",
      "apps/docs",
      "packages/svelte",
    ]) {
      const p = join(REPO, from, "node_modules", dep, "package.json");
      if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8")).version;
    }
    throw new Error(`${dep} is not installed. Run: pnpm install`);
  };
  /** @param {Record<string, string>} deps */
  const pin = (deps) =>
    Object.fromEntries(
      Object.keys(deps)
        .filter((d) => !d.startsWith("@aurora/"))
        .map((d) => [d, installed(d)]),
    );
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  pkg.dependencies = {
    "@aurora/svelte": `file:vendor/${basename(svelte.out)}`,
    "@aurora/tokens": `file:vendor/${basename(tokens.out)}`,
    ...pin(example.dependencies),
  };
  pkg.devDependencies = pin({
    ...example.devDependencies,
    "svelte-check": "",
    typescript: "",
  });
  pkg.pnpm = {
    overrides: { [tokens.scoped]: `file:vendor/${basename(tokens.out)}` },
  };
  writeFileSync(join(dir, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
}

/** Whether `prepare` made this folder. @param {string} dir */
export function isCopy(dir) {
  const git = (/** @type {string[]} */ ...args) => {
    const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    return r.status === 0 ? r.stdout : "";
  };
  return (
    // its own .git, not the one of a repository around it
    existsSync(join(dir, ".git")) &&
    // the state it was handed over in: the agent may have amended that commit
    git("log", "-1", "--format=%s", "refs/remotes/origin/main").trim() ===
      HANDED_OVER &&
    git("remote", "get-url", "origin").trim() === NOWHERE
  );
}

/**
 * Empties a copy `prepare` made. A toolkit copy keeps its node_modules, where
 * Aurora is only linked. An app's holds Aurora itself, and an install does not
 * repair a file the last run changed there: it goes too.
 * @param {string} dir @param {Task["side"]} side
 */
function empty(dir, side) {
  if (!isCopy(dir))
    throw new UsageError(
      `${dir} is not a copy that prepare made, so it is not reused. Give a new, empty folder`,
    );
  if ((side === "toolkit") !== existsSync(join(dir, "packages/svelte")))
    throw new UsageError(
      `${dir} is a copy for the other side, not for ${side} tasks`,
    );
  /** @param {string} at whether anything is left in it @returns {boolean} */
  const clear = (at) =>
    readdirSync(at, { withFileTypes: true })
      .map((e) => {
        const p = join(at, e.name);
        if (side === "toolkit" && e.name === "node_modules") return true;
        if (e.isDirectory() && clear(p)) return true;
        rmSync(p, { recursive: true, force: true });
        return false;
      })
      .includes(true);
  clear(dir);
}

/** @param {Task} task @param {string} target @param {{ pack?: string, ref?: string, reuse?: boolean }} options */
function prepare(task, target, { pack, ref = "HEAD", reuse }) {
  const dir = resolve(target);
  // every argument is judged before a copy is emptied
  if (!relative(REPO, dir).startsWith(`..${sep}`))
    throw new UsageError(
      `${dir} is inside this repository, where the answers are. Give a folder outside it`,
    );
  if (task.side === "app") {
    if (!pack)
      throw new UsageError(
        "an app task needs --pack <dir>. Run: pnpm aurora:pack --out <dir>",
      );
    for (const name of ["svelte", "tokens"]) tarball(resolve(pack), name);
  } else if (
    spawnSync("git", ["rev-parse", "-q", "--verify", `${ref}^{commit}`], {
      cwd: REPO,
    }).status
  )
    throw new UsageError(`no commit "${ref}" here`);
  if (existsSync(dir) && readdirSync(dir).length) {
    if (!reuse)
      throw new UsageError(
        `${dir} is not empty. --reuse fills a copy again that prepare made`,
      );
    empty(dir, task.side);
  }
  mkdirSync(dir, { recursive: true });
  const sh = (/** @type {string} */ cmd, /** @type {string[]} */ ...args) =>
    execFileSync(cmd, args, { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
  if (task.side === "toolkit") copyToolkit(dir, ref);
  else copyApp(dir, String(pack), task.repository);
  // The app installs first: a seed may read what the package ships.
  if (task.side === "app") {
    sh("pnpm", "install", "--ignore-workspace", "--prefer-offline");
    sh("pnpm", "exec", "aurora-skills");
  }
  task.seed?.(helpers(dir));
  if (task.side === "toolkit")
    sh("pnpm", "install", "--frozen-lockfile", "--prefer-offline");
  sh("git", "init", "-q", "-b", "main");
  sh("git", "remote", "add", "origin", NOWHERE);
  sh("git", "add", "-A");
  sh(
    "git",
    "-c",
    "user.name=Aurora",
    "-c",
    "user.email=aurora@example.com",
    "commit",
    "-q",
    "--no-verify",
    "-m",
    HANDED_OVER,
  );
  // checks that compare with main find it, as in a clone
  sh("git", "update-ref", "refs/remotes/origin/main", "HEAD");
  return dir;
}

/** Puts a prepared copy back as it was handed over; what git ignores stays. @param {string} dir */
function reset(dir) {
  for (const args of [
    ["reset", "-q"],
    ["checkout", "-q", "--", "."],
    ["clean", "-fdq"],
  ])
    execFileSync("git", args, { cwd: dir });
}

/** @param {Task} task @param {string} dir @returns {Promise<{ passed: boolean, results: Result[] }>} */
async function check(task, dir) {
  /** @type {Result[]} */
  let results;
  try {
    results = await task.check(helpers(resolve(dir)));
  } catch (error) {
    results = [
      {
        name: "the check ran",
        ok: false,
        detail: String(error).slice(0, 2000),
      },
    ];
  }
  return { passed: results.every((r) => r.ok), results };
}

/** @param {Result[]} results */
const print = (results) => {
  for (const r of results) {
    console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name}`);
    if (!r.ok && r.detail) console.log(r.detail.replace(/^/gm, "       "));
  }
};

/**
 * The pass rate per task over `check --json` files. A file belongs to the
 * task its content names, so runs may be named freely.
 * @param {{ task: string, passed: boolean, results: Result[] }[]} runs
 */
export function rates(runs) {
  /** @type {Record<string, { runs: number, passed: number, failed: Record<string, number> }>} */
  const out = {};
  for (const r of runs) {
    const t = (out[r.task] ??= { runs: 0, passed: 0, failed: {} });
    t.runs++;
    if (r.passed) t.passed++;
    for (const c of r.results)
      if (!c.ok) t.failed[c.name] = (t.failed[c.name] ?? 0) + 1;
  }
  return out;
}

class UsageError extends Error {}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      pack: { type: "string" },
      ref: { type: "string" },
      json: { type: "string" },
      reuse: { type: "boolean", default: false },
    },
  });
  const [command, id, dir] = positionals;
  const tasks = await loadTasks();
  if (command === "list") {
    for (const t of tasks)
      console.log(`${t.id.padEnd(26)} ${t.side.padEnd(8)} ${t.title}`);
    return 0;
  }
  if (command === "report") {
    if (!id) throw new UsageError("report <results dir>");
    const runs = readdirSync(id)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(id, f), "utf8")));
    const table = rates(runs);
    let passed = 0;
    for (const [task, r] of Object.entries(table).sort()) {
      passed += r.passed;
      const why = Object.entries(r.failed)
        .map(([n, c]) => `${n} (${c})`)
        .join("; ");
      console.log(`${task.padEnd(26)} ${r.passed}/${r.runs}  ${why}`);
    }
    console.log(`${"all".padEnd(26)} ${passed}/${runs.length}`);
    return 0;
  }
  const task = tasks.find((t) => t.id === id);
  if (!task)
    throw new UsageError(
      `no task "${id ?? ""}". The tasks: ${tasks.map((t) => t.id).join(", ")}`,
    );
  if (command === "prompt") {
    console.log(task.prompt.trim());
    return 0;
  }
  if (!dir) throw new UsageError(`${command} ${id} <dir>`);
  if (values.ref && task.side === "app")
    throw new UsageError(
      `${id} is an app task: it measures the tarballs in --pack, not --ref. Pack that commit and give its folder`,
    );
  const options = { pack: values.pack, ref: values.ref, reuse: values.reuse };
  if (command === "prepare") {
    console.log(prepare(task, dir, options));
    return 0;
  }
  if (command === "check") {
    // a wrong folder is a mistake of the caller, not a failed run
    if (!isCopy(resolve(dir)))
      throw new UsageError(`${dir} is not a copy that prepare made`);
    const verdict = await check(task, dir);
    print(verdict.results);
    if (values.json) {
      mkdirSync(dirname(resolve(values.json)), { recursive: true });
      writeFileSync(
        values.json,
        `${JSON.stringify({ task: task.id, side: task.side, ...verdict }, null, 2)}\n`,
      );
    }
    console.log(verdict.passed ? "passed" : "failed");
    return verdict.passed ? 0 : 1;
  }
  if (command === "prove") {
    const at = prepare(task, dir, options);
    const red = await check(task, at);
    task.solve(helpers(at));
    const green = await check(task, at);
    console.log("before the solution:");
    print(red.results);
    console.log("after the solution:");
    print(green.results);
    const good = !red.passed && green.passed;
    let told = true;
    for (const other of task.also ?? []) {
      reset(at);
      other.solve(helpers(at));
      const verdict = await check(task, at);
      const ok = verdict.passed === other.right;
      told &&= ok;
      console.log(
        `${ok ? "ok  " : "FAIL"} ${other.right ? "right" : "wrong"} answer: ${other.name}`,
      );
      print(verdict.results.filter((r) => !r.ok));
    }
    console.log(
      good
        ? `${id}: red before, green after`
        : `${id}: the check does not tell a solved copy from an unsolved one`,
    );
    return good && told ? 0 : 1;
  }
  throw new UsageError(
    `unknown command "${command ?? ""}": list, prepare, prompt, check, prove or report`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  try {
    process.exitCode = await main();
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`agent-tasks: ${error.message}`);
    process.exitCode = 2;
  }
