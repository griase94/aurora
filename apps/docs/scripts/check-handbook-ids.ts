// The deployed Atlas links the Handbook by docs id. Storybook answers 200 for
// any `?path=` (a missing story renders "Couldn't find story"), so the check
// is the Handbook's own `index.json`: every id linked from llms.txt,
// llms-full.txt, c/*.md and by Atlas's own component pages must be a docs
// entry there. Exits 1 listing the dead ones.
// It also holds the Handbook's links INTO the Atlas: every `#/c/<id>` the
// Handbook carries (its kit-atlas.json, a literal in a page or a bundle) is a
// page the Atlas serves, so "View in Atlas" never lands on "Nothing on show here".
// Usage: tsx scripts/check-handbook-ids.ts [site-dir]
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRegister } from "../src/lib/kit/showcase/plugins/kit-inventory.js";
import { atlasPages } from "./atlas-pages.js";

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(DOCS, "../..");
const SITE = resolve(
  process.argv[2] ?? join(DOCS, "storybook-static/atlas-site"),
);
const HB = join(SITE, "handbook");

const index = JSON.parse(readFileSync(join(HB, "index.json"), "utf8")) as {
  entries: Record<string, { id: string; type: string }>;
};
const docsIds = new Set(
  Object.values(index.entries)
    .filter((e) => e.type === "docs")
    .map((e) => e.id),
);

const files = ["kit.json", "llms.txt", "llms-full.txt"].map((f) => join(HB, f));
const cdir = join(HB, "c");
if (existsSync(cdir))
  for (const f of readdirSync(cdir)) files.push(join(cdir, f));

const dead: string[] = [];
let linked = 0;
for (const f of files) {
  if (!existsSync(f)) continue;
  for (const m of readFileSync(f, "utf8").matchAll(
    /path=\/docs\/([A-Za-z0-9_-]+)/g,
  )) {
    linked++;
    if (!docsIds.has(m[1]!)) dead.push(`${f.replace(SITE + "/", "")}: ${m[1]}`);
  }
}
// Atlas builds `?path=/docs/<id>` at run time from each register row's id.
for (const r of buildRegister(REPO)) {
  if (!r.handbook) continue;
  linked++;
  if (!docsIds.has(r.handbook)) dead.push(`atlas ${r.slug}: ${r.handbook}`);
}

// The Handbook's links into the Atlas (`#/c/<id>`).
{
  const rows = JSON.parse(
    readFileSync(
      join(DOCS, "src/lib/kit/generated/kit-components.json"),
      "utf8",
    ),
  ) as { slug: string; title: string | null; source: string | null }[];
  const { ids } = atlasPages(REPO, rows);
  const known = new Set(ids);
  const atlasFile = join(HB, "kit-atlas.json");
  if (existsSync(atlasFile))
    for (const [title, id] of Object.entries(
      JSON.parse(readFileSync(atlasFile, "utf8")) as Record<string, string>,
    )) {
      linked++;
      if (!known.has(id)) dead.push(`kit-atlas.json: ${title} -> #/c/${id}`);
    }
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    );
  for (const f of walk(join(HB, "assets")).filter((x) => x.endsWith(".js")))
    for (const m of readFileSync(f, "utf8").matchAll(
      /#\/c\/([A-Za-z0-9%_-]+)/g,
    )) {
      linked++;
      const id = decodeURIComponent(m[1]!);
      if (!known.has(id)) dead.push(`${f.replace(SITE + "/", "")}: #/c/${id}`);
    }
}

if (dead.length) {
  console.error(
    `✗ ${dead.length} Handbook link(s) name no docs entry of handbook/index.json or no Atlas page:`,
  );
  for (const d of [...new Set(dead)].slice(0, 40)) console.error("  " + d);
  process.exit(1);
}
console.log(
  `✓ ${linked} Handbook links, every id is a docs entry of handbook/index.json`,
);
