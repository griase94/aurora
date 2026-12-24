/**
 * Every field stands on one ground, `--au-field-ground`, which ends at the
 * field's edge in Dark (`--au-field-ground-clip`): over the dark layer the
 * edge would lose its contrast. Read from the sources, so a field added or
 * changed by hand cannot keep the card's colour, which is no step on a card.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MODES } from "../test-support/aurora-tokens.test.helpers";

const here = dirname(fileURLToPath(import.meta.url));
const ui = resolve(here, "../components/ui");
const read = (file: string) => readFileSync(resolve(ui, file), "utf8");
const lines = (file: string) => read(file).split("\n");

const sources = readdirSync(ui, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && /\.(svelte|ts)$/.test(e.name))
  .map((e) => relative(ui, join(e.parentPath, e.name)))
  .filter((f) => !/\.(test|stories|showcase|demo|labels)\b/.test(f));

const CLIP = "[background-clip:var(--au-field-ground-clip)]";
const GROUND =
  /(?<!\w)bg-\(--au-field-ground\)|"bg-\[var\(--au-field-hero-surface/;

describe("a field's ground", () => {
  it.each([
    ["field-class/index.ts", 2],
    ["input/input.svelte", 1],
    ["textarea/textarea.svelte", 1],
    ["list-toolbar/toolbar-class.ts", 1],
    ["date-field/DateCalendar.svelte", 2],
    ["hero-field/hero-field-class.ts", 1],
  ])("%s paints it and lets it end at the edge", (file, times) => {
    const painted = lines(file).filter((l) => GROUND.test(l));
    expect(painted).toHaveLength(times);
    for (const line of painted) expect(line).toContain(CLIP);
  });

  it.each([
    "money-field/MoneyField.svelte",
    "date-field/SmartDateField.svelte",
  ])(
    "%s: the hero size draws it itself, editable and read-only, with the same end",
    (file) => {
      const css = read(file).split("<style>").at(-1)!;
      const rules = css.match(
        /background: [^;]*(?:hero-ground|field-bg)[^;]*;[^}]*/g,
      )!;
      expect(rules).toHaveLength(2);
      for (const rule of rules)
        expect(rule).toContain("background-clip: var(--au-field-ground-clip)");
    },
  );

  it("an empty checkbox or radio is filled in like a field: it has the same ground and end", () => {
    const boxes = lines("checkbox/Checkbox.svelte").filter((l) =>
      /border-control-border\b|border-severity-critical-accent/.test(l),
    );
    expect(boxes).toHaveLength(4);
    for (const line of boxes) {
      const disabled = line.includes("border-control-border/60");
      expect(line).toContain(
        disabled ? "bg-(--au-field-disabled-ground)" : CLIP,
      );
      if (!disabled) expect(line).toMatch(GROUND);
    }
    const option = lines("option-grid/OptionGrid.svelte").filter((l) =>
      l.includes("border-control-border"),
    );
    expect(option).toHaveLength(1);
    expect(option[0]).toMatch(GROUND);
    expect(option[0]).toContain(CLIP);
    const css = read("radio-group/radio-group.css");
    const rules = css.match(/background: var\(--au-field-ground\);[^}]*/g)!;
    expect(rules).toHaveLength(2); // at rest, and the ring look when chosen
    for (const rule of rules)
      expect(rule).toContain("background-clip: var(--au-field-ground-clip)");
    // The disabled mark, and the disabled card around it.
    expect(
      css.match(/background: var\(--au-field-disabled-ground\)/g),
    ).toHaveLength(2);
  });

  it("no control with a field's edge keeps the card's colour, but the ones nothing is typed into", () => {
    const card = sources.filter((f) =>
      lines(f).some(
        (l) => /border-field-edge\b/.test(l) && /(?<!:)\bbg-card\b/.test(l),
      ),
    );
    expect(card.sort()).toEqual([
      "copy-field/CopyField.svelte",
      "option-grid/option-class.ts",
    ]);
  });

  it("a disabled one takes its own ground, a list's search too", () => {
    expect(read("list-query/SearchField.svelte")).toContain(
      "border-hairline bg-(--au-field-disabled-ground)",
    );
  });

  it("an open native list has an opaque ground: some browsers hand it the field's", () => {
    expect(read("select/select.svelte")).toContain(
      "[&_:is(option,optgroup)]:bg-popover",
    );
    for (const line of lines("date-field/DateCalendar.svelte").filter((l) =>
      GROUND.test(l),
    ))
      expect(line).toContain("[&_option]:bg-popover");
  });
});

describe("its tokens", () => {
  const [, light] = MODES[0]!;
  const [, dark] = MODES[1]!;
  it("Light: the card's white under the edge, the well while disabled", () => {
    expect(light["--au-field-ground"]).toBe("var(--au-surface-raised)");
    expect(light["--au-field-ground-clip"]).toBe("border-box");
    expect(light["--au-field-disabled-ground"]).toBe(
      "var(--au-surface-sunken)",
    );
  });
  it("Dark: a layer up to the edge, none while disabled", () => {
    expect(dark["--au-field-ground"]).toMatch(
      /^color-mix\(in srgb, var\(--au-ref-black\) \d+%, transparent\)$/,
    );
    expect(dark["--au-field-hero-well"]).toBe("var(--au-field-ground)");
    expect(dark["--au-field-ground-clip"]).toBe("padding-box");
    expect(dark["--au-field-disabled-ground"]).toBe("transparent");
  });

  it("the plate of a status mark closes over the overlay as it is painted, its film included", () => {
    const css = readFileSync(resolve(here, "surfaces-chrome.css"), "utf8");
    for (const [level, slot] of [
      [3, "popover-content"],
      [4, "dialog-content"],
    ] as const) {
      const film = Number(
        dark[`--au-elev-${level}-surface`]!.match(/\/ ([\d.]+)\)/)![1],
      );
      const rule = css
        .split("}")
        .find(
          (r) =>
            r.includes(`shadow-elev-${level}`) &&
            r.includes(slot) &&
            r.includes("color-mix"),
        )!;
      expect(rule).toContain(`#fff ${+(film * 100).toFixed(2)}%`);
    }
  });
});
