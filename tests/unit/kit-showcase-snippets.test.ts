/**
 * "Compiles on first paste" (persona P3). Every entry's usage
 * snippet — at its defaults AND at every enumerated option of every select
 * control — is compiled by the Svelte compiler, and every import it states
 * must point at a real file that really exports the name.
 *
 * The entries are loaded exactly as the showcase loads them: through a Vite
 * server in SSR mode on the showcase's own config (no DB, no build).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { compile } from "svelte/compiler";
import type { ViteDevServer } from "vite";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "..", "..");
const CONFIG = join(REPO, "apps/docs/src/lib/kit/showcase/vite.config.ts");

/**
 * A Vite SSR load of every specimen makes this file take about 50 s on its own,
 * too slow for the lane people iterate with. It runs in the `atlas` CI
 * job and with `pnpm test:atlas:unit` (ATLAS_JOB=1); a plain
 * `pnpm test:fast` reports it skipped.
 */
const RUN = process.env["ATLAS_JOB"] === "1";

type Entry =
  import("../../apps/docs/src/lib/kit/showcase/contract").ShowcaseEntry;
let server: ViteDevServer;
let entries: Entry[] = [];
let snippetFor: typeof import("../../apps/docs/src/lib/kit/showcase/contract").snippetFor;
let defaultArgs: typeof import("../../apps/docs/src/lib/kit/showcase/contract").defaultArgs;

beforeAll(async () => {
  if (!RUN) return;
  ensureKitGen(REPO);
  const { createServer } = await import("vite");
  process.env["SHOWCASE_MANIFEST_PASS"] = "1";
  server = await createServer({
    configFile: CONFIG,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const reg = await server.ssrLoadModule(
    join(REPO, "apps/docs/src/lib/kit/showcase/registry-eager.ts"),
  );
  const con = await server.ssrLoadModule(
    join(REPO, "apps/docs/src/lib/kit/showcase/contract.ts"),
  );
  entries = reg["ENTRIES"] as Entry[];
  snippetFor = con["snippetFor"];
  defaultArgs = con["defaultArgs"];
}, 120_000);

afterAll(async () => {
  await server?.close();
  delete process.env["SHOWCASE_MANIFEST_PASS"];
});

/**
 * Engine parts with a page but no public package entry (DateCalendar is not
 * exported, see tests/unit/aurora-imports-codemod.test.ts): their snippets
 * cannot be pasted into an app, so they are not compiled or type-checked.
 */
const INTERNAL_PARTS = new Set(["date-calendar"]);

/** $lib/x/y.js → the file on disk (.ts / .svelte.ts / as written). */
function resolveImport(spec: string): string | null {
  if (!spec.startsWith("$lib/")) return spec; // packages: resolved by node, checked by the build
  const base = join(REPO, "src/lib", spec.slice(5));
  for (const c of [
    base,
    base.replace(/\.js$/, ".ts"),
    base.replace(/\.js$/, ".svelte.ts"),
  ])
    if (existsSync(c)) return c;
  return null;
}

function checkImports(code: string): string[] {
  const bad: string[] = [];
  for (const m of code.matchAll(
    /import\s+(?:\*\s+as\s+(\w+)|\{([^}]+)\}|(\w+))\s+from\s+"([^"]+)"/g,
  )) {
    const [, ns, named, def, spec] = m;
    const file = resolveImport(spec!);
    if (!file) {
      bad.push(`${spec}: no such file`);
      continue;
    }
    if (!spec!.startsWith("$lib/") || ns || def) continue;
    const src = readFileSync(file, "utf8");
    for (const name of named!
      .split(",")
      .map((s) => s.trim().replace(/^type\s+/, ""))
      .filter(Boolean)) {
      if (!new RegExp(`\\b${name}\\b`).test(src))
        bad.push(`${spec}: does not export ${name}`);
    }
  }
  return bad;
}

