/**
 * The quick start's install line, derived from packages/svelte and
 * packages/tokens package.json at build time (13.11.2026:
 * the registry is npmjs.com, and a scope rename must be a one-line change in
 * package.json, never a hunt through copy). Nothing here names a scope.
 *
 * The app and every Atlas snippet import Aurora as `@aurora/svelte/<entry>`
 * and `@aurora/tokens/<entry>`: pnpm aliases onto the published names, so a
 * consumer's imports survive a rename of the published package.
 *
 * Where the packages come from is the channel (`workspace`, `release-assets`,
 * `npm`), decided by scripts/lib/install-channel.mjs: the same rules the
 * agent index follows, so the page and the index never disagree.
 */
import {
  channelOf,
  releaseAssetEntries,
  repositoryOf,
  type Channel,
} from "../../../../../../scripts/lib/install-channel.mjs";

export type { Channel };

export interface PackageFacts {
  /** The published name (package.json "name"). */
  name: string;
  version: string;
  /** package.json "private": true, or the 0.0.0 placeholder: not on npm yet. */
  private: boolean;
  /** Required peer dependencies (optional ones left out), by name. */
  peers: string[];
}
export interface AuroraPackages {
  svelte: PackageFacts;
  tokens: PackageFacts;
  /** Where an app installs these packages from. */
  channel: Channel;
  /** The GitHub repository (`owner/repo`) the releases live in. */
  repository: string;
}

/** The slice of a package.json the quick start reads. */
export interface PackageJson {
  name: string;
  version: string;
  private?: boolean;
  repository?: { url?: string };
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

/**
 * The facts the quick start needs from one package.json: the one function the
 * build (vite.config.ts reads the files, then calls this) and the unit test
 * share, so the rules (private or 0.0.0 means not on npm; optional peers are
 * not asked for) live in one place.
 */
export function packageFacts(j: PackageJson): PackageFacts {
  return {
    name: j.name,
    version: j.version,
    private: j.private === true || j.version === "0.0.0",
    peers: Object.keys(j.peerDependencies ?? {}).filter(
      (n) => !j.peerDependenciesMeta?.[n]?.optional,
    ),
  };
}

/**
 * Both packages with their channel: the build (vite.config.ts) and the unit
 * test call it. `npm` is whether the release also goes to the registry
 * (`npmPublishFromEnv()` in the build).
 */
export function auroraPackages(
  svelte: PackageJson,
  tokens: PackageJson,
  npm: boolean,
): AuroraPackages {
  const facts = { svelte: packageFacts(svelte), tokens: packageFacts(tokens) };
  return {
    ...facts,
    channel: channelOf({
      workspace: facts.svelte.private || facts.tokens.private,
      npm,
    }),
    repository: repositoryOf(svelte),
  };
}

/** The import names every snippet uses; the alias keeps them stable. */
export const ALIAS = {
  svelte: "@aurora/svelte",
  tokens: "@aurora/tokens",
} as const;

/** Whether the packages are on the npm registry (the `npm` channel only). */
export function isPublished(p: AuroraPackages): boolean {
  return p.channel === "npm";
}

/**
 * The `package.json` entries of the newest release's two tarballs
 * (docs/CONSUMING.md), as JSON: the same entries the agent index prints.
 */
export function releaseAssetInstall(p: AuroraPackages): string {
  return JSON.stringify(
    releaseAssetEntries(p.repository, [
      { alias: ALIAS.svelte, name: p.svelte.name, version: p.svelte.version },
      { alias: ALIAS.tokens, name: p.tokens.name, version: p.tokens.version },
    ]),
    null,
    2,
  );
}

/** `pnpm add` for the peers the app brings itself; "" when there are none. */
export function peersCommand(p: AuroraPackages): string {
  const peers = p.svelte.peers.filter(
    (n) => n !== ALIAS.svelte && n !== ALIAS.tokens,
  );
  return peers.length ? `pnpm add ${peers.join(" ")}` : "";
}

/**
 * `pnpm add` with the aliases onto the published names, one package per line
 * (a single 120-character line ran off the right edge of the terminal block
 * at 1440), then the peers the app brings.
 */
export function installCommand(p: AuroraPackages): string {
  const pin = (x: PackageFacts) => (isPublished(p) ? `@^${x.version}` : "");
  const peers = peersCommand(p);
  return [
    `pnpm add \\\n  ${ALIAS.svelte}@npm:${p.svelte.name}${pin(p.svelte)} \\\n  ${ALIAS.tokens}@npm:${p.tokens.name}${pin(p.tokens)}`,
    ...(peers ? [peers] : []),
  ].join("\n");
}

/** This build's packages (Vite define), or null in a unit test without one. */
export const PACKAGES: AuroraPackages | null =
  typeof __SC_PACKAGES__ !== "undefined" ? __SC_PACKAGES__ : null;
