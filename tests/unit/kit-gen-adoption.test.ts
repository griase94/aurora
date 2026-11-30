// @vitest-environment node
/**
 * The kit is measured on its own trees; apps' adoption is data
 * (apps/docs/data/adoption.json, `pnpm kit:adoption`).
 *
 * - kit:gen reading the app (KIT_APP_ROOT) and kit:gen with the app hidden
 *   and the snapshot present give every kit component the same status, in
 *   kit-status.json and in kit.json.
 * - The snapshot is current for the app tree (skipped where there is none,
 *   as in the kit's own repository).
 * - It carries counts only: no path, no route, no app name, and it is valid
 *   against apps/docs/data/adoption.schema.json.
 *
 * A slow file (two kit:gen runs), so it lives with the kit tests.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";
import {
  measureApp,
  staleKeys,
  withConsumer,
} from "../../apps/docs/scripts/kit-adoption";
import {
  ADOPTION_PATH,
  isKitRootTest,
  readAdoption,
} from "../../apps/docs/scripts/kit-roots";
import { ladderRung } from "../../apps/docs/src/lib/kit/status-ladder";

const REPO = resolve(__dirname, "..", "..");
const DOCS = join(REPO, "apps", "docs");
const HAS_APP = existsSync(join(REPO, "src", "routes"));
const dir = fileTempRoot("kit-gen-adoption");
const withApp = join(dir, "app");
const kitOnly = join(dir, "kit");

type StatusRow = { folder: string; status: string; guards: string[] };
const read = <T>(out: string, name: string): T =>
  JSON.parse(readFileSync(join(out, name), "utf8")) as T;

beforeAll(() => {
  const runs: [string, Record<string, string>][] = [
    [kitOnly, {}],
    ...(HAS_APP
      ? ([[withApp, { KIT_APP_ROOT: REPO }]] as [
          string,
          Record<string, string>,
        ][])
      : []),
  ];
  for (const [out, extra] of runs) {
    const env: Record<string, string | undefined> = {
      ...process.env,
      KIT_GEN_OUT: out,
      KIT_PUBLIC: "0",
      ...extra,
    };
    if (!extra["KIT_APP_ROOT"]) delete env["KIT_APP_ROOT"];
    execFileSync("pnpm", ["exec", "tsx", "scripts/kit-gen.ts"], {
      cwd: DOCS,
      stdio: "ignore",
      env,
    });
  }
}, 240_000);

describe("kit:gen with the app hidden", () => {
  it.skipIf(!HAS_APP)(
    "gives every kit component the status the app scan gives it [app tree only]",
    () => {
      const a = read<StatusRow[]>(withApp, "kit-status.json");
      const b = read<StatusRow[]>(kitOnly, "kit-status.json");
      const kitRows = a.filter((r) => r.folder.startsWith("packages/"));
      expect(b.map((r) => r.folder)).toEqual(kitRows.map((r) => r.folder));
      expect(Object.fromEntries(b.map((r) => [r.folder, r.status]))).toEqual(
        Object.fromEntries(kitRows.map((r) => [r.folder, r.status])),
      );
      type K = {
        components: { folder: string; name: string; status: string }[];
      };
      const key = (c: { folder: string; name: string }) =>
        `${c.folder}#${c.name}`;
      const full = new Map(
        read<K>(withApp, "public/kit.json").components.map((c) => [
          key(c),
          c.status,
        ]),
      );
      const own = read<K>(kitOnly, "public/kit.json").components;
      expect(own.length).toBeGreaterThan(0);
      for (const c of own) expect(c.status, key(c)).toBe(full.get(key(c)));
    },
  );

  it("reads no file of an app", () => {
    const b = read<StatusRow[]>(kitOnly, "kit-status.json");
    for (const r of b) {
      expect(r.folder).toMatch(/^packages\//);
      for (const g of r.guards)
        expect(
          /^(packages|apps\/docs|examples)\//.test(g) || isKitRootTest(g),
          g,
        ).toBe(true);
    }
    const usage = readFileSync(join(kitOnly, "kit-usage.json"), "utf8");
    const callers = readFileSync(join(kitOnly, "kit-callers.json"), "utf8");
    for (const text of [usage, callers]) {
      expect(text).not.toMatch(/"src\//);
      expect(text).not.toMatch(/"tests\//);
    }
  });
});

describe("the adoption snapshot", () => {
  const snap = readAdoption();

  it("exists, and holds counts with no path, route or app name", () => {
    expect(snap, ADOPTION_PATH).not.toBeNull();
    const text = readFileSync(ADOPTION_PATH, "utf8");
    expect(text).not.toMatch(/"(src|tests|tools)\//);
    expect(text).not.toMatch(/\+page|\+layout|routes/);
    for (const c of snap!.consumers) expect(c).toMatch(/^app-\d+$/);
    for (const [target, per] of Object.entries(snap!.components)) {
      expect(target).toMatch(/^packages\//);
      for (const [consumer, n] of Object.entries(per)) {
        expect(snap!.consumers).toContain(consumer);
        expect(Object.keys(n).sort()).toEqual([
          "callSites",
          "screens",
          "tests",
        ]);
      }
    }
  });

  it("is valid against its schema", () => {
    const schema = JSON.parse(
      readFileSync(join(DOCS, "data", "adoption.schema.json"), "utf8"),
    ) as Schema;
    expect(snap!.$schema).toBe("./adoption.schema.json");
    expect(validate(schema, snap, schema)).toEqual([]);
    // The validator is no rubber stamp: a planted path key, a negative count
    // and an unknown field each fail.
    const bad = JSON.parse(JSON.stringify(snap)) as Record<string, unknown>;
    (bad["components"] as Record<string, unknown>)["src/lib/x"] = {};
    bad["extra"] = 1;
    const first = Object.values(snap!.components)[0]!;
    const consumer = Object.keys(first)[0]!;
    (bad["components"] as Record<string, unknown>)["packages/z"] = {
      [consumer]: { callSites: -1, screens: 0, tests: 0 },
    };
    const errors = validate(schema, bad, schema);
    expect(errors.join("\n")).toMatch(/\$\.components: key "src\/lib\/x"/);
    expect(errors.join("\n")).toMatch(/\$: unknown key "extra"/);
    expect(errors.join("\n")).toMatch(/callSites: below 0/);
  });

  it.skipIf(!HAS_APP)(
    "is current for the app tree (pnpm kit:adoption) [app tree only]",
    () => {
      const fresh = withConsumer(
        snap,
        "app-1",
        measureApp(REPO),
        snap!.generated,
      );
      expect(
        staleKeys(snap!, fresh),
        "apps/docs/data/adoption.json is stale: run pnpm kit:adoption",
      ).toEqual([]);
    },
    60_000,
  );

  it("replaces one consumer and keeps the others", () => {
    const one = withConsumer(
      null,
      "app-2",
      {
        components: { "packages/x": { callSites: 1, screens: 1, tests: 0 } },
        names: { X: 1 },
      },
      "s1",
    );
    const two = withConsumer(
      one,
      "app-1",
      {
        components: { "packages/x": { callSites: 4, screens: 2, tests: 1 } },
        names: {},
      },
      "s2",
    );
    expect(two.consumers).toEqual(["app-1", "app-2"]);
    expect(two.components["packages/x"]).toEqual({
      "app-1": { callSites: 4, screens: 2, tests: 1 },
      "app-2": { callSites: 1, screens: 1, tests: 0 },
    });
    expect(two.names).toEqual({ X: { "app-2": 1 } });
    expect(two.generated).toBe("s2");
  });

  it("lets a consuming app's test count as the ladder's test rung", () => {
    const base = {
      hasStory: true,
      hasLocalTest: false,
      guards: [],
      callers: 3,
      gaps: 0,
    };
    expect(ladderRung(base)).toBe("noTest");
    expect(ladderRung({ ...base, consumerTests: 1 })).toBe("full");
  });
});

/**
 * The JSON Schema keywords adoption.schema.json uses, checked by hand (no
 * validator dependency for one file). A keyword this does not know fails, so
 * the schema cannot outgrow the check without the test saying so.
 */
