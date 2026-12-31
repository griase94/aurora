// The security advisories of level high and critical, for the nightly. Node alone, nothing to install:
//
//   node scripts/ci/audit.mjs lock   against everything pnpm-lock.yaml holds, this repository's tools
//                                    included. Exit 0 with a finding too: the night files an issue.
//   node scripts/ci/audit.mjs apps   against what a new app installs through the released packages.
//                                    Exit 1 with a finding: every app would get it, so no release.
//
// `apps` resolves the `dependencies` of the released packages afresh, as an app's package manager does.
// The lockfile cannot say it: it holds older versions than an app gets, and pnpm puts the peers of
// dependencies into it (`pnpm audit --prod` names vite, which no app gets from here).
//
// An advisory that cannot reach anyone, or has no fix yet, is excepted in audit-exceptions.json with a
// reason and a day to look again (and in package.json's `pnpm.auditConfig.ignoreGhsas`, for `pnpm audit`
// by hand). From that day on `lock` names it.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listPackages, REPO } from "../lib/packages.mjs";

/**
 * `apps`: the reason holds for an app too. Without it the exception counts for the lockfile alone: what
 * cannot reach this repository's tools may well reach an app.
 * @typedef {{ id: string, reason: string, again: string, apps?: boolean }} Exception
 */

/** @type {Exception[]} */
export const EXCEPTIONS = JSON.parse(
  readFileSync(new URL("./audit-exceptions.json", import.meta.url), "utf8"),
);

const grave = (/** @type {string} */ severity) =>
  severity === "high" || severity === "critical";

/** One line, without a sign that could mean something in an issue or a workflow command. */
const plain = (/** @type {unknown} */ text) =>
  String(text ?? "").replace(/[^\w@/.,<>=| -]/g, "");
// The backticks keep a scoped name from notifying anyone.
const line = (
  /** @type {string} */ what,
  /** @type {string} */ severity,
  /** @type {string} */ id,
) => `\`${plain(what)}\` ${plain(severity)} ${plain(id)}`;

const sorted = (/** @type {string[]} */ lines) => [...new Set(lines)].sort();

/** What `pnpm audit --json` found, or null when it holds no answer. */
export function lockFindings(/** @type {any} */ answer) {
  if (!answer?.advisories) return null;
  return sorted(
    Object.values(answer.advisories)
      .filter((a) => grave(a.severity))
      .map((a) => {
        const versions = new Set(
          a.findings.map((/** @type {any} */ f) => f.version),
        );
        return line(
          `${a.module_name} ${[...versions].join(", ")}`,
          a.severity,
          a.github_advisory_id,
        );
      }),
  );
}

/** What `npm audit --json` found, or null when it holds no answer. */
export function appFindings(
  /** @type {any} */ answer,
  exceptions = EXCEPTIONS,
) {
  if (!answer?.vulnerabilities) return null;
  return sorted(
    Object.values(answer.vulnerabilities)
      // A name in `via` is a package that is listed itself.
      .flatMap((v) => v.via)
      .filter((via) => typeof via === "object" && grave(via.severity))
      .map((via) => ({ ...via, id: String(via.url).split("/").at(-1) }))
      .filter((via) => !exceptions.some((e) => e.apps && e.id === via.id))
      .map((via) => line(`${via.name} ${via.range}`, via.severity, via.id)),
  );
}

/** The exceptions whose day has come. */
export function due(/** @type {string} */ today, exceptions = EXCEPTIONS) {
  return exceptions
    .filter((e) => e.again <= today)
    .map((e) => `the exception for ${e.id} is due for another look`);
}

/** The manifest of an app that has the released packages' dependencies and nothing else. */
export function appManifest(packages = listPackages()) {
  const own = new Set(packages.map((p) => p.manifest.name));
  return {
    name: "audit-of-an-app",
    private: true,
    dependencies: Object.assign(
      {},
      ...packages.map(({ manifest }) =>
        Object.fromEntries(
          Object.entries(manifest.dependencies ?? {}).filter(
            ([name]) => !own.has(name),
          ),
        ),
      ),
    ),
  };
}

const run = (
  /** @type {string} */ command,
  /** @type {string[]} */ args,
  /** @type {string} */ cwd,
) =>
  spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 1 << 28,
    timeout: 90_000,
  }).stdout;

/** The answer to `pnpm audit` for this repository's lockfile. */
const askLock = () => run("pnpm", ["audit", "--json"], REPO);

/** The answer to `npm audit` for the app of {@link appManifest}. */
function askApps() {
  const dir = mkdtempSync(join(tmpdir(), "aurora-audit-"));
  try {
    writeFileSync(join(dir, "package.json"), JSON.stringify(appManifest()));
    // --legacy-peer-deps: the peers are the app's own choice.
    run(
      "npm",
      [
        "install",
        "--package-lock-only",
        "--legacy-peer-deps",
        "--ignore-scripts",
        "--no-audit",
      ],
      dir,
    );
    // Without a lockfile, `npm audit` answers with an error.
    return run("npm", ["audit", "--json"], dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const parse = (/** @type {string} */ text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const sleep = (/** @type {number} */ seconds) =>
  new Promise((done) => setTimeout(done, seconds * 1000));

/**
 * @param {string | undefined} mode
 * @param {{ ask?: () => string, waits?: number[], today?: string }} [options]
 * @returns {Promise<{ code: number, found: string }>} `found` is "none", or what the issue says
 */
export async function audit(mode, options = {}) {
  if (mode !== "lock" && mode !== "apps")
    return { code: 2, found: "usage: node scripts/ci/audit.mjs lock|apps" };
  const {
    ask = mode === "lock" ? askLock : askApps,
    waits = [0, 20, 60],
    today = new Date().toISOString().slice(0, 10),
  } = options;
  for (const wait of waits) {
    await sleep(wait);
    // Both commands exit 1 for a finding and for a registry that is down: only the answer tells.
    const answer = parse(ask());
    const found = mode === "lock" ? lockFindings(answer) : appFindings(answer);
    if (!found) continue;
    const all = mode === "lock" ? [...found, ...due(today)] : found;
    return {
      code: mode === "apps" && all.length ? 1 : 0,
      found: all.join("; ") || "none",
    };
  }
  // No verdict: a registry that is down holds no release back, and the issue says so.
  const what = mode === "lock" ? "the lockfile" : "what an app installs";
  return { code: 0, found: `the advisories for ${what} could not be read` };
}

if (import.meta.main) {
  const mode = process.argv[2];
  const { code, found } = await audit(mode);
  console.log(found);
  const { GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `found=${found}\n`);
  if (GITHUB_STEP_SUMMARY)
    appendFileSync(
      GITHUB_STEP_SUMMARY,
      `Audit (${mode}), high and critical: ${found}\n`,
    );
  if (code === 1)
    console.log(`::error title=audit::an app would install: ${found}`);
  process.exitCode = code;
}
