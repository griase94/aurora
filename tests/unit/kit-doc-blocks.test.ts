// @vitest-environment node
/**
 * The data chapters of a component page are React doc blocks, not stories
 * (apps/docs/.storybook/blocks). Three ways this drifts back:
 *
 * - a story file brings back a block story (Header, Canon, Keymap, Known
 *   gaps, Tokens, Usage, Provenance) and the index grows by one hidden
 *   "story" per page again;
 * - an MDX page embeds one of those as `<Canvas of={Stories.Header} />`;
 * - an MDX page uses a `<Kit...>` block the barrel does not export.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { rewriteCitationText } from "../../apps/docs/src/lib/kit/handbuch/data/rewrite-citations";
import { ifApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const BLOCKS = readFileSync(
  join(REPO, "apps/docs/.storybook/blocks/index.ts"),
  "utf8",
);
const EXPORTED = new Set(
  [...BLOCKS.matchAll(/export \{([^}]*)\}/g)].flatMap((m) =>
    m[1]!.split(",").map((n) => n.trim()),
  ),
);
/**
 * The chapters that are doc blocks, under every name a story for one has had:
 * the export names and the sidebar names, normalised (lower case, no spaces).
 */
const DATA_STORIES = [
  "Header",
  "PageHeader",
  "Canon",
  "Keymap",
  "KnownGaps",
  "KnownIssues",
  "Tokens",
  "Usage",
  "Provenance",
  "ProvenanceAndGuards",
];
const normal = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const DATA_NAMES = new Set(DATA_STORIES.map(normal));

/**
 * A story that shares a block's name but is a specimen: SearchField's
 * "Tokens" shows the filter tokens in the field, not the CSS variables.
 */
const SPECIMEN_OF_THAT_NAME = new Set([
  "packages/svelte/src/lib/components/ui/list-query/SearchField.stories.svelte: Tokens",
  "packages/svelte/src/lib/components/ui/list-query/SearchField.mdx: Tokens",
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.stories\.svelte$|\.mdx$/.test(entry)) out.push(full);
  }
  return out;
}

const files = [
  ...walk(join(REPO, "packages/svelte/src")),
  ...ifApp(() => walk(join(REPO, "src/lib"))),
  ...walk(join(REPO, "apps/docs/src")),
];

