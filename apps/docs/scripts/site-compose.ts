// Finishes the composed site after `vite build` (Atlas at /) and `storybook
// build` (the Handbook under /handbook/) have written storybook-static/atlas-site:
//
//   1. The agent index at the root. `llms.txt`, `llms-full.txt`, `kit.json`
//      and `catalog.json` (agent-files.mjs) are written for the Handbook (kit:gen, KIT_SITE_URL=/handbook), so their
//      links already say `/handbook/…`; copied to the root they are where
//      llmstxt.org looks, and where the Welcome page and the Atlas say they are
//. The Handbook keeps its own copies.
//   2. Head tags that neither build tool lets us set: the Handbook's static
//      `<title>` ("storybook - Storybook" until now), the Aurora favicon on both
//      sites (the Atlas had none, the Handbook Storybook's pink one), link-preview
//      tags, and a pointer to the text version for a visitor without
//      JavaScript (the Handbook is a single-page app).
//   3. robots.txt, and with a site address (SITE_URL, or Vercel's
//      VERCEL_PROJECT_PRODUCTION_URL) a sitemap of the pages an agent can read.
//
// Every edit asserts that its marker was found: a Storybook or Vite upgrade that
// moves one fails the build here, instead of silently dropping the tag.
// Usage: tsx scripts/site-compose.ts [site-dir]
import {
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_FILES } from "./agent-files.mjs";
import {
  esc,
  ATLAS_DESCRIPTION,
  ATLAS_NAME,
  HANDBOOK_DESCRIPTION,
  HANDBOOK_NAME,
  HANDBOOK_PATH,
} from "./site-meta.js";

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = resolve(
  process.argv[2] ?? join(DOCS, "storybook-static/atlas-site"),
);
const HB = join(SITE, HANDBOOK_PATH);

/** The Aurora mark (src/lib/kit/showcase/shell/AuroraMark.svelte) as a favicon: ink on a ground, so it reads on a light and a dark tab. */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><rect width="32" height="32" rx="7" fill="#d6116f"/><g fill="none" stroke="#ffffff" stroke-linecap="round"><path d="M4 25.5 C 6.5 11.5, 25.5 11.5, 28 25.5" stroke-width="2.6"/><path d="M9.25 25.5 C 11 17.75, 21 17.75, 22.75 25.5" stroke-width="2.3" opacity="0.62"/><path d="M14 25.5 C 14.75 22.25, 17.25 22.25, 18 25.5" stroke-width="2" opacity="0.36"/></g></svg>\n`;

/** Replace `from` by `to` once; throw when `from` is not there. */
function swap(html: string, from: string | RegExp, to: string, what: string) {
  const next = html.replace(from, to);
  if (next === html) throw new Error(`site-compose: ${what} not found`);
  return next;
}

/** `<meta>` tags for a link preview. No og:image: nothing is rendered at build time yet. */
export function previewTags(name: string, description: string): string {
  return [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Aurora" />`,
    `<meta property="og:title" content="${esc(name)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(name)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
  ].join("\n    ");
}

export function atlasHtml(html: string): string {
  if (/rel="icon"/.test(html))
    throw new Error(
      "site-compose: the Atlas now sets its own icon, drop the injection",
    );
  // The Atlas may already declare its text version (it pointed at
  // /handbook/llms.txt): the composed site has ONE, the root index, so a
  // declared tag is rewritten, not repeated.
  const alternate = `<link rel="alternate" type="text/plain" href="/llms.txt" title="Aurora for language models" />`;
  const declared = /<link\b[^>]*rel="alternate"[^>]*type="text\/plain"[^>]*>/;
  const own = declared.test(html);
  const base = own ? html.replace(declared, alternate) : html;
  return swap(
    base,
    "</head>",
    `    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n    ${previewTags(ATLAS_NAME, ATLAS_DESCRIPTION)}\n${own ? "" : `    ${alternate}\n`}  </head>`,
    "</head> in the Atlas index.html",
  );
}

/**
 * The manager's Inter faces, from the preview's content-hashed files.
 *
 * managerHead (.storybook/main.ts) declares the two faces as `./fonts/inter-*.woff2`,
 * the one URL that also works under `storybook dev`. The preview already ships
 * the same bytes as `assets/inter-*-<hash>.woff2`; a build points the manager
 * there, so a first visit downloads each face once and a return visit never
 * revalidates it (the unhashed copy was `max-age=0, must-revalidate`).
 */
export function managerFonts(html: string, assets: string[]): string {
  let out = html;
  for (const face of ["inter-latin", "inter-latin-ext"]) {
    const hashed = assets.find((f) =>
      new RegExp(`^${face}-[A-Za-z0-9_-]{8}\\.woff2$`).test(f),
    );
    if (!hashed)
      throw new Error(`site-compose: no assets/${face}-<hash>.woff2`);
    out = swap(
      out,
      new RegExp(`\\./fonts/${face}\\.woff2`, "g"),
      `./assets/${hashed}`,
      `./fonts/${face}.woff2 in the Handbook index.html`,
    );
  }
  return out;
}

export function handbookHtml(html: string): string {
  let out = swap(
    html,
    /<title>[^<]*<\/title>/,
    `<title>${HANDBOOK_NAME}</title>`,
    "<title> in the Handbook index.html",
  );
  out = swap(
    out,
    "</head>",
    `    ${previewTags(HANDBOOK_NAME, HANDBOOK_DESCRIPTION)}\n  </head>`,
    "</head> in the Handbook index.html",
  );
  // The manager is a single-page app: without JavaScript a visitor (or a
  // crawler that does not run it) gets this instead of an empty page.
  return swap(
    out,
    /<body([^>]*)>/,
    `<body$1>\n    <noscript>\n      <p>${esc(HANDBOOK_NAME)} needs JavaScript. The same content as text: <a href="./llms.txt">llms.txt</a>, <a href="./kit.json">kit.json</a>, and one Markdown page per component, all listed in <a href="./llms.txt">llms.txt</a>.</p>\n    </noscript>`,
    "<body> in the Handbook index.html",
  );
}

/** robots.txt: everything is public; the agent index is named so a crawler that reads comments finds it. */
export function robotsTxt(siteUrl: string | null): string {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    "# For language models: /llms.txt, /llms-full.txt and /kit.json.",
    ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`] : []),
    "",
  ].join("\n");
}

