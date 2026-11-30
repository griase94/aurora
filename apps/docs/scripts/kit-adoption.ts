/**
 * `pnpm kit:adoption`: the adoption snapshot, apps/docs/data/adoption.json.
 *
 * kit:gen measures the kit on its own trees. How much real apps use each
 * component (the status ladder's callers rung) is DATA the kit reads, written
 * here from a consuming app's tree: per kit target and per consumer, the
 * number of the app's files that import it (kit:gen's caller rule), the
 * distinct route folders among them, and the app's tests that import it. Per
 * component name, the call sites alone (Atlas grades a component of a shared
 * folder by its name).
 *
 * No path, no app name and no route string is written: a consumer is
 * `app-1`, a route folder is only counted.
 *
 * Usage (the monorepo's root script passes both):
 *   KIT_APP_ROOT=<app> tsx apps/docs/scripts/kit-adoption.ts --generated <stamp> [--consumer app-1] [--check]
 * `--check` writes nothing and exits 1 when the file differs from the app.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync as exists, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { exportsOf, guardsByFolder, kitTargets, usage } from "./kit-gen.js";
import { format, resolveConfig } from "prettier";
import { REPO } from "./kit-roots.js";
import {
  ADOPTION_PATH,
  appRoot,
  inKit,
  readAdoption,
  repoPath,
  type AdoptionCount,
  type AdoptionSnapshot,
} from "./kit-roots.js";

export const SCHEMA = "./adoption.schema.json";

/** What one app does with the kit, as counts. */
export interface AppAdoption {
  components: Record<string, AdoptionCount>;
  names: Record<string, number>;
}

/** The route folder a file of the app sits in, or null outside its routes. */
function routeFolder(path: string, routes: string): string | null {
  if (!path.startsWith(`${routes}/`)) return null;
  return dirname(path.slice(routes.length + 1));
}

const pascal = (stem: string) =>
  stem
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join("");

/**
 * Every name a kit target hands out: its entry's exports and the stem of each
 * component file in it. Only these names are written: an app's own
 * components share the import scan, and their names stay out of the file.
 */
export function kitNames(targets: string[] = kitTargets(null)): Set<string> {
  const out = new Set<string>();
  for (const t of targets) {
    for (const n of exportsOf(t)) out.add(n);
    const abs = join(REPO, t);
    if (t.endsWith(".svelte")) out.add(basename(t, ".svelte"));
    else if (exists(abs) && statSync(abs).isDirectory())
      for (const f of readdirSync(abs))
        if (
          f.endsWith(".svelte") &&
          !/\.(stories|showcase|demo|test)\.svelte$/.test(f)
        )
          out.add(pascal(basename(f, ".svelte")));
  }
  return out;
}

/**
 * Measure one app (absolute root). Only kit targets are keyed; only the app's
 * own files count: the kit's trees and its root tests (kit.config.json
 * `rootTests`) are the kit's, so the counts are the same wherever the app's
 * checkout sits.
 */
export function measureApp(app: string): AppAdoption {
  const { byName, byTarget } = usage(app);
  const guards = guardsByFolder(app);
  const routes = repoPath(resolve(app, "src", "routes"));
  const kit = kitTargets(null);
  const components: Record<string, AdoptionCount> = {};
  for (const target of kit) {
    const callers = [...(byTarget.get(target) ?? [])].filter((f) => !inKit(f));
    const tests = (guards.get(target) ?? []).filter((f) => !inKit(f));
    if (!callers.length && !tests.length) continue;
    components[target] = {
      callSites: callers.length,
      screens: new Set(
        callers
          .map((f) => routeFolder(f, routes))
          .filter((d): d is string => d !== null),
      ).size,
      tests: tests.length,
    };
  }
  const names: Record<string, number> = {};
  const ours = kitNames(kit);
  for (const row of byName) {
    if (!ours.has(row.component)) continue;
    const n = row.callers.filter((f) => !inKit(f)).length;
    if (n) names[row.component] = n;
  }
  return { components, names };
}

