// @vitest-environment node
/**
 * The agent index (kit.json, llms.txt, llms-full.txt, Choose a component) is
 * read from source by apps/docs/scripts/kit-index.ts. These tests hold its coverage and
 * its parsers: every ui/ folder appears, a documented component carries its
 * import line and chapter 03, and the parsers read the forms the pages use.
 */
import { describe, expect, it, vi } from "vitest";

// The index of the monorepo, which reads the reference app (KIT_APP_ROOT,
// apps/docs/scripts/kit-roots.ts): its product parts are what several cases
// below hold. Set before the generators load, which read it once.
vi.hoisted(() => {
  process.env["KIT_APP_ROOT"] ??= new URL("../..", import.meta.url).pathname;
});
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
import {
  chooseMissing,
  chooseRows,
  componentFacts,
  componentMd,
  componentName,
  componentRows,
  contentWords,
  decodeEntities,
  foldIntent,
  insteadWith,
  kebab,
  MIN_INSTEAD_WORDS,
  docsIdOf,
  kitIndex,
  llmsTxt,
  resolveTarget,
  sourceFacts,
  stripRefs,
  whenToUse,
} from "../../apps/docs/scripts/kit-index";
import {
  LOOK_AXES,
  TOKENS,
  type LookAxis,
} from "../../packages/tokens/src/lib/tokens/index";
import { packagedDesign, packagedIndex } from "../../scripts/aurora-pack.mjs";
import { waitForKitGen } from "./helpers/ensure-kit-gen";
import { itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const UI = join(REPO, "packages", "svelte", "src", "lib", "components", "ui");

describe("kit index", () => {
  const components = componentFacts(kitTargets(), []);

  it("every ui/ folder that ships a component appears in kit.json", () => {
    const folders = readdirSync(UI)
      .map((f) => join(UI, f))
      .filter(
        (p) =>
          statSync(p).isDirectory() &&
          readdirSync(p).some(
            (f) =>
              f.endsWith(".svelte") && !/\.(test|stories)\.svelte$/.test(f),
          ),
      )
      .map(
        (p) => `packages/svelte/src/lib/components/ui/${p.split("/").pop()}`,
      );
    expect(folders.length).toBeGreaterThan(30);
    const listed = new Set(components.map((c) => c.folder));
    expect(folders.filter((f) => !listed.has(f))).toEqual([]);
  });

  it("gives every core component the import line app code writes: its @aurora entry, as code, not HTML", () => {
    const core = components.filter(
      (c) =>
        c.layer === "core" &&
        c.importLine &&
        c.folder.startsWith("packages/svelte/src/lib/components/ui/") &&
        !c.folder.includes("/_"),
    );
    expect(core.length).toBeGreaterThan(40);
    const off = core
      .filter(
        (c) =>
          // A family (Dialog.Root, Dialog.Content, …) is imported as a
          // namespace: `import { Dialog }` would be the Root alone.
          !/^import (?:\{ [^}]+ \}|\* as [A-Za-z]+) from "@aurora\/svelte\/[a-z-/]+";$/.test(
            c.importLine!,
          ),
      )
      .map((c) => `${c.name}: ${c.importLine}`);
    expect(off).toEqual([]);
    const formFooter = components.find((c) => c.name === "FormFooter");
    expect(formFooter?.importLine).toBe(
      'import { FormFooter } from "@aurora/svelte/form-footer";',
    );
    expect(llmsTxt(components)).not.toMatch(/&quot;|&#39;|&amp;/);
    // The family's import is the namespace its parts hang off.
    expect(components.find((c) => c.name === "Dialog")?.importLine).toBe(
      'import * as Dialog from "@aurora/svelte/dialog";',
    );
    const dialog = components.find((c) => c.name === "Dialog");
    expect(dialog?.parts?.map((p) => p.name)).toEqual(
      expect.arrayContaining([
        "Dialog.Root",
        "Dialog.Content",
        "Dialog.Footer",
      ]),
    );
    expect(
      dialog?.parts?.find((p) => p.name === "Dialog.Content")?.export,
    ).toBe("DialogContent");
  });

  it("decodes the entities an attribute-form import line was written with", () => {
    expect(
      decodeEntities("import X from &quot;a&quot;; &#39;b&#39; &amp;&lt;&gt;"),
    ).toBe("import X from \"a\"; 'b' &<>");
  });

  it("a documented component carries name, layer, status, import line and chapter 03", () => {
    const button = components.find((c) => c.name === "Button");
    expect(button).toBeDefined();
    expect(button!.docsId).toBe("components-actions-button--docs");
    expect(button!.importLine).toMatch(
      /^import \{ Button \} from "@aurora\/svelte\/button";$/,
    );
    expect(button!.layer).toBe("core");
    expect(button!.variants).toContain("primary");
    expect(button!.sizes).toContain("lg");
    expect(button!.props.find((p) => p.name === "size")?.values).toContain(
      "lg",
    );
    expect(button!.whenToUse.length).toBeGreaterThan(0);
    expect(button!.instead.length).toBeGreaterThan(0);
  });

  it('reads a kit object written with quoted keys ("purpose": …)', () => {
    // Sheet's story writes its parameters.kit JSON-style; its purpose,
    // keymap and anatomy must still reach kit.json and Atlas.
    const sheet = components.find((c) => c.name === "Sheet");
    expect(sheet?.purpose).toMatch(/panel from an edge/);
    expect(sheet?.keyboard.length).toBeGreaterThan(0);
    expect(sheet?.anatomy?.length).toBeGreaterThan(0);
  });

  it("Button's old names are listed apart, never as valid values", () => {
    // withAliases(VARIANT, ALIASES) once flattened into one list, so kit.json
    // offered `danger-outline` or `row` to an agent as a valid choice.
    const button = components.find((c) => c.name === "Button")!;
    expect(button.variants).toEqual(["primary", "secondary", "ghost", "link"]);
    expect(button.props.find((p) => p.name === "tone")?.values).toContain(
      "warn",
    );
    expect(button.sizes).toEqual(["sm", "md", "lg", "xl"]);
    expect(button.deprecatedVariants?.["danger-outline"]).toBe(
      'secondary tone="critical"',
    );
    expect(button.deprecatedSizes?.["row"]).toBe("md");
    const variant = button.props.find((p) => p.name === "variant")!;
    expect(variant.values).not.toContain("default");
    expect(variant.deprecatedValues?.["default"]).toBe("primary");
  });

  itApp("product parts are tagged product", () => {
    const lockChip = components.find((c) => c.name === "LockChip");
    expect(lockChip?.layer).toBe("product");
  });

  it("tokens carry both modes and a layer", () => {
    const index = kitIndex(components);
    const bg = index.tokens.find((t) => t.name === "--background");
    expect(bg?.light).toBeTruthy();
    expect(bg?.dark).toBeTruthy();
    expect(bg?.utility).toContain("bg-background");
    expect(index.tokens.find((t) => t.name === "--primary")?.layer).toBe(
      "brand",
    );
  });

  it("carries every look axis with all its knobs, in kit.json and llms.txt", () => {
    const axes = Object.entries(LOOK_AXES) as [string, LookAxis][];
    const { lookAxes } = kitIndex(components);
    const text = llmsTxt(components);
    expect(Object.keys(lookAxes)).toEqual(axes.map(([name]) => name));
    for (const [name, axis] of axes) {
      const { knobs, ...facts } = lookAxes[name]!;
      expect(facts, name).toEqual(axis);
      const own = TOKENS.filter((t) => t.look?.axis === name);
      expect(own.length, name).toBeGreaterThan(0);
      expect(knobs, name).toEqual(
        own.map((t) => ({
          name: `--${t.name}`,
          type: t.type,
          description: t.description,
          values: t.look!.presets,
        })),
      );
      const line = text
        .split("\n")
        .find((l) => l.startsWith(`- [${axis.attribute}](`));
      for (const value of [...axis.presets, "custom"])
        expect(line, name).toContain(`\`${value}\``);
      expect(line, name).toContain(`\`${axis.default}\` (default)`);
    }
  });

  it("llms.txt names every component's readable page first, and a docs link only where the Handbuch serves one", () => {
    const text = llmsTxt(components);
    const lines = text.split("\n");
    for (const c of components) {
      const line = lines.find((l) => l.startsWith(`- [${c.name}](/c/`));
      expect(line, c.name).toBeDefined();
      if (c.docsId && c.inHandbook)
        expect(line).toContain(`[docs](/?path=/docs/${c.docsId})`);
      else expect(line).not.toContain("[docs]");
    }
    for (const c of components.filter((x) => x.docsId && !x.inHandbook)) {
      expect(text).not.toContain(`/?path=/docs/${c.docsId})`);
    }
  });

  it("llms.txt names both sites only where it is served under a base", () => {
    expect(llmsTxt(components)).not.toContain("Aurora Atlas");
    const composed = llmsTxt(components, "/handbook");
    expect(composed).toContain("[Aurora Atlas](/)");
    expect(composed).toContain("[Aurora Handbook](/handbook/)");
    expect(composed).toContain("(/handbook/c/");
  });

  it("llms.txt leads to the screens an app can copy and to the catalogue, on the site and in the package", () => {
    const root = join(REPO, "packages/svelte/templates");
    const ids = readdirSync(root).filter((id) =>
      existsSync(join(root, id, "template.json")),
    );
    expect(ids.length).toBeGreaterThan(0);
    const site = llmsTxt(components, "/handbook", { publicBuild: true });
    expect(site).toContain("(/handbook/catalog.json)");
    for (const text of [site, packagedIndex(llmsTxt(components))]) {
      const screens = /^## Screens\n([\s\S]*?)(?=^## )/m.exec(text)?.[1] ?? "";
      expect(screens).toContain("aurora-templates add <id>");
      for (const id of ids)
        expect(screens, id).toMatch(
          new RegExp(
            `^- \\[[^\\]]+\\]\\(https://\\S+/templates/${id}\\) \\(\`${id}\`\\): \\S`,
            "m",
          ),
        );
    }
  });

  it("the package's llms.txt keeps every component and no link to a page of the site", () => {
    const site = llmsTxt(components, "", { publicBuild: true });
    const text = packagedIndex(site);
    expect(site).toContain("](/c/");
    expect(text).not.toMatch(/\]\(\/|\bc\/<name>|llms-full/);
    expect(text).toContain("aurora-skills component <Name>");
    expect(text).not.toMatch(/^## .+\n+## /m);
    // One line per component that can be imported; a pattern is a page.
    const lines = text.split("\n");
    const listed = components.filter((x) => site.includes(`- [${x.name}](/c/`));
    expect(listed.some((c) => !c.importLine)).toBe(true);
    for (const c of listed) {
      const line = lines.find((l) => l.startsWith(`- ${c.name} (`));
      if (c.importLine) expect(line, c.name).toContain(c.importLine);
      else expect(line, c.name).toBeUndefined();
    }
    expect(text).not.toMatch(/^## .+\s*$(?![\s\S])/m);
    // Links that leave the site stay.
    expect(text).toContain("](https://");
  });

  it("the package's DESIGN.md has no link that ends in nowhere", () => {
    const design = readFileSync(join(REPO, "DESIGN.md"), "utf8");
    const base = "https://github.com/o/r/blob/v1.2.3";
    const { files } = JSON.parse(
      readFileSync(join(REPO, "packages/svelte/package.json"), "utf8"),
    ) as { files: string[] };
    expect(files).toContain("DESIGN.md");
    const text = packagedDesign(design, base, files);
    // Whatever follows `](` or `]: `, so a kind of link the packer does not
    // rewrite is red here.
    const links = [...text.matchAll(/\](?:\(|: *)([^)\s]+)/g)].map(
      (m) => m[1]!,
    );
    expect(links).toContain("CHARTER.md");
    for (const link of links.filter((l) => l !== "CHARTER.md")) {
      expect(link).toMatch(/^https:\/\//);
      if (link.startsWith(base))
        expect(existsSync(join(REPO, link.replace(`${base}/`, ""))), link).toBe(
          true,
        );
    }
    // Nothing but the links changes.
    const plain = (t: string) => t.replace(/\]\([^)]*\)/g, "]()");
    expect(plain(text)).toBe(plain(design));
    expect(
      packagedDesign("[a](x.md#b) [b](#here) [c](mailto:x)", base, ["x.md"]),
    ).toBe(`[a](${base}/x.md#b) [b](#here) [c](mailto:x)`);
  });

  it("Choose a component resolves every row to a page", () => {
    const rows = chooseRows(components);
    expect(rows.length).toBeGreaterThan(50);
    expect(rows.every((r) => r.component && r.intent)).toBe(true);
  });

  it("an Instead row stands on its own: three content words, no repeats, never itself", () => {
    const rows = chooseRows(components);
    // A shorter Instead line stays only where it is its target's ONLY way in
    // ("Irreversible" is the one task that reaches ConfirmDialog).
    const isShort = (r: (typeof rows)[number]) =>
      r.kind === "instead" && contentWords(r.intent).length < MIN_INSTEAD_WORDS;
    const short = rows
      .filter(isShort)
      .filter((r) =>
        rows.some((o) => o.component === r.component && !isShort(o)),
      )
      .map((r) => `${r.intent} → ${r.component} (from ${r.from})`);
    expect(short).toEqual([]);
    // ConfirmDialog has a page of its own, so it is reached by
    // full Instead rows and the short "Irreversible" no longer has to stand in.
    expect(rows.some((r) => r.component === "ConfirmDialog")).toBe(true);
    // A word that only points at its own page ("Before") never stands in.
    expect(rows.some((r) => r.intent === "Before")).toBe(false);
    expect(contentWords("On the phone, spatial")).toEqual(["phone", "spatial"]);
    expect(contentWords("Any other status chip")).toEqual(["status", "chip"]);
    const keys = rows.map((r) => `${foldIntent(r.intent)}→${r.component}`);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    expect(foldIntent("A date")).toBe(foldIntent("Date"));
    // A page that says "not me" never ends up recommending itself
    // ("Label for a checkbox → the checkbox itself, through `label`").
    expect(
      rows
        .filter((r) => r.kind === "instead" && r.from === r.component)
        .map((r) => `${r.intent} (${r.component})`),
    ).toEqual([]);
    // No row only repeats the words of another row for the same component.
    const folded = rows.flatMap((r, i) =>
      rows
        .filter(
          (o, j) =>
            j !== i &&
            o.component === r.component &&
            contentWords(r.intent).every((w) =>
              contentWords(o.intent).includes(w),
            ),
        )
        .map((o) => `${r.intent} ⊂ ${o.intent}`),
    );
    expect(folded).toEqual([]);
  });

  it("an Instead row carries the props its target needs", () => {
    expect(
      insteadWith(
        '`ui/segmented-control` with `variant="lens"`, which sets `role="tablist"`.',
      ),
    ).toEqual(['variant="lens"']);
    expect(
      insteadWith(
        "`ui/ConfirmDialog` with `consequence` and, where it matters, `typedConfirm`.",
      ),
    ).toEqual(["consequence"]);
    expect(
      insteadWith("`ui/date-field` (compact) or `ui/hero-field/DateField`"),
    ).toEqual([]);
  });

  it("names the components no task reaches, and only those", () => {
    const rows = chooseRows(components);
    const reached = new Set(rows.map((r) => r.component));
    const missing = chooseMissing(components, rows);
    expect(missing.every((m) => !reached.has(m.component))).toBe(true);
    // A component with a purpose sentence is never "not reachable": the
    // sentence becomes its row.
    expect(missing.filter((m) => m.purpose).map((m) => m.component)).toEqual(
      [],
    );
  });

  it("near-duplicate Instead rows for one target merge and name every source", () => {
    const rows = chooseRows(components);
    const flags = rows.filter(
      (r) => r.component === "ProblemFlag" && r.kind === "instead",
    );
    const sources = flags.flatMap((r) => [r.from, ...(r.alsoFrom ?? [])]);
    expect(new Set(sources).size).toBe(sources.length);
    expect(flags.some((r) => (r.alsoFrom?.length ?? 0) >= 2)).toBe(true);
  });

  it("a component with a messages prop lists the families it takes", () => {
    // DateField forwards `messages` to its engines; FormGateLine reads the
    // field family through getFieldMessages(). An agent reading kit.json
    // learns the overridable keys only if the entry lists them.
    // AuroraRoot is the exception: its `messages` is the whole pack it
    // provides, not the override of one family.
    const takesMessages = components.filter(
      (c) =>
        c.name !== "AuroraRoot" && c.props.some((p) => p.name === "messages"),
    );
    expect(takesMessages.length).toBeGreaterThan(20);
    const missing = takesMessages
      .filter((c) => !(c.messages ?? []).length)
      .map((c) => c.name);
    expect(missing).toEqual([]);
    const families = (name: string) =>
      (components.find((c) => c.name === name)?.messages ?? []).map(
        (m) => m.family,
      );
    // DateField hands `messages` to the smart engine: the date family,
    // whose keys include the chrome's.
    expect(families("DateField")).toContain("date");
    expect(families("FormGateLine")).toContain("field");
  });

  it("every kit.json name is unique, and every entry with a docs page links it", () => {
    const names = components.map((c) => c.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    // Autodocs pages count: QuietAction has no MDX, but a page.
    expect(components.find((c) => c.name === "QuietAction")?.docsId).toBe(
      "components-actions-quietaction--docs",
    );
    expect(components.find((c) => c.name === "OverlayMotion")).toBeTruthy();
  });

  it("a component's name is the identifier an agent types", () => {
    expect(
      componentName(
        "MonthGroup sticky",
        'import MonthGroup from "$lib/components/product/MonthGroup.svelte";',
        "src/lib/components/product/MonthGroup.svelte",
      ),
    ).toBe("MonthGroup");
    expect(
      componentName(
        "StatTiles",
        'import { StatTile } from "$lib/components/charts/index.js";',
        "src/lib/components/charts/stat-tiles/StatTile.svelte",
      ),
    ).toBe("StatTile");
    expect(componentName("Button", 'import { Button } from "x";', null)).toBe(
      "Button",
    );
    // Every entry an agent can import is named by an identifier. A page
    // without an import line (a pattern, a motion study) keeps its title.
    const bad = components
      .filter((c) => c.importLine && !c.title?.startsWith("Patterns/"))
      .filter((c) => !/^[A-Z][A-Za-z0-9]*$/.test(c.name))
      .map((c) => `${c.name} (${c.title})`);
    expect(bad).toEqual([]);
  });

  it("reads chapter 03 in its three written forms", () => {
    const list = whenToUse(
      [
        "## 03 When to use",
        "",
        "**Yes**",
        "",
        "- When a click does something (`button.svelte:9`).",
        "",
        "**No**",
        "",
        "- For plain navigation.",
        "",
        "**Instead**",
        "",
        "- Several equal options side by side → SegmentedControl.",
        "",
        "## 04 Variants",
      ].join("\n"),
    );
    expect(list.yes).toEqual(["When a click does something."]);
    expect(list.no).toEqual(["For plain navigation."]);
    expect(list.instead).toEqual([
      { when: "Several equal options side by side", use: "SegmentedControl." },
    ]);
    const inline = whenToUse(
      "## 03 When to use\n\n**Yes** — for a static figure.\n\n**No** — for a trend.\n\n**Instead** — a `StatTile` row.\n",
    );
    expect(inline.yes).toEqual(["for a static figure."]);
    expect(inline.instead[0]?.use).toContain("StatTile");
  });

  it("resolves the target spellings pages use", () => {
    expect(resolveTarget("`ui/status-pill`", components)?.name).toBe(
      "StatusPill",
    );
    expect(
      resolveTarget("Components/Status & identity/StatusPill", components)
        ?.name,
    ).toBe("StatusPill");
    expect(resolveTarget("SegmentedControl.", components)?.name).toBe(
      "SegmentedControl",
    );
    // A path outranks a lower-case backtick token, which is usually a prop.
    expect(
      resolveTarget(
        "`<legend>` in a `<fieldset>`, as `ui/option-grid` does.",
        components,
      )?.name,
    ).toBe("OptionGrid");
    expect(
      resolveTarget(
        "the checkbox itself, through `label` or `children`.",
        components,
      )?.name,
    ).toBe("Label");
  });

  it("strips provenance, keeps guidance", () => {
    expect(stripRefs("Use `cta` (`button.svelte:155-160`).")).toBe(
      "Use `cta`.",
    );
    expect(stripRefs("Flat fill (#101, `button.svelte:137`).")).toBe(
      "Flat fill.",
    );
    expect(stripRefs("x (#12).")).toBe("x.");
  });

  it("ids follow Storybook's sanitiser", () => {
    expect(docsIdOf("Components/Status & feedback/Callout")).toBe(
      "components-status-feedback-callout--docs",
    );
    expect(docsIdOf("Start/Choose a component")).toBe(
      "start-choose-a-component--docs",
    );
  });

  it("the public files land where the site serves them", () => {
    // Only meaningful after kit:gen; the build test checks the HTTP side.
    // Another worker may be running kit:gen into the same folder: wait for it.
    waitForKitGen(REPO);
    const dir = join(REPO, "apps/docs/src/lib/kit/generated/public");
    if (!existsSync(dir)) return;
    expect(readdirSync(dir).sort()).toEqual([
      "c",
      // The decision tables and components `aurora-skills choose` reads.
      "catalog.json",
      // Which Handbook pages have an Atlas page; the manager reads it.
      "kit-atlas.json",
      "kit.json",
      "llms-full.txt",
      "llms.txt",
      "p",
    ]);
  });
});

describe("per-component facts (kit-components.json, c/<slug>.md)", () => {
  const components = componentFacts(kitTargets(), []);
  const rows = componentRows(components, {
    status: [
      {
        folder: "packages/svelte/src/lib/components/ui/button",
        hasStory: true,
        hasLocalTest: true,
        guards: ["tests/unit/control-height-canon.test.ts"],
      },
    ],
    usage: [{ component: "Button", callers: ["src/routes/app/+page.svelte"] }],
    changelog: [
      {
        folder: "packages/svelte/src/lib/components/ui/button",
        entries: [{ date: "2026-10-28", subject: "A change", sha: "abcdef12" }],
      },
    ],
  });
  const button = rows.find((r) => r.name === "Button")!;

  it("reads anatomy, known issues and tokens from the page's kit object", () => {
    expect(button.anatomy?.[0]).toMatchObject({
      n: 1,
      selector: '[data-slot="button"]',
    });
    expect(button.tokens).toContain("--ring");
    const withIssues = rows.filter((r) => r.knownIssues?.length);
    expect(withIssues.length).toBeGreaterThan(5);
    for (const r of withIssues)
      for (const k of r.knownIssues!) {
        expect(k.date, `${r.name}: an issue carries its date`).toMatch(
          /^\d{4}-\d{2}-\d{2}$/,
        );
        expect(["gap", "note"]).toContain(k.kind);
      }
  });

  it("joins status, guards, callers and history by folder and name", () => {
    expect(button).toMatchObject({
      slug: "button",
      hasStory: true,
      hasLocalTest: true,
      guards: ["tests/unit/control-height-canon.test.ts"],
      callers: ["src/routes/app/+page.svelte"],
    });
    expect(button.history[0]?.sha).toBe("abcdef12");
  });

  it('a Handbook page\'s Markdown twin is where its "Markdown for agents" row points', () => {
    // The block links `c/<kit.slug ?? kebab(title's last segment)>.md`.
    for (const r of rows.filter((x) => x.docsId && x.inHandbook && x.title)) {
      const page = r.pageSlug ?? kebab(r.title!.split("/").pop()!);
      expect(page, r.title!).toBe(r.slug);
    }
  });

  it("every slug is unique, lower-case kebab, and the kebab of its name", () => {
    const slugs = rows.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const r of rows) expect(r.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(kebab("StatusTimeline")).toBe("status-timeline");
    expect(kebab("IDChip")).toBe("id-chip");
  });

  it("a component page states only indexed facts, with its Handbuch link", () => {
    const md = componentMd(button, "https://kit.example");
    expect(md).toMatch(/^# Button\n/);
    expect(md).toContain(button.importLine!);
    expect(md).toContain(
      "(https://kit.example/?path=/docs/components-actions-button--docs)",
    );
    expect(md).toContain("| `size` |");
    expect(md).toContain("1. ");
    // An old name is never offered as a valid value.
    expect(md).toMatch(/Deprecated variant names[^\n]*`default` → `primary`/);
    expect(md).toContain("`tests/unit/control-height-canon.test.ts`");
  });

  it("llms.txt links each component's own page", () => {
    const txt = llmsTxt(components);
    for (const r of rows) expect(txt).toContain(`(/c/${r.slug}.md)`);
  });

  it("kit:gen writes one page per row, and no other", () => {
    // Only meaningful after kit:gen.
    const gen = join(REPO, "apps/docs/src/lib/kit/generated");
    if (!existsSync(join(gen, "kit-components.json"))) return;
    const written = JSON.parse(
      readFileSync(join(gen, "kit-components.json"), "utf8"),
    ) as { slug: string; layer?: string; docsId?: string | null }[];
    // Without an app root (or in a public build) a page is written for what
    // a consumer can import only: documented core components.
    const status = JSON.parse(
      readFileSync(join(gen, "kit-status.json"), "utf8"),
    ) as { folder: string; guards?: string[] }[];
    const everyRow =
      status.some((r) => r.folder.startsWith("src/")) &&
      status.every((r) => Array.isArray(r.guards));
    expect(readdirSync(join(gen, "public/c")).sort()).toEqual(
      written
        .filter((r) => everyRow || (r.layer === "core" && r.docsId != null))
        .map((r) => `${r.slug}.md`)
        .sort(),
    );
  });
});

describe("props read true to the type", () => {
  const components = componentFacts(kitTargets(), []);
  const byName = (n: string) => components.find((c) => c.name === n);

  it("marks a prop the type requires as required, even with a default", () => {
    // A kit fixture, not an application component.
    const facts = sourceFacts(
      join(
        REPO,
        "packages/svelte/src/lib/test-support/required-default.fixture.svelte",
      ),
    );
    const tone = facts.props.find((p) => p.name === "tone");
    expect(tone?.required).toBe(true);
    expect(tone?.defaultedRequired).toBe(true);
    const label = facts.props.find((p) => p.name === "label");
    expect(label?.required).toBe(true);
    expect(label?.defaultedRequired).toBeUndefined();
  });

  it("reads Input's own props through WithElementRef<Omit<…> & …>", () => {
    const names = byName("Input")?.props.map((p) => p.name) ?? [];
    expect(names).toContain("type");
  });

  /** The type with every bracketed part (<…>, (…), […], {…}) blanked out. */
  const outermost = (t: string) => {
    let depth = 0;
    let out = "";
    for (const ch of t) {
      if ("<([{".includes(ch)) depth++;
      if (depth === 0) out += ch;
      if (">)]}".includes(ch) && depth > 0) depth--;
    }
    return out;
  };

  it("never prints `| undefined` on an optional prop, nor `undefined` as a default", () => {
    const off: string[] = [];
    for (const c of components)
      for (const p of c.props) {
        // Only the outermost union: `Record<string, X | undefined>` keeps
        // its inner `undefined`, which is part of the value type.
        if (
          !p.required &&
          /\|\s*undefined\b|\bundefined\s*\|/.test(outermost(p.type))
        )
          off.push(`${c.name}.${p.name}: ${p.type}`);
        if (p.default === "undefined")
          off.push(`${c.name}.${p.name} default undefined`);
      }
    expect(off).toEqual([]);
  });

  it("never cuts a note at an abbreviation or inside parentheses", () => {
    const off: string[] = [];
    for (const c of components)
      for (const p of c.props) {
        const d = p.description ?? "";
        if (/\b(e\.g|i\.e|z\. ?B)\.$|\([^)]*$/.test(d))
          off.push(`${c.name}.${p.name}: ${d}`);
      }
    expect(off).toEqual([]);
  });
  it("keeps campaign vocabulary out of prop notes (codes and decision ids)", () => {
    // A prop note is read by agents building with the kit; lane and round
    // ids mean nothing outside the campaign that wrote them.
    const off: string[] = [];
    for (const c of components)
      for (const p of c.props) {
        const d = p.description ?? "";
        if (
          /\bW\d[A-Z]?-[A-Z0-9]|\bR\d+\.\d+\b|\bAUR-g\d|\bSPEC-[a-z]|\bIN-[a-z]+-/.test(
            d,
          )
        )
          off.push(`${c.name}.${p.name}: ${d}`);
      }
    expect(off).toEqual([]);
  });
  it("keeps prop notes plain: no spec sections, knob ids or shouting", () => {
    // a spec section, a board slug, a campaign phase,
    // "WHAT HAPPENS", "ACTUALLY". A legal citation keeps its § („§ 64 AO“);
    // an acronym keeps its capitals.
    const ACRONYMS = new Set(
      "IBAN BIC URL CSS DOM RTL LTR ISO API ADR WCAG MIME HTTP DSGVO GDPR CTA ARIA KPI SVG PDF PNG JPEG HEIC JSON HTML CSV XML SEPA EPC EÜR GOBD UTF FAB OS UI QR AA AAA ASCII IDN BBAN OCR BCP PLZ".split(
        " ",
      ),
    );
    const off: string[] = [];
    // the kit's own components: an application's prop notes are its own
    for (const c of components.filter((x) => x.folder.startsWith("packages/")))
      for (const p of c.props) {
        const d = p.description ?? "";
        const caps = (
          d.replace(/`[^`]*`/g, "").match(/\b[A-ZÄÖÜ]{3,}\b/g) ?? []
        ).filter((w) => !ACRONYMS.has(w));
        if (
          caps.length ||
          /\bW\d[A-Z]\b|\bW-TF\b|\bTF-\d|\bB[1-6]\b|\(studio\b|§\s?\d+(?:\.\d+)*(?!\s*(?:AO|EStG|BGB|UStG|KStG))\b|\bdataviz §/.test(
            d,
          )
        )
          off.push(`${c.name}.${p.name}: ${d}`);
      }
    expect(off).toEqual([]);
  });
  it("numbers every anatomy 1 to n, with no gap and no repeat", () => {
    // ErrorScreen's legend once ran 1, 2, 3, 4, 6 …: the numeral had no pin.
    const off = components
      .filter((c) => c.anatomy?.length)
      .filter(
        (c) =>
          c.anatomy!.map((a) => a.n).join(",") !==
          c.anatomy!.map((_, i) => i + 1).join(","),
      )
      .map((c) => `${c.name}: ${c.anatomy!.map((a) => a.n).join(",")}`);
    expect(off).toEqual([]);
  });
});