describe("component page data chapters", () => {
  it("no story file declares a data-chapter story", () => {
    const bad: string[] = [];
    for (const f of files.filter((f) => f.endsWith(".stories.svelte"))) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/<Story\b([^>]*)>/g)) {
        for (const attr of ["exportName", "name"]) {
          const value = new RegExp(`\\b${attr}="([^"]*)"`).exec(m[1]!)?.[1];
          if (value !== undefined && DATA_NAMES.has(normal(value)))
            bad.push(`${relative(REPO, f)}: ${value}`);
        }
      }
    }
    expect(
      [...new Set(bad)].filter((b) => !SPECIMEN_OF_THAT_NAME.has(b)),
      "use the <Kit...> block in the MDX instead",
    ).toEqual([]);
  });

  it("no MDX page embeds a data chapter as a Canvas", () => {
    const bad: string[] = [];
    for (const f of files.filter((f) => f.endsWith(".mdx"))) {
      const src = readFileSync(f, "utf8");
      for (const name of DATA_STORIES) {
        if (new RegExp(`of=\\{Stories\\.${name}\\}`).test(src))
          bad.push(`${relative(REPO, f)}: ${name}`);
      }
    }
    expect(bad.filter((b) => !SPECIMEN_OF_THAT_NAME.has(b))).toEqual([]);
  });

  it("every <Kit...> an MDX page uses is exported by $kit-blocks", () => {
    const bad: string[] = [];
    for (const f of files.filter((f) => f.endsWith(".mdx"))) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/<(Kit[A-Za-z]+)\b/g)) {
        if (!EXPORTED.has(m[1]!)) bad.push(`${relative(REPO, f)}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("every block an MDX page imports is used on it", () => {
    const bad: string[] = [];
    for (const f of files.filter((f) => f.endsWith(".mdx"))) {
      const src = readFileSync(f, "utf8");
      const m = /import \{([^}]*)\} from "\$kit-blocks";/.exec(src);
      if (!m) continue;
      const body = src.replace(m[0], "");
      for (const name of m[1]!.split(",").map((n) => n.trim())) {
        if (name && !new RegExp(`<${name}\\b`).test(body))
          bad.push(`${relative(REPO, f)}: ${name}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("every MDX page that uses a block imports it", () => {
    const bad: string[] = [];
    for (const f of files.filter((f) => f.endsWith(".mdx"))) {
      const src = readFileSync(f, "utf8");
      const imported = new Set(
        [...src.matchAll(/import \{([^}]*)\} from "\$kit-blocks";/g)].flatMap(
          (m) => m[1]!.split(",").map((n) => n.trim()),
        ),
      );
      for (const m of src.matchAll(/<(Kit[A-Za-z]+)\b/g)) {
        if (!imported.has(m[1]!)) bad.push(`${relative(REPO, f)}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

/**
 * The sidebar-hidden ("!dev") stories of a component page are its specimens.
 * A story that is hidden, is none of the specimen names below AND is not
 * shown on its own docs page (`Stories.<exportName>` in the sibling MDX) is
 * a data chapter in disguise, and the index grows by one story for nothing. The
 * count of those can only go down: lower CEILING when one is ported or
 * deleted, never raise it for a new page (use a doc block, or a specimen).
 */
describe("hidden stories of the component pages", () => {
  const SPECIMEN_NAMES = new Set(
    [
      "Overview",
      "Do / Don't",
      "Anatomy",
      "All variants",
      "States",
      "Reading the chart",
      "State matrix",
      // Viewport fixtures: the Stage owns widths, so the sidebar lists none;
      // the kit specs still open them by id.
      "Phone 390",
      "Desktop 1440",
      "Phone 390 (dock)",
      "Desktop 1440 (dock)",
    ].map(normal),
  );
  /**
   * Today's non-specimen hidden stories under packages/svelte and
   * src/lib/components, the ones with a reason (a design review's options,
   * a measured table that renders tokens as swatches, a part tree). Not the
   * Handbuch's own pages (apps/docs/src), which are not component pages.
   */
  const CEILING = 20;

  it("the non-specimen ones stay at or below the ceiling", () => {
    const names: string[] = [];
    for (const f of files.filter(
      (f) =>
        f.endsWith(".stories.svelte") && !f.startsWith(join(REPO, "apps/docs")),
    )) {
      const mdx = f.replace(/\.stories\.svelte$/, ".mdx");
      const page = existsSync(mdx) ? readFileSync(mdx, "utf8") : "";
      for (const m of readFileSync(f, "utf8").matchAll(/<Story\b([^>]*)>/g)) {
        if (!m[1]!.includes("!dev")) continue;
        const name = /\bname="([^"]*)"/.exec(m[1]!)?.[1] ?? "?";
        const exportName = /\bexportName="([^"]*)"/.exec(m[1]!)?.[1];
        const onPage =
          exportName !== undefined &&
          new RegExp(`\\bStories\\.${exportName}\\b`).test(page);
        if (!SPECIMEN_NAMES.has(normal(name)) && !onPage)
          names.push(`${relative(REPO, f)}: ${name}`);
      }
    }
    expect(names.length, names.join("\n")).toBeLessThanOrEqual(CEILING);
  });
});

// The 'unavailable' state of the provenance block is proven by a real render in
// tests/unit/kit-history-unavailable.test.ts.

/**
 * A story or MDX page under the kit reaches the docs app through the
 * `$kit` alias, never through a 7-level relative path
 * (`../../../../../../../apps/docs/src/lib/kit/...`).
 */
const DOCS_KIT = join(REPO, "apps/docs/src/lib/kit");

/** The relative specifiers of a source text that resolve into the docs app's kit folder. */
function relativeReachesDocsKit(file: string, src: string): string[] {
  const hits: string[] = [];
  for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']*)["']/g)) {
    const target = resolve(dirname(file), m[1]!);
    if (target === DOCS_KIT || target.startsWith(`${DOCS_KIT}/`))
      hits.push(m[1]!);
  }
  return hits;
}

describe("stories and MDX reach the docs app by alias", () => {
  it("the detector sees the old 7-level specifier and not the alias", () => {
    const file = join(
      REPO,
      "packages/svelte/src/lib/components/ui/Button.stories.svelte",
    );
    // Assembled at run time: written whole, the CI graph scanner would read it as a real import.
    const old = `import Stage from "${"../".repeat(6)}apps/docs/src/lib/kit/handbuch/Stage.svelte";`;
    expect(relativeReachesDocsKit(file, old)).toHaveLength(1);
    expect(
      relativeReachesDocsKit(
        file,
        `import Stage from "$kit/handbuch/Stage.svelte";\nimport B from "./Button.svelte";`,
      ),
    ).toEqual([]);
  });

  it("no story or MDX under packages/svelte/src or src/lib has a relative import into apps/docs/src/lib/kit", () => {
    const bad: string[] = [];
    for (const f of files.filter(
      (f) => !f.startsWith(join(REPO, "apps/docs")),
    )) {
      for (const spec of relativeReachesDocsKit(f, readFileSync(f, "utf8")))
        bad.push(`${relative(REPO, f)}: ${spec}`);
    }
    expect(bad, "import it as $kit/... instead").toEqual([]);
  });
});

/**
 * `$kit` and `$kit-blocks` are aliases of the docs app and of the stories and
 * MDX that Storybook builds. The root app's Vite config has no such alias, so
 * app code that imports one type-checks (svelte.config.js maps it for
 * svelte-check) and fails only at `pnpm build`. A flat-config
 * no-restricted-imports block would REPLACE the options of the three scopes
 * that already set the rule, so this guard names the file kinds exactly.
 */
function walkApp(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walkApp(full, out);
    else if (
      /\.(ts|svelte)$/.test(entry) &&
      !/\.(stories\.svelte|test\.ts|spec\.ts)$/.test(entry)
    )
      out.push(full);
  }
  return out;
}

describe("app code does not import the docs aliases", () => {
  it("no src/ or packages/ source file outside stories and tests imports $kit or $kit-blocks", () => {
    const bad: string[] = [];
    for (const f of [
      ...ifApp(() => walkApp(join(REPO, "src"))),
      ...walkApp(join(REPO, "packages/svelte/src")),
    ]) {
      if (/["']\$kit(?:-blocks)?(?:\/|["'])/.test(readFileSync(f, "utf8")))
        bad.push(relative(REPO, f));
    }
    expect(bad, "only stories and MDX reach the docs app").toEqual([]);
  });
});

describe("one data contract for the Svelte and the React blocks", () => {
  it("the React blocks declare no row type of their own", () => {
    const dir = join(REPO, "apps/docs/.storybook/blocks");
    const bad: string[] = [];
    for (const f of readdirSync(dir).filter((f) => /\.(ts|tsx)$/.test(f))) {
      const src = readFileSync(join(dir, f), "utf8");
      for (const m of src.matchAll(
        /\b(?:interface|type)\s+(TokenRow|UsageRow|ChangelogRow|StatusRow)\b/g,
      ))
        bad.push(`${f}: ${m[1]}`);
    }
    expect(bad, 'import type { … } from "$kit/handbuch/data/types"').toEqual(
      [],
    );
  });

  it("rewriteCitationText replaces a moved citation and tolerates a missing map", () => {
    const moved = { "a.svelte:10-20": "a.svelte:12-22" };
    expect(rewriteCitationText("see a.svelte:10-20 here", moved)).toBe(
      "see a.svelte:12-22 here",
    );
    expect(rewriteCitationText("see a.svelte:10-20", null)).toBe(
      "see a.svelte:10-20",
    );
    expect(rewriteCitationText("nothing", moved)).toBe("nothing");
  });
});

describe("the component page template", () => {
  it("every code fence in it is closed, so the MDX example is not cut short", () => {
    const text = readFileSync(
      join(REPO, "apps/docs/src/lib/kit/templates/ComponentPage.template.md"),
      "utf8",
    );
    let open: { length: number; line: number } | null = null;
    text.split("\n").forEach((line, i) => {
      const m = /^(`{3,})(.*)$/.exec(line);
      if (!m) return;
      if (open === null) open = { length: m[1]!.length, line: i + 1 };
      else if (m[1]!.length >= open.length && m[2]!.trim() === "") open = null;
    });
    expect(open, "a fence opened and never closed").toBeNull();
  });

  it("the MDX example holds every chapter inside its fence", () => {
    const text = readFileSync(
      join(REPO, "apps/docs/src/lib/kit/templates/ComponentPage.template.md"),
      "utf8",
    );
    const start = text.indexOf("````mdx");
    const end = text.indexOf("\n````", start + 7);
    const example = text.slice(start, end);
    expect(example).toContain("## 11 Tokens");
    expect(example).toContain("</KitMaintainer>");
    // Prose after the example is outside it.
    expect(text.slice(end)).toContain("### What each block is for");
  });
});
