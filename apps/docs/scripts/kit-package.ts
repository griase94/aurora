/**
 * Package identity for the agent index.
 *
 * Read from `packages/*` at build time: the names, the version, whether the
 * package is published, the entry map (families apart from engines and
 * helpers), the peers with their ranges and which are optional, the default
 * theme (`DEFAULT_THEME` of the tokens package) and the packages an app must
 * resolve once (the list in `packages/svelte/AGENTS.md`). Typed here, because
 * no package states it: the `data-brand` attribute, the one convention an
 * app's own brand hangs its tokens on. Renaming the GitHub scope is a
 * one-line change in a package.json and the next `kit:gen` carries it into
 * llms.txt, kit.json and every c/<slug>.md.
 *
 * Where the packages come from is the channel. A workspace build
 * (`private: true`) says so in plain words instead of printing an install
 * command that fails. A release build (the release workflow removes
 * `private`) is distributed as GitHub release assets unless the workflow
 * also publishes it to npm: it says so by setting `AURORA_NPM_PUBLISH` to the
 * same repository variable its npm job runs on (`vars.NPM_PUBLISH`), so the
 * index names the registry from the day the npm job runs, and not before.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SVELTE_DIR,
  SVELTE_PKG,
  TOKENS_DIR,
  TOKENS_PKG,
} from "../../../scripts/aurora-entries.mjs";
import { tarballName } from "../../../scripts/lib/tarball-name.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

interface PackageJson {
  name: string;
  version: string;
  private?: boolean;
  exports?: Record<string, unknown>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  repository?: { url?: string };
}

/**
 * The variable the release build sets to `vars.NPM_PUBLISH`, the switch of
 * the release workflow's npm job: "true" means this release goes to npm too.
 */
export const NPM_PUBLISH_ENV = "AURORA_NPM_PUBLISH";

/**
 * Where an app gets the packages from: `workspace` (a `private` build, not
 * released), `release-assets` (the tarballs of a GitHub release, the way
 * docs/CONSUMING.md describes) or `npm` (the registry).
 */
export type Channel = "workspace" | "release-assets" | "npm";

const read = (dir: string): PackageJson =>
  JSON.parse(readFileSync(join(REPO, dir, "package.json"), "utf8"));

/** What an agent needs to put Aurora into an app, derived from the packages. */
export interface PackageFacts {
  /** The published names (the registry scope). */
  name: string;
  tokensName: string;
  /** The names app code imports (a pnpm alias of the published ones). */
  alias: string;
  tokensAlias: string;
  version: string;
  /** Where an app installs these packages from. */
  channel: Channel;
  /** True only when the channel is `npm`: the packages are on the registry. */
  published: boolean;
  registry: "npmjs.com";
  /** The GitHub repository (`owner/repo`) the releases and docs/CONSUMING.md live in, from package.json. */
  repository: string;
  /** `@aurora/svelte/<entry>` specifiers, sorted; the only import paths there are. */
  entries: string[];
  /** The one stylesheet import, and the optional font sheet. */
  cssEntry: string;
  fontsEntry: string;
  /** Engines and helpers: the entries that are not a component family. */
  helpers: string[];
  /** Entries a pattern stands for (`@aurora/svelte/locales/<lang>`). */
  patterns: string[];
  /** Packages the app resolves once (Vite `resolve.dedupe`), from AGENTS.md. */
  dedupe: string[];
  /** The root attributes the tokens key on. */
  themeAttr: string;
  brandAttr: string;
  /** The tokens package's own version: the two release on their own. */
  tokensVersion: string;
  /**
   * How an app installs this version: the `pnpm add` command (`npm`), the
   * `package.json` entries by release URL as JSON (`release-assets`), or null
   * (`workspace`).
   */
  install: string | null;
  /** Each peer with its range; an optional one says so (`@sveltejs/kit@^2.0.0 || ^3.0.0 (optional)`). */
  peers: string[];
  /** The optional peers' names. */
  optionalPeers: string[];
}

/**
 * An entry that is a component family: its index imports a `.svelte` file.
 * `classes`, `field-class`, `context` and `tone` sit in the same folder tree
 * but export helpers.
 */
