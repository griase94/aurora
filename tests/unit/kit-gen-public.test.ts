// @vitest-environment node
/**
 * KIT_PUBLIC=1 (the deployed Aurora Atlas) hides the app's route files from
 * display, never from a number: kit:gen run both ways (both reading the app,
 * KIT_APP_ROOT) gives the same status levels, the same chooser, and caller
 * lists of the same length for every component. The public status rows are a
 * stand-in: the level of each kit target, no caller count, test path or
 * reason. A slow file (two kit:gen runs), so it lives with the kit tests.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";

const REPO = resolve(__dirname, "..", "..");
const DOCS = resolve(REPO, "apps", "docs");
const dir = fileTempRoot("kit-gen-public");
const plain = join(dir, "plain");
const pub = join(dir, "public");

const read = <T>(out: string, name: string): T =>
  JSON.parse(readFileSync(join(out, `${name}.json`), "utf8")) as T;

beforeAll(() => {
  for (const [out, flag] of [
    [plain, "0"],
    [pub, "1"],
  ] as const)
    execFileSync("pnpm", ["exec", "tsx", "scripts/kit-gen.ts"], {
      cwd: DOCS,
      stdio: "ignore",
      env: {
        ...process.env,
        KIT_GEN_OUT: out,
        KIT_PUBLIC: flag,
        KIT_APP_ROOT: REPO,
      },
    });
}, 180_000);

it("the usage data holds components, and the functions a story asks for by name", () => {
  const names = read<{ component: string }[]>(plain, "kit-usage").map(
    (r) => r.component,
  );
  expect(names).toEqual(
    expect.arrayContaining(["Button", "undoToast", "formatMoney"]),
  );
  expect(names).not.toContain("useMessages");
});

describe("kit:gen in public mode", () => {
  it("changes no chooser row", () => {
    for (const name of ["kit-choose", "kit-choose-missing"])
      expect(read(pub, name), name).toEqual(read(plain, name));
  });

  it("ships each kit target's public level and nothing else of the ladder", () => {
    type Row = {
      folder: string;
      status: string;
      parts?: Record<string, string>;
    };
    const full = read<Row[]>(plain, "kit-status");
    const shown = read<Row[]>(pub, "kit-status");
    expect(shown.map(({ folder, status }) => ({ folder, status }))).toEqual(
      full
        .filter((r) => r.folder.startsWith("packages/"))
        .map((r) => ({
          folder: r.folder,
          status: r.status === "stable" ? "stable" : "unverified",
        })),
    );
    // A shared folder names each part's level, and nothing else.
    expect(shown.some((r) => r.parts)).toBe(true);
    for (const r of shown)
      for (const [file, level] of Object.entries(r.parts ?? {})) {
        expect(file.startsWith(`${r.folder}/`), file).toBe(true);
        expect(["stable", "unverified"]).toContain(level);
      }
    for (const r of shown)
      expect(
        Object.keys(r)
          .filter((k) => k !== "parts")
          .sort(),
      ).toEqual(["folder", "status"]);
  });

  it("keeps every caller count, and shows no route file", () => {
    for (const name of ["kit-callers", "kit-usage"]) {
      const a = read<unknown>(plain, name);
      const b = read<unknown>(pub, name);
      const lens = (x: unknown): number[] =>
        Array.isArray(x)
          ? x.map((r: { callers: string[] }) => r.callers.length)
          : Object.values(x as Record<string, string[]>).map((l) => l.length);
      expect(lens(b), name).toEqual(lens(a));
      expect(JSON.stringify(b)).not.toContain("src/routes/");
    }
    const kitJson = readFileSync(join(pub, "public", "kit.json"), "utf8");
    expect(kitJson).not.toContain("src/routes/");
  });
});
