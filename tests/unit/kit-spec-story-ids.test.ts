// @vitest-environment node
/**
 * Every story a kit spec names still exists. A spec that names a story by a
 * title the Handbook has since moved (`components-input` after Input moved
 * under Components/Fields) opens Storybook's "Couldn't find story" page, whose
 * empty `#storybook-root` never becomes visible: each such test waited its
 * whole 30 s timeout in the Nightly and said nothing about why. This reads the
 * story ids written in apps/docs/tests/kit/*.ts and checks the title half of
 * each against the titles the stories files and MDX pages declare, so a rename
 * fails here, in the fast lane, with the name that went stale.
 *
 * Only the story roots that move with the kit count (packages/svelte and the
 * docs app): the kit's specs leave for Aurora at the cutover, where the app's
 * src/lib does not exist, so a kit spec may only name stories that move. The
 * app's own stories have their specs in tests/workshop, guarded by
 * tests/unit/workshop-spec-story-ids.test.ts.
 *
 * Which literals are story ids is derived, not listed: a literal counts when
 * it starts with the first segment of a title some stories file declares
 * (`Components/…` → `components-`), in the moving roots and, where it
 * exists, the app's src/lib. A hand-kept list once missed `Composites/` and
 * `Layout/`, and five app stories stayed in kit specs with the guard green.
 * Every file under the kit's test folder counts, helpers and the JSON
 * known-lists included.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sanitize } from "storybook/internal/csf";
import { describe, expect, it } from "vitest";
import { itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const KIT = join(REPO, "apps/docs/tests/kit");

/** The story roots that move with the kit. */
const MOVING = ["packages/svelte/src", "apps/docs/src"];
/** The app's story root; absent in Aurora. */
const APP_STORIES = "src/lib";

/** Every `.stories.svelte` and `.mdx` file under the given folders. */
function sourceFiles(dirs: string[]): string[] {
  const out: string[] = [];
  for (const dir of dirs) {
    const root = join(REPO, dir);
    let names: string[];
    try {
      names = readdirSync(root, { recursive: true, encoding: "utf8" });
    } catch {
      continue;
    }
    for (const name of names)
      if (
        !name.includes("node_modules") &&
        (name.endsWith(".stories.svelte") || name.endsWith(".mdx"))
      )
        out.push(join(root, name));
  }
  return out;
}

/** The title of every stories file and standalone MDX page, as written. */
export function declaredTitles(texts: string[]): string[] {
  const out: string[] = [];
  for (const text of texts) {
    for (const m of text.matchAll(
      /defineMeta\(\s*\{[\s\S]*?\btitle:\s*"([^"]+)"/g,
    ))
      out.push(m[1]!);
    for (const m of text.matchAll(/<Meta\b[^>]*\btitle="([^"]+)"/g))
      out.push(m[1]!);
  }
  return out;
}

/** The sanitized title of every stories file and standalone MDX page. */
export function declaredTitleIds(texts: string[]): Set<string> {
  return new Set(declaredTitles(texts).map((t) => sanitize(t)));
}

/**
 * The id prefix of every title group the given titles declare: `Components/…`
 * gives `components-`. Sanitized ids hold only [a-z0-9-], so no escaping.
 */
export function titleGroups(titles: string[]): RegExp {
  const groups = [
    ...new Set(titles.map((t) => sanitize(t.split("/")[0]!))),
  ].sort();
  if (groups.length === 0) throw new Error("no story title declares a group");
  return new RegExp(`^(?:${groups.join("|")})-`);
}

/**
 * The story ids a spec's source names: a quoted literal in a title group,
 * either a whole id (`components-fields-input--states`) or a title used as a
 * base (`components-fields-input`). A prefix that ends in `-` (a family
 * filter) is not an id.
 */
