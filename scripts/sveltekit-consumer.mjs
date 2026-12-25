#!/usr/bin/env node
/**
 * The SvelteKit consumer lane: `examples/sveltekit` installed from the packed
 * tarballs on one SvelteKit major, outside the workspace, and built. The
 * router adapter (`@aurora/svelte/sveltekit`) is the one Aurora entry that
 * imports SvelteKit; its unit tests mock `$app/*`, so only a real app shows
 * whether it works on a given major. tests/sveltekit/ then drives the built
 * app (`playwright.sveltekit.config.ts`).
 *
 *   pnpm aurora:pack --out "$TMPDIR/aurora-pack"
 *   node scripts/sveltekit-consumer.mjs "$TMPDIR/aurora-pack" 3 "$TMPDIR/aurora-sveltekit-3"
 *   SVELTEKIT_CONSUMER="$TMPDIR/aurora-sveltekit-3" pnpm test:sveltekit
 *
 * `<out>` must lie outside the repository (it is emptied first, and inside
 * the checkout Node would find the workspace's node_modules and hide a
 * dependency the tarballs forgot).
 *
 * SvelteKit, its adapter and Svelte come from MAJORS below (each major with
 * the Svelte it needs); every other direct dependency is pinned to the
 * version the workspace installed for the fixture, so the lanes differ only
 * in SvelteKit. The two Aurora packages and every sibling they depend on
 * point at the tarballs (`file:`, plus an override per package, as an app's
 * `pin()` writes them). `pnpm install --frozen-lockfile` must have run in the
 * workspace first. Prints the consumer's directory.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packageManager, parseName } from "./lib/packages.mjs";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const FIXTURE = "examples/sveltekit";

/**
 * What each SvelteKit major is tested with: kit 3 at the version the
 * workspace develops with (and the workspace's Svelte, which kit 3 needs at
 * ^5.57.1); kit 2 at its last release with Svelte 5.55.8, the last patch at
 * the floor of the package's Svelte peer range, so an app that has not moved
 * Svelte on is covered too (every night, and on the pull requests the
 * lane's selection reaches). Raise these by hand.
 * @type {Record<string, Record<string, string>>}
 */
export const MAJORS = {
  2: {
    "@sveltejs/kit": "2.70.4",
    "@sveltejs/adapter-node": "5.5.8",
    svelte: "5.55.8",
  },
  3: {
    "@sveltejs/kit": "3.5.3",
    "@sveltejs/adapter-node": "6.0.7",
  },
};

/**
 * What an older major needs besides the fixture's own files, which follow
 * kit 3 (`sv migrate sveltekit-3`): kit 2 reads its configuration from
 * svelte.config.js (kit 3 refuses one and takes kit.config.js through the
 * Vite plugin, vite.config.ts) and its tsconfig.json extends the generated
 * `.svelte-kit/tsconfig.json` (kit 3: `$app/tsconfig`).
 * @type {Record<string, { drop: string[], write: Record<string, string> }>}
 */
export const MIGRATED = {
  2: {
    drop: [],
    write: {
      "svelte.config.js": [
        "// Kit 2 reads its configuration here; the options live in kit.config.js.",
        'import { kit, svelte } from "./kit.config.js";',
        "",
        "export default { ...svelte, kit };",
        "",
      ].join("\n"),
      "tsconfig.json":
        JSON.stringify(
          {
            extends: "./.svelte-kit/tsconfig.json",
            compilerOptions: { strict: true, skipLibCheck: true },
          },
          null,
          2,
        ) + "\n",
    },
  },
};

/**
 * The consumer's package.json: the fixture's, with the Aurora packages on the
 * tarballs, the major's SvelteKit, and every other dependency at `installed`.
 * @template {{ dependencies?: Record<string, string>, devDependencies?: Record<string, string> }} T
 * @param {T} fixture
 * @param {{ major: string, tarballs: Record<string, string>, installed: (dep: string) => string }} opts
 *   `tarballs`: package name (`@<scope>/aurora-<name>`) to its file name
 * @returns {T & { packageManager: string, pnpm: { overrides: Record<string, string> } }}
 */
