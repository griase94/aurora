/**
 * A reporter that writes how long each test took, for the next run's shard
 * deal (tests/_helpers/shard.ts).
 *
 * Off unless PW_TIMINGS_FILE names the output file; the CI shards set it, and
 * ci.yml's `timings` job merges the shards' files into the cached timings
 * (scripts/ci-timings.mjs). The key is the test's `--test-list` line,
 * `[project] › file › describe › title` (tests/_helpers/test-key.ts), with
 * the file relative to the config's rootDir as `playwright test --list`
 * reports it.
 * A retried test keeps the duration of its last attempt.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  FullConfig,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";
import { timingKey } from "./test-key.js";

/** Absolute module path, for a config's `reporter` list. */
export const TIMINGS_REPORTER = fileURLToPath(import.meta.url);

/** The reporter entry a config adds when PW_TIMINGS_FILE is set. */
export function timingsReporter(): Array<[string]> {
  return process.env["PW_TIMINGS_FILE"] ? [[TIMINGS_REPORTER]] : [];
}

/** A test's project, file (relative to rootDir) and describe/title path. */
export function describeTest(test: TestCase, rootDir: string) {
  const titles = [test.title];
  let suite: Suite | undefined = test.parent;
  while (suite && suite.type === "describe") {
    titles.unshift(suite.title);
    suite = suite.parent;
  }
  return {
    project: test.parent.project()?.name ?? "",
    file: relative(rootDir, test.location.file).split(sep).join("/"),
    titles,
  };
}

export default class TimingsReporter implements Reporter {
  private rootDir = process.cwd();
  private readonly ms = new Map<string, number>();
  private readonly out: string | undefined;

  constructor(options: { out?: string } = {}) {
    this.out = options.out ?? process.env["PW_TIMINGS_FILE"];
  }

  onBegin(config: FullConfig, _suite: Suite): void {
    this.rootDir = config.rootDir;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.ms.set(timingKey(describeTest(test, this.rootDir)), result.duration);
  }

  onEnd(): void {
    if (!this.out) return;
    mkdirSync(dirname(this.out), { recursive: true });
    writeFileSync(
      this.out,
      JSON.stringify({ version: 1, tests: Object.fromEntries(this.ms) }) + "\n",
    );
  }

  printsToStdio(): boolean {
    return false;
  }
}