export function namedTitleIds(source: string, groups: RegExp): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/["'`]([a-zà-ÿ0-9][a-zà-ÿ0-9-]*)["'`$]/g)) {
    const literal = m[1]!;
    if (!groups.test(literal) || /[^-]-$/.test(literal)) continue;
    const title = literal.split("--")[0]!;
    if (title.endsWith("-")) continue;
    out.push(title);
  }
  return out;
}

/** Every file under the kit's test folder a story id can sit in. */
function kitFiles(): string[] {
  return readdirSync(KIT, { recursive: true, encoding: "utf8" })
    .filter((n) => /\.(?:ts|mjs|json)$/.test(n))
    .sort();
}

describe("kit specs name only stories that exist", () => {
  const texts = (dirs: string[]) =>
    sourceFiles(dirs).map((f) => readFileSync(f, "utf8"));
  const titles = declaredTitleIds(texts(MOVING));
  const groups = titleGroups(
    declaredTitles(
      texts(
        existsSync(join(REPO, APP_STORIES)) ? [...MOVING, APP_STORIES] : MOVING,
      ),
    ),
  );

  it("reads the Handbook's titles", () => {
    expect(titles.has("components-actions-button")).toBe(true);
    expect(titles.has("start-do-and-don-t")).toBe(true);
  });

  it("derives the title groups from the declared titles", () => {
    for (const id of ["components-x", "foundations-x", "start-x", "patterns-x"])
      expect(groups.test(id), id).toBe(true);
    expect(groups.test("[data-slot=button]")).toBe(false);
    expect(titleGroups(["Composites/Detail hero", "Layout/Shell"]).source).toBe(
      "^(?:composites|layout)-",
    );
  });

  // The groups the hand-kept list missed: the app's stories declare them.
  itApp("counts the app's own title groups too", () => {
    for (const id of ["charts-x", "product-x", "composites-x", "layout-x"])
      expect(groups.test(id), id).toBe(true);
  });

  it("reads helpers and the JSON known-lists, not only the specs", () => {
    const files = kitFiles();
    expect(files.some((f) => f.startsWith("_helpers/"))).toBe(true);
    expect(files).toContain("docs-axe-known.json");
  });

  it("every title a kit file names is declared by a stories file or a page", () => {
    const stale: string[] = [];
    for (const file of kitFiles())
      for (const title of namedTitleIds(
        readFileSync(join(KIT, file), "utf8"),
        groups,
      ))
        if (!titles.has(title)) stale.push(`${file}: ${title}`);
    expect([...new Set(stale)]).toEqual([]);
  });

  // The guard proved by inversion: the shapes a spec writes a story in. The
  // groups are fixed here so the rows hold in Aurora too, where the app's
  // groups are not declared.
  const probeGroups = titleGroups([
    "Components/x",
    "Foundations/x",
    "Charts/x",
    "Composites/x",
  ]);
  it.each([
    [
      "the stale base the Nightly found",
      '"components-input",',
      "components-input",
    ],
    ["a whole id", '"components-input--states"', "components-input"],
    [
      "a template base",
      "`components-yearfield--${story}`",
      "components-yearfield",
    ],
    ["a single-quoted id", "'foundations-gone--docs'", "foundations-gone"],
    // A story of the app's own (src/lib) is not a kit story: Aurora's
    // Handbook will never serve it.
    ["an app story", '"charts-stattiles--all-variants"', "charts-stattiles"],
    // A group the hand-kept list missed.
    [
      "an app composite",
      '"composites-detailhero--states"',
      "composites-detailhero",
    ],
  ])("finds %s", (_kind, source, title) => {
    expect(namedTitleIds(source, probeGroups)).toEqual([title]);
    expect(titles.has(title)).toBe(false);
  });

  it.each([
    ["a family prefix", '"components-data-display-list-query-"'],
    ["a module path", '"./_helpers/story-url"'],
    ["a selector", '"[data-slot=button]"'],
  ])("passes %s", (_kind, source) => {
    expect(namedTitleIds(source, probeGroups)).toEqual([]);
  });
});
