// @vitest-environment node
/**
 * The skill `aurora-theming` ships to apps and tells an agent to take the
 * names of presets and slots from the installed package. Held here: what the
 * skill's own commands find in the generated files is what the token list
 * holds, and the reference describes every axis, preset and knob there is.
 * A new axis, preset or knob fails this until the skill knows it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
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

/** The pattern of the command both files give for listing presets. */
const PRESETS = 'data-aurora-[a-z-]+="[a-z0-9-]+"';
/** The sheet the brand reference's command filters the slots by. */
const SLOT_SOURCE = "brands/default.css";

const knobs = TOKENS.filter((t) => t.look);

describe("the theming skill reads what the token list holds", () => {
  it("its preset command finds every mode, density and look-axis preset", () => {
    expect(skill).toContain(`'${PRESETS}'`);
    expect(axesPage).toContain(`'${PRESETS}'`);
    const found = new Set(
      read(...GENERATED, "aurora.css").match(new RegExp(PRESETS, "g")),
    );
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
    expect(brandPage).toContain(`v.source === "${SLOT_SOURCE}"`);
    const names: Record<string, { source: string }> = JSON.parse(
      read(...GENERATED, "custom-properties.json"),
    ).names;
    const printed = Object.entries(names)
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
});

describe("the look-axes reference", () => {
  it("describes every axis, each of its presets and each knob", () => {
    const missing: string[] = [];
    for (const [name, axis] of Object.entries(LOOK_AXES)) {
      if (!axesPage.includes(`\`${axis.attribute}\``))
        missing.push(axis.attribute);
      if (!axesPage.includes(`## \`${name}\``)) missing.push(`## ${name}`);
      for (const preset of [...axis.presets, "custom"])
        if (!axesPage.includes(`| \`${preset}\``))
          missing.push(`${name}: ${preset}`);
    }
    for (const knob of knobs)
      if (!axesPage.includes(`| \`--${knob.name}\``))
        missing.push(`--${knob.name}`);
    expect(missing).toEqual([]);
  });

  it("names no knob the token list does not have", () => {
    const real = new Set(knobs.map((t) => `--${t.name}`));
    const axes = Object.keys(LOOK_AXES).join("|");
    const named = axesPage.match(
      new RegExp(`--au-(?:${axes})-[a-z0-9-]+`, "g"),
    );
    expect([...new Set(named)].filter((n) => !real.has(n))).toEqual([]);
  });
});
