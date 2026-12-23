// The composed site, checked as a visitor meets it. Atlas is built to `/` and
// the Handbook to `/handbook/`; every test and check before this read one of
// them served alone at its own root, so a link that only breaks in the
// composition (a root-absolute `/?path=` that leaves the Handbook for the Atlas,
// an agent file that 404s at the root) shipped green.
// This reads storybook-static/atlas-site as built and fails with one line per
// problem. Static: no server, no browser. It runs in the Vercel build right after
// `site-compose` and `check-handbook-ids` (main only: Vercel builds nothing
// else), and its Handbook-only half (`--handbook <dir>`: delivery rules, hashed
// file names, no root `?path=` link in a bundle) runs in the kit job in CI, which
// builds the Handbook anyway: on a Nightly, a release and a forced full run, NOT
// on an ordinary pull request (a pull request builds no kit, to keep CI cheap). A PR runs the
// unit tests of the same rules (kit-site-delivery, kit-handbook-budgets). The
// composed half needs both builds and the compose step, so it first runs in the
// Vercel build of main: a renamed docs id or a broken root link merges green and
// fails the deploy. A composed job on PRs is an open decision for the owner.
//
// What it holds:
//   - the files a visitor and an agent are told about exist: /llms.txt,
//     /llms-full.txt, /kit.json, /favicon.svg, /robots.txt, /handbook/index.html;
//   - the tab titles: the Atlas names itself, the Handbook says "Aurora Handbook"
//     (not Storybook's "storybook - Storybook");
//   - every link in /llms.txt resolves to a file of the build, and a `?path=` link
//     goes to the Handbook (under /handbook/) and names a docs entry of its index;
//   - every link the Welcome and Choose MDX hand out resolves (root links, and the
//     relative `?path=` links, read from /handbook/iframe.html), and so does every
//     link of the no-JavaScript notice;
//   - the Atlas's links into the Handbook ("API & usage", "Open in Handbook"): every
//     docs id its bundle carries names a docs entry of handbook/index.json;
//   - the Atlas head declares exactly one text version, the root /llms.txt;
//   - no bundle writes a root-absolute `/?path=` link in any spelling the scan can
//     see (a literal, a template, a concatenation); tests/unit/kit-handbook-links-render
//     covers the rest by rendering the blocks that link;
//   - the caching rule is safe: `immutable` only on the two folders whose every
//     file carries a content hash in its name, the security headers on every path.
// Usage: tsx scripts/check-site.ts [site-dir]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const titleOf = (html: string) =>
  /<title>([^<]*)<\/title>/.exec(html)?.[1]?.trim();

/**
 * A file name Vite or Storybook wrote with a content hash: `name-AbC12_-x.ext`.
 * A hash is eight random base64url characters, so about one in 1,400 is all
 * lowercase letters and no shape test can tell it from a word; the one word of
 * that shape the build ships (an Inter subset, `inter-cyrillic.woff2`) is named
 * out. Exact would need a manifest, which neither tool writes.
 *
 * A digit may follow the hash (`messages-zc5l4I4_2.js`): rolldown compares the
 * names of chunks without regard to case before it knows their hashes, and the
 * counters that stand in for them use both cases, so two chunks of one name can
 * count as the same. The hash before the digit still covers the content.
 */
export const HASHED = /-(?!cyrillic\.)[A-Za-z0-9_-]{8}[2-9]?\.[A-Za-z0-9]+$/;

