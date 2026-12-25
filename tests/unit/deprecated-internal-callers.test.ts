/**
 * Kit components that still use a deprecated Button name or prop, or FIELD_HEIGHT.
 *
 * There is no runtime warning for these names: the `@deprecated` tags and
 * `aurora-codemods --check` show an app its own call sites. This list keeps the package honest:
 * every internal call site, with the family that owns the file, so each owner migrates in its
 * next pull request. The list only
 * shrinks: a new deprecated use fails, and so does an entry whose use is gone (delete it).
 * The aliases are removed in a cleanup release once the list is empty.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO } from "./helpers/scan-roots";

const LIB = join(REPO, "packages/svelte/src/lib");

/** File (relative to src/lib) → owning family and the deprecated names it uses. */
const KNOWN: Record<string, { owner: string; uses: string[] }> = {
  "components/ui/FormFooter.svelte": {
    owner: "fields (form layout)",
    uses: ["loading", 'size="cta"'],
  },
  "components/ui/empty-state/empty-state.svelte": {
    owner: "states",
    uses: ['size="row"', 'variant="outline"'],
  },
  "components/ui/list-query/FilterSheet.svelte": {
    owner: "table",
    uses: ['size="cta"'],
  },
  "components/ui/list-query/ListContinuation.svelte": {
    owner: "table",
    uses: ["loading", 'size="row"'],
  },
  "components/ui/list-query/NoResults.svelte": {
    owner: "table",
    uses: ['variant="outline"'],
  },
  "components/ui/list-toolbar/ListHead.svelte": {
    owner: "table",
    uses: ['size="icon-toolbar"', 'variant="outline"'],
  },
  "components/ui/list-toolbar/SortButton.svelte": {
    owner: "table",
    uses: ['size="icon-toolbar"'],
  },
  "components/ui/list-toolbar/ToolbarOverflow.svelte": {
    owner: "table",
    uses: ['size="icon-toolbar"'],
  },
  "components/ui/pagination/pagination.svelte": {
    owner: "table",
    uses: ['size="row"', 'variant="outline"'],
  },
  "components/ui/selection-bar/SelectionBar.svelte": {
    owner: "table",
    uses: ["loading", 'size="cta"', 'size="icon-sm"'],
  },
  "components/ui/iban-field/IbanField.svelte": {
    owner: "smart fields",
    uses: ["FIELD_HEIGHT"],
  },
  "components/ui/date-field/SmartDateField.demo.svelte": {
    owner: "smart fields",
    uses: ['size="cta"'],
  },
  "components/ui/email-field/EmailField.demo.svelte": {
    owner: "smart fields",
    uses: ['size="cta"'],
  },
  "components/ui/iban-field/IbanField.demo.svelte": {
    owner: "smart fields",
    uses: ['size="cta"'],
  },
  "components/ui/money-field/MoneyField.demo.svelte": {
    owner: "smart fields",
    uses: ['size="cta"'],
  },
  "components/ui/smart-field/SmartField.demo.svelte": {
    owner: "smart fields",
    uses: ['size="cta"'],
  },
  "components/ui/smart-field/SmartField.general.demo.svelte": {
    owner: "smart fields",
    uses: ['size="cta"'],
  },
};

/**
 * Old variant names passed as a value, which a scan of the markup cannot see. Each stays
 * listed until its owner maps to `variant` + `tone`.
 */
const DYNAMIC: Record<string, { owner: string; uses: string }> = {
  "components/ui/ConfirmDialog.svelte": {
    owner: "overlays",
    uses: "variant from a map: critical, warn-subtle, success",
  },
  "components/ui/selection-bar/SelectionBar.svelte": {
    owner: "table",
    uses: "commitVariant passes any ButtonVariant through",
  },
};

const LEGACY_VARIANT =
  /\bvariant[=:]\s*["'{]?\s*["']?(critical|critical-subtle|warn-subtle|success|fill|default|outline|quiet|danger|destructive|danger-outline|safe)["']/;
