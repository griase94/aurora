// @vitest-environment node
/**
 * `createBrand`: any seed gives a theme that holds the contrast contract.
 *
 * - 500 random inputs: every pair passes, measured again from the outside.
 * - Hard seeds (pure yellow, lime, light cyan, near-black, pure red, brown, a
 *   vivid pink): the stylesheet and the diagnostics are pinned as files.
 * - The focus ring holds 3:1 on every surface whatever the brand hue.
 * - The button fill stands 3:1 off the card in both modes, every ramp is
 *   monotone in lightness, a grey seed gives grey neutrals.
 * - The same input gives the same stylesheet and hash.
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NEUTRAL_BRAND_INPUT } from "../../../scripts/generate-extra.js";
import {
  BRAND_SLOTS,
  BRAND_SLOT_NAMES,
  CORE_TOKENS,
  DEFAULT_BRAND_VALUES,
  LOOK_AXES,
  RENAMED_SLOTS,
} from "../tokens/index.js";
import {
  contrast,
  deltaE,
  hex,
  hueDistance,
  inSrgb,
  parseColor,
} from "./color.js";
import {
  brandTokenMaps,
  checkContrast,
  CONTRAST_PAIRS,
  isPaletteGap,
  measurePair,
  PALETTE_GAPS,
} from "./contract.js";
import {
  applyBrand,
  BRAND_FONTS,
  brandAttributes,
  brandStyleTag,
  brandStylesheetPath,
  createBrand,
  type Brand,
  type BrandInput,
} from "./index.js";
import { chromaIsUnimodal, INK_LADDER, warmHue } from "./create.js";
import { flatten, resolveColor, toHex } from "./resolve.js";

// Outside src/lib, so the package build does not ship them.
const SNAPSHOTS = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../snapshots/hard-seeds",
);

/** A small seeded generator: the 500 inputs are the same on every run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInput(rand: () => number, i: number): BrandInput {
  const hexColour = () =>
    "#" +
    Math.floor(rand() * 0xffffff)
      .toString(16)
      .padStart(6, "0");
  const pick = <T>(list: readonly T[]): T =>
    list[Math.floor(rand() * list.length)]!;
  return {
    id: `seed-${i}`,
    primary: hexColour(),
    ...(rand() < 0.5 ? { accent: hexColour() } : {}),
    ...(rand() < 0.5
      ? { neutral: { hue: rand() * 360, chroma: rand() * 0.04 } }
      : {}),
    ground: pick(["flat", "wash"] as const),
    radius: pick(["sharp", "default", "round"] as const),
  };
}

export const HARD_SEEDS: Record<string, BrandInput> = {
  "pure-yellow": { id: "pure-yellow", primary: "#ffff00" },
  lime: { id: "lime", primary: "#a3e635" },
  "light-cyan": { id: "light-cyan", primary: "#e0ffff" },
  "near-black": { id: "near-black", primary: "#0b0b0f" },
  "pure-red": { id: "pure-red", primary: "#ff0000" },
  brown: { id: "brown", primary: "#7c4a21" },
  "vivid-pink": { id: "vivid-pink", primary: "#ff1e8c", accent: "#7c3aed" },
  black: { id: "black", primary: "#000000" },
  white: { id: "white", primary: "#ffffff" },
};

/** What every brand must hold beyond the contrast contract. */
function shapeProblems(
  input: BrandInput,
  brand: Brand = createBrand(input),
): string[] {
  const out: string[] = [];
  const tag = JSON.stringify(input);
  for (const mode of ["light", "dark"] as const) {
    // The button stands off the card: a pale fill in Light or a dark one in
    // Dark would read as text, not as a button.
    const fill = brand.roles[mode]["--au-primary-fill"]!;
    const card = brand.roles[mode]["--au-surface-raised"]!;
    if (contrast(fill, card) < 3)
      out.push(`${tag} ${mode}: fill ${fill} on card ${card} under 3:1`);
    // The brand tint shows on the card: a selected option, a selected row
    // and a brand callout need a ground (ΔEok >= 0.02).
    for (const role of ["--au-primary-tint", "--au-primary-tint-hover"]) {
      const d = deltaE(parseColor(brand.roles[mode][role]!), parseColor(card));
      if (d < 0.02)
        out.push(`${tag} ${mode}: ${role} ΔEok ${d.toFixed(3)} from the card`);
    }
    // Muted ink reads as muted: ink-3 stays apart from ink-2.
    const ladder = contrast(
      brand.roles[mode]["--au-ink-2"]!,
      brand.roles[mode]["--au-ink-3"]!,
    );
    if (ladder < INK_LADDER)
      out.push(`${tag} ${mode}: ink-2 against ink-3 ${ladder.toFixed(2)}:1`);
    // Every ramp is monotone in lightness: down in Light, up in Dark.
    for (const name of ["neutral", "primary", "accent"] as const) {
      const ls = brand.ramps[name][mode].map((c) => parseColor(c).l);
      for (let i = 1; i < ls.length; i++)
        if (mode === "light" ? ls[i]! >= ls[i - 1]! : ls[i]! <= ls[i - 1]!)
          out.push(`${tag} ${mode} ${name} ramp: step ${i + 1} not monotone`);
      // Chroma rises to one peak and falls: a ground step is never the
      // most vivid one (the seed sits on a step only where it fits).
      if (name !== "neutral") {
        const cs = brand.ramps[name][mode].map((c) => parseColor(c).c);
        if (!chromaIsUnimodal(cs))
          out.push(
            `${tag} ${mode} ${name} ramp chroma not unimodal: ${cs.map((c) => c.toFixed(3)).join(" ")}`,
          );
      }
    }
  }
  // A diagnostic names the value the brand ships, not an intermediate one.
  for (const d of brand.diagnostics) {
    if (d.to === undefined || d.level === "error") continue;
    const modes = d.mode === "both" ? (["light", "dark"] as const) : [d.mode];
    for (const mode of modes)
      if (brand.roles[mode][d.role] !== d.to)
        out.push(
          `${tag} ${d.code} ${mode} ${d.role}: to ${d.to}, ships ${brand.roles[mode][d.role]}`,
        );
  }
  // The solver says when it gave up.
  if (
    brand.diagnostics.some((d) => d.level === "error") !==
    brand.contrast.some((p) => !p.pass)
  )
    out.push(`${tag}: error diagnostics disagree with the contract`);
  return out;
}

