// @vitest-environment node
/**
 * Aurora's public entry points: the barrels a consumer imports instead of
 * reaching into a folder (the engines' future package subpaths `/date`,
 * `/money` and `/query`, motion and the node actions).
 *
 * The app itself imports the modules directly, so before the barrels existed nothing
 * imported these barrels, and a change to one made every suite run in full
 * (the selection engine's "unreached source" rule). This test is what reaches
 * them now, and it checks what a barrel promises:
 *
 * - it loads in Node, without a DOM (the engines are framework-free, and
 *   server code prints money and mail through them), and every name it
 *   exports has a value;
 * - an engine, motion and the actions: every runtime export of every module
 *   beside the barrel is the barrel's export too, the same value (an
 *   `export *` whose name collides with another is dropped without a word
 *   at runtime);
 *
 * The application's mail layer has its own barrel and its own half of this
 * guard: public-entries.app.test.ts.
 */
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as actions from "@aurora/svelte/actions";
import * as date from "@aurora/svelte/date";
import * as money from "@aurora/svelte/money";
import * as query from "@aurora/svelte/query";
import * as motion from "@aurora/svelte/motion";

const ROOT = resolve(__dirname, "../..");

type Barrel = {
  dir: string;
  exports: Record<string, unknown>;
  /** `all`: every runtime export beside it; `components`: every .svelte. */
  complete: "all" | "components";
  /** Modules beside the barrel it leaves out on purpose, with the reason. */
  internal?: Record<string, string>;
};

const BARRELS: Barrel[] = [
  {
    dir: "packages/svelte/src/lib/engines/date",
    exports: date,
    complete: "all",
  },
  {
    dir: "packages/svelte/src/lib/engines/money",
    exports: money,
    complete: "all",
  },
  {
    dir: "packages/svelte/src/lib/engines/query",
    exports: query,
    complete: "all",
    internal: {
      "limits.ts": "the codec and the money filter share it; no app reads it",
    },
  },
  { dir: "packages/svelte/src/lib/motion", exports: motion, complete: "all" },
  { dir: "packages/svelte/src/lib/actions", exports: actions, complete: "all" },
];

/** Runtime modules beside the barrel, as paths relative to its folder. */
function besides(dir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string) => {
    for (const e of readdirSync(join(ROOT, dir, rel), {
      withFileTypes: true,
    })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(p);
      else if (
        /\.(ts|svelte)$/.test(e.name) &&
        p !== "index.ts" &&
        !/\.(test|spec)\.ts$|\.d\.ts$|\.(stories|showcase|demo)\.svelte$/.test(
          e.name,
        )
      )
        out.push(p);
    }
  };
  walk("");
  return out.sort();
}

// Every module of the barrels' folders, loaded on demand (Vite resolves the
// `.svelte` ones through the SvelteKit plugin, as for any other test).
const modules = import.meta.glob<Record<string, unknown>>([
  "/packages/svelte/src/lib/engines/{date,money,query}/**/*.ts",
  "/packages/svelte/src/lib/motion/**/*.ts",
  "/packages/svelte/src/lib/actions/**/*.ts",
]);

describe("Aurora's public entry points", () => {
  for (const b of BARRELS) {
    describe(b.dir, () => {
      it("loads in Node, and every name it exports has a value", () => {
        const names = Object.keys(b.exports);
        expect(names.length).toBeGreaterThan(0);
        expect(names.filter((n) => b.exports[n] === undefined)).toEqual([]);
      });

      it(
        b.complete === "all"
          ? "exports every runtime export of every module beside it, the same value"
          : "exports every component and template beside it under its file name",
        async () => {
          const missing: string[] = [];
          for (const rel of besides(b.dir)) {
            if (rel in (b.internal ?? {})) continue;
            const svelte = rel.endsWith(".svelte");
            if (b.complete === "components" && !svelte) continue;
            const load = modules[`/${b.dir}/${rel}`];
            expect(
              load,
              `${b.dir}/${rel} is not in this test's glob`,
            ).toBeDefined();
            const mod = await load!();
            if (svelte) {
              const name = rel
                .split("/")
                .pop()!
                .replace(/\.svelte$/, "");
              if (b.exports[name] !== mod["default"])
                missing.push(`${rel} as ${name}`);
              continue;
            }
            for (const [name, value] of Object.entries(mod)) {
              if (b.exports[name] !== value) missing.push(`${rel}: ${name}`);
            }
          }
          expect(
            missing,
            `exported beside ${b.dir}/index.ts but not by it: export it, or list it as internal with the reason`,
          ).toEqual([]);
        },
      );

      it("lists as internal only modules that still exist", () => {
        const all = new Set(besides(b.dir));
        for (const rel of Object.keys(b.internal ?? {})) {
          expect(all.has(rel), `${b.dir}/${rel} is listed but gone`).toBe(true);
        }
      });
    });
  }
});

