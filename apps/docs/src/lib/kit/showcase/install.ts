/**
 * The quick start's install line, derived from packages/svelte and
 * packages/tokens package.json at build time (13.11.2026:
 * the registry is npmjs.com, and a scope rename must be a one-line change in
 * package.json, never a hunt through copy). Nothing here names a scope.
 *
 * The app and every Atlas snippet import Aurora as `@aurora/svelte/<entry>`
 * and `@aurora/tokens/<entry>`: pnpm aliases onto the published names, so a
 * consumer's imports survive a rename of the published package.
 */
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
}

/** The slice of a package.json the quick start reads. */
export interface PackageJson {
  name: string;
  version: string;
  private?: boolean;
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

/** The import names every snippet uses; the alias keeps them stable. */
export const ALIAS = {
  svelte: "@aurora/svelte",
  tokens: "@aurora/tokens",
} as const;

/** Whether the packages are on npm (packageFacts folds private and 0.0.0 into `private`). */
export function isPublished(p: AuroraPackages): boolean {
  return [p.svelte, p.tokens].every((x) => !x.private);
}

/**
 * `pnpm add` with the aliases onto the published names, one package per line
 * (a single 120-character line ran off the right edge of the terminal block
 * at 1440), then the peers the app brings.
 */
export function installCommand(p: AuroraPackages): string {
  const pin = (x: PackageFacts) => (isPublished(p) ? `@^${x.version}` : "");
  const peers = p.svelte.peers.filter(
    (n) => n !== ALIAS.svelte && n !== ALIAS.tokens,
  );
  return [
    `pnpm add \\\n  ${ALIAS.svelte}@npm:${p.svelte.name}${pin(p.svelte)} \\\n  ${ALIAS.tokens}@npm:${p.tokens.name}${pin(p.tokens)}`,
    ...(peers.length ? [`pnpm add ${peers.join(" ")}`] : []),
  ].join("\n");
}

/** This build's packages (Vite define), or null in a unit test without one. */
export const PACKAGES: AuroraPackages | null =
  typeof __SC_PACKAGES__ !== "undefined" ? __SC_PACKAGES__ : null;
