/**
 * Where an app gets the packages from, decided once for everything that tells
 * it: the agent index (apps/docs/scripts/kit-package.ts) and the Atlas install
 * page (apps/docs/src/lib/kit/showcase/install.ts). On its own, with no node
 * import: the Atlas bundles it for the browser.
 *
 * The three channels: `workspace` (a `private` build, not released),
 * `release-assets` (the tarballs of a GitHub release, the way
 * docs/CONSUMING.md describes) and `npm` (the registry). A release is
 * distributed as assets unless the release workflow also publishes it to npm;
 * the release build says so by setting `AURORA_NPM_PUBLISH` to the same
 * repository variable the npm job runs on (`vars.NPM_PUBLISH`).
 */
import { tarballName } from "./tarball-name.mjs";

/** The variable the release build sets to `vars.NPM_PUBLISH`. */
export const NPM_PUBLISH_ENV = "AURORA_NPM_PUBLISH";

/** @typedef {"workspace" | "release-assets" | "npm"} Channel */

/**
 * Whether the release also goes to npm. Compared the way the workflow's own
 * `vars.NPM_PUBLISH == 'true'` is: GitHub expressions ignore case, so `True`
 * runs the npm job as well.
 */
export function npmPublishFromEnv(
  /** @type {Record<string, string | undefined>} */ env = process.env,
) {
  return (env[NPM_PUBLISH_ENV] ?? "").trim().toLowerCase() === "true";
}

/**
 * The channel of a build: `private` packages are the workspace, a release is
 * assets unless the npm switch is on.
 * @returns {Channel}
 */
export function channelOf(
  /** @type {{ workspace: boolean, npm: boolean }} */ { workspace, npm },
) {
  return workspace ? "workspace" : npm ? "npm" : "release-assets";
}

/** `owner/repo` from a package.json `repository` (`git+https://github.com/<owner>/<repo>.git`). */
export function repositoryOf(
  /** @type {{ name: string, repository?: { url?: string } }} */ pkg,
) {
  const m = /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(
    pkg.repository?.url ?? "",
  );
  if (!m) throw new Error(`${pkg.name} names no GitHub repository`);
  return /** @type {string} */ (m[1]);
}

/**
 * The `package.json` entries docs/CONSUMING.md prescribes for a release
 * distributed as assets: each package under its alias by release URL, and an
 * override per package so a sibling never resolves from the registry.
 */
export function releaseAssetEntries(
  /** @type {string} */ repository,
  /** @type {{ alias: string, name: string, version: string }[]} */ packages,
) {
  const url = (/** @type {{ name: string, version: string }} */ p) =>
    `https://github.com/${repository}/releases/download/v${p.version}/${tarballName(p.name, p.version)}`;
  return {
    dependencies: Object.fromEntries(packages.map((p) => [p.alias, url(p)])),
    pnpm: {
      overrides: Object.fromEntries(packages.map((p) => [p.name, url(p)])),
    },
  };
}
