// @vitest-environment node
/**
 * apps/docs/tests/kit/run-kit-tests.sh frees its port before Playwright starts (it has
 * to: Playwright checks the webServer port before globalSetup). It used to
 * free it with `lsof -ti :PORT | xargs kill`, which also matches every
 * CLIENT connected to that port and listeners other lanes started: one lane
 * killed another lane's kit server mid-run.
 *
 * Now it frees only a listener that was started in this worktree, and stops
 * with "set KIT_PORT" when another directory's process holds the port.
 *
 * Also here: apps/docs/tests/kit/run-visual.sh refuses to emulate linux/amd64 on an
 * arm64 machine (PLAN 0.10).
 *
 * Both scripts run for real, with `pnpm` and `docker` replaced by stubs that
 * only record that they were reached. The kit runner gets `--full`: its
 * affected-stories default is tests/unit/kit-runner-affected.test.ts's.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = realpathSync(join(import.meta.dirname, "..", ".."));
const HAS_LSOF = spawnSync("sh", ["-c", "command -v lsof"]).status === 0;

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
});

function scratch(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "kit-runner-")));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A bin directory whose `pnpm`, `docker` and `uname` only leave a trace. */
function stubBin(dir: string, unameM = "x86_64"): string {
  const bin = join(dir, "bin");
  mkdirSync(bin, { recursive: true });
  for (const name of ["pnpm", "docker"]) {
    writeFileSync(
      join(bin, name),
      `#!/bin/sh\necho "$0 $*" >> "${join(dir, "reached")}"\nexit 0\n`,
    );
    chmodSync(join(bin, name), 0o755);
  }
  writeFileSync(
    join(bin, "uname"),
    `#!/bin/sh\nif [ "$1" = "-m" ]; then echo ${unameM}; else /usr/bin/uname "$@"; fi\n`,
  );
  chmodSync(join(bin, "uname"), 0o755);
  return bin;
}

/** A TCP listener in its own process, started in `cwd`. */
async function listener(
  cwd: string,
): Promise<{ port: number; proc: ChildProcess }> {
  const port = await new Promise<number>((resolve) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const addr = s.address();
      s.close(() => resolve(typeof addr === "object" && addr ? addr.port : 0));
    });
  });
  const proc = spawn(
    process.execPath,
    [
      "-e",
      `require("net").createServer(() => {}).listen(${port}, "127.0.0.1", () => console.log("up"))`,
    ],
    { cwd, stdio: ["ignore", "pipe", "ignore"] },
  );
  cleanups.push(() => proc.kill("SIGKILL"));
  await new Promise<void>((resolve) =>
    proc.stdout?.once("data", () => resolve()),
  );
  return { port, proc };
}

function alive(proc: ChildProcess): boolean {
  try {
    process.kill(proc.pid ?? -1, 0);
    return proc.exitCode === null && proc.signalCode === null;
  } catch {
    return false;
  }
}

function staticDir(dir: string): string {
  const sb = join(dir, "storybook-static");
  mkdirSync(sb, { recursive: true });
  writeFileSync(join(sb, "index.json"), "{}");
  return sb;
}

function runScript(
  script: string,
  dir: string,
  env: Record<string, string>,
  args: string[] = [],
) {
  return spawnSync("bash", [join(ROOT, script), ...args], {
    cwd: ROOT,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${stubBin(dir, env["UNAME_M"])}:${process.env["PATH"] ?? ""}`,
      // A parent lease: the runner must not queue for one in this test.
      SLOT_GRANT: "1:kit:test",
      CI: "",
      ...env,
    },
    timeout: 30_000,
  });
}

// Real shells and processes: a busy machine needs more than Vitest's 5 s.
describe.skipIf(!HAS_LSOF)(
  "run-kit-tests.sh frees only its own listener",
  { timeout: 30_000 },
  () => {
    it("leaves another lane's server alone and says to set KIT_PORT", async () => {
      const dir = scratch();
      const foreign = await listener(dir);
      const r = runScript(
        "apps/docs/tests/kit/run-kit-tests.sh",
        dir,
        {
          KIT_PORT: String(foreign.port),
          KIT_STATIC_DIR: staticDir(dir),
        },
        ["--full"],
      );
      expect(alive(foreign.proc), "the foreign listener was killed").toBe(true);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/not in this worktree.*set KIT_PORT/s);
      expect(
        existsSync(join(dir, "reached")),
        "Playwright started anyway",
      ).toBe(false);
    });

    it("frees a leftover listener of this worktree and starts", async () => {
      const dir = scratch();
      const own = await listener(ROOT);
      const r = runScript(
        "apps/docs/tests/kit/run-kit-tests.sh",
        dir,
        {
          KIT_PORT: String(own.port),
          KIT_STATIC_DIR: staticDir(dir),
        },
        ["--full"],
      );
      expect(r.status, r.stderr).toBe(0);
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(alive(own.proc)).toBe(false);
      expect(readFileSync(join(dir, "reached"), "utf8")).toMatch(
        /pnpm exec playwright test --config apps\/docs\/playwright\.kit\.config\.ts/,
      );
    });

    it("picks a per-worktree default port when neither KIT_PORT nor PORT is set", () => {
      const dir = scratch();
      const r = runScript(
        "apps/docs/tests/kit/run-kit-tests.sh",
        dir,
        {
          KIT_STATIC_DIR: staticDir(dir),
          KIT_NO_FREE_PORT: "1",
          KIT_PORT: "",
          PORT: "",
        },
        ["--full"],
      );
      expect(r.status, r.stderr).toBe(0);
      const port = Number(/127\.0\.0\.1:(\d+)/.exec(r.stdout)?.[1]);
      expect(port).toBeGreaterThanOrEqual(47000);
      expect(port).toBeLessThan(48000);
    });
  },
);

describe(
  "run-visual.sh never emulates amd64 on an arm64 machine",
  { timeout: 30_000 },
  () => {
    it("refuses on arm64 before starting a container", () => {
      const dir = scratch();
      const r = runScript("apps/docs/tests/kit/run-visual.sh", dir, {
        UNAME_M: "arm64",
        KIT_STATIC_DIR: staticDir(dir),
        SLOT_GRANT: "1:visual:test",
      });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/refusing to emulate linux\/amd64/);
      expect(existsSync(join(dir, "reached")), "docker was started").toBe(
        false,
      );
    });

    it("still runs on an amd64 machine", () => {
      const dir = scratch();
      const r = runScript("apps/docs/tests/kit/run-visual.sh", dir, {
        UNAME_M: "x86_64",
        KIT_STATIC_DIR: staticDir(dir),
        SLOT_GRANT: "1:visual:test",
      });
      expect(r.status, r.stderr).toBe(0);
      expect(readFileSync(join(dir, "reached"), "utf8")).toMatch(/docker run/);
    });
  },
);