/** createBrand solves every set of status tones, so its tests measure them all. */
const BOTH = { tones: LOOK_AXES.tones.presets };

describe("createBrand holds the contrast contract", () => {
  it("for 500 random inputs: 0 failing pairs, measured from the outside", () => {
    const rand = mulberry32(20261116);
    const failures: string[] = [];
    for (let i = 0; i < 500; i++) {
      const input = randomInput(rand, i);
      const brand = createBrand(input);
      // Not the generator's own report: the contract walked over its values.
      for (const pair of checkContrast(brand.values, BOTH))
        if (!pair.pass)
          failures.push(
            `${JSON.stringify(input)} ${pair.mode} --${pair.fg} on --${pair.bg}: ${pair.ratio}:1 (${pair.fgHex} on ${pair.bgHex})`,
          );
      expect(brand.contrast.every((p) => p.pass)).toBe(
        checkContrast(brand.values, BOTH).every((p) => p.pass),
      );
      failures.push(...shapeProblems(input, brand));
    }
    expect(failures).toEqual([]);
    // 500 brands: seconds, not milliseconds, on a busy machine.
  }, 60_000);

  it("walks a contract that names text and UI pairs in both modes", () => {
    const report = createBrand({ id: "x", primary: "#3350c4" }).contrast;
    expect(report.filter((p) => p.tones === undefined).length).toBe(
      CONTRAST_PAIRS.length * 2,
    );
    expect(report.some((p) => p.kind === "text" && p.min === 4.5)).toBe(true);
    expect(report.some((p) => p.kind === "ui" && p.min === 3)).toBe(true);
  });

  it("walks the default set of status tones alone unless asked for more", () => {
    expect(checkContrast().every((p) => p.tones === undefined)).toBe(true);
    expect(checkContrast().length).toBe(CONTRAST_PAIRS.length * 2);
    const pop = checkContrast({}, { tones: ["pop"] });
    expect(pop.length).toBe(CONTRAST_PAIRS.length * 2);
  });

  it("walks the status pairs again under every other set of status tones", () => {
    const status = /^au-(?:critical|warn|success)-/;
    const names = (rows: readonly { fg: string; bg: string }[]) =>
      rows.map((p) => `${p.fg} on ${p.bg}`);
    const report = checkContrast({}, BOTH);
    for (const tones of LOOK_AXES.tones.presets) {
      if (tones === LOOK_AXES.tones.default) continue;
      for (const mode of ["light", "dark"])
        expect(
          names(report.filter((p) => p.tones === tones && p.mode === mode)),
          `${tones} ${mode}`,
        ).toEqual(
          names(
            CONTRAST_PAIRS.filter(
              (p) => status.test(p.fg) || status.test(p.bg),
            ),
          ),
        );
    }
    // A known gap is the default tones' own.
    const gap = PALETTE_GAPS[0]!;
    expect(isPaletteGap(gap)).toBe(true);
    expect(isPaletteGap({ ...gap, tones: "pop" })).toBe(false);
  });

  it("reports a primary too close to a status fill, per set of status tones", () => {
    const messages = (primary: string) =>
      createBrand({ id: "x", primary })
        .diagnostics.filter((d) => d.code === "status-collision")
        .map((d) => d.message);
    const pop = messages("#d90d14").filter((m) => m.includes('tones="pop"'));
    expect(pop).toHaveLength(1);
    expect(pop[0]).toMatch(
      / from the critical tone of data-aurora-tones="pop": /,
    );
    // The teal of the examples is near the default green only.
    expect(messages("#0f766e")).toEqual([
      expect.stringMatching(/ from the success tone: /),
    ]);
  });

  it("the default brand's primary fill keeps its distance to every critical fill", () => {
    const fill = parseColor(DEFAULT_BRAND_VALUES["au-primary-fill"]!.light);
    for (const tones of LOOK_AXES.tones.presets) {
      const { light } = brandTokenMaps({}, undefined, { tones });
      const critical = toHex(
        resolveColor("var(--au-critical-fill)", light, "light"),
      );
      expect(
        Math.round(deltaE(fill, parseColor(critical)) * 100) / 100,
        tones,
      ).toBeGreaterThanOrEqual(0.1);
    }
  });

  it("the walk fails a brand that breaks a pair (the gate bites)", () => {
    const broken = {
      ...DEFAULT_BRAND_VALUES,
      "au-ink-3": { light: "#c8c8c8", dark: "#444444" },
    };
    const failing = checkContrast(broken).filter((p) => !p.pass);
    expect(failing.some((p) => p.fg === "au-ink-3" && p.mode === "light")).toBe(
      true,
    );
    expect(failing.some((p) => p.fg === "au-ink-3" && p.mode === "dark")).toBe(
      true,
    );
  });
});

describe("the contrast gate, per shipped brand", () => {
  it.each([
    ["default", DEFAULT_BRAND_VALUES],
    ["neutral", createBrand(NEUTRAL_BRAND_INPUT).values],
  ])(
    "%s: every pair of the contract passes in Light and Dark",
    (id, values) => {
      const results = checkContrast(values, BOTH);
      const failing = results
        .filter((p) => !p.pass && (id === "neutral" || !isPaletteGap(p)))
        .map((p) => `${p.mode} --${p.fg} on --${p.bg}: ${p.ratio}:1`);
      expect(failing).toEqual([]);
    },
  );

  it("today's palette misses exactly the listed gaps (the list only shrinks)", () => {
    const missed = checkContrast(DEFAULT_BRAND_VALUES, BOTH)
      .filter((p) => !p.pass)
      .map((p) => `${p.mode} ${p.fg} on ${p.bg}`);
    expect(missed).toEqual(
      PALETTE_GAPS.map((g) => `${g.mode} ${g.fg} on ${g.bg}`),
    );
  });
});