/** Spellings of a root-absolute manager link in a bundle: a plain string, a template with a root part, a concatenation. */
const ROOT_MANAGER_LINK =
  /["'`]\/\?path=|\$\{\s*["'`]\/["'`]\s*\}\s*\?path=|["'`]\/["'`]\s*\+\s*["'`]\?path=/;

/** The markdown link targets of a text (`[x](target)`), without `<…>`. */
export function linkTargets(markdown: string): string[] {
  return [...markdown.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!);
}

interface VercelConfig {
  headers?: { source: string; headers: { key: string; value: string }[] }[];
}

/** The bundles never build a root-absolute manager link: it leaves the Handbook for the Atlas overview. */
export function checkBundles(root: string, dirs: string[]): string[] {
  const problems: string[] = [];
  for (const dir of dirs)
    for (const file of walk(join(root, dir)).filter((f) => f.endsWith(".js"))) {
      if (ROOT_MANAGER_LINK.test(readFileSync(file, "utf8")))
        problems.push(
          `${file.slice(root.length)}: a root-absolute "/?path=" link, which leaves the Handbook for the Atlas (use docsHref)`,
        );
    }
  return problems;
}

/**
 * What the public Handbook's assets must not carry: the app's
 * own file paths (a caller list, a maintainer note naming a test), a commit
 * history, a design review. `<KitMaintainer>` children and the usage, history and
 * coverage datasets are elided at build time (.storybook/public-elide.ts); this
 * reads the result, so a new route into the bundle fails the build.
 */
const PRIVATE: [string, RegExp][] = [
  // Any quoted path into the app's tree: a status folder, a story file, a
  // Known gap's `where`. Aurora's own paths start with `packages/` or `apps/`.
  ["a path into the app's own tree", /["'`]src\/(?:lib|routes)\/[^"'`\s]+/],
  // The usage dataset: a caller list names app files one after another.
  [
    "a list of app files (the usage dataset)",
    /["'`]src\/(?:lib|routes)\/[^"'`]+["'`],\s*["'`]src\/(?:lib|routes)\//,
  ],
  // `parameters.kit.history` (rulings, PRs, the owner) and `guards` (test paths).
  ["a kit history list", /\bhistory["']?:\s*\[\s*\{\s*["']?date/],
  ["a kit guards list", /\bguards["']?:\s*\[\s*["'`]/],
  // A <KitMaintainer> that was compiled instead of dropped.
  ["the maintainer block", /for-maintainers/],
];

/** The datasets only a maintainer reads ship empty: a chunk of a few bytes. */
const EMPTY_DATASET =
  /\/kit-data-(?:usage|changelog|choose-missing)-[\w-]{8}\.js$/;
const EMPTY_BYTES = 300;

export function checkPublicAssets(root: string, dirs: string[]): string[] {
  const problems: string[] = [];
  for (const dir of dirs)
    for (const file of walk(join(root, dir)).filter((f) =>
      /\.(?:js|css|json|html)$/.test(f),
    )) {
      const text = readFileSync(file, "utf8");
      if (EMPTY_DATASET.test(file) && text.length > EMPTY_BYTES)
        problems.push(
          `${file.slice(root.length)}: a maintainer dataset of ${text.length} bytes ships in the public build, expected it empty`,
        );
      for (const [what, re] of PRIVATE) {
        const m = re.exec(text);
        if (m)
          problems.push(
            `${file.slice(root.length)}: ${what} ("${text.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20).replace(/\s+/g, " ")}") reaches the public build (maintainer content is internal only)`,
          );
      }
    }
  return problems;
}

/** The public status words; the sidebar's Tag filters menu and `index.json` carry no other status tag. */
const PUBLIC_STATUS_TAGS = new Set([
  "status:stable",
  "status:beta",
  "status:deprecated",
]);
/** Tags only a maintainer or the tooling reads. */
const HIDDEN_TAGS = new Set(["visual", "svelte-csf-v5"]);

/** What a reader sees in the Tag filters menu: no coverage rung and no tooling tag. */
export function checkIndexTags(
  entries: Record<string, { id: string; tags?: string[] }>,
): string[] {
  const seen = new Map<string, number>();
  for (const entry of Object.values(entries))
    for (const tag of entry.tags ?? [])
      if (
        (tag.startsWith("status:") && !PUBLIC_STATUS_TAGS.has(tag)) ||
        HIDDEN_TAGS.has(tag)
      )
        seen.set(tag, (seen.get(tag) ?? 0) + 1);
  return [...seen].map(
    ([tag, n]) =>
      `${n} entries carry the tag "${tag}", which the public Tag filters menu would show (Stable, Beta, Deprecated only)`,
  );
}

/** Caching and security headers (vercel.json), and the hashed names the caching relies on. */
export function checkDelivery(
  root: string,
  vercel: VercelConfig,
  assetDirs: string[],
): string[] {
  const problems: string[] = [];
  const bad = (m: string) => problems.push(m);
  const walkRoot = (rel: string) => walk(join(root, rel));

  // Immutable only where every file is hashed; nothing else is cached by rule.
  const immutable = (vercel.headers ?? []).filter((h) =>
    h.headers.some((x) => /immutable/i.test(x.value)),
  );
  const allowed = new Set(["/assets/(.*)", "/handbook/assets/(.*)"]);
  for (const h of immutable)
    if (!allowed.has(h.source))
      bad(
        `vercel.json: ${h.source} is immutable, but its files are not content-hashed`,
      );
  for (const source of allowed)
    if (!immutable.some((h) => h.source === source))
      bad(
        `vercel.json: ${source} is not immutable (HP-1: a warm visit revalidates every asset)`,
      );
  for (const dir of assetDirs)
    for (const file of walkRoot(dir))
      if (!HASHED.test(file))
        bad(
          `${file.slice(root.length)} has no content hash in its name, so it cannot be immutable`,
        );
  const everywhere = (vercel.headers ?? []).find((h) => h.source === "/(.*)");
  for (const key of [
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Content-Security-Policy",
  ])
    if (!everywhere?.headers.some((x) => x.key === key))
      bad(`vercel.json: /(.*) sets no ${key}`);
  const csp = everywhere?.headers.find(
    (x) => x.key === "Content-Security-Policy",
  );
  if (csp && !/frame-ancestors 'self'/.test(csp.value))
    bad(
      "vercel.json: the Content-Security-Policy does not restrict frame-ancestors to 'self'",
    );

  return problems;
}

export function checkSite(
  site: string,
  opts: { docs?: string; vercel?: VercelConfig } = {},
): string[] {
  const docs = opts.docs ?? DOCS;
  const vercel: VercelConfig =
    opts.vercel ??
    (JSON.parse(
      readFileSync(join(docs, "vercel.json"), "utf8"),
    ) as VercelConfig);
  const problems: string[] = [];
  const bad = (m: string) => problems.push(m);
  const read = (rel: string) => readFileSync(join(site, rel), "utf8");
  const has = (rel: string) => existsSync(join(site, rel));

  for (const f of [
    "index.html",
    "favicon.svg",
    "robots.txt",
    "llms.txt",
    "llms-full.txt",
    "kit.json",
    "handbook/index.html",
    "handbook/index.json",
    "handbook/llms.txt",
    "handbook/kit.json",
  ])
    if (!has(f)) bad(`missing /${f}`);
  if (problems.length) return problems;

  // Titles and tab icons.
  const atlasTitle = titleOf(read("index.html"));
  if (!atlasTitle?.includes("Aurora Atlas"))
    bad(`/ title is "${atlasTitle}", expected it to name Aurora Atlas`);
  if (titleOf(read("handbook/index.html")) !== "Aurora Handbook")
    bad(
      `/handbook/ title is "${titleOf(read("handbook/index.html"))}", expected "Aurora Handbook"`,
    );
  for (const rel of ["index.html", "handbook/index.html"])
    if (!/<link[^>]+rel="icon"/.test(read(rel)))
      bad(`/${rel} has no favicon link`);
  for (const rel of ["index.html", "handbook/index.html"])
    if (!/property="og:title"/.test(read(rel))) bad(`/${rel} has no og:title`);

  // The agent index at the root is the Handbook's own.
  for (const f of ["llms.txt", "llms-full.txt", "kit.json"])
    if (read(f) !== read(`handbook/${f}`))
      bad(`/${f} differs from /handbook/${f}`);
  // It indexes both sites, so its H1 names the project, not one site.
  if (!/^# Aurora\n/.test(read("llms.txt")))
    bad("/llms.txt does not start with its H1 `# Aurora`");
  if (/Handbuch/.test(read("llms.txt")))
    bad('/llms.txt says "Handbuch": the Handbook is called Handbook');

  // Link targets resolve to a file; `?path=` goes to the Handbook and to a docs entry.
  const index = JSON.parse(read("handbook/index.json")) as {
    entries: Record<string, { id: string; type: string; tags?: string[] }>;
  };
  for (const p of checkIndexTags(index.entries))
    bad(`handbook/index.json: ${p}`);
  const resolves = (path: string) => {
    const rel = path.replace(/^\//, "");
    return rel === "" || rel.endsWith("/") ? has(`${rel}index.html`) : has(rel);
  };
  const checkTarget = (from: string, target: string) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) return;
    const url = new URL(target, "http://site.test/");
    const query = url.searchParams.get("path");
    if (query !== null) {
      if (!url.pathname.startsWith("/handbook/"))
        bad(
          `${from}: ${target} leaves the Handbook (a ?path= link outside /handbook/)`,
        );
      const m = /^\/(docs|story)\/([^/?]+)/.exec(query);
      if (!m) bad(`${from}: ${target} is not a docs or story path`);
      else if (!(m[2]! in index.entries))
        bad(`${from}: ${target} names no entry of handbook/index.json`);
      return;
    }
    if (!resolves(url.pathname)) bad(`${from}: ${target} resolves to no file`);
  };
  for (const t of linkTargets(read("llms.txt"))) checkTarget("/llms.txt", t);

  // The Welcome and Choose pages hand out root links by hand (MDX in the docs app).
  const startDir = join(docs, "src/lib/kit/start");
  for (const file of walk(startDir).filter((f) => f.endsWith(".mdx"))) {
    const text = readFileSync(file, "utf8");
    const rel = file.slice(docs.length + 1);
    for (const m of text.matchAll(/href="(\/[^"]*)"/g)) checkTarget(rel, m[1]!);
    // Markdown links are relative to the page that renders them: the preview
    // document, /handbook/iframe.html, so `](?path=/docs/x--docs)` lands under
    // /handbook/ and must name an entry of its index (a renamed page would show
    // Storybook's "Couldn't find story" with every other check green).
    for (const t of linkTargets(text)) {
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(t)) continue;
      const url = new URL(t, "http://site.test/handbook/iframe.html");
      checkTarget(rel, url.pathname + url.search);
    }
  }

  // The no-JavaScript notice's links.
  for (const m of read("handbook/index.html").matchAll(
    /<noscript>[\s\S]*?<\/noscript>/g,
  ))
    for (const h of m[0].matchAll(/href="([^"]+)"/g))
      checkTarget(
        "/handbook/ <noscript>",
        new URL(h[1]!, "http://site.test/handbook/").pathname,
      );

  // One text version in the Atlas head, the root index.
  const alternates =
    read("index.html").match(
      /<link\b[^>]*rel="alternate"[^>]*type="text\/plain"[^>]*>/g,
    ) ?? [];
  if (
    alternates.length !== 1 ||
    !/href="\/llms\.txt"/.test(alternates[0] ?? "")
  )
    bad(
      `/ declares ${alternates.length} text/plain alternate link(s), expected exactly one to /llms.txt`,
    );

  // The Atlas's own links into the Handbook ("API & usage", "Open in Handbook"):
  // it builds `${HANDBOOK_BASE}?path=/docs/<id>` at run time, so the ids are what
  // its bundle carries as literals. Each must name a docs entry of the Handbook.
  const atlasIds = new Set<string>();
  for (const file of walk(join(site, "assets")).filter((f) =>
    f.endsWith(".js"),
  ))
    for (const m of readFileSync(file, "utf8").matchAll(
      /["'`]([a-z0-9]+(?:-[a-z0-9]+)*--docs)["'`]/g,
    ))
      atlasIds.add(m[1]!);
  if (atlasIds.size === 0)
    bad(
      "the Atlas bundle names no Handbook docs id: the scan no longer matches how it links",
    );
  for (const id of [...atlasIds].sort())
    if (!(id in index.entries))
      bad(
        `the Atlas links to /handbook/?path=/docs/${id}, which names no entry of handbook/index.json`,
      );

  problems.push(...checkBundles(site, ["assets", "handbook/assets"]));
  problems.push(...checkPublicAssets(site, ["handbook/assets"]));

  problems.push(...checkDelivery(site, vercel, ["assets", "handbook/assets"]));
  return problems;
}

/**
 * The half that needs only the Handbook's own build (`storybook build`, what the
 * kit-build job makes): delivery rules, hashed file names, no root manager link.
 * `handbook` is the build folder, served at `/handbook/` in the composed site.
 */
export function checkHandbookBuild(
  handbook: string,
  opts: { docs?: string; vercel?: VercelConfig } = {},
): string[] {
  const docs = opts.docs ?? DOCS;
  const vercel: VercelConfig =
    opts.vercel ??
    (JSON.parse(
      readFileSync(join(docs, "vercel.json"), "utf8"),
    ) as VercelConfig);
  if (!existsSync(join(handbook, "index.html")))
    return [`no Handbook build at ${handbook}: run pnpm kit:build`];
  return [
    ...checkDelivery(handbook, vercel, ["assets"]),
    ...checkBundles(handbook, ["assets"]),
  ];
}

if (
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  const standalone = args[0] === "--handbook";
  const site = resolve(
    (standalone ? args[1] : args[0]) ??
      join(
        DOCS,
        standalone ? "storybook-static" : "storybook-static/atlas-site",
      ),
  );
  if (standalone) {
    const problems = checkHandbookBuild(site);
    if (problems.length) {
      console.error(`✗ Handbook build: ${problems.length} problem(s)`);
      for (const p of problems.slice(0, 40)) console.error("  " + p);
      process.exit(1);
    }
    console.log(
      "✓ Handbook build: hashed file names, no root manager link, caching and security headers hold",
    );
    process.exit(0);
  }
  const problems = checkSite(site);
  if (problems.length) {
    console.error(`✗ composed site: ${problems.length} problem(s)`);
    for (const p of problems.slice(0, 40)) console.error("  " + p);
    process.exit(1);
  }
  console.log(
    "✓ composed site: files, titles, agent links, caching and security headers hold",
  );
}
