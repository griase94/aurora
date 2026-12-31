// @vitest-environment node
/**
 * `bg-muted` and `bg-secondary` are a quiet surface on an element at rest and a
 * bare fill behind a variant. Compiled the way an app compiles the kit, so what
 * is held here is the CSS a browser gets.
 */
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const REPO = resolve(import.meta.dirname, "../../../../..");
const { compile } = createRequire(
  createRequire(join(REPO, "apps/docs/package.json")).resolve(
    "@tailwindcss/vite",
  ),
)("@tailwindcss/node") as {
  compile: (
    css: string,
    opts: { base: string; onDependency: (path: string) => void },
  ) => Promise<{ build: (candidates: string[]) => string }>;
};

let css = "";
beforeAll(async () => {
  const kit = await compile('@import "./index.css";\n@import "tailwindcss";', {
    base: import.meta.dirname,
    onDependency: () => {},
  });
  css = kit
    .build([
      "bg-muted",
      "bg-secondary",
      "hover:bg-muted",
      "hover:bg-secondary",
      "shadow-none",
      "text-ink-500",
      "text-muted-foreground",
      "quiet-surface",
      "quiet-icon",
      "quiet-pressable",
    ])
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ");
});

/** The block that opens after `head`, its brackets counted. */
function block(head: string, from = 0): string {
  const start = css.indexOf(`${head} {`, from);
  expect(start, head).toBeGreaterThan(-1);
  let depth = 0;
  let i = css.indexOf("{", start);
  const open = i;
  for (; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) break;
  }
  return css.slice(open + 1, i);
}

const AT_REST = ":where(.bg-muted, .bg-secondary)";
const INKED = ":where(.bg-muted, .bg-secondary, .bg-neutral-tint)";
const PRESSED = ":where(a, button):where(.bg-muted, .bg-secondary)";
const ROUND =
  ":where(.bg-muted, .bg-secondary, .bg-neutral-tint):where(.rounded-full)";
const FRAMED =
  ":where(.bg-muted, .bg-secondary, .bg-neutral-tint):where( :not(table, thead, tbody, tfoot, tr, th, td) )";
/** What a utility paints: the surface where the element is one, else the fill of its own. */
const FILLS = [
  ["muted", "var(--au-quiet-here, var(--au-quiet-hover))"],
  ["secondary", "var(--au-quiet-here, var(--au-quiet-track))"],
] as const;