export function sitemapXml(siteUrl: string, paths: string[]): string {
  const urls = paths.map((p) => `  <url><loc>${esc(siteUrl + p)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** The absolute address of the site, or null when no build knows it. */
function siteUrl(): string | null {
  const given =
    process.env["SITE_URL"] ?? process.env["VERCEL_PROJECT_PRODUCTION_URL"];
  if (!given) return null;
  return (/^https?:\/\//.test(given) ? given : `https://${given}`).replace(
    /\/$/,
    "",
  );
}

function main() {
  for (const f of AGENT_FILES) {
    const from = join(HB, f);
    if (!existsSync(from))
      throw new Error(
        `site-compose: handbook/${f} is missing (run kit:gen with KIT_SITE_URL=/handbook)`,
      );
    copyFileSync(from, join(SITE, f));
  }
  writeFileSync(join(SITE, "favicon.svg"), FAVICON_SVG);
  // The Handbook's own favicon (index.html links ./favicon.svg): Storybook's pink one.
  writeFileSync(join(HB, "favicon.svg"), FAVICON_SVG);

  const atlas = join(SITE, "index.html");
  writeFileSync(atlas, atlasHtml(readFileSync(atlas, "utf8")));
  const manager = join(HB, "index.html");
  writeFileSync(
    manager,
    managerFonts(
      handbookHtml(readFileSync(manager, "utf8")),
      readdirSync(join(HB, "assets")),
    ),
  );
  // The unhashed font copies staticDirs wrote (all seven subsets and the
  // licence, revalidated on every visit): the manager reads the hashed ones now.
  rmSync(join(HB, "fonts"), { recursive: true, force: true });

  const url = siteUrl();
  writeFileSync(join(SITE, "robots.txt"), robotsTxt(url));
  if (url) {
    const pages = ["c", "p"].flatMap((dir) =>
      readdirSync(join(HB, dir))
        .filter((f) => f.endsWith(".md"))
        .sort()
        .map((f) => `${HANDBOOK_PATH}${dir}/${f}`),
    );
    writeFileSync(
      join(SITE, "sitemap.xml"),
      sitemapXml(url, ["/", HANDBOOK_PATH, "/llms.txt", "/kit.json", ...pages]),
    );
  }
  console.log(
    `site-compose: agent index at the root, favicon, head tags, one font copy, robots.txt${url ? ", sitemap.xml" : " (no SITE_URL: no sitemap)"}`,
  );
}

if (
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