const LEGACY_SIZE = /\bsize[=:]\s*["']?(cta|row|xs|default|icon[\w-]*)["']/;
const SKIP_FILE = /\.(test|stories|showcase|spec)\.|\.test\.svelte$/;
const OWN = /^components\/ui\/(button|icon-button|field-class)\//;

function usesOf(text: string): string[] {
  const hits = new Set<string>();
  const scan = (s: string) => {
    const v = LEGACY_VARIANT.exec(s);
    if (v) hits.add(`variant="${v[1]}"`);
    const z = LEGACY_SIZE.exec(s);
    if (z) hits.add(`size="${z[1]}"`);
  };
  // A Button imported under another name is still a Button.
  const names = [
    "Button",
    ...[
      ...text.matchAll(/import\s*\{[^}]*?\bButton\s+as\s+(\w+)[^}]*\}/g),
      ...text.matchAll(
        /import\s+(\w+)\s+from\s+["'][^"']*\/button\.svelte["']/g,
      ),
    ].map((m) => m[1]!),
  ];
  const tags = new RegExp(`<(?:${names.join("|")})(?=[\\s/>])[\\s\\S]*?>`, "g");
  for (const m of text.matchAll(tags)) {
    scan(m[0]);
    if (/\s(loading[=\s/>]|\{loading\})/.test(m[0])) hits.add("loading");
  }
  for (const m of text.matchAll(/buttonVariants\(\s*\{[^}]*\}/g)) scan(m[0]);
  if (/\bFIELD_HEIGHT\b/.test(text)) hits.add("FIELD_HEIGHT");
  if (/--button-fill\b/.test(text)) hits.add("--button-fill");
  return [...hits].sort();
}

function scanAll(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(svelte|ts|css)$/.test(name) && !SKIP_FILE.test(name)) {
        const rel = relative(LIB, path);
        if (OWN.test(rel)) continue;
        const uses = usesOf(readFileSync(path, "utf8"));
        if (uses.length) out[rel] = uses;
      }
    }
  };
  walk(LIB);
  return out;
}

describe("deprecated Button names and FIELD_HEIGHT inside the package", () => {
  const found = scanAll();

  it("every internal use is listed with its owner (the list only shrinks)", () => {
    const unlisted = Object.entries(found).flatMap(([file, uses]) =>
      uses
        .filter((u) => !KNOWN[file]?.uses.includes(u))
        .map((u) => `${file}: ${u}`),
    );
    expect(
      unlisted,
      "a new internal use of a deprecated name: use the new API instead",
    ).toEqual([]);
  });

  it('a new size="lg" (the 52px step) is not an old name', () => {
    expect(usesOf('<Button size="lg">Go</Button>')).toEqual([]);
    expect(usesOf('buttonVariants({ size: "lg" })')).toEqual([]);
    expect(usesOf('<Button size="cta">Go</Button>')).toEqual(['size="cta"']);
  });

  it("follows a Button imported under another name", () => {
    const named = 'import { Button as Press } from "../button/index.js";';
    const byFile = 'import Press from "../button/button.svelte";';
    for (const line of [named, byFile])
      expect(
        usesOf(`${line}\n<Press size="icon-sm" loading={busy}>x</Press>`),
      ).toEqual(["loading", 'size="icon-sm"']);
    expect(usesOf('<Press size="icon-sm">x</Press>')).toEqual([]);
  });

  it("every listed use still exists (delete an entry once its owner migrated)", () => {
    const gone = Object.entries(KNOWN).flatMap(([file, { uses }]) =>
      uses.filter((u) => !found[file]?.includes(u)).map((u) => `${file}: ${u}`),
    );
    expect(gone, "migrated: delete these entries").toEqual([]);
  });

  it("every dynamic entry names a file that exists", () => {
    for (const file of Object.keys(DYNAMIC))
      expect(statSync(join(LIB, file)).isFile(), file).toBe(true);
  });
});