const isFamily = (target: unknown): boolean => {
  const file =
    typeof target === "object" && target
      ? String((target as Record<string, unknown>)["default"] ?? "")
      : "";
  if (!/\/components\/ui\/[^/]+\/index\.ts$/.test(file)) return false;
  const index = join(REPO, SVELTE_DIR, file);
  return existsSync(index) && /\.svelte["']/.test(readFileSync(index, "utf8"));
};

/** The list AGENTS.md says to resolve once in the app, so the install text and the doc cannot disagree. */
function dedupeList(): string[] {
  const text = readFileSync(join(REPO, SVELTE_DIR, "AGENTS.md"), "utf8");
  const m = /Resolve\s+([\s\S]*?)\s+once in the\s+app/.exec(text);
  const names = [...(m?.[1] ?? "").matchAll(/`([^`]+)`/g)].map((x) => x[1]!);
  if (!names.length)
    throw new Error(
      "packages/svelte/AGENTS.md no longer says which packages to resolve once in the app",
    );
  return names;
}

/** The theme id the tokens package registers as its default. */
function defaultTheme(): string {
  const text = readFileSync(join(REPO, TOKENS_DIR, "src/lib/index.ts"), "utf8");
  const id = /DEFAULT_THEME\s*=\s*["']([^"']+)["']/.exec(text)?.[1];
  if (!id) throw new Error("packages/tokens exports no DEFAULT_THEME");
  return id;
}

/** `owner/repo` from a package.json `repository` (`git+https://github.com/<owner>/<repo>.git`). */
export function repositoryOf(pkg: PackageJson): string {
  const m = /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(
    pkg.repository?.url ?? "",
  );
  if (!m) throw new Error(`${pkg.name} names no GitHub repository`);
  return m[1]!;
}

/**
 * The `package.json` entries docs/CONSUMING.md prescribes for a release
 * distributed as assets: each package under its alias by release URL, and an
 * override per package so a sibling never resolves from the registry.
 */
export function releaseAssetEntries(
  repository: string,
  packages: { alias: string; name: string; version: string }[],
): {
  dependencies: Record<string, string>;
  pnpm: { overrides: Record<string, string> };
} {
  const url = (p: { name: string; version: string }) =>
    `https://github.com/${repository}/releases/download/v${p.version}/${tarballName(p.name, p.version)}`;
  return {
    dependencies: Object.fromEntries(packages.map((p) => [p.alias, url(p)])),
    pnpm: {
      overrides: Object.fromEntries(packages.map((p) => [p.name, url(p)])),
    },
  };
}

export function packageFacts(
  input: { svelte?: PackageJson; tokens?: PackageJson; npm?: boolean } = {},
): PackageFacts {
  const svelte = input.svelte ?? read(SVELTE_DIR);
  const tokens = input.tokens ?? read(TOKENS_DIR);
  // Compared the way the workflow's own `vars.NPM_PUBLISH == 'true'` is:
  // GitHub expressions ignore case, so `True` runs the npm job as well.
  const npm =
    input.npm ??
    (process.env[NPM_PUBLISH_ENV] ?? "").trim().toLowerCase() === "true";
  const channel: Channel =
    svelte.private || tokens.private
      ? "workspace"
      : npm
        ? "npm"
        : "release-assets";
  const version = svelte.version;
  const repository = repositoryOf(svelte);
  const raw = svelte.exports ?? {};
  const exportsMap = Object.keys(raw)
    .filter((k) => k !== "./package.json")
    .sort();
  // Only importable modules are entries: no stylesheets, no wildcard patterns.
  const modules = exportsMap.filter(
    (k) => !k.endsWith(".css") && !k.includes("*") && k !== "./css",
  );
  const peerNames = Object.keys(svelte.peerDependencies ?? {}).sort();
  const optional = peerNames.filter(
    (n) => svelte.peerDependenciesMeta?.[n]?.optional,
  );
  const css = exportsMap.find((k) => k === "./css") ? `${SVELTE_PKG}/css` : "";
  const fonts = exportsMap.includes("./fonts.css")
    ? `${SVELTE_PKG}/fonts.css`
    : "";
  return {
    name: svelte.name,
    tokensName: tokens.name,
    alias: SVELTE_PKG,
    tokensAlias: TOKENS_PKG,
    version,
    tokensVersion: tokens.version,
    channel,
    published: channel === "npm",
    registry: "npmjs.com",
    repository,
    entries: modules.map((k) => `${SVELTE_PKG}/${k.slice(2)}`),
    helpers: modules
      .filter((k) => !isFamily(raw[k]))
      .map((k) => `${SVELTE_PKG}/${k.slice(2)}`),
    patterns: exportsMap
      .filter((k) => k.includes("*") && !k.endsWith(".css"))
      .map((k) => `${SVELTE_PKG}/${k.slice(2).replace("*", "<name>")}`),
    dedupe: dedupeList(),
    cssEntry: css,
    fontsEntry: fonts,
    themeAttr: `data-theme="${defaultTheme()}"`,
    brandAttr: 'data-brand="<id>"',
    install:
      channel === "npm"
        ? `pnpm add ${SVELTE_PKG}@npm:${svelte.name}@${version} ${TOKENS_PKG}@npm:${tokens.name}@${tokens.version}`
        : channel === "release-assets"
          ? JSON.stringify(
              releaseAssetEntries(repository, [
                { alias: SVELTE_PKG, name: svelte.name, version },
                {
                  alias: TOKENS_PKG,
                  name: tokens.name,
                  version: tokens.version,
                },
              ]),
              null,
              2,
            )
          : null,
    peers: peerNames.map(
      (n) =>
        `${n}@${svelte.peerDependencies![n]}${optional.includes(n) ? " (optional)" : ""}`,
    ),
    optionalPeers: optional,
  };
}

/**
 * The "Install and set up" section of llms.txt and the top of llms-full.txt:
 * what an agent does before the first component, in the order it does it.
 */
export function installSection(
  p: PackageFacts = packageFacts(),
  /** `## ` in llms-full.txt; llmstxt.org keeps H2 sections for link lists, so llms.txt opens it in bold. */
  heading = "## Install and set up",
): string[] {
  const L = [heading, ""];
  const consuming = `https://github.com/${p.repository}/blob/${p.channel === "workspace" ? "main" : `v${p.version}`}/docs/CONSUMING.md`;
  if (p.channel === "npm" && p.install) {
    L.push(
      `Packages (${p.registry}): \`${p.name}\` ${p.version} and \`${p.tokensName}\` ${p.tokensVersion}, installed under the names \`${p.alias}\` and \`${p.tokensAlias}\` (a pnpm alias, so imports never name the registry scope):`,
      "",
      "```sh",
      p.install,
      "```",
    );
  } else if (p.channel === "release-assets" && p.install) {
    L.push(
      `Packages: \`${p.name}\` ${p.version} and \`${p.tokensName}\` ${p.tokensVersion}, distributed as the tarballs of the GitHub release [v${p.version}](https://github.com/${p.repository}/releases/tag/v${p.version}), not on the npm registry. An app (pnpm 10.x) lists them under the names \`${p.alias}\` and \`${p.tokensAlias}\` (a pnpm alias, so imports never name the registry scope) and overrides every package of the release to its tarball, so a sibling never resolves from the registry. In the app's \`package.json\` (list only the packages the app imports; keep every override):`,
      "",
      "```json",
      p.install,
      "```",
      "",
      `\`aurora-pin\` writes these entries and checks each tarball against the release's \`SHA256SUMS\`: see [CONSUMING.md](${consuming}).`,
    );
  } else {
    L.push(
      `Packages: \`${p.name}\` ${p.version} and \`${p.tokensName}\` ${p.tokensVersion}. They are not published to the registry yet (\`private: true\`): an app consumes them as workspace packages under the names \`${p.alias}\` and \`${p.tokensAlias}\` (\`"${p.alias}": "workspace:${p.name}@*"\`). A released version installs from its GitHub release under the same alias ([CONSUMING.md](${consuming})), so no import changes.`,
    );
  }
  L.push(
    "",
    "Import only through an entry (deep paths and `.svelte` files are not part of the package):",
    "",
    "- `@aurora/svelte/<family>`: one entry per component family, exporting its components by name with an `XxxProps` type beside each. Every component below lists its exact import line.",
    `- Engines and helpers: ${[...p.helpers, ...p.patterns].map((h) => `\`${h}\``).join(", ")}${
      p.optionalPeers.length && p.helpers.some((h) => h.endsWith("/sveltekit"))
        ? ` (\`${p.alias}/sveltekit\` needs the optional peer ${p.optionalPeers.map((n) => `\`${n}\``).join(", ")})`
        : ""
    }.`,
    "",
    `Styles: one import brings the tokens, the layer order and every component's styles. It comes BEFORE Tailwind's own import, so the cascade layers keep their order:`,
    "",
    "```css",
    `@import "${p.cssEntry}"; /* layer order, tokens, kit styles */`,
    `@import "${p.fontsEntry}"; /* optional: the self-hosted Inter */`,
    `@import "tailwindcss";`,
    "```",
    "",
    `Set \`${p.themeAttr}\` on the root element (add \`class="dark"\` beside it for the dark theme). An app's own brand sets token values under \`[${p.themeAttr}][${p.brandAttr}]\`.`,
    "",
    `Peers: ${p.peers.map((x) => `\`${x}\``).join(", ")}. Resolve ${p.dedupe.map((x) => `\`${x}\``).join(", ")} once in the app (Vite \`resolve.dedupe\`): a second copy splits their contexts.`,
    "",
  );
  return L;
}
