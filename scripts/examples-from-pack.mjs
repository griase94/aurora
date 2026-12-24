#!/usr/bin/env node
/**
 * Aurora's consumer fixtures, installed from the packed tarballs instead of
 * the workspace: what a consumer outside this repository installs,
 * `dist/` and `publishConfig.exports` included, so the CSS entry's
 * `@source "../"` scans the built package rather than its sources.
 *
 *   pnpm aurora:pack --keep           tarballs into packages/<name>/
 *   node scripts/examples-from-pack.mjs [out]
 *   EXAMPLES_ROOT=<out> pnpm test:examples
 *
 * Each fixture (its tracked files) is copied to `<out>/<name>` (default: a
 * fresh folder under the system temp directory), its two Aurora
 * dependencies point at the tarballs (the svelte package's own dependency
 * on the tokens through an override), every other direct dependency is
 * pinned to the version the workspace installed, and it is installed
 * outside the workspace and built. Prints `<out>`.
 *
 * A local proof, and the shape of the extraction's consumers job (plan
 * section 5): the pull-request check builds the fixtures from the workspace
 * (`pnpm examples:build`), which needs no second install.
 */
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packageManager } from "./lib/packages.mjs";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const FIXTURES = ["sveltekit", "vite", "hostile"];
const TARBALLS = {
  "@aurora/svelte": join(
    REPO,
    "packages/svelte/griase94-aurora-svelte-0.0.0.tgz",
  ),
  "@aurora/tokens": join(
    REPO,
    "packages/tokens/griase94-aurora-tokens-0.0.0.tgz",
  ),
};

/** @param {string} cmd @param {string[]} args @param {string} cwd */
const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: "inherit" });

for (const [name, tgz] of Object.entries(TARBALLS))
  if (!existsSync(tgz)) {
    console.error(
      `examples-from-pack: no tarball for ${name} at ${tgz}; run \`pnpm aurora:pack --keep\` first`,
    );
    process.exit(1);
  }

const out = resolve(
  process.argv[2] ?? mkdtempSync(join(tmpdir(), "aurora-examples-")),
);
mkdirSync(out, { recursive: true });

for (const name of FIXTURES) {
  const from = join(REPO, "examples", name);
  const to = join(out, name);
  const files = execFileSync("git", ["ls-files", `examples/${name}`], {
    cwd: REPO,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  for (const f of files) {
    const dest = join(to, f.slice(`examples/${name}/`.length));
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(REPO, f), dest);
  }
  const pkg = JSON.parse(readFileSync(join(to, "package.json"), "utf8"));
  for (const section of ["dependencies", "devDependencies"])
    for (const dep of Object.keys(pkg[section] ?? {})) {
      if (dep in TARBALLS) {
        pkg[section][dep] =
          `file:${TARBALLS[/** @type {keyof typeof TARBALLS} */ (dep)]}`;
        continue;
      }
      const installed = join(from, "node_modules", dep, "package.json");
      pkg[section][dep] = JSON.parse(readFileSync(installed, "utf8")).version;
    }
  pkg.packageManager = packageManager();
  pkg.pnpm = {
    overrides: {
      "@griase94/aurora-tokens": pkg.dependencies["@aurora/tokens"],
    },
  };
  writeFileSync(join(to, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  run("pnpm", ["install", "--ignore-workspace", "--prefer-offline"], to);
  run("pnpm", ["run", "build"], to);
}
console.log(out);
