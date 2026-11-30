// @vitest-environment node
/**
 * apps/docs/scripts/kit-roots.ts: the trees the docs generators read, and
 * what they do when something they need is not there.
 *
 * - the kit's settings: KIT_ERA over kit.config.json over the default, and a
 *   malformed era is an error;
 * - the kit's root tests are a positive list, matched within one segment;
 * - KIT_APP_ROOT naming a folder without a src/ reads no app, and says so;
 * - a run without an app and without the adoption snapshot stops, unless
 *   KIT_NO_ADOPTION=1 says it means to;
 * - a missing test helper is named, whichever of the three it is.
 */
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";
import { REPO } from "./helpers/scan-roots";
import {
  appRoot,
  inKit,
  isKitRootTest,
  kitConfig,
  kitRootTests,
  NO_ADOPTION_HINT,
  requireAdoption,
  requireKitFiles,
  type KitConfig,
} from "../../apps/docs/scripts/kit-roots";

const TMP = fileTempRoot("kit-roots");
const STAYS_WITH_APP = ["tests/unit/aurora-theme-registry.test.ts"];
const fresh = () => mkdtempSync(join(TMP, "case-"));
const json = (file: string, data: unknown) =>
  writeFileSync(file, JSON.stringify(data));

describe("kitConfig", () => {
  it("takes KIT_ERA over the file over the default", () => {
    const dir = fresh();
    const file = join(dir, "kit.config.json");
    expect(kitConfig({}, join(dir, "absent.json")).era).toBe("2026-10-06");
    json(file, { era: "2026-11-01" });
    expect(kitConfig({}, file).era).toBe("2026-11-01");
    expect(kitConfig({ KIT_ERA: "2026-12-24" }, file).era).toBe("2026-12-24");
  });

  it("rejects an era that is not YYYY-MM-DD", () => {
    const absent = join(fresh(), "absent.json");
    expect(() => kitConfig({ KIT_ERA: "2026/10/06" }, absent)).toThrow(
      /kit era must be YYYY-MM-DD/,
    );
  });

  it("reads the repo's own file: the kit's trees and its root tests", () => {
    const own = kitConfig({});
    expect(own.roots).toEqual(["packages", "apps/docs", "examples"]);
    expect(own.rootTests.length).toBeGreaterThan(0);
    // Every entry names files that exist: a renamed test would leave the
    // list pointing at nothing. The one entry for a test that stays with the
    // application (hygiene STAY) is absent in a tree without one.
    for (const glob of own.rootTests.filter(
      (g) => existsSync(join(REPO, g)) || !STAYS_WITH_APP.includes(g),
    ))
      expect(
        kitRootTests(undefined, { ...own, rootTests: [glob] }).length,
        glob,
      ).toBeGreaterThan(0);
  });
});

describe("the kit's root tests", () => {
  const config: KitConfig = {
    era: "2026-10-06",
    roots: ["packages"],
    rootTests: [
      "tests/unit/kit-*.test.ts",
      "tests/unit/list-query/fold.test.ts",
    ],
  };

  it("match a positive list, a star within one segment", () => {
    expect(isKitRootTest("tests/unit/kit-gen.test.ts", config)).toBe(true);
    expect(isKitRootTest("tests/unit/list-query/fold.test.ts", config)).toBe(
      true,
    );
    expect(isKitRootTest("tests/unit/list-query/sql.test.ts", config)).toBe(
      false,
    );
    expect(isKitRootTest("tests/unit/kit-x/deep.test.ts", config)).toBe(false);
    expect(isKitRootTest("tests/unit/kitchen.test.ts", config)).toBe(false);
  });

  it("belong to the kit, as its trees do", () => {
    expect(inKit("packages/svelte/x.ts", config)).toBe(true);
    expect(inKit("tests/unit/kit-gen.test.ts", config)).toBe(true);
    expect(inKit("tests/unit/app-only.test.ts", config)).toBe(false);
    expect(inKit("app/x.ts", config)).toBe(false);
  });
});

describe("appRoot", () => {
  it("reads no app when none is asked for", () => {
    expect(appRoot({}, "/")).toBeNull();
  });

  it("reads an app with a src/", () => {
    const dir = fresh();
    mkdirSync(join(dir, "src"));
    const warnings: string[] = [];
    expect(appRoot({ KIT_APP_ROOT: dir }, "/", (m) => warnings.push(m))).toBe(
      dir,
    );
    expect(warnings).toEqual([]);
  });

  it("warns when KIT_APP_ROOT names a folder without a src/", () => {
    const dir = fresh();
    const warnings: string[] = [];
    expect(
      appRoot({ KIT_APP_ROOT: dir }, "/", (m) => warnings.push(m)),
    ).toBeNull();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(
      /^KIT_APP_ROOT=.*: no src\/ at .*no app is read/,
    );
  });
});

describe("requireAdoption", () => {
  it("stops a run that has neither an app nor the snapshot", () => {
    const file = join(fresh(), "adoption.json");
    expect(() => requireAdoption({}, file)).toThrow(NO_ADOPTION_HINT);
    expect(() => requireAdoption({}, file)).toThrow(/pnpm kit:adoption/);
  });

  it("grades without adoption only when KIT_NO_ADOPTION=1 says so", () => {
    const file = join(fresh(), "adoption.json");
    expect(requireAdoption({ KIT_NO_ADOPTION: "1" }, file)).toBeNull();
  });

  it("reads the snapshot when it is there", () => {
    const file = join(fresh(), "adoption.json");
    json(file, {
      schemaVersion: 1,
      generated: "2026-11-21",
      consumers: [],
      components: {},
    });
    expect(requireAdoption({}, file)?.generated).toBe("2026-11-21");
  });
});

describe("requireKitFiles", () => {
  const helpers = [
    "tests/unit/helpers/aurora-contrast-pairs.ts",
    "tests/unit/helpers/aurora-tokens.ts",
    "tests/unit/helpers/color.ts",
  ];

  it.each(helpers)("names %s when it is the one missing", (missing) => {
    const repo = fresh();
    mkdirSync(join(repo, "tests/unit/helpers"), { recursive: true });
    for (const h of helpers)
      if (h !== missing) writeFileSync(join(repo, h), "export {};\n");
    expect(() => requireKitFiles(helpers, "the contrast pairs", repo)).toThrow(
      `kit:gen needs ${missing} (the contrast pairs); it moves with the kit`,
    );
  });

  it("passes when every file is there (a .js name finds its .ts)", () => {
    const repo = fresh();
    mkdirSync(join(repo, "tests/unit/helpers"), { recursive: true });
    for (const h of helpers) writeFileSync(join(repo, h), "export {};\n");
    expect(() =>
      requireKitFiles(
        [...helpers, "tests/unit/helpers/color.js"],
        "the contrast pairs",
        repo,
      ),
    ).not.toThrow();
  });
});