/** The snapshot with one consumer's counts replaced, others kept, keys sorted. */
export function withConsumer(
  prev: AdoptionSnapshot | null,
  consumer: string,
  measured: AppAdoption,
  generated: string,
): AdoptionSnapshot {
  const components: AdoptionSnapshot["components"] = {};
  const names: NonNullable<AdoptionSnapshot["names"]> = {};
  for (const [target, per] of Object.entries(prev?.components ?? {})) {
    const { [consumer]: _old, ...rest } = per;
    if (Object.keys(rest).length) components[target] = rest;
  }
  for (const [name, per] of Object.entries(prev?.names ?? {})) {
    const { [consumer]: _old, ...rest } = per;
    if (Object.keys(rest).length) names[name] = rest;
  }
  for (const [target, c] of Object.entries(measured.components))
    components[target] = { ...components[target], [consumer]: c };
  for (const [name, n] of Object.entries(measured.names))
    names[name] = { ...names[name], [consumer]: n };
  const sortKeys = <T>(o: Record<string, T>): Record<string, T> =>
    Object.fromEntries(
      Object.keys(o)
        .sort()
        .map((k) => [k, o[k]!]),
    );
  return {
    $schema: SCHEMA,
    schemaVersion: 1,
    generated,
    consumers: [...new Set([...(prev?.consumers ?? []), consumer])].sort(),
    components: sortKeys(
      Object.fromEntries(
        Object.entries(components).map(([k, v]) => [k, sortKeys(v)]),
      ),
    ),
    names: sortKeys(
      Object.fromEntries(
        Object.entries(names).map(([k, v]) => [k, sortKeys(v)]),
      ),
    ),
  };
}

/** The counts two snapshots disagree on (the stamp is not compared). */
export function staleKeys(a: AdoptionSnapshot, b: AdoptionSnapshot): string[] {
  const out: string[] = [];
  for (const field of ["components", "names"] as const) {
    const x = a[field] ?? {};
    const y = b[field] ?? {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)]))
      if (JSON.stringify(x[k]) !== JSON.stringify(y[k]))
        out.push(`${field}.${k}`);
  }
  return out.sort();
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const app = appRoot();
  if (!app) {
    console.error(
      "kit:adoption reads a consuming app: set KIT_APP_ROOT to a folder with a src/ (the monorepo's root script does)",
    );
    process.exit(2);
  }
  const consumer = arg("consumer") ?? "app-1";
  if (!/^app-\d+$/.test(consumer)) {
    console.error(`kit:adoption: a consumer id is app-<n>, got ${consumer}`);
    process.exit(2);
  }
  const prev = readAdoption();
  const measured = measureApp(app);
  if (process.argv.includes("--check")) {
    const fresh = withConsumer(prev, consumer, measured, prev?.generated ?? "");
    const stale = prev ? staleKeys(prev, fresh) : ["(no snapshot)"];
    if (stale.length) {
      console.error(
        `kit:adoption: ${repoPath(ADOPTION_PATH)} is stale for ${stale.length} key(s): ${stale.slice(0, 10).join(", ")}; run pnpm kit:adoption`,
      );
      process.exit(1);
    }
    console.log(`kit:adoption: ${repoPath(ADOPTION_PATH)} is current`);
    return;
  }
  const generated = arg("generated");
  if (!generated) {
    console.error(
      "kit:adoption: pass --generated <stamp> (a date or a commit)",
    );
    process.exit(2);
  }
  const next = withConsumer(prev, consumer, measured, generated);
  // Unchanged counts keep the file (and its stamp) as it is.
  if (!prev || staleKeys(prev, next).length) {
    mkdirSync(dirname(ADOPTION_PATH), { recursive: true });
    writeFileSync(
      ADOPTION_PATH,
      await format(JSON.stringify(next, null, 2), {
        ...(await resolveConfig(ADOPTION_PATH)),
        parser: "json",
      }),
    );
  }
  console.log(
    `kit:adoption -> ${repoPath(ADOPTION_PATH)}  ${consumer}: ${Object.keys(measured.components).length} targets, ${Object.keys(measured.names).length} names`,
  );
}

if (
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