describe("a fill that is a surface at rest", () => {
  it("the bare class takes the quiet ground and its frame", () => {
    expect(block(AT_REST)).toContain("--au-quiet-here: var(--au-quiet-ground)");
    expect(block(FRAMED)).toContain("box-shadow: var(--au-quiet-frame)");
    // The text of a table's part too, which has no frame.
    expect(block(INKED)).toContain("--au-quiet-ink-here: var(--au-quiet-ink)");
    for (const [utility, fill] of FILLS)
      expect(block(`.bg-${utility}`)).toContain(`background-color: ${fill}`);
  });

  it.each(FILLS)(
    "hover:bg-%s is a fill alone: no rule hands it the surface",
    (utility, fill) => {
      const state = block(`.hover\\:bg-${utility}`);
      expect(state).toContain(`background-color: ${fill}`);
      expect(state).not.toMatch(/--au-quiet-here:|box-shadow/);
      // Every place that sets the property or the frame names bare classes only.
      const setters = [
        ...css.matchAll(/([^{};]+)\{[^{}]*--au-quiet-here: var/g),
      ].map((m) => m[1]!.trim());
      expect(setters).toEqual([AT_REST, PRESSED]);
      expect(css).not.toMatch(/hover\\:bg-\w+[^{}]*\{[^{}]*--au-quiet-frame/);
    },
  );

  it("on a link or a button it is a tile, with a tile's ground, icon box and depth", () => {
    const tile = block(PRESSED);
    expect(tile).toContain("--au-quiet-here: var(--au-quiet-tile)");
    expect(tile).toContain("--_quiet-icon: var(--au-quiet-tile-icon)");
    expect(tile).toContain("var(--au-quiet-tile-elev)");
  });

  it("a round one keeps the edge without the depth", () => {
    const shadow = block(ROUND);
    expect(shadow).toContain("inset 0 0 0 1px var(--au-quiet-edge)");
    expect(shadow).not.toMatch(/-frame|-elev/);
    expect(css.indexOf(ROUND)).toBeGreaterThan(css.indexOf(FRAMED));
  });

  it("the quiet ink reaches the text in it, so that name inherits", () => {
    expect(css).not.toContain("@property --au-quiet-ink-here");
    for (const utility of ["text-ink-500", "text-muted-foreground"])
      expect(block(`.${utility}`)).toContain(
        "color: var(--au-quiet-ink-here, var(--au-ink-3))",
      );
  });

  it("a scope with a brand or a look of its own starts from its own ink", () => {
    const scope =
      ":where([data-aurora-brand], [data-theme], [data-aurora-quiet])";
    expect(block(scope)).toContain("--au-quiet-ink-here: initial");
    // First, so an element that is a scope and a surface is a surface.
    expect(css.indexOf(scope)).toBeLessThan(css.indexOf(FRAMED));
  });

  it("a surface with a border of its own gets no second edge", () => {
    for (const bordered of [
      `${INKED}:where(.border)`,
      `${PRESSED}:where(.border)`,
    ])
      expect(block(bordered)).not.toContain("--au-quiet-edge");
  });

  it.each(["--au-quiet-here", "--_quiet-edge"])(
    "%s does not inherit: what lies in a quiet surface is none by itself",
    (name) => {
      expect(block(`@property ${name}`)).toContain("inherits: false");
    },
  );

  it("a shadow utility on the element wins", () => {
    const layers = css.match(/@layer [^;{]*aurora\.components[^;{]*;/)![0];
    expect(layers.indexOf("aurora.components")).toBeLessThan(
      layers.indexOf("utilities"),
    );
    // No specificity either, so any rule in the kit's own layer wins too.
    expect(FRAMED.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "")).toBe("");
  });
});

describe("the utilities by name", () => {
  it("quiet-surface and quiet-icon read the roles", () => {
    const surface = block(".quiet-surface");
    expect(surface).toContain("background-color: var(--au-quiet-ground)");
    expect(surface).toContain("box-shadow: var(--au-quiet-frame)");
    expect(surface).toContain("--au-quiet-ink-here: var(--au-quiet-ink)");
    expect(block(".quiet-icon")).toContain(
      "background-color: var(--_quiet-icon, var(--au-quiet-icon))",
    );
  });

  it("quiet-pressable is that surface, and each state reads its role", () => {
    const tile = block(".quiet-pressable");
    const rest = tile.slice(0, tile.indexOf("&"));
    expect(rest).toContain("background-color: var(--au-quiet-tile)");
    expect(rest).toContain("var(--au-quiet-tile-elev)");
    expect(rest).toContain("--_quiet-icon: var(--au-quiet-tile-icon)");
    expect(rest).toContain("--au-quiet-ink-here: var(--au-quiet-ink)");
    for (const [state, reads] of [
      ["&:hover", ["--_film: var(--au-quiet-film)"]],
      [
        "&:active",
        ["--_film: var(--au-quiet-film-press)", "1px var(--au-quiet-edge)"],
      ],
      [
        '&[data-selected]:where(:not([data-selected="false"])), &[aria-current]:where(:not([aria-current="false"]))',
        [
          "--_film: transparent",
          "var(--au-primary-mix-source) 15%",
          "1.5px var(--au-selected-edge)",
        ],
      ],
      [
        '&:is(:disabled, [aria-disabled="true"], [data-disabled])',
        [
          "--_film: transparent",
          "color: var(--au-ink-4)",
          "1px var(--au-edge-hairline)",
        ],
      ],
    ] as const)
      for (const read of reads)
        expect(block(state, css.indexOf(".quiet-pressable")), state).toContain(
          read,
        );
  });

  it("a pointer that cannot hover leaves no film behind", () => {
    expect(block(".quiet-pressable")).toMatch(
      /@media \(hover: hover\) \{ &:hover/,
    );
  });
});

/**
 * The parts that paint a quiet ground themselves, without one of the classes: the
 * quiet text in them steps up only where they say so.
 */
describe("a component with a quiet ground of its own", () => {
  const UI = resolve(import.meta.dirname, "../components/ui");
  const GROUND =
    /--au-quiet-(?:ground|tile)\)|--(?:au-)?neutral-tint\)|tone === 'neutral'\) return '[^']*--tone-tint/;
  /** What stands on it instead of quiet text. */
  const OWN_INK: Record<string, string> = {
    "avatar/Avatar.svelte": "initials and an icon in --au-neutral-on-tint",
    "delta/Delta.svelte": "words in --au-neutral-on-tint",
    "file-field/file-field.css": "a picture or an icon",
    "kbd/Kbd.svelte": "a key in --au-ink-2",
    "status-pill/StatusPill.svelte": "words in --au-ink-2 or --tone-on-tint",
    "stepper/Stepper.svelte": "a sign in --au-ink-2",
  };
  const parts = readdirSync(UI, { recursive: true, encoding: "utf8" })
    .filter(
      (f) =>
        /\.(svelte|css)$/.test(f) &&
        !/\.(stories|showcase|test|demo)\.svelte$/.test(f),
    )
    .map((f) => ({ f, text: readFileSync(join(UI, f), "utf8") }));
  const painters = parts.filter(({ text }) => GROUND.test(text));
  /** The folder's own files, or the rule in surfaces-chrome.css that names the part. */
  const inks = (f: string) => {
    const folder = f.split("/")[0]!;
    return (
      parts.some(
        (p) =>
          p.f.startsWith(`${folder}/`) &&
          p.text.includes("--au-quiet-ink-here: var(--au-quiet-ink)"),
      ) ||
      new RegExp(
        `\\[data-slot="${folder}"\\][^{]*\\{[^}]*--au-quiet-ink-here: var\\(--au-quiet-ink\\)`,
      ).test(css)
    );
  };

  it("gives its quiet text the stronger ink, or has none", () => {
    expect(painters.length).toBeGreaterThan(5);
    const bare = painters.map(({ f }) => f).filter((f) => !inks(f));
    expect(bare.sort()).toEqual(Object.keys(OWN_INK).sort());
  });

  it("a neutral notice, a disclosure in a card and a neutral table row do", () => {
    for (const f of [
      "callout/Callout.svelte",
      "disclosure/Disclosure.svelte",
      "table/Table.svelte",
    ]) {
      expect(painters.map((p) => p.f)).toContain(f);
      expect(inks(f), f).toBe(true);
    }
  });
});