export function consumerPackage(fixture, { major, tarballs, installed }) {
  const kit = MAJORS[major];
  if (!kit)
    throw new Error(
      `no SvelteKit major ${major}; known: ${Object.keys(MAJORS).join(", ")}`,
    );
  /** @type {Record<string, string>} */
  const byShortName = {};
  for (const [full, file] of Object.entries(tarballs)) {
    const p = parseName(full);
    if (!p) throw new Error(`${full} is not @<scope>/aurora-<name>`);
    byShortName[`@aurora/${p.name}`] = `file:./${file}`;
  }
  const pkg = structuredClone(fixture);
  for (const section of /** @type {const} */ ([
    "dependencies",
    "devDependencies",
  ]))
    for (const dep of Object.keys(pkg[section] ?? {})) {
      const deps = /** @type {Record<string, string>} */ (pkg[section]);
      if (dep.startsWith("@aurora/")) {
        const target = byShortName[dep];
        if (!target) throw new Error(`no tarball for ${dep}`);
        deps[dep] = target;
      } else deps[dep] = kit[dep] ?? installed(dep);
    }
  for (const dep of Object.keys(kit)) {
    const listed =
      dep in (pkg.dependencies ?? {}) || dep in (pkg.devDependencies ?? {});
    if (!listed) throw new Error(`${FIXTURE} does not list ${dep}`);
  }
  return {
    ...pkg,
    packageManager: packageManager(),
    pnpm: {
      overrides: Object.fromEntries(
        Object.entries(tarballs).map(([full, file]) => [
          full,
          `file:./${file}`,
        ]),
      ),
    },
  };
}

function main() {
  const [dir, major, outArg] = process.argv.slice(2);
  if (!dir || !major || !outArg) {
    console.error(
      "usage: sveltekit-consumer.mjs <dir-with-tarballs> <kit-major> <out>",
    );
    process.exit(2);
  }
  const abs = resolve(dir);
  const files = readdirSync(abs).filter((f) => f.endsWith(".tgz"));
  if (!files.length) throw new Error(`no tarballs in ${abs}`);
  /** @type {Record<string, string>} */
  const tarballs = {};
  for (const f of files) {
    const manifest = JSON.parse(
      execFileSync("tar", ["-xzOf", join(abs, f), "package/package.json"], {
        encoding: "utf8",
      }),
    );
    tarballs[manifest.name] = f;
  }

  const out = resolve(outArg);
  const rel = relative(REPO, out);
  if (!rel.startsWith("..") && !isAbsolute(rel))
    throw new Error(`<out> must lie outside the repository: ${out}`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const tracked = execFileSync("git", ["ls-files", FIXTURE], {
    cwd: REPO,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const migrated = MIGRATED[major] ?? { drop: [], write: {} };
  const dropped = new Set(migrated.drop);
  for (const f of tracked) {
    if (dropped.has(f.slice(FIXTURE.length + 1))) continue;
    const dest = join(out, f.slice(FIXTURE.length + 1));
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(REPO, f), dest);
  }
  for (const [f, text] of Object.entries(migrated.write))
    writeFileSync(join(out, f), text);
  // The tarballs sit inside the project, as in consumer-smoke.mjs: short
  // `file:` paths wherever the checkout is.
  for (const f of files) copyFileSync(join(abs, f), join(out, f));

  const fixture = JSON.parse(
    readFileSync(join(REPO, FIXTURE, "package.json"), "utf8"),
  );
  const pkg = consumerPackage(fixture, {
    major,
    tarballs,
    installed: (dep) => {
      const manifest = join(REPO, FIXTURE, "node_modules", dep, "package.json");
      try {
        return JSON.parse(readFileSync(manifest, "utf8")).version;
      } catch {
        throw new Error(
          `${dep} is not installed in ${FIXTURE}; run \`pnpm install --frozen-lockfile\` first`,
        );
      }
    },
  });
  writeFileSync(join(out, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  run("pnpm", ["install", "--ignore-workspace"], out);
  run("pnpm", ["run", "build"], out);
  const kitVersion = JSON.parse(
    readFileSync(join(out, "node_modules/@sveltejs/kit/package.json"), "utf8"),
  ).version;
  if (!kitVersion.startsWith(`${major}.`))
    throw new Error(
      `installed @sveltejs/kit ${kitVersion}, not major ${major}`,
    );
  console.log(`sveltekit-consumer: built on @sveltejs/kit ${kitVersion}`);
  console.log(out);
}

/** Runs a command with its output shown; throws a one-line error on failure. */
function run(
  /** @type {string} */ cmd,
  /** @type {string[]} */ args,
  /** @type {string} */ cwd,
) {
  try {
    execFileSync(cmd, args, { cwd, stdio: "inherit" });
  } catch (e) {
    const status = /** @type {{ status?: number }} */ (e).status;
    throw new Error(`${cmd} ${args[0]} failed (exit ${status ?? "?"})`, {
      cause: e,
    });
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