describe("hard seeds", () => {
  it.each(Object.entries(HARD_SEEDS))(
    "%s: stylesheet and diagnostics are pinned",
    async (name, input) => {
      const brand = createBrand(input);
      expect(brand.contrast.filter((p) => !p.pass)).toEqual([]);
      await expect(brand.css).toMatchFileSnapshot(
        resolve(SNAPSHOTS, `${name}.css`),
      );
      await expect(
        JSON.stringify(brand.diagnostics, null, 2) + "\n",
      ).toMatchFileSnapshot(resolve(SNAPSHOTS, `${name}.diagnostics.json`));
    },
  );

  it.each(Object.entries(HARD_SEEDS))(
    "%s: the fill stands off the card, the ramps are monotone",
    (_name, input) => {
      expect(shapeProblems(input)).toEqual([]);
    },
  );

  it("a pale seed stays the identity; its button deepens to stand off the card", () => {
    const brand = createBrand(HARD_SEEDS["pure-yellow"]!);
    expect(brand.roles.light["--au-identity"]).toBe("#ffff00");
    expect(brand.roles.light["--au-primary-fill"]).not.toBe("#ffff00");
    expect(brand.roles.light["--au-primary-on"]).not.toBe("#ffffff");
    const codes = brand.diagnostics.map((d) => d.code);
    expect(codes).toContain("on-colour");
    expect(codes).toContain("light-fill-deepened");
    // A deepened yellow turns toward amber instead of going olive.
    const fill = parseColor(brand.roles.light["--au-primary-fill"]!);
    expect(fill.h).toBeLessThan(parseColor("#ffff00").h - 10);
  });

  it("a vivid pale seed keeps off a ground step: the curve keeps its chroma", () => {
    const yellow = createBrand(HARD_SEEDS["pure-yellow"]!);
    // Step 3 is a component background, not the seed at chroma 0.21.
    expect(yellow.ramps.primary.light).not.toContain("#ffff00");
    expect(parseColor(yellow.ramps.primary.light[2]!).c).toBeLessThan(0.1);
    expect(yellow.roles.light["--au-identity"]).toBe("#ffff00");
    expect(chromaIsUnimodal([0, 0.1, 0.3, 0.2, 0.1])).toBe(true);
    expect(chromaIsUnimodal([0, 0.2, 0.05, 0.1, 0.1])).toBe(false);
  });

  it("dark yellow steps turn toward amber, never olive", () => {
    const brand = createBrand(HARD_SEEDS["pure-yellow"]!);
    const step11 = parseColor(brand.ramps.primary.light[10]!);
    expect(step11.h).toBeGreaterThan(60);
    expect(step11.h).toBeLessThan(80);
    // Hues away from yellow keep their hue; lighter steps keep it too.
    expect(warmHue(250, 0.9, 0.3)).toBe(250);
    expect(warmHue(100, 0.5, 0.9)).toBe(100);
  });

  it("a vivid mid-tone keeps a white label and reports the darkened fill", () => {
    const brand = createBrand(HARD_SEEDS["pure-red"]!);
    expect(brand.roles.light["--au-primary-on"]).toBe("#ffffff");
    expect(brand.roles.light["--au-identity"]).toBe("#ff0000");
    expect(brand.roles.light["--au-primary-fill"]).not.toBe("#ff0000");
    const moved = brand.diagnostics.find((d) => d.code === "fill-moved");
    expect(moved?.from).toBe("#ff0000");
    expect(moved?.message).toMatch(/darkened/);
    expect(brand.diagnostics.map((d) => d.code)).toContain("status-collision");
  });

  it("a dark grey seed takes the ink in Dark: a near-white button, never a disabled grey", () => {
    const brand = createBrand(HARD_SEEDS["near-black"]!);
    expect(brand.roles.dark["--au-primary-fill"]).toBe(
      brand.roles.dark["--au-ink-1"],
    );
    expect(
      parseColor(brand.roles.dark["--au-primary-fill"]!).l,
    ).toBeGreaterThan(0.9);
    expect(brand.diagnostics.map((d) => d.code)).toContain("dark-fill-lifted");
  });

  it("a white seed takes the ink in Light: a near-black button", () => {
    const brand = createBrand(HARD_SEEDS.white!);
    expect(brand.roles.light["--au-primary-fill"]).toBe(
      brand.roles.light["--au-ink-1"],
    );
    expect(brand.roles.light["--au-primary-on"]).toBe("#ffffff");
  });

  it("a dark coloured seed is lifted in Dark only as far as it must, and keeps its hue", () => {
    const brand = createBrand({ id: "navy", primary: "#1e2a78" });
    const dark = parseColor(brand.roles.dark["--au-primary-fill"]!);
    expect(dark.l).toBeLessThan(0.7);
    expect(Math.abs(dark.h - parseColor("#1e2a78").h)).toBeLessThan(5);
  });

  it.each(["#000000", "#ffffff", "#808080", "#111111"])(
    "a grey seed (%s) gives grey neutrals, not pink ones",
    (primary) => {
      const brand = createBrand({ id: "grey", primary });
      for (const mode of ["light", "dark"] as const) {
        const chroma = brand.ramps.neutral[mode].map((c) => parseColor(c).c);
        expect(Math.max(...chroma)).toBeLessThanOrEqual(0.003);
        for (const role of [
          "--au-surface",
          "--au-surface-sunken",
          "--au-ink-1",
          "--au-ink-2",
          "--au-ink-3",
        ])
          expect(
            parseColor(brand.roles[mode][role]!).c,
            `${mode} ${role}`,
          ).toBeLessThanOrEqual(0.003);
      }
    },
  );
});

