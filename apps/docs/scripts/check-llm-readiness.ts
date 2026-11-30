/**
 * `pnpm llm:check`: can a fresh agent, given only `/llms.txt`, find a component,
 * import it and use three of its props correctly? This reads the emitted files
 * (llms.txt, kit.json, c/<slug>.md) and fails on every place the answer is no.
 * The rules live in `llm-readiness.ts` (the walk is described there); the same
 * rules run in `tests/unit/kit-llm-readiness.test.ts` over a fresh index.
 *
 * Usage: `tsx scripts/check-llm-readiness.ts [dir] [--report] [--all]`
 *   - no dir: `src/lib/kit/generated/public` (what `pnpm kit:gen` wrote);
 *   - a built site (`storybook-static/atlas-site`): the root llms.txt and the
 *     Handbook's `handbook/` folder, with the links as the site serves them.
 *
 * `llm-readiness.allowlist.txt` lists what is still open, one line each:
 * `<slug> <rule>: <reason>`. An entry that has since passed fails the run, so
 * the list only ever shrinks.
 */
import { existsSync, readFileSync } from "node:fs";
import { destructuredByDocsId, storyFacts } from "./kit-index.js";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkReadiness,
  loadAllowlist,
  type KitJson,
} from "./llm-readiness.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "../../..");
const DIR = resolve(
  process.argv.find((a, i) => i > 1 && !a.startsWith("--")) ??
    join(HERE, "../src/lib/kit/generated/public"),
);
const REPORT = process.argv.includes("--report");
const ALL = process.argv.includes("--all");

/** A file of the site, whatever the base path (`/handbook/c/x.md` or `/c/x.md`). */
function fileOf(urlPath: string): string | null {
  const rel = urlPath.replace(/^\/+/, "").replace(/#.*$/, "");
  for (const p of [
    join(DIR, rel),
    join(DIR, rel.replace(/^handbook\//, "")),
    // The composed site keeps the Handbook's files under handbook/.
    join(DIR, "handbook", rel.replace(/^handbook\//, "")),
  ])
    if (existsSync(p)) return p;
  return null;
}

const llmsPath = fileOf("llms.txt");
const kitPath = fileOf("kit.json");
const llmsFullPath = fileOf("llms-full.txt");
if (!llmsPath || !kitPath) {
  console.error(
    `✗ ${DIR} has no llms.txt or kit.json: run \`pnpm kit:gen\` first`,
  );
  process.exit(1);
}

/** Docs ids of the pages whose story file has a `<DoDont>` (a pair that must reach the index). */
function storyDoDont(): Set<string> {
  const ids = new Set<string>();
  for (const s of storyFacts())
    if (s.mdx && /<DoDont\b/.test(readFileSync(join(REPO, s.file), "utf8")))
      ids.add(s.docsId);
  return ids;
}

/** The types the list-query knobs file exports: the owner's open picks, never public props. */
function studioTypes(): Set<string> {
  const file = join(
    REPO,
    "packages/svelte/src/lib/components/ui/list-query/knobs.ts",
  );
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  return new Set(
    [...text.matchAll(/export (?:type|\{[^}]*type)\s+(\w+)/g)].map(
      (m) => m[1]!,
    ),
  );
}

const { problems, stats } = checkReadiness({
  kit: JSON.parse(readFileSync(kitPath, "utf8")) as KitJson,
  llms: readFileSync(llmsPath, "utf8"),
  md: (slug) => {
    const file = fileOf(`c/${slug}.md`);
    return file ? readFileSync(file, "utf8") : null;
  },
  page: (slug) => {
    const file = fileOf(`p/${slug}.md`);
    return file ? readFileSync(file, "utf8") : null;
  },
  allow: loadAllowlist(join(HERE, "llm-readiness.allowlist.txt")),
  storyDoDont: storyDoDont(),
  studioTypes: studioTypes(),
  destructured: destructuredByDocsId(),
  ...(llmsFullPath ? { llmsFull: readFileSync(llmsFullPath, "utf8") } : {}),
});

if (REPORT || problems.length === 0)
  console.log(
    `llm:check ${DIR}\n` +
      `  components ${stats.components}; with example ${stats.withExample}; with do/don't ${stats.withDoDont}\n` +
      `  props ${stats.props}; described ${stats.described}; value list only ${stats.valueListOnly}\n` +
      `  open (allowlisted) ${stats.open}`,
  );
if (problems.length) {
  const shown = ALL ? problems : problems.slice(0, 60);
  for (const p of shown) console.error(`✗ ${p}`);
  if (problems.length > shown.length)
    console.error(`✗ … and ${problems.length - shown.length} more`);
  process.exit(1);
}
console.log(
  "✓ an agent starting from llms.txt can find, import and use every core component",
);