describe.skipIf(!RUN)(
  "usage snippets compile on first paste [atlas job only]",
  () => {
    it("loaded the entries", () => {
      expect(entries.length).toBeGreaterThan(0);
    });

    it("every snippet compiles, at defaults and at every enumerated option", () => {
      const failures: string[] = [];
      let compiled = 0;
      for (const e of entries) {
        if (INTERNAL_PARTS.has(e.id)) continue;
        const variants: Record<
          string,
          string | number | boolean | undefined
        >[] = [defaultArgs(e)];
        for (const [k, c] of Object.entries(e.controls ?? {})) {
          if (c.type === "select")
            for (const o of c.options)
              variants.push({ ...defaultArgs(e), [k]: o });
          if (c.type === "boolean")
            variants.push({ ...defaultArgs(e), [k]: !c.default });
        }
        for (const args of variants) {
          const code = snippetFor(e, args);
          try {
            compile(code, { filename: `${e.id}.svelte`, generate: "client" });
            compiled++;
          } catch (err) {
            failures.push(
              `${e.id} ${JSON.stringify(args)}: ${(err as Error).message.split("\n")[0]}`,
            );
          }
          for (const b of checkImports(code)) failures.push(`${e.id}: ${b}`);
        }
      }
      expect([...new Set(failures)]).toEqual([]);
      expect(compiled).toBeGreaterThan(entries.length);
    });

    it("snippets leave out defaults: the default snippet carries no prop equal to its default", () => {
      const b = entries.find((x) => x.id === "button")!;
      const code = snippetFor(b, {
        ...defaultArgs(b),
        size: "md",
        variant: "primary",
      });
      expect(code).not.toContain('size="md"');
      expect(code).not.toContain('variant="primary"');
      expect(
        snippetFor(b, { ...defaultArgs(b), variant: "secondary" }),
      ).toContain('variant="secondary"');
    });

    /**
     * Types, not only syntax: every snippet is written to a
     * scratch folder and checked by svelte-check against the kit's own
     * tsconfig (packages/svelte/tsconfig.json, which moves with the kit). A prop the component does not have, a union value it does not
     * accept, or a name the snippet never declares fails here, the way it
     * would fail in the app.
     */
    it("every snippet type-checks against the component's real API", () => {
      // Inside the docs app, which declares what the snippets import (the
      // icons, the toaster) and svelte-check.
      const docs = join(REPO, "apps/docs");
      // `$app/*` is typed by @sveltejs/kit, which the kit package declares:
      // its type file is read from there, so the docs app need not declare
      // SvelteKit for a check.
      const kitTypes = join(
        dirname(
          createRequire(join(REPO, "packages/svelte/package.json")).resolve(
            "@sveltejs/kit/package.json",
          ),
        ),
        "types/index.d.ts",
      );
      const dir = join(docs, "storybook-static/.snippet-check");
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      // The kit's own compiler options and ambient types ($app/* through
      // @sveltejs/kit's type file, vite/client); no file of the application. Only the
      // snippet files themselves are reported on below.
      writeFileSync(
        join(dir, "tsconfig.json"),
        JSON.stringify({
          extends: "../../../../packages/svelte/tsconfig.json",
          compilerOptions: { types: ["vite/client"] },
          include: [
            "./*.svelte",
            "../../src/lib/kit/showcase/env.d.ts",
            kitTypes,
          ],
          exclude: [],
        }),
      );
      const seen = new Set<string>();
      for (const e of entries) {
        if (INTERNAL_PARTS.has(e.id)) continue;
        const variants: Record<
          string,
          string | number | boolean | undefined
        >[] = [defaultArgs(e)];
        for (const [k, c] of Object.entries(e.controls ?? {})) {
          if (c.type === "select")
            for (const o of c.options)
              variants.push({ ...defaultArgs(e), [k]: o });
          if (c.type === "boolean")
            variants.push({ ...defaultArgs(e), [k]: !c.default });
        }
        variants.forEach((args, i) => {
          const code = snippetFor(e, args);
          if (seen.has(code)) return;
          seen.add(code);
          writeFileSync(join(dir, `${e.id}-${i}.svelte`), code);
        });
      }
      let out: string;
      try {
        out = execFileSync(
          "pnpm",
          [
            "exec",
            "svelte-check",
            "--tsconfig",
            join(dir, "tsconfig.json"),
            "--output",
            "machine",
            "--threshold",
            "error",
          ],
          { cwd: docs, encoding: "utf8" },
        );
      } catch (err) {
        out = String((err as { stdout?: string }).stdout ?? err);
      }
      const errors = out
        .split("\n")
        .filter((l) => l.includes(" ERROR ") && l.includes(".snippet-check/"))
        .map((l) =>
          l
            .replace(/^\d+ ERROR /, "")
            .replace(/storybook-static\/\.snippet-check\//, ""),
        );
      expect(errors).toEqual([]);
    }, 180_000);
  },
);