describe("tints and the ink ladder", () => {
  // Pale seeds in Light and dark ones in Dark: the raw seed mixed into the
  // card gave no tint at all, and a pale seed's light-grey Dark tint pushed
  // ink-3 up against ink-2.
  it.each([
    "#ffffff",
    "#fffff0",
    "#f0f8ff",
    "#e0e7ff",
    "#e0ffff",
    "#1e2a78",
    "#111827",
    "#0b0b0f",
  ])("%s: the tint shows, ink-3 stays muted", (primary) => {
    expect(shapeProblems({ id: "edge", primary })).toEqual([]);
  });

  it("takes the tint from the ramp's solid step, not from the raw seed", () => {
    const white = createBrand({ id: "w", primary: "#ffffff" });
    expect(white.roles.light["--au-primary-tint-source"]).not.toBe("#ffffff");
    // The edge and the text highlight show too.
    expect(white.roles.light["--au-primary-edge"]).not.toBe(
      white.roles.light["--au-surface-raised"],
    );
    const navy = createBrand({ id: "n", primary: "#1e2a78" });
    expect(
      parseColor(navy.roles.dark["--au-primary-tint-source"]!).l,
    ).toBeGreaterThan(0.45);
  });
});

describe("the lifted planes of Dark", () => {
  it("a menu and a dialog are measured with the white step they lay on the overlay", () => {
    const pair = {
      fg: "au-ink-3",
      bg: "au-surface-overlay",
      kind: "text",
    } as const;
    const { light, dark } = brandTokenMaps();
    const bare = measurePair(pair, dark, "dark");
    const film = { ...pair, film: "au-elev-4-surface" };
    const on = measurePair(film, dark, "dark");
    expect(on.bgHex).not.toBe(bare.bgHex);
    expect(on.ratio).toBeLessThan(bare.ratio);
    // Light lays nothing on it.
    expect(measurePair(film, light, "light").bgHex).toBe(
      measurePair(pair, light, "light").bgHex,
    );
  });

  it("the step a dialog had fails the contract, today's holds", () => {
    const lifted = (step?: string) =>
      checkContrast(
        step === undefined
          ? DEFAULT_BRAND_VALUES
          : {
              ...DEFAULT_BRAND_VALUES,
              "au-elev-4-surface": {
                ...DEFAULT_BRAND_VALUES["au-elev-4-surface"]!,
                dark: `inset 0 0 0 100vmax rgb(255 255 255 / ${step})`,
              },
            },
      ).filter((p) => p.film && !p.pass);
    expect(lifted()).toEqual([]);
    // The quiet text and, on the same ground, the marks.
    expect(lifted("0.085").map((p) => p.fg)).toEqual(["au-ink-3", "au-ink-4"]);
  });

  const inkOnFilm = (dark: string) => {
    const own = { ...DEFAULT_BRAND_VALUES["au-elev-4-surface"]!, dark };
    const maps = brandTokenMaps({
      ...DEFAULT_BRAND_VALUES,
      "au-elev-4-surface": own,
    });
    return measurePair(
      {
        fg: "au-ink-3",
        bg: "au-surface-overlay",
        kind: "text",
        film: "au-elev-4-surface",
      },
      maps.dark,
      "dark",
    ).ratio;
  };
  const FILL = "inset 0 0 0 100vmax";

  it.each([
    [`${FILL} rgb(255 255 255 / 0.085)`, 4.34],
    [`${FILL} #ffffff16`, 4.34],
    [`${FILL} color-mix(in oklab, #ffffff 8.5%, transparent)`, 4.34],
    [`${FILL} color-mix(in srgb, white 8.5%, transparent)`, 4.34],
    ["rgb(255 255 255 / 0.085) 0 0 0 100vmax inset", 4.34],
    [`${FILL} rgb(255 255 255 / 0.085), 0 0 4px rgb(0 0 0 / 0.5)`, 4.34],
    [
      `inset 0 0 0 1px rgb(255 255 255 / 0.5), ${FILL} rgb(255 255 255 / 0.085)`,
      4.34,
    ],
    [`${FILL} rgb(255 255 255 / 0.05), ${FILL} rgb(255 255 255 / 0.05)`, 4.17],
    [`${FILL} transparent`, 5.62],
    ["none", 5.62],
  ])("reads the film of a hand-written brand: %s", (film, ratio) => {
    expect(inkOnFilm(film)).toBe(ratio);
  });

  it("names the role of a film it cannot read, and never skips it", () => {
    for (const film of [
      `${FILL} rgb(from white r g b / 0.085)`,
      "inset 0 0 0 calc(100vmax) white",
      FILL,
    ])
      expect(() => inkOnFilm(film), film).toThrow(
        /--au-elev-4-surface \(dark\): cannot read/,
      );
  });

  it.each(["#737373", "#0f766e", "#7c3aed", "#dc2626", "#eab308"])(
    "%s: a generated brand's overlay is no lighter than the default's",
    (primary) => {
      const { roles } = createBrand({ id: "lifted", primary });
      expect(
        parseColor(roles.dark["--au-surface-overlay"]!).l,
      ).toBeLessThanOrEqual(0.257);
    },
  );
});