type Schema = Record<string, unknown>;
const KNOWN = new Set([
  "$schema",
  "$defs",
  "$ref",
  "title",
  "description",
  "type",
  "required",
  "additionalProperties",
  "properties",
  "propertyNames",
  "pattern",
  "const",
  "minimum",
  "minLength",
  "items",
  "uniqueItems",
]);
function validate(
  schema: Schema,
  value: unknown,
  root: Schema,
  at = "$",
): string[] {
  const out: string[] = [];
  for (const k of Object.keys(schema))
    if (!KNOWN.has(k)) out.push(`${at}: schema keyword ${k} is not checked`);
  if (typeof schema["$ref"] === "string") {
    const name = schema["$ref"].replace("#/$defs/", "");
    const defs = root["$defs"] as Record<string, Schema>;
    return [...out, ...validate(defs[name]!, value, root, at)];
  }
  if ("const" in schema && value !== schema["const"])
    out.push(`${at}: not ${JSON.stringify(schema["const"])}`);
  const type = schema["type"];
  const isObject =
    typeof value === "object" && value !== null && !Array.isArray(value);
  if (type === "object" && !isObject) return [...out, `${at}: not an object`];
  if (type === "array" && !Array.isArray(value))
    return [...out, `${at}: not an array`];
  if (type === "string" && typeof value !== "string")
    return [...out, `${at}: not a string`];
  if (type === "integer" && !Number.isInteger(value))
    return [...out, `${at}: not an integer`];
  if (typeof value === "number" && typeof schema["minimum"] === "number")
    if (value < schema["minimum"])
      out.push(`${at}: below ${schema["minimum"]}`);
  if (typeof value === "string") {
    if (typeof schema["minLength"] === "number")
      if (value.length < schema["minLength"]) out.push(`${at}: too short`);
    if (typeof schema["pattern"] === "string")
      if (!new RegExp(schema["pattern"]).test(value))
        out.push(`${at}: ${JSON.stringify(value)} does not match`);
  }
  if (Array.isArray(value)) {
    if (schema["uniqueItems"] && new Set(value).size !== value.length)
      out.push(`${at}: items repeat`);
    if (schema["items"])
      value.forEach((v, i) =>
        out.push(
          ...validate(schema["items"] as Schema, v, root, `${at}[${i}]`),
        ),
      );
  }
  if (isObject) {
    const obj = value as Record<string, unknown>;
    for (const k of (schema["required"] as string[] | undefined) ?? [])
      if (!(k in obj)) out.push(`${at}: missing ${k}`);
    const props = (schema["properties"] as Record<string, Schema>) ?? {};
    const names = schema["propertyNames"] as Schema | undefined;
    const extra = schema["additionalProperties"];
    for (const [k, v] of Object.entries(obj)) {
      if (names && validate(names, k, root, at).length)
        out.push(`${at}: key ${JSON.stringify(k)} is not allowed`);
      if (props[k]) out.push(...validate(props[k], v, root, `${at}.${k}`));
      else if (extra === false)
        out.push(`${at}: unknown key ${JSON.stringify(k)}`);
      else if (typeof extra === "object" && extra !== null)
        out.push(...validate(extra as Schema, v, root, `${at}.${k}`));
    }
  }
  return out;
}
