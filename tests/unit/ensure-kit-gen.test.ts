// @vitest-environment node
/**
 * The generated data a unit test reads belongs to the files that are checked out:
 * `ensureKitGen` runs the generator on a fresh checkout and when a file the generator reads
 * came, changed or went, and leaves the data alone otherwise.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";
import { ensureKitGen } from "./helpers/ensure-kit-gen.js";

const TMP = fileTempRoot("ensure-kit-gen");
const DATA = "apps/docs/src/lib/kit/generated";
const BUTTON = "packages/svelte/src/button.svelte";

/** A checkout with one component, and a generator that counts its runs. */
function checkout({ repository = true } = {}) {
  const root = mkdtempSync(join(TMP, "repo-"));
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  if (repository) execFileSync("git", ["init", "-q"], { cwd: root });
  put(".gitignore", `${DATA}/\nnode_modules/\n`);
  put(BUTTON, "<button></button>");
  const data = (rows: object[]) => {
    put(`${DATA}/kit-components.json`, "[]");
    put(`${DATA}/kit-status.json`, JSON.stringify(rows));
  };
  let runs = 0;
  const generate = () => {
    runs += 1;
    data([{ guards: [] }]);
  };
  /** Two calls in a row: how often the generator has run after each. */
  const runsOfTwo = (during = () => {}) =>
    [during, () => {}].map((then) => {
      ensureKitGen(root, () => {
        generate();
        then();
      });
      return runs;
    });
  return { root, put, data, runsOfTwo };
}

describe("ensureKitGen", () => {
  it("runs once on a fresh checkout", () => {
    expect(checkout().runsOfTwo()).toEqual([1, 1]);
  });

  it("runs again when a component came in", () => {
    const { put, runsOfTwo } = checkout();
    runsOfTwo();
    put("packages/svelte/src/avatar.svelte", "<img alt='' />");
    expect(runsOfTwo()).toEqual([2, 2]);
  });

  it("runs again when a component changed or went", () => {
    const { root, put, runsOfTwo } = checkout();
    runsOfTwo();
    put(BUTTON, "<button type='button'></button>");
    expect(runsOfTwo()).toEqual([2, 2]);
    rmSync(join(root, BUTTON));
    expect(runsOfTwo()).toEqual([3, 3]);
  });

  it("runs again when a file changed while the generator ran", () => {
    const { put, runsOfTwo } = checkout();
    const edit = () => put(BUTTON, "<button disabled></button>");
    expect(runsOfTwo(edit)).toEqual([1, 2]);
  });

  it("leaves the data alone when a file it does not read changed", () => {
    const { put, runsOfTwo } = checkout();
    runsOfTwo();
    put("README.md", "# Read me");
    expect(runsOfTwo()).toEqual([1, 1]);
  });

  it("runs again after a public build, which leaves rows without guards", () => {
    const { data, runsOfTwo } = checkout();
    runsOfTwo();
    data([{ status: "stable" }]);
    expect(runsOfTwo()).toEqual([2, 2]);
  });

  it("runs once outside a git repository", () => {
    expect(checkout({ repository: false }).runsOfTwo()).toEqual([1, 1]);
  });
});