describe("the chosen tint", () => {
  // Mid-tone seeds, whose chosen label sat at 4.25 to 4.47:1 while the tint
  // was mixed from the fill itself; the last two are dark seeds, whose muted
  // sub-label did.
  it.each([
    "#737373",
    "#0f7a4d",
    "#2563eb",
    "#ea580c",
    "#d97706",
    "#65a30d",
    "#0891b2",
    "#1e3a8a",
    "#111111",
  ])("%s: the chosen label and its sub-label hold 4.5:1", (primary) => {
    const on = createBrand({ id: "chosen", primary }).contrast.filter(
      (p) => p.bg === "au-selected-tint" && p.kind === "text",
    );
    expect(on.map((p) => p.fg)).toEqual(
      expect.arrayContaining(["au-selected-text", "au-ink-2", "au-ink-3"]),
    );
    expect(on.filter((p) => p.ratio < 4.5)).toEqual([]);
  });

  // A grey ink at 4.5:1 is legible and still paler than the labels that are
  // not chosen, which stand in ink-2: the chosen one looked switched off.
  it.each(["#737373", "#111111", "#ffffff", "#64748b", "#78716c", "#a3b18a"])(
    "%s, hardly a hue: the chosen label is no paler than the ones beside it",
    (primary) => {
      const { contrast, values } = createBrand({ id: "chosen", primary });
      expect(values["au-selected-text"]).toEqual({ light: "var(--au-ink-1)" });
      for (const mode of ["light", "dark"] as const) {
        const on = (fg: string) =>
          contrast.find(
            (p) =>
              p.mode === mode && p.fg === fg && p.bg === "au-selected-tint",
          )!.ratio;
        expect(on("au-selected-text"), mode).toBeGreaterThan(on("au-ink-2"));
      }
    },
  );

  // Mixed like the brand tint it was the hover's grey, to the digit for a grey
  // and nearly so for a muted colour: a row under the pointer looked as chosen
  // as the chosen one.
  it.each([
    ...["#737373", "#111111", "#ffffff", "#64748b", "#78716c", "#a3b18a"],
    ...["#e0ffff", "#5b6ea8", "oklch(0.7 0.06 195)"],
    ...["#0f7a4d", "#3b82f6", "#14b8a6", "#facc15"],
  ])("%s: the chosen ground is a step off a row under a pointer", (primary) => {
    const { values } = createBrand({ id: "chosen", primary });
    const maps = brandTokenMaps(values);
    for (const mode of ["light", "dark"] as const) {
      const role = (name: string) =>
        resolveColor(`var(--${name})`, maps[mode], mode);
      const on = (name: string) =>
        parseColor(flatten(role(name), role("au-surface-raised")));
      expect(
        deltaE(on("au-selected-tint"), on("au-state-hover")),
        mode,
      ).toBeGreaterThan(0.0155);
    }
  });

  it("a brand with a hue keeps it in the ground that is a step further on", () => {
    // A vivid blue in Light, a teal in Dark, a dusty blue in both.
    for (const [primary, mode] of [
      ["#3b82f6", "light"],
      ["#14b8a6", "dark"],
      ["#5b6ea8", "light"],
      ["#5b6ea8", "dark"],
    ] as const) {
      const { values } = createBrand({ id: "chosen", primary });
      const source = values["au-selected-tint-source"]!;
      const colour = source[mode] ?? source.light;
      expect(colour, `${primary} ${mode}`).toMatch(/^#/);
      const from = parseColor(primary);
      expect(hueDistance(parseColor(colour).h, from.h)).toBeLessThan(12);
      expect(parseColor(colour).c).toBeGreaterThan(0.06);
    }
    expect(
      createBrand({ id: "chosen", primary: "#0f7a4d" }).values[
        "au-selected-tint-source"
      ],
    ).toEqual({ light: "var(--au-primary-tint-source)" });
  });

  it("an ink with a hue stays on the chosen label, in the mode that has it", () => {
    const chosen = (primary: string) =>
      createBrand({ id: "chosen", primary }).values["au-selected-text"];
    expect(chosen("#0f7a4d")).toEqual({ light: "var(--au-primary-text)" });
    // A pale pink: a vivid ink in Light, nearly white in Dark.
    expect(chosen("#fde2e4")).toEqual({
      light: "var(--au-primary-text)",
      dark: "var(--au-ink-1)",
    });
  });
});

describe("the focus ring", () => {
  it("holds 3:1 on every surface for every hue and lightness of the seed", () => {
    const low: string[] = [];
    for (let h = 0; h < 360; h += 10)
      for (const l of [0.2, 0.45, 0.65, 0.85, 0.95]) {
        const brand = createBrand({
          id: "ring",
          primary: `oklch(${l} 0.2 ${h})`,
        });
        for (const p of brand.contrast)
          if (p.fg === "au-focus-ring" && p.ratio < 3)
            low.push(`oklch(${l} 0.2 ${h}) ${p.mode} on --${p.bg}: ${p.ratio}`);
      }
    expect(low).toEqual([]);
  }, 60_000);
});

describe("a brand is data", () => {
  const brand = createBrand({
    id: "kranich",
    primary: "#0f766e",
    accent: "#f59e0b",
  });

  it("fills every slot of the brand contract and nothing else", () => {
    expect(Object.keys(brand.values)).toEqual([...BRAND_SLOT_NAMES]);
  });

  it("is deterministic: the same input, the same stylesheet and hash", () => {
    const again = createBrand({
      id: "kranich",
      primary: "#0f766e",
      accent: "#f59e0b",
    });
    expect(again.css).toBe(brand.css);
    expect(again.hash).toBe(brand.hash);
    expect(brand.hash).toMatch(/^[0-9a-f]{16}$/);
    expect(createBrand({ id: "kranich", primary: "#0f766f" }).hash).not.toBe(
      brand.hash,
    );
  });

  it("writes one unlayered rule of roles under its own selector; the ramps stay data", () => {
    expect(brand.css).toContain('[data-aurora-brand="kranich"] {');
    expect(brand.css).not.toContain("@layer");
    // No role reads a ref, so the stylesheet carries none.
    expect(brand.css).not.toContain("--au-ref-");
    // Served as it is: plain values and a Dark block, no light-dark().
    expect(brand.css).not.toContain("light-dark(");
    expect(brand.css).toContain(
      '[data-aurora-brand="kranich"]:where(.dark, [data-aurora-mode="dark"]) {',
    );
    expect(brand.ramps.primary.light).toHaveLength(12);
    // The seed sits on the step nearest its own lightness.
    expect(brand.ramps.primary.light).toContain("#0f766e");
    expect(brand.ramps.accent.dark).toHaveLength(12);
  });

  it("never redeclares a core token: status tones stay the core's", () => {
    const declared = [...brand.css.matchAll(/(--au-[\w-]+)\s*:/g)].map(
      (m) => m[1]!,
    );
    const core = new Set(CORE_TOKENS.map((t) => `--${t.name}`));
    expect(declared.filter((n) => core.has(n))).toEqual([]);
  });

  it("carries no colour of the default brand", () => {
    const hexes = (value: string) =>
      [...value.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
    const defaults = new Set(
      BRAND_SLOTS.flatMap((t) => [...hexes(t.light), ...hexes(t.dark ?? "")]),
    );
    defaults.delete("#ffffff");
    const css = createBrand(NEUTRAL_BRAND_INPUT).css.toLowerCase();
    expect([...defaults].filter((h) => css.includes(h))).toEqual([]);
  });

  it("a pale button without a colour casts a shadow in Dark, a yellow one its glow", () => {
    const cast = (primary: string) =>
      createBrand({ id: "t", primary }).values["au-button-primary-elev"]!.dark;
    expect(cast("#262626")).toContain("-6px rgb(0 0 0 / 0.44)");
    expect(cast("#eab308")).not.toContain("-6px rgb(0 0 0 / 0.44)");
  });

  it("the less hue a pale button has, the darker its cast", () => {
    const cast = (primary: string) => {
      const { dark } = createBrand({ id: "t", primary }).values[
        "au-button-primary-elev"
      ]!;
      return /-6px rgb\((\d+)/.exec(dark!)![1]!;
    };
    expect(Number(cast("#e9e0d2"))).toBeLessThan(20);
    expect(Number(cast("#f5e6c8"))).toBeGreaterThan(Number(cast("#e9e0d2")));
    expect(Number(cast("#f5e6c8"))).toBeLessThan(200);
  });

  it.each(["#64748b", "#87a08b"])(
    "%s: a link is firmer than muted text and keeps its hue",
    (primary) => {
      const { roles } = createBrand({ id: "t", primary });
      for (const mode of ["light", "dark"] as const) {
        const link = roles[mode]["--au-primary-text"]!;
        expect(
          contrast(link, roles[mode]["--au-ink-3"]!),
          mode,
        ).toBeGreaterThanOrEqual(1.25);
        const rgb = [1, 3, 5].map((i) => parseInt(link.slice(i, i + 2), 16));
        expect(Math.max(...rgb) - Math.min(...rgb), mode).toBeGreaterThan(10);
      }
    },
  );

  it("two close seeds have close links, on either side of the least hue", () => {
    const links = (primary: string) => {
      const { roles } = createBrand({ id: "t", primary });
      return [roles.light, roles.dark].map((r) => r["--au-primary-text"]!);
    };
    const [a, b] = [links("#5f7a9b"), links("#5f7aa8")];
    for (const i of [0, 1]) expect(contrast(a[i]!, b[i]!)).toBeLessThan(1.25);
  });

  it("a wide-gamut brand's rows mix from its exact colour, a lifted one's do not", () => {
    const source = (primary: string) =>
      createBrand({ id: "t", primary }).values["au-primary-mix-source"]!;
    expect(source("color(display-p3 1 0.1 0.55)").p3!.light).toMatch(/^oklch/);
    expect(source("color(display-p3 0 0 0.3)").p3!.dark).toMatch(/^#/);
    expect(source("#2563eb").p3).toBeUndefined();
  });

  it("a chosen pill of a white brand casts no white glow in Dark", () => {
    const glow = (primary: string) =>
      createBrand({ id: "t", primary }).values["au-glow-brand"]!.dark;
    expect(glow("#ffffff")).toBe("0 3px 14px rgb(0 0 0 / 0.42)");
    expect(glow("#ff1e8c")).toBe("0 3px 14px rgb(255 30 140 / 0.42)");
  });

  it("the source of a chosen row's edge and the brand's dot stand 3:1 off the card, for every hue and depth", () => {
    const seeds = ["#000000", "#ffffff", "#808080", "#e7d8c0", "#475569"];
    for (let h = 0; h < 360; h += 30)
      for (const l of [0.25, 0.4, 0.55, 0.7, 0.85, 0.95])
        seeds.push(hex(inSrgb({ l, c: 0.16, h })));
    const lost: string[] = [];
    for (const primary of seeds) {
      const { roles } = createBrand({ id: "t", primary });
      for (const mode of ["light", "dark"] as const) {
        const map = roles[mode];
        const source = map["--au-primary-mix-source"]!;
        if (contrast(source, map["--au-surface-raised"]!) < 3)
          lost.push(`${primary} ${mode}`);
      }
    }
    expect(lost).toEqual([]);
  });

  it("a seed that stands off the card is the source itself", () => {
    const { light, dark } = createBrand({ id: "t", primary: "#2563eb" }).roles;
    expect(light["--au-primary-mix-source"]).toBe("#2563eb");
    expect(dark["--au-primary-mix-source"]).toBe("#2563eb");
  });

  it.each(["#262626", "#000000", "#737373", "#ffffff"])(
    "%s: a link stands apart from muted text in both modes",
    (primary) => {
      const { roles } = createBrand({ id: "t", primary });
      for (const mode of ["light", "dark"] as const)
        expect(
          contrast(
            roles[mode]["--au-primary-text"]!,
            roles[mode]["--au-ink-3"]!,
          ),
          mode,
        ).toBeGreaterThanOrEqual(2);
    },
  );

  it("the soft ground of a near-black brand shows on the Dark card, a pale brand's gradient stays pale in Light", () => {
    const near = createBrand({ id: "t", primary: "#262626" }).values;
    expect(near["au-gradient-brand-soft"]!.light).toContain(
      "light-dark(rgb(38 38 38 / 0.1), rgb(134 134 134 / 0.18))",
    );
    const pale = createBrand({ id: "t", primary: "#f5b8cf" }).values;
    expect(pale["au-gradient-brand"]!.light).toContain("#f5b8cf");
  });

  it.each(["#1e3a8a", "#14532d"])(
    "%s shows on the Dark card, so its gradients keep their colours",
    (primary) => {
      const { values } = createBrand({ id: "t", primary });
      for (const slot of ["au-gradient-brand", "au-gradient-brand-soft"])
        expect(
          values[slot]!.light.replace(
            /light-dark\((rgb\([\d ]+)\/ 0\.1\), \1\/ 0\.18\)\)/g,
            "same",
          ),
        ).not.toContain("light-dark");
    },
  );

  it("a deep wide-gamut seed lifted in Dark is lifted on a P3 screen too", () => {
    const gradient = createBrand({
      id: "t",
      primary: "color(display-p3 0 0 0.3)",
    }).values["au-gradient-brand"]!;
    const first = /light-dark\((oklch\([^)]*\)), (#[0-9a-f]{6})\)/.exec(
      gradient.p3!.light!,
    );
    expect(first).not.toBeNull();
    expect(gradient.light).toContain(first![2]);
  });

  it("the neutral demo brand paints no hue outside the status tones", () => {
    const neutral = createBrand(NEUTRAL_BRAND_INPUT);
    const maps = brandTokenMaps(neutral.values);
    const coloured: string[] = [];
    for (const mode of ["light", "dark"] as const)
      for (const t of [...BRAND_SLOTS, ...CORE_TOKENS]) {
        if (t.type !== "color" || t.tier === "ref") continue;
        // A cool slate even without a hue in the brand, because a plain grey fill reads as
        // switched off. Every role that reads it is walked here and shows none of it by default.
        if (t.name === "au-quiet-source" || t.name === "au-quiet-hue") continue;
        if (
          /^au-(critical|warn|info|success|tones)-|^au-(chart|figure)-(negative|positive)/.test(
            t.name,
          )
        )
          continue;
        const c = resolveColor(`var(--${t.name})`, maps[mode], mode);
        const chroma = parseColor(
          `rgb(${c.r * 255} ${c.g * 255} ${c.b * 255})`,
        ).c;
        if (chroma > 0.012)
          coloured.push(`${mode} --${t.name} ${chroma.toFixed(3)}`);
      }
    expect(coloured).toEqual([]);
  });

  it("fills the strong field edges, never the roles that take a share of them", () => {
    for (const [role, slot] of Object.entries(RENAMED_SLOTS)) {
      expect(brand.values, slot).toHaveProperty(slot);
      expect(brand.css, slot).toContain(`--${slot}:`);
      expect(brand.values, role).not.toHaveProperty(role);
      expect(brand.css, role).not.toContain(`--${role}:`);
    }
  });

  it("resolves the field edge at the default preset of its look axis, for a mail too", () => {
    const { presets } = CORE_TOKENS.find(
      (t) => t.name === "au-edges-rest",
    )!.look!;
    const share = Number.parseFloat(presets[LOOK_AXES.edges.default]) / 100;
    for (const mode of ["light", "dark"] as const) {
      const maps = brandTokenMaps(brand.values)[mode];
      const read = (name: string) => resolveColor(`var(--${name})`, maps, mode);
      const strong = read("au-field-edge-strong");
      const rest = read("au-field-edge");
      expect(rest.alpha).toBeCloseTo((strong.alpha ?? 1) * share, 6);
      expect([rest.r, rest.g, rest.b].map((v) => v.toFixed(6))).toEqual(
        [strong.r, strong.g, strong.b].map((v) => v.toFixed(6)),
      );
      expect(brand.mail[mode].tokens["--au-field-edge"]).toBe(
        flatten(rest, read("au-surface-raised")),
      );
    }
  });

  it("projects mail and PDF colours", () => {
    for (const mode of ["light", "dark"] as const) {
      const mail = brand.mail[mode];
      expect(mail.tokens["--au-primary-fill"]).toMatch(/^#[0-9a-f]{6}$/);
      // A translucent edge is solid in a mail.
      expect(mail.tokens["--au-edge"]).toMatch(/^#[0-9a-f]{6}$/);
      expect(mail.wash.length).toBeGreaterThan(0);
      expect(mail.washMean).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(brand.pdf.paper).toEqual([1, 1, 1]);
    for (const key of [
      "ink",
      "muted",
      "primary",
      "onPrimary",
      "tint",
      "rule",
    ] as const)
      for (const channel of brand.pdf[key]) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    expect(brand.pdf.font).toBe("inter");
  });

  it("takes any CSS colour and throws only on text that is none", () => {
    for (const primary of [
      "rebeccapurple",
      "rgb(15 118 110)",
      "hsl(175 77% 26%)",
      "oklch(0.5 0.1 190)",
      "color(display-p3 0.2 0.5 0.9)",
    ])
      expect(() => createBrand({ id: "x", primary })).not.toThrow();
    expect(() => createBrand({ id: "x", primary: "blurple" })).toThrow(
      /not a CSS colour/,
    );
    expect(() => createBrand({ id: "x y", primary: "#fff" })).toThrow(/id/);
  });

  it.each([
    [{ font: "comic" }, /font "comic" is not one of/],
    [{ radius: "huge" }, /radius "huge" is not one of/],
    [{ mode: "sepia" }, /mode "sepia" is not one of/],
    [{ ground: "image" }, /ground "image" is not one of/],
    [{ neutral: { hue: Number.NaN } }, /neutral\.hue must be a finite number/],
    [{ neutral: { hue: Infinity } }, /neutral\.hue must be a finite number/],
    [{ neutral: { chroma: Infinity } }, /neutral\.chroma must be a finite/],
    [{ neutral: { chroma: 0.5 } }, /neutral\.chroma 0\.5 must be between/],
    [{ neutral: "warm" }, /neutral must be an object/],
    [{ primary: 42 }, /primary must be a CSS colour string/],
    [{ accent: null }, /accent must be a CSS colour string/],
    [{ logo: { light: "/l.svg" } }, /logo\.alt must be a string/],
    [{ id: 7 }, /id "7" must be/],
  ])("refuses an invalid field with a named error: %o", (patch, message) => {
    const input = { id: "x", primary: "#0f766e", ...patch } as BrandInput;
    expect(() => createBrand(input)).toThrow(message);
  });

  it("refuses a transparent seed and reports a dropped alpha", () => {
    expect(() => createBrand({ id: "x", primary: "transparent" })).toThrow(
      /transparent/,
    );
    const faded = createBrand({ id: "x", primary: "rgb(255 0 0 / 0.1)" });
    expect(faded.diagnostics.map((d) => d.code)).toContain("alpha-dropped");
    expect(faded.roles.light["--au-identity"]).toBe("#ff0000");
  });

  it("reports a wide-gamut seed it had to map into sRGB", () => {
    const wide = createBrand({ id: "x", primary: "oklch(0.7 0.35 150)" });
    expect(wide.diagnostics.map((d) => d.code)).toContain("gamut-mapped");
    expect(wide.contrast.every((p) => p.pass)).toBe(true);
  });

  it("keeps P3 headroom: a wide seed or accent gets a Display-P3 block", () => {
    const wide = createBrand({
      id: "p3",
      primary: "color(display-p3 0 1 0)",
      accent: "oklch(0.6 0.4 330)",
    });
    const p3 = wide.css.slice(wide.css.indexOf("@media (color-gamut: p3)"));
    expect(p3).toMatch(/--au-identity: oklch\(0\.\d+ 0\.3\d+ /);
    expect(p3).toMatch(/--au-gradient-brand: linear-gradient\(92deg, oklch/);
    // The sRGB value comes first, the wide one overrides it on a P3 screen.
    expect(wide.css.indexOf("--au-identity: #")).toBeLessThan(
      wide.css.indexOf("@media (color-gamut: p3)"),
    );
    const mapped = wide.diagnostics.filter((d) => d.code === "gamut-mapped");
    expect(mapped.map((d) => d.role)).toEqual([
      "--au-identity",
      "--au-gradient-brand",
    ]);
    // An sRGB brand writes no P3 block.
    expect(createBrand({ id: "s", primary: "#0f766e" }).css).not.toContain(
      "color-gamut",
    );
  });

  it("keeps to the allowlist: an id and at most eight inputs", () => {
    const full: Required<BrandInput> = {
      id: "full",
      primary: "#0f766e",
      accent: "#f59e0b",
      neutral: { hue: 200, chroma: 0.01 },
      radius: "round",
      font: "humanist",
      ground: "flat",
      mode: "light",
      logo: { light: "/logo.svg", alt: "Kranich" },
    };
    expect(
      Object.keys(full).filter((k) => k !== "id").length,
    ).toBeLessThanOrEqual(8);
    const b = createBrand(full);
    expect(b.mode).toBe("light");
    expect(b.logo?.alt).toBe("Kranich");
    expect(b.values["au-font-sans"]!.light).toBe(BRAND_FONTS.humanist);
    expect(b.values["au-radius-control"]!.light).toBe("14px");
    expect(b.values["au-shell-ground"]!.light).toMatch(/^linear-gradient\(/);
  });

  it("one seed gives a flat button, two seeds give the duo", () => {
    const one = createBrand({ id: "x", primary: "#0f766e" });
    expect(one.roles.light["--au-primary-partner"]).toBe(
      one.roles.light["--au-primary-fill"],
    );
    expect(
      deltaE(
        parseColor(brand.roles.light["--au-primary-partner"]!),
        parseColor(brand.roles.light["--au-primary-fill"]!),
      ),
    ).toBeGreaterThan(0.05);
  });
});

describe("delivering a brand", () => {
  const brand = createBrand({ id: "kranich", primary: "#0f766e" });

  it("a style tag carries the nonce and cannot close itself", () => {
    const tag = brandStyleTag(
      { ...brand, css: "a{}</style><script>x</script>", hash: 'h"><x' },
      { nonce: 'n"once' },
    );
    expect(tag).toContain('nonce="n&quot;once"');
    expect(tag).toContain('data-hash="h&quot;&gt;&lt;x"');
    expect(tag.match(/<\/style>/g)).toHaveLength(1);
    expect(brandStyleTag(brand)).toContain(`data-hash="${brand.hash}"`);
    expect(brandStyleTag(brand)).not.toContain("nonce");
  });

  it("the stylesheet path carries the hash", () => {
    expect(brandStylesheetPath(brand)).toBe(
      `/_aurora/brand/kranich.${brand.hash}.css`,
    );
  });

  it("the root attributes name the brand and its mode", () => {
    expect(brandAttributes(brand)).toEqual({
      "data-aurora-brand": "kranich",
      "data-aurora-mode": "system",
    });
    expect(brandAttributes(brand, "dark")["data-aurora-mode"]).toBe("dark");
  });

  it("applyBrand sets the slots on one element and puts it back", () => {
    const props = new Map<string, string>([["--au-identity", "#123456"]]);
    const attrs = new Map<string, string>([["data-aurora-brand", "default"]]);
    const el = {
      style: {
        getPropertyValue: (n: string) => props.get(n) ?? "",
        setProperty: (n: string, v: string) => void props.set(n, v),
        removeProperty: (n: string) => props.delete(n),
      },
      setAttribute: (n: string, v: string) => void attrs.set(n, v),
      removeAttribute: (n: string) => void attrs.delete(n),
      getAttribute: (n: string) => attrs.get(n) ?? null,
    };
    const undo = applyBrand(el, brand, "dark");
    expect(attrs.get("data-aurora-brand")).toBe("kranich");
    expect(attrs.get("data-aurora-mode")).toBe("dark");
    expect(props.get("--au-surface")).toBe(brand.roles.dark["--au-surface"]);
    expect(props.get("--au-identity")).toBe("#0f766e");
    expect([...props.values()].some((v) => v.includes("light-dark("))).toBe(
      false,
    );
    undo();
    // An inline value that was there before comes back; the rest goes.
    expect([...props]).toEqual([["--au-identity", "#123456"]]);
    expect(attrs.get("data-aurora-brand")).toBe("default");
    expect(attrs.has("data-aurora-mode")).toBe(false);
  });
});