/**
 * The names a docs site or an app reads from a component entry besides the
 * component: the shipped default of a public prop and the names it takes (the
 * type of a public prop is importable, so a vendored copy of the default can
 * never go stale). A name dropped from its entry fails here, not in a
 * consumer's type check. The comparison knobs (the props marked `@studio`)
 * are not here: they live on the unstable `studio-looks` entry, below.
 */
describe("the shipped looks are importable from the family entries", () => {
  it.each([
    [
      "@aurora/svelte/date-field",
      () => import("@aurora/svelte/date-field"),
      ["DATE_ENGINE", "HERO_DATE_ANATOMY"],
    ],
    [
      "@aurora/svelte/smart-field",
      () => import("@aurora/svelte/smart-field"),
      ["SUGG_LEAD_ON_INVALID"],
    ],
    [
      "@aurora/svelte/switch",
      () => import("@aurora/svelte/switch"),
      ["SWITCH_THUMB_GLYPH"],
    ],
    [
      "@aurora/svelte/segmented-control",
      () => import("@aurora/svelte/segmented-control"),
      ["SEGMENT_CHIP"],
    ],
    [
      "@aurora/svelte/entity-row",
      () => import("@aurora/svelte/entity-row"),
      ["ENTITY_ROW_PHONE_LAYOUT", "useEntityRowPhoneLayout"],
    ],
  ] as const)(
    "%s",
    async (_entry, load, names) => {
      const mod = (await load()) as Record<string, unknown>;
      for (const n of names)
        expect(mod[n], `${n} is not exported by its entry`).toBeDefined();
      // a cold load of a component entry compiles its whole family
    },
    30_000,
  );
});

/**
 * The unstable entry that holds the comparison knobs: the names the `@studio`
 * props take and the look each field ships with. Not API, but specimen
 * pages import it, so a dropped name fails here.
 */
describe("the studio-looks entry holds the comparison knobs", () => {
  it("exports each shipped look, and none of the stable names live there", async () => {
    const mod = (await import("@aurora/svelte/studio-looks")) as Record<
      string,
      unknown
    >;
    for (const n of [
      "PROBLEM_LOOK",
      "problemTone",
      "MONEY_COMPOSING",
      "MONEY_HERO_TAP",
      "MONEY_INVALID_FIGURE",
      "MONEY_SIGN_PLACE",
      "MONEY_SUM_INK",
      "MONEY_SUM_PLACE",
      "DATE_STATUS_AT",
    ])
      expect(mod[n], `${n} is not exported by studio-looks`).toBeDefined();
    // a real prop's name stays on the stable entry
    expect(mod["HERO_DATE_ANATOMY"]).toBeUndefined();
    expect(mod["DATE_ENGINE"]).toBeUndefined();
  }, 30_000);

  it("the stable component entries no longer export a knob", async () => {
    const smart = (await import("@aurora/svelte/smart-field")) as Record<
      string,
      unknown
    >;
    expect(smart["PROBLEM_LOOK"]).toBeUndefined();
    const money = (await import("@aurora/svelte/money-field")) as Record<
      string,
      unknown
    >;
    expect(money["MONEY_SUM_INK"]).toBeUndefined();
    const date = (await import("@aurora/svelte/date-field")) as Record<
      string,
      unknown
    >;
    expect(date["DATE_STATUS_AT"]).toBeUndefined();
    expect(date["HERO_DATE_ANATOMY"]).toBeDefined();
  }, 30_000);
});
