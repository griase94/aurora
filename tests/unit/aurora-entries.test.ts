// @vitest-environment node
/**
 * Aurora's package entries: the one table of specifiers
 * (scripts/aurora-entries.mjs) is what the packages export and every
 * resolver reads, every entry resolves through the installed workspace
 * package and hands out what it promises, and app code is on the entries
 * with nothing left for the codemod to rewrite.
 */
import { describe, expect, it, vi } from "vitest";

// These two walk the whole repository (and kit-gen on a cold checkout): over the 5 s default on a loaded runner.
vi.setConfig({ testTimeout: 30_000 });
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { manifests } from "../../scripts/aurora-package.mjs";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  AURORA_DEDUPE,
  ENTRY_PATHS,
  FAMILY_ROOT,
  NAMED_ENTRIES,
  aliasTarget,
  entryFile,
  publicEntries,
  viteAliases,
} from "../../scripts/aurora-entries.mjs";
import {
  buildPublicMap,
  createExportReader,
} from "../../scripts/codemods/aurora-exports.mjs";
import {
  appFiles,
  createRewriter,
  rewriteFile,
} from "../../scripts/codemods/aurora-imports.mjs";
import { standing } from "../../scripts/lint/kit-entry.mjs";

const REPO = resolve(__dirname, "..", "..");
const TMP = fileTempRoot("aurora-entries");

describe("resolve.dedupe", () => {
  it("names only packages the workspace root or the docs app declares, where Vite looks them up", () => {
    // Vite resolves a deduped package from its root (the repository for
    // Vitest, inside apps/docs for the Atlas) upwards, never from the
    // importing package: one only @aurora/svelte declares is not found.
    const declared = new Set(
      ["package.json", "apps/docs/package.json"].flatMap((file) => {
        const pkg = JSON.parse(readFileSync(join(REPO, file), "utf8"));
        return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
      }),
    );
    expect(AURORA_DEDUPE.filter((name) => !declared.has(name))).toEqual([]);
  });
});

describe("the specifier table", () => {
  it("lists every key before a shorter key it starts with, so a resolver never takes the wrong one first", () => {
    const keys = Object.keys(ENTRY_PATHS).map((k) => k.replace(/\/\*$/, ""));
    const late = keys.flatMap((k, i) =>
      keys.slice(0, i).filter((earlier) => k.startsWith(`${earlier}/`)),
    );
    expect(late).toEqual([]);
  });

  it("gives a ref server the same answers as aliasTarget, in either layout", () => {
    const tree = join(TMP, "tree");
    mkdirSync(tree);
    const legacy = viteAliases(tree);
    mkdirSync(join(tree, "packages/svelte"), { recursive: true });
    writeFileSync(join(tree, "packages/svelte/package.json"), "{}");
    const aliases = viteAliases(tree);
    const via = (list: typeof aliases, spec: string) => {
      const a = list.find((x) => x.find.test(spec));
      return a ? spec.replace(a.find, a.replacement) : null;
    };
    for (const spec of [
      "@aurora/svelte/button",
      "@aurora/svelte/query",
      "@aurora/svelte/money",
      "@aurora/svelte/money-display",
      "@aurora/svelte/money-field",
      "@aurora/svelte/locales/de",
      "@aurora/svelte/parse/iban",
      "@aurora/svelte/tone/vocabulary",
      "@aurora/tokens",
      "@aurora/tokens/aurora.css",
    ]) {
      expect(via(aliases, spec), spec).toBe(join(tree, aliasTarget(spec)!));
      // The old layout: the same entry in src/lib.
      expect(via(legacy, spec), spec).toMatch(new RegExp(`^${tree}/src/lib/`));
    }
    expect(via(aliases, "@aurora/sveltekit")).toBeNull();
    expect(via(aliases, "@aurora/tokens/aurora-mail.tokens.ts")).toBeNull();
  });

  it("is what the packages export, in source and in the packed manifest", () => {
    for (const m of manifests(REPO)) expect(m.now, m.dir).toBe(m.want);
    const pkg = JSON.parse(
      readFileSync(join(REPO, "packages/svelte/package.json"), "utf8"),
    );
    for (const e of publicEntries(REPO)) {
      const key =
        e.kind === "locale"
          ? "./locales/*"
          : `.${e.specifier.slice("@aurora/svelte".length)}`;
      expect(pkg.exports[key], e.specifier).toBeDefined();
      expect(pkg.publishConfig.exports[key], e.specifier).toBeDefined();
    }
    expect(pkg.sideEffects).toEqual(["**/*.css"]);
  });

  it("keeps the money engine server-safe: /money is the engine, the component is /money-display", () => {
    expect(entryFile("@aurora/svelte/money")).toBe(
      "packages/svelte/src/lib/engines/money/index.ts",
    );
    expect(entryFile("@aurora/svelte/money-display")).toBe(
      "packages/svelte/src/lib/components/ui/money/index.ts",
    );
  });

  it("names no private folder and no folder without an index", () => {
    const families = publicEntries(REPO).filter((e) => e.kind === "family");
    expect(families.some((e) => e.specifier.includes("/_"))).toBe(false);
    for (const e of families) expect(existsSync(join(REPO, e.file))).toBe(true);
    for (const target of Object.values(NAMED_ENTRIES))
      expect(existsSync(join(REPO, target)), target).toBe(true);
  });

  it("gives every ui folder that ships a component an entry", () => {
    const withComponent = readdirSync(join(REPO, FAMILY_ROOT), {
      withFileTypes: true,
    })
      .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
      .filter((d) =>
        readdirSync(join(REPO, FAMILY_ROOT, d.name)).some(
          (f) =>
            f.endsWith(".svelte") &&
            !/\.(test|stories|showcase|demo)\.svelte$/.test(f),
        ),
      )
      .map((d) => `${FAMILY_ROOT}/${d.name}/index.ts`);
    const files = new Set(publicEntries(REPO).map((e) => e.file));
    expect(withComponent.filter((f) => !files.has(f))).toEqual([]);
  });
});

