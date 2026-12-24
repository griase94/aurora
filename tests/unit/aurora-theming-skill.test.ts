// @vitest-environment node
/**
 * The skill `aurora-theming` ships to apps and tells an agent to take the
 * names of presets and slots from the installed package. Held here: the
 * commands it gives read files the tokens package ships and find what the
 * token list holds, the reference describes every axis, preset and knob
 * there is, every custom property the three files name exists, and the
 * brands they show as examples pass the contract they ask for.
 * A new axis, preset or knob fails this until the skill knows it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkContrast, createBrand, isPaletteGap } from "@aurora/tokens/brand";
import {
  BRAND_SLOT_NAMES,
  DENSITIES,
  LOOK_AXES,
  TOKENS,
} from "@aurora/tokens/tokens";

const REPO = join(import.meta.dirname, "..", "..");
const read = (...parts: string[]) => readFileSync(join(REPO, ...parts), "utf8");

const SKILL = ["packages", "svelte", "skills", "aurora-theming"];
const GENERATED = ["packages", "tokens", "src", "lib"];
const skill = read(...SKILL, "SKILL.md");
const axesPage = read(...SKILL, "references", "look-axes.md");
const brandPage = read(...SKILL, "references", "brand.md");
const pages = {
  "SKILL.md": skill,
  "look-axes.md": axesPage,
  "brand.md": brandPage,
};

/** Where an installed tokens package keeps its generated files. */
const DIST = "node_modules/@aurora/tokens/dist";
const PRESETS = 'data-aurora-[a-z-]+="[a-z0-9-]+"';
/** The command both files give for listing presets, whole. */
const PRESET_COMMAND = `grep -o -h -E '${PRESETS}' ${DIST}/aurora.css | sort -u`;
/** The sheet the brand reference's command filters the slots by. */
const SLOT_SOURCE = "brands/default.css";
const SLOT_COMMAND = `node -p 'Object.entries(require("./${DIST}/custom-properties.json").names).filter(([, v]) => v.source === "${SLOT_SOURCE}").map(([k]) => k).join("\\n")'`;

const stylesheet = read(...GENERATED, "aurora.css");
const properties: Record<string, { source: string }> = JSON.parse(
  read(...GENERATED, "custom-properties.json"),
).names;
const knobs = TOKENS.filter((t) => t.look);
const knobsOf = (axis: string) => knobs.filter((t) => t.look?.axis === axis);

/** The part of the look-axes reference under one axis's own heading. */
function sectionOf(axis: string): string {
  const start = axesPage.indexOf(`\n## \`${axis}\``);
  if (start < 0) return "";
  const end = axesPage.indexOf("\n## ", start + 1);
  return axesPage.slice(start, end < 0 ? undefined : end);
}

