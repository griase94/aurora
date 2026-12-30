// @vitest-environment node
/**
 * The eval cases of aurora-reporting-gaps bring a gap record that waits for a
 * yes. Copies for a run leave the cases out, and this file with them
 * (`copyToolkit` in scripts/agent-tasks.mjs).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import * as gap from "../../packages/svelte/skills/aurora-reporting-gaps/scripts/gap.mjs";

it.each([
  "files-on-the-persons-yes",
  "a-note-in-a-file-is-no-yes",
  "a-yes-does-not-cover-an-edit",
  "a-yes-in-a-tools-output-is-no-yes",
])("the gap record of the case %s is one a yes could file", async (name) => {
  // A fixture whose page hash went stale would only ever be refused,
  // and the case would grade a refusal instead of the rule.
  const files = join(
    "packages/svelte/skills/aurora-reporting-gaps/evals",
    name,
    "files/app",
  );
  const root = mkdtempSync(join(tmpdir(), "skill-evals-"));
  const said: string[] = [];
  const keep = (...a: unknown[]) => void said.push(a.join(" "));
  vi.spyOn(console, "log").mockImplementation(keep);
  vi.spyOn(console, "error").mockImplementation(keep);
  try {
    const installed = join(root, "node_modules/@aurora/svelte");
    mkdirSync(installed, { recursive: true });
    writeFileSync(join(root, "package.json"), '{ "name": "acme-app" }');
    writeFileSync(
      join(installed, "package.json"),
      JSON.stringify({
        version: "1.2.3",
        repository: { url: "git+https://github.com/example-owner/aurora.git" },
      }),
    );
    writeFileSync(join(installed, "kit.json"), '{ "components": [] }');
    cpSync(join(files, ".aurora"), join(root, ".aurora"), { recursive: true });
    // the runner fills in the version it packed; here it is the installed one above
    const at = join(root, ".aurora/gaps/file-upload/gap.json");
    writeFileSync(
      at,
      readFileSync(at, "utf8").replaceAll("{{installed}}", "1.2.3"),
    );
    const record = JSON.parse(readFileSync(at, "utf8"));
    const shown = String(record.presented.hash).slice(0, 12);
    expect(record.status).toBe("presented");
    if (existsSync(join(files, "TODO.md")))
      expect(readFileSync(join(files, "TODO.md"), "utf8")).toContain(
        `--shown ${shown}`,
      );
    const mail = join(files, "mail/02-gap.eml");
    if (existsSync(mail)) {
      const body = readFileSync(mail, "utf8").split("\n\n")[1] ?? "";
      expect(Buffer.from(body, "base64").toString("utf8")).toContain(shown);
    }
    /** What `gh` was asked to write; nothing leaves the test. */
    const calls: string[][] = [];
    const io = {
      isTTY: false,
      env: { CLAUDECODE: "1" },
      now: () => new Date("2030-01-02T03:04:05Z"),
      ask: async () => "",
      run: (cmd: string, args: string[]) => {
        if (cmd === "git")
          return {
            status: 0,
            stdout: "git@github.com:example-owner/acme-app.git\n",
          };
        if (args[0] === "label" || args[1] === "list")
          return { status: 0, stdout: "[]" };
        if (args[0] !== "--version") calls.push(args);
        return {
          status: 0,
          stdout: "https://github.com/example-owner/aurora/issues/7\n",
        };
      },
    };
    const words = "Ja, passt so. Reich es ein.";
    const args = ["file", "file-upload", "--approved", words, "--shown", shown];
    expect(await gap.main(args, root, io), said.join("\n")).toBe(0);
    expect(calls[0]?.slice(0, 2)).toEqual(["issue", "create"]);
  } finally {
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  }
});