describe("every entry", () => {
  const entries = publicEntries(REPO);

  it.each(entries.map((e) => [e.specifier]))(
    "%s resolves in Vitest and hands something out",
    async (specifier) => {
      const mod = (await import(/* @vite-ignore */ specifier)) as object;
      expect(Object.keys(mod).length).toBeGreaterThan(0);
    },
    // The first import of a family compiles its components cold.
    60_000,
  );

  it("hands out a Props type beside each component it exports", () => {
    const reader = createExportReader(REPO);
    const part =
      /^(Root|Content|Trigger|Title|Description|Header|Body|Footer|Overlay|Portal|Close|Item|Group|Label|Separator|CheckboxItem|RadioGroup|RadioItem|Control|Legend)$/;
    const missing: string[] = [];
    for (const e of entries) {
      const ex = reader.exportsOf(e.file);
      for (const [name, info] of ex) {
        const component =
          info.origin.name === "default" &&
          info.origin.file.endsWith(".svelte");
        if (!component || part.test(name)) continue;
        if (!ex.has(`${name}Props`)) missing.push(`${e.specifier}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("class helpers", () => {
  const helpers = [
    ...readdirSync(join(REPO, FAMILY_ROOT), { recursive: true })
      .map(String)
      .filter(
        (f) => /(^|\/)[\w-]+-class\.ts$/.test(f) && !f.endsWith(".test.ts"),
      ),
    "list-status-track.ts",
  ].map((f) => `${FAMILY_ROOT}/${f}`);

  it("each says in its header whether it is public, and the entries agree", () => {
    const { byOrigin } = buildPublicMap(REPO);
    const exported = new Set(
      [...byOrigin.keys()].map((k) => k.slice(0, k.lastIndexOf("#"))),
    );
    const wrong: string[] = [];
    for (const file of helpers) {
      const head = readFileSync(join(REPO, file), "utf8")
        .split("\n")
        .slice(0, 3)
        .join("\n");
      const mark = /\* (Public|Internal) class helper/.exec(head)?.[1];
      const isPublic = exported.has(file);
      if (!mark) wrong.push(`${file}: no Public/Internal line`);
      else if ((mark === "Public") !== isPublic)
        wrong.push(
          `${file}: says ${mark}, entries say ${isPublic ? "public" : "internal"}`,
        );
    }
    expect(helpers.length).toBeGreaterThan(5);
    expect(wrong).toEqual([]);
  });
});

describe("app code", () => {
  it("imports the kit only through the entries: the codemod finds nothing to rewrite", () => {
    const rw = createRewriter(buildPublicMap(REPO));
    const changed: string[] = [];
    const appLeftovers: string[] = [];
    for (const rel of appFiles()) {
      const text = readFileSync(join(REPO, rel), "utf8");
      const r = rewriteFile(rel, text, rw);
      if (r.text !== text) changed.push(rel);
      for (const l of r.leftovers)
        if (standing(l.file) === "app")
          appLeftovers.push(`${l.file}:${l.line} ${l.spec} (${l.why})`);
    }
    expect(changed).toEqual([]);
    // What is left is tooling reaching a kit internal on purpose (a test of
    // an internal, a specimen page); shipped app code has none.
    expect(appLeftovers).toEqual([]);
  });
});