describe("the theming skill reads what the token list holds", () => {
  it("its commands read files the tokens package ships", () => {
    const shipped = Object.values(
      JSON.parse(read("packages", "tokens", "package.json")).publishConfig
        .exports as Record<string, unknown>,
    );
    for (const file of [
      "aurora.css",
      "custom-properties.json",
      "deprecated.json",
    ])
      expect(shipped, file).toContain(`./dist/${file}`);
    expect(skill).toContain(PRESET_COMMAND);
    expect(axesPage).toContain(PRESET_COMMAND);
    expect(brandPage).toContain(SLOT_COMMAND);
  });

  it("its preset command finds every mode, density and look-axis preset", () => {
    const found = new Set(stylesheet.match(new RegExp(PRESETS, "g")));
    const expected = [
      'data-aurora-mode="dark"',
      'data-aurora-mode="system"',
      ...DENSITIES.map((d) => `data-aurora-density="${d}"`),
      ...Object.values(LOOK_AXES).flatMap((axis) =>
        axis.presets.map((preset) => `${axis.attribute}="${preset}"`),
      ),
    ];
    expect(expected.filter((e) => !found.has(e))).toEqual([]);
  });

  it("its slot command prints the brand contract, no more and no less", () => {
    const printed = Object.entries(properties)
      .filter(([, v]) => v.source === SLOT_SOURCE)
      .map(([k]) => k)
      .sort();
    expect(printed).toEqual(BRAND_SLOT_NAMES.map((n) => `--${n}`).sort());
  });

  it("every knob is named the way the knob command looks for it", () => {
    const stray = knobs.filter(
      (t) => !t.name.startsWith(`au-${t.look?.axis}-`),
    );
    expect(stray.map((t) => t.name)).toEqual([]);
  });

  it("the command for one preset's values prints every knob of its axis", () => {
    expect(axesPage).toMatch(
      /sed -n '\/data-aurora-[a-z-]+="[a-z0-9-]+"\/,\/}\/p' /,
    );
    const lines = stylesheet.split("\n");
    const cut: string[] = [];
    for (const [axis, { attribute, presets }] of Object.entries(LOOK_AXES))
      for (const preset of presets) {
        // What the sed range prints: from the selector to the closing brace.
        const at = lines.findIndex((l) =>
          l.includes(`${attribute}="${preset}"`),
        );
        const end = lines.findIndex((l, i) => i > at && l.includes("}"));
        const printed = at < 0 ? "" : lines.slice(at, end + 1).join("\n");
        for (const k of knobsOf(axis))
          if (!printed.includes(`--${k.name}:`))
            cut.push(`${preset}: --${k.name}`);
      }
    expect(cut).toEqual([]);
  });

  it("every custom property the three files name exists", () => {
    const unknown: string[] = [];
    for (const [file, text] of Object.entries(pages))
      for (const name of new Set(text.match(/--au-[a-z0-9-]+/g)))
        // `--au-edges-` is the prefix inside the knob command's pattern.
        if (!name.endsWith("-") && !(name in properties))
          unknown.push(`${file}: ${name}`);
    expect(unknown).toEqual([]);
  });
});

describe("the look-axes reference", () => {
  it("describes every axis under its own heading: attribute, presets, knobs", () => {
    const missing: string[] = [];
    for (const [name, axis] of Object.entries(LOOK_AXES)) {
      const section = sectionOf(name);
      if (!section) {
        missing.push(`## ${name}`);
        continue;
      }
      if (!section.includes(`\`${axis.attribute}\``))
        missing.push(axis.attribute);
      for (const preset of [...axis.presets, "custom"])
        if (!section.includes(`| \`${preset}\``))
          missing.push(`${name}: ${preset}`);
      for (const knob of knobsOf(name))
        if (!section.includes(`| \`--${knob.name}\``))
          missing.push(`${name}: --${knob.name}`);
    }
    expect(missing).toEqual([]);
  });
});

describe("the brands the reference shows", () => {
  const failing = (values: Parameters<typeof checkContrast>[0]) =>
    checkContrast(values, { tones: LOOK_AXES.tones.presets })
      .filter((r) => !r.pass && !isPaletteGap(r))
      .map(
        (r) =>
          `${r.mode} ${r.fg} on ${r.bg}${r.film ? ` under ${r.film}` : ""}: ${r.ratio}`,
      );

  it("gives the check that leaves the default palette's own gaps out", () => {
    expect(brandPage).toContain("!r.pass && !isPaletteGap(r)");
  });

  it("the brand from two colours passes the contract", () => {
    const seed = (key: string) =>
      new RegExp(`${key}: "(#[0-9a-f]{6})"`).exec(brandPage)?.[1];
    const primary = seed("primary");
    const accent = seed("accent");
    expect(primary && accent, "the example's two seeds").toBeTruthy();
    const brand = createBrand({ id: "example", primary: primary!, accent });
    expect(failing(brand.values)).toEqual([]);
    expect(brand.diagnostics.filter((d) => d.level === "error")).toEqual([]);
  });

  it("the brand written by hand sets slots only and passes the contract", () => {
    const block = /```css\n([\s\S]*?)```/.exec(brandPage)?.[1] ?? "";
    const declared = [...block.matchAll(/--(au-[a-z0-9-]+):\s*([^;]+);/g)];
    expect(declared.length, "declarations in the example").toBeGreaterThan(0);
    const slots = new Set<string>(BRAND_SLOT_NAMES);
    expect(
      declared.map(([, name]) => name).filter((n) => !slots.has(n)),
    ).toEqual([]);
    const values = Object.fromEntries(
      declared.map(([, name, value]) => [name, { light: value.trim() }]),
    );
    expect(failing(values)).toEqual([]);
  });
});
