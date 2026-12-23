/**
 * A reporter that, after a failed local run, prints the one command that
 * reruns just the failures with a trace.
 *
 * Local runs record no trace of passing tests any more (tracing costs +28 to
 * +58 % CPU per test and 6-13 GB of test-results per kit lane), and local
 * e2e has no retry, so its on-first-retry trace never fires. A failure still
 * gets its screenshot; this line says how to get the trace when one is
 * needed. CI is unchanged and never prints it.
 */
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";

/** Absolute module path, for a config's `reporter` list. */
export const TRACE_HINT_REPORTER = fileURLToPath(import.meta.url);

/**
 * Where the printed command runs: the repository root, whatever folder the
 * run started in (`pnpm test:atlas` runs Playwright from apps/docs,
 * and a hint relative to that folder fails when pasted at the root).
 */
const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The rerun command for a config file, relative to the repository root. */
export function rerunCommand(
  configFile: string | undefined,
  rootDir: string,
): string {
  const rel = configFile ? relative(rootDir, configFile) : "";
  if (rel === "apps/docs/playwright.kit.config.ts") {
    // The older mechanics name their tests differently (_helpers/mechanics.ts),
    // so a rerun without the variable would find none of the failed ones.
    const older =
      process.env["KIT_MECHANICS"] === "0" ? "KIT_MECHANICS=0 " : "";
    return `${older}bash apps/docs/tests/kit/run-kit-tests.sh --last-failed --trace on`;
  }
  const config = rel && rel !== "playwright.config.ts" ? ` -c ${rel}` : "";
  return `pnpm exec playwright test${config} --last-failed --trace on`;
}

export default class TraceHintReporter implements Reporter {
  private configFile: string | undefined;
  private untraced = 0;
  private readonly write: (line: string) => void;
  private readonly cwd: string;

  constructor(options: { write?: (line: string) => void; cwd?: string } = {}) {
    this.write = options.write ?? ((line) => process.stderr.write(`${line}\n`));
    this.cwd = options.cwd ?? REPO_ROOT;
  }

  onBegin(config: FullConfig, _suite: Suite): void {
    this.configFile = config.configFile;
  }

  onTestEnd(_test: TestCase, result: TestResult): void {
    const failed = result.status === "failed" || result.status === "timedOut";
    if (failed && !result.attachments.some((a) => a.name === "trace")) {
      this.untraced += 1;
    }
  }

  onEnd(_result: FullResult): void {
    if (process.env["CI"] || this.untraced === 0) return;
    this.write(
      `\n${this.untraced} failed test${this.untraced === 1 ? "" : "s"} without a trace (local runs record none). Rerun only the failures with one:\n  ${rerunCommand(this.configFile, this.cwd)}`,
    );
  }

  printsToStdio(): boolean {
    return false;
  }
}
