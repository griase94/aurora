// @vitest-environment node
/**
 * The Handbook's sidebar is one tree: Start, Foundations, Components (by the
 * Atlas's families), Patterns, and the internal-only Workshop.
 *
 * Storybook places a title whose first segment storySort does not know after
 * everything it does know, so a stray root ends up where nobody looks. The
 * tree lives in three places that must agree: apps/docs/src/lib/kit/taxonomy.ts
 * (whose families are the Atlas's showcase/groups.ts), the inline copies in
 * apps/docs/.storybook/preview.ts (Storybook refuses a named constant there),
 * and the titles the stories declare. A component page also sits in the same
 * family as its Atlas entry, so the two sites never file one component twice.
 *
 * The app's own stories (src/lib, the app's workshop Storybook) are not in
 * the Handbook; their titles only need a row in the title map, which tells
 * kit-gen where they belong.
 */
import { describe, expect, it, vi } from "vitest";

// These two walk the whole repository (and kit-gen on a cold checkout): over the 5 s default on a loaded runner, and over 30 s once on the CI pool.
vi.setConfig({ testTimeout: 90_000 });
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import {
  COMPONENT_GROUPS,
  FOUNDATIONS_ORDER,
  KIT_ROOTS,
  START_ORDER,
} from "../../apps/docs/src/lib/kit/taxonomy";
import { TITLE_MAP } from "../../apps/docs/src/lib/kit/workshop/title-map";
import { GROUPS } from "../../apps/docs/src/lib/kit/showcase/groups";
import { buildRegister } from "../../apps/docs/src/lib/kit/showcase/plugins/kit-inventory";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import { ensureKitGen } from "./helpers/ensure-kit-gen";
import {
  currentPath,
  LEGACY_ID_PREFIXES,
} from "../../apps/docs/.storybook/legacy-ids";
import { ifApp, itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.stories\.svelte$|\.mdx$/.test(entry)) out.push(full);
  }
  return out;
}

