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
 * Until the first npm release (`private: true`) the section says so in plain
 * words instead of printing an install command that fails.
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
  /** False while a package.json says `private: true`: nothing is on the registry yet. */
  published: boolean;
  registry: "npmjs.com";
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
  /** The install command, or null before the first release. */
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

export function packageFacts(): PackageFacts {
  const svelte = read(SVELTE_DIR);
  const tokens = read(TOKENS_DIR);
  const published = !svelte.private && !tokens.private;
  const version = svelte.version;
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
    published,
    registry: "npmjs.com",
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
    install: published
      ? `pnpm add ${SVELTE_PKG}@npm:${svelte.name}@${version} ${TOKENS_PKG}@npm:${tokens.name}@${tokens.version}`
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
  if (p.published && p.install) {
    L.push(
      `Packages (${p.registry}): \`${p.name}\` ${p.version} and \`${p.tokensName}\` ${p.tokensVersion}, installed under the names \`${p.alias}\` and \`${p.tokensAlias}\` (a pnpm alias, so imports never name the registry scope):`,
      "",
      "```sh",
      p.install,
      "```",
    );
  } else {
    L.push(
      `Packages: \`${p.name}\` ${p.version} and \`${p.tokensName}\` ${p.tokensVersion}. They are not published to the registry yet (\`private: true\`): an app consumes them as workspace packages under the names \`${p.alias}\` and \`${p.tokensAlias}\` (\`"${p.alias}": "workspace:${p.name}@*"\`). After the first release the app installs them from ${p.registry} under the same alias (\`"${p.alias}": "npm:${p.name}@^x"\`), so no import changes.`,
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
