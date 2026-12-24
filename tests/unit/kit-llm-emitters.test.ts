// @vitest-environment node
/**
 * The emitters behind the agent files: a prop's note keeps its
 * meaning, a deprecation keeps its replacement, a Studio knob is found by its
 * type, a do/don't pair survives snippet references, the install facts agree
 * with the packages, and the Markdown twins carry no MDX.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  componentFacts,
  deprecatedNote,
  describeParagraph,
  dropEmptyHeadings,
  findDeclaring,
  mdxToMarkdown,
} from "../../apps/docs/scripts/kit-index";
import { storyCode } from "../../apps/docs/scripts/kit-examples";
import {
  packageFacts,
  installSection,
} from "../../apps/docs/scripts/kit-package";
import { kitTargets } from "../../apps/docs/scripts/kit-gen";

const REPO = resolve(__dirname, "..", "..");
const UI = join(REPO, "packages/svelte/src/lib/components/ui");
const facts = componentFacts(kitTargets(), []);
const prop = (component: string, name: string) =>
  facts.find((c) => c.name === component)!.props.find((p) => p.name === name)!;

describe("a prop's note", () => {
  it("keeps the sentence after a lone tag and every value of a list", () => {
    expect(
      describeParagraph("`$bindable`. The amount in minor units, else null."),
    ).toBe("`$bindable`. The amount in minor units, else null.");
    expect(prop("MoneyField", "cents").description).toMatch(/minor units/);
    const size = prop("SegmentedControl", "size");
    for (const v of ["md", "row", "sm", "field"])
      expect(size.description).toContain(`\`${v}\``);
    expect(size.values).toEqual(["sm", "md", "row", "field"]);
  });

  it("keeps a deprecated prop's replacement, from the props object and not a union member", () => {
    expect(
      deprecatedNote("Use `value`. Removed in the next major version."),
    ).toBe("Deprecated: use `value`. Removed in the next major version.");
    expect(prop("Tabs", "active").description).toMatch(
      /^Deprecated: use `value`/,
    );
    expect(prop("SegmentedControl", "ariaLabel").description).toMatch(
      /^Deprecated: use/,
    );
    expect(prop("SegmentedControl", "onChange").description).toMatch(
      /onValueChange/,
    );
  });

  it("lists every value of a discriminated union and says which type is allowed", () => {
    const type = prop("Input", "type");
    expect(type.values).toBeUndefined();
    // Input's `type` is `Exclude<InputType, NoClearType>` in one arm (clearable)
    // and NoClearType in the other: no arm is a plain literal list.
    expect(type.description).toMatch(/The input type; default `text`/);
  });

  it("extracts the props of wrappers that pass a type from another file on", () => {
    for (const name of ["FacetBody", "TogglePill", "MultiselectChip"])
      expect(
        facts.find((c) => c.name === name)!.props.length,
        name,
      ).toBeGreaterThan(0);
  });
});

describe("Studio knobs are found by type", () => {
  it("tags a prop typed by a knobs.ts export, through re-exports", () => {
    for (const [c, p] of [
      ["FacetTrigger", "tone"],
      ["Highlight", "mark"],
      ["ListContinuation", "form"],
      ["ListContinuation", "moreLabel"],
      ["ResultLine", "form"],
      ["ViewTabs", "placement"],
      ["ViewTabs", "sharing"],
    ] as const)
      expect(prop(c, p).studio, `${c}.${p}`).toBe(true);
    expect(
      findDeclaring(join(UI, "list-query/knobs.ts"), "CONTINUATION"),
    ).toMatch(/paging\.ts$/);
  });

  it("tags a prop whose JSDoc says @studio on the destructuring and keeps decision codes out of notes", () => {
    for (const [c, p] of [
      ["EmailField", "atLead"],
      ["IbanField", "defaultCountry"],
      ["MoneyField", "composingSignDim"],
      ["SmartField", "invalidOnLeave"],
    ] as const)
      expect(prop(c, p).studio, `${c}.${p}`).toBe(true);
    const bad = facts
      .flatMap((c) =>
        c.props.filter((p) => !p.studio).map((p) => [c.name, p] as const),
      )
      .filter(([, p]) =>
        /\bSI-[A-Za-z0-9]|\bdecided\b/.test(p.description ?? ""),
      );
    expect(bad.map(([c, p]) => `${c}.${p.name}`)).toEqual([]);
  });
});

describe("do/don't pairs", () => {
  const story = (inner: string) => `
<script lang="ts">
  import { Button } from "../button/index.js";
  import { fn } from "storybook/test";
</script>
{#snippet dodontGood()}<Button variant="primary">Speichern</Button>{/snippet}
{#snippet dodontBad()}<Button variant="primary" onclick={fn()}>Speichern</Button>{/snippet}
{#snippet gate()}Tippe zuerst an{/snippet}
${inner}`;
  const line = (l: string) =>
    l.replace("../button/index.js", "@aurora/svelte/button");

  it("resolves good={name} and bad={name} to the file's snippets and keeps the sentences either way", () => {
    const { doDont } = storyCode(
      story(
        `<DoDont good={dodontGood} bad={dodontBad} goodWhy="One primary." badWhy="Two primaries." />`,
      ),
      line,
    );
    expect(doDont).toHaveLength(1);
    expect(doDont[0]!.goodWhy).toBe("One primary.");
    expect(doDont[0]!.good).toBeUndefined(); // the bad side leans on storybook/test
  });

  it("drops the code of a side that leans on a template-level snippet or a prose paragraph", () => {
    const leaning = storyCode(
      story(
        `<DoDont goodWhy="G." badWhy="B.">{#snippet good()}<Button {gate}>x</Button>{/snippet}{#snippet bad()}<Button>x</Button>{/snippet}</DoDont>`,
      ),
      line,
    );
    expect(leaning.doDont[0]).toEqual({ goodWhy: "G.", badWhy: "B." });
    const prose = storyCode(
      story(
        `<DoDont goodWhy="G." badWhy="B.">{#snippet good()}<p class="text-xs">Say it in words.</p>{/snippet}{#snippet bad()}<p class="text-xs">Do not.</p>{/snippet}</DoDont>`,
      ),
      line,
    );
    expect(prose.doDont[0]).toEqual({ goodWhy: "G.", badWhy: "B." });
  });

  it("every component whose story has a <DoDont> carries a pair in the index", () => {
    const names = [
      "StatusPill",
      "StatCard",
      "StatCardStrip",
      "EntityRow",
      "EntityList",
      "RowActionsMenu",
      "FactsTable",
      "GateLine",
      "FormGateLine",
      "ListHead",
    ];
    for (const n of names)
      expect(
        facts.find((c) => c.name === n)!.doDont?.length,
        n,
      ).toBeGreaterThan(0);
  });
});

describe("install facts are derived", () => {
  it("prints the peers with their ranges and marks the optional one", () => {
    const p = packageFacts();
    expect(p.peers.some((x) => /^svelte@\^5/.test(x))).toBe(true);
    expect(p.peers.some((x) => /^@sveltejs\/kit@.*\(optional\)$/.test(x))).toBe(
      true,
    );
    expect(p.entries.some((e) => /\.css$|\*/.test(e))).toBe(false);
    for (const h of ["classes", "context", "tone", "parse/iban", "field-class"])
      expect(p.helpers).toContain(`@aurora/svelte/${h}`);
    expect(p.helpers).not.toContain("@aurora/svelte/button");
    expect(installSection(p).join("\n")).toContain(
      "`@aurora/svelte/locales/<name>`",
    );
  });

  it("the dedupe list is the one AGENTS.md states", () => {
    const text = readFileSync(join(REPO, "packages/svelte/AGENTS.md"), "utf8");
    for (const name of packageFacts().dedupe)
      expect(text).toContain(`\`${name}\``);
    expect(packageFacts().dedupe).toContain("tailwind-merge");
    expect(packageFacts().dedupe).toContain("@internationalized/date");
  });

  it("derives the theme attribute from the tokens package", () => {
    expect(packageFacts().themeAttr).toBe('data-theme="aurora"');
  });

  it("names each package with its own version and words the unpublished case by what resolves", () => {
    const p = packageFacts();
    const published = installSection({
      ...p,
      channel: "npm",
      published: true,
      version: "1.2.0",
      tokensVersion: "0.9.0",
      install: "pnpm add x",
    }).join("\n");
    expect(published).toContain(
      `\`${p.name}\` 1.2.0 and \`${p.tokensName}\` 0.9.0`,
    );
    const unpublished = installSection(p).join("\n");
    expect(unpublished).toContain(
      "installs from its GitHub release under the same alias",
    );
    expect(unpublished).not.toContain("the same names resolve from");
    // The brand selector follows the default theme, never a literal.
    expect(unpublished).toContain(`[${p.themeAttr}][${p.brandAttr}]`);
  });
});

describe("a Markdown twin carries no MDX", () => {
  it("turns JSX links, comments and wrappers into Markdown and leaves inline code alone", () => {
    const out = mdxToMarkdown(
      `{/* note */}\n<div style={{ maxWidth: "1ch" }}>\nSee <a href="/kit.json" target="_blank"><code><span className="kit-nb">/kit.json</span></code></a> and \`<Button>\`.\n</div>`,
    );
    expect(out).not.toMatch(/className|\{\/\*|style=|<a |<span|<div/);
    expect(out).toContain("[`/kit.json`](/kit.json)");
    expect(out).toContain("`<Button>`");
  });

  it("drops a heading with nothing under it and keeps one with a deeper heading", () => {
    expect(
      dropEmptyHeadings(
        "# T\n\ntext\n\n## Empty\n\n## Full\n\nbody\n\n## Parent\n\n### Child\n\nx",
      ),
    ).toBe("# T\n\ntext\n\n## Full\n\nbody\n\n## Parent\n\n### Child\n\nx");
  });
});