/** Every title a story file or a stand-alone MDX page declares. */
export function declaredTitles(
  roots = [
    // An application's src/lib (where there is one), Aurora's package and its docs app.
    ...ifApp(() => [join(REPO, "src", "lib")]),
    ...HANDBOOK_ROOTS,
  ],
): { file: string; title: string }[] {
  const out: { file: string; title: string }[] = [];
  for (const file of roots.flatMap((r) => walk(r))) {
    const text = readFileSync(file, "utf8");
    const m = file.endsWith(".mdx")
      ? /<Meta\s[^>]*title=(["'])((?:(?!\1).)+)\1/.exec(text)
      : // The title ends at its own closing quote: "Start/Do and don't".
        /defineMeta\(\s*\{[\s\S]*?\btitle:\s*(["'`])((?:(?!\1)[^\\\n])+)\1/.exec(
          text,
        );
    if (m?.[2]) out.push({ file: relative(REPO, file), title: m[2] });
  }
  return out;
}

/**
 * Related references that name a story of the application, not of the kit.
 * Today's debt, recorded so the kit's own run names each one instead of
 * hiding it behind the application: it resolves only where `src/` exists.
 * Shrink only; EMPTY before the split (S1), the lane in the value owns the
 * rewrite (point at a kit page, or drop the reference).
 */
const POINTS_AT_APP: Record<string, string> = {};

/** Where the Handbook's own stories and pages live. */
const HANDBOOK_ROOTS = [
  join(REPO, "packages", "svelte", "src", "lib"),
  join(REPO, "apps", "docs", "src", "lib"),
];

/** Storybook's id sanitiser (storybook/internal/csf `sanitize`). */
function sanitize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

/** The array literal assigned to `const <name> = [...]` in preview.ts. */
function previewList(name: string): string[] {
  const text = readFileSync(
    join(REPO, "apps/docs/.storybook", "preview.ts"),
    "utf8",
  );
  const m = new RegExp(`const ${name} = \\[([^\\]]*)\\]`).exec(text);
  if (!m?.[1]) return [];
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]!);
}

describe("kit story roots", () => {
  const titles = declaredTitles(HANDBOOK_ROOTS);
  const appTitles = declaredTitles(ifApp(() => [join(REPO, "src", "lib")]));

  it("finds the stories at all", () => {
    expect(titles.length).toBeGreaterThan(60);
    expect(titles.map((t) => t.title)).toContain("Start/Welcome");
  });

  it("preview.ts orders exactly the tree's roots, Start, Foundations and families", () => {
    expect(previewList("roots")).toEqual([...KIT_ROOTS]);
    expect(previewList("start")).toEqual([...START_ORDER]);
    expect(previewList("foundations")).toEqual([...FOUNDATIONS_ORDER]);
    expect(previewList("groups")).toEqual([...COMPONENT_GROUPS]);
  });

  it("the families are the Atlas's, in the Atlas's order", () => {
    expect([...COMPONENT_GROUPS]).toEqual(GROUPS.map((g) => g.title.en));
  });

  it("every Handbook title's first segment is a root", () => {
    const strays = titles
      .filter(
        (t) =>
          !(KIT_ROOTS as readonly string[]).includes(t.title.split("/")[0]!),
      )
      .map((t) => `${t.file}: "${t.title}"`);
    expect(
      strays,
      `Use a root from KIT_ROOTS (apps/docs/src/lib/kit/taxonomy.ts):\n${strays.join("\n")}`,
    ).toEqual([]);
  });

  it("every Components page sits in a family, never flat", () => {
    const bad = titles
      .map((t) => t.title.split("/"))
      .filter((p) => p[0] === "Components")
      .filter(
        (p) =>
          p.length < 3 ||
          !(COMPONENT_GROUPS as readonly string[]).includes(p[1]!),
      )
      .map((p) => p.join("/"));
    expect(bad).toEqual([]);
  });

  it("every Start and Foundations page has its place in the reading order", () => {
    const bad = titles
      .map((t) => t.title.split("/"))
      .filter(
        (p) =>
          (p[0] === "Start" && !START_ORDER.includes(p[1]!)) ||
          (p[0] === "Foundations" && !FOUNDATIONS_ORDER.includes(p[1]!)),
      )
      .map((p) => p.join("/"));
    expect(bad).toEqual([]);
  });

  it("a component sits in the same family in the Handbook as in the Atlas", () => {
    ensureKitGen(REPO);
    const byId = new Map<string, string>(
      titles.map((t) => [`${sanitize(t.title)}--docs`, t.title] as const),
    );
    const family = new Map(GROUPS.map((g) => [g.id as string, g.title.en]));
    const rows = buildRegister(REPO);
    const wrong: string[] = [];
    let compared = 0;
    for (const e of buildIndex(REPO).entries) {
      const id = rows.find((r) => r.file === e.source)?.handbook;
      const title = id ? byId.get(id) : undefined;
      if (!title?.startsWith("Components/")) continue;
      compared++;
      const want = family.get(e.group);
      if (title.split("/")[1] !== want)
        wrong.push(`${title}: the Atlas files it under "${want}"`);
    }
    expect(compared).toBeGreaterThan(40);
    expect(wrong).toEqual([]);
  });

  it("every app story outside the tree has a row in the title map", () => {
    const mapped = new Set(TITLE_MAP.map((m) => m.from));
    const unmapped = appTitles
      .filter(
        (t) =>
          !(KIT_ROOTS as readonly string[]).includes(t.title.split("/")[0]!) &&
          !t.title.startsWith("Product/") &&
          !t.title.startsWith("Charts/"),
      )
      .filter((t) => !mapped.has(t.title))
      .map((t) => `${t.file}: "${t.title}"`);
    expect(unmapped).toEqual([]);
  });

  itApp("every title-map row names an app story that still declares it", () => {
    const declared = new Set(appTitles.map((t) => t.title));
    expect(
      TITLE_MAP.filter((m) => !declared.has(m.from)).map((m) => m.from),
    ).toEqual([]);
  });

  it("every old page address leads to a title that exists", () => {
    const current = new Set(titles.map((t) => sanitize(t.title)));
    const dead = LEGACY_ID_PREFIXES.filter(([, to]) => !current.has(to)).map(
      ([from, to]) => `${from} → ${to}`,
    );
    expect(dead).toEqual([]);
    expect(currentPath("/docs/components-badge--docs")).toBe(
      "/docs/components-status-identity-badge--docs",
    );
    expect(currentPath("/story/composites-listhead--search-mode")).toBe(
      "/story/components-data-display-listhead--search-mode",
    );
    expect(currentPath("/docs/components-actions-button--docs")).toBeNull();
  });

  /**
   * The Related references of the Handbook's stories that match no page,
   * resolved against `known` titles (kit-gen resolves a reference through the
   * title map, and the Atlas by the full title, the component name or the
   * title's last segment: a reference that matches none of them silently
   * disappears from both; it did for 19 after the sidebar moved). Keys are `file: "ref"`.
   */
  function deadRelated(known: Set<string>): string[] {
    const lastSegments = new Set([...known].map((t) => t.split("/").at(-1)!));
    const dead: string[] = [];
    for (const { file } of titles.filter((t) => t.file.endsWith(".svelte"))) {
      const text = readFileSync(join(REPO, file), "utf8");
      const list = /\brelated:\s*\[([^\]]*)\]/.exec(text)?.[1];
      for (const ref of [
        ...(list ?? "").matchAll(/(["'])((?:(?!\1).)+)\1/g),
      ].map((m) => m[2]!)) {
        const bare = !ref.includes("/");
        if (!(bare ? lastSegments.has(ref) : known.has(ref)))
          dead.push(`${file}: "${ref}"`);
      }
    }
    return dead;
  }

  const kitKnown = () =>
    new Set([...titles.map((t) => t.title), ...TITLE_MAP.map((m) => m.from)]);

  it("every Related reference of a Handbook story resolves to a kit page, or is on the points-at-app list", () => {
    // The kit alone, in either tree: Handbook titles and the title map. An
    // application's titles count only in the app-tree test below.
    const dead = deadRelated(kitKnown()).filter((d) => !(d in POINTS_AT_APP));
    expect(dead, dead.join("\n")).toEqual([]);
  });

  it("the points-at-app list only shrinks: each entry is still a reference no kit page answers", () => {
    const still = new Set(deadRelated(kitKnown()));
    const done = Object.keys(POINTS_AT_APP).filter((k) => !still.has(k));
    expect(
      done,
      `Fixed, delete from POINTS_AT_APP:\n${done.join("\n")}`,
    ).toEqual([]);
  });

  itApp(
    "every Related reference of a Handbook story resolves to a page of the kit or of this application",
    () => {
      const dead = deadRelated(
        new Set([...kitKnown(), ...appTitles.map((t) => t.title)]),
      );
      expect(dead, dead.join("\n")).toEqual([]);
    },
  );

  it("an old address follows every later move, so old rows never change", () => {
    // Two hops: the oldest prefix reaches the newest page.
    const rows = [
      ["old-a", "old-b"],
      ["old-b", "new-c"],
    ] as const;
    expect(currentPath("/docs/old-a--docs", rows)).toBe("/docs/new-c--docs");
    expect(currentPath("/story/old-b--x", rows)).toBe("/story/new-c--x");
    expect(currentPath("/docs/new-c--docs", rows)).toBeNull();
  });

  it("the Start pages exist where the sidebar expects them", () => {
    expect(
      existsSync(join(REPO, "apps/docs/src/lib/kit/start/Start.mdx")),
    ).toBe(true);
  });
});

it("the points-at-app list stays empty: the split carries no reference into the application", () => {
  expect(Object.keys(POINTS_AT_APP)).toEqual([]);
});
