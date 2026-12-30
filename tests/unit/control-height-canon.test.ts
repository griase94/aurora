/**
 * The control-height canon.
 *
 * ONE SIZE MAP. Every control's height is a token of one ladder:
 *
 *   --au-control-h-sm   2rem, 2.75rem under a coarse pointer (rows, toolbars,
 *                       table cells; never a form column)
 *   --au-control-h-md   2.75rem, the default: fields, form actions, standalone
 *                       buttons
 *   --au-control-h-lg   3.25rem
 *   --au-control-h-xl   4rem
 *   --au-control-h-row  2.5rem, 2.75rem under a coarse pointer: the default
 *                       size inside a row scope
 *
 * ONE ROW SCOPE. A toolbar, bulk bar, filter bar, list head, pager or
 * row-action cell stamps CONTROL_ROW_SCOPE (`data-control-scope="row"`); the
 * generated token CSS points `md` at the row height inside it. That is the
 * 44 / 40 split of the canon: fields hold 44, a single dense line beside a
 * list takes 40, and a finger keeps 44 on any width.
 *
 * Later changes move each component onto the tokens and append its row here.
 * Until a component has moved, the class-string rules further down keep its
 * hand-written heights honest; the trap they guard is still live: a
 * `min-h-11` WITHOUT an `md:min-h-10` beside it outranks `md:h-10`, because
 * min-height beats height, and renders 44 at desktop beside 40px controls.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import {
  CONTROL_ROW_SCOPE,
  CONTROL_SIZES,
  resolveControlSize,
} from "@aurora/svelte/density";
import { CORE_TOKENS } from "../../packages/tokens/src/lib/tokens/index.js";
import { TAILWIND_SPACING } from "../../packages/tokens/src/lib/tokens/tailwind.js";
import { FIELD_CLASS } from "@aurora/svelte/field-class";
import { TOOLBAR_CONTROL, TOOLBAR_BUTTON } from "@aurora/svelte/list-toolbar";
import { buttonVariants } from "@aurora/svelte/button";
import { PILL_HULL } from "../../packages/svelte/src/lib/components/ui/pill-class.js";
import { OPTION_CLASS } from "../../packages/svelte/src/lib/components/ui/option-grid/option-class.js";
import {
  SEGMENT_SIZE,
  SEGMENT_TRACK_SIZE,
} from "../../packages/svelte/src/lib/components/ui/segmented-control/segment-class.js";

const tokenOf = (name: string) => {
  const t = CORE_TOKENS.find((x) => x.name === name);
  if (!t) throw new Error(`no token ${name}`);
  return t;
};

describe("the size map", () => {
  // [fine, coarse] per size, comfortable density
  const MAP: Record<string, [string, string]> = {
    sm: ["2rem", "2.75rem"],
    md: ["2.75rem", "2.75rem"],
    lg: ["3.25rem", "3.25rem"],
    xl: ["4rem", "4rem"],
    row: ["2.5rem", "2.75rem"],
  };

  it.each(Object.entries(MAP))(
    "%s is %j (fine, coarse)",
    (size, [fine, coarse]) => {
      const t = tokenOf(`au-control-h-${size}`);
      expect(t.light).toBe(fine);
      expect(t.coarse ?? t.light).toBe(coarse);
    },
  );

  it("has a token for every control size, and a Tailwind height for each", () => {
    for (const size of CONTROL_SIZES) {
      expect(() => tokenOf(`au-control-h-${size}`)).not.toThrow();
      expect(TAILWIND_SPACING[`control-${size}`]).toBe(`au-control-h-${size}`);
    }
    expect(TAILWIND_SPACING["control-row"]).toBe("au-control-h-row");
  });

  it("a field is the default size, 44px on every pointer and in every density", () => {
    expect(tokenOf("au-field-h").light).toBe("var(--au-control-h-md)");
    const md = tokenOf("au-control-h-md");
    expect(md.coarse).toBeUndefined();
    expect(md.density).toBeUndefined();
  });

  it("the default size is md; an xl a control lacks is drawn as lg", () => {
    expect(resolveControlSize(undefined)).toBe("md");
    expect(resolveControlSize("xl", ["sm", "md", "lg"])).toBe("lg");
  });
});

describe("the row scope", () => {
  const core = readFileSync("packages/tokens/src/lib/core.css", "utf8");

  it("is one attribute and one generated rule mapping md to the row height", () => {
    expect(CONTROL_ROW_SCOPE.attrs).toEqual({ "data-control-scope": "row" });
    const rules = [
      ...core.matchAll(/\[data-control-scope="row"\][^{]*\{([^}]*)\}/g),
    ];
    expect(rules).toHaveLength(1);
    expect(rules[0]![1]!.trim()).toBe(
      "--au-control-h-md: var(--au-control-h-row);",
    );
  });

  it("the row height is 40 under a fine pointer and 44 under a coarse one", () => {
    const row = tokenOf("au-control-h-row");
    expect(row.light).toBe("2.5rem");
    expect(row.coarse).toBe("2.75rem");
  });

  it("comes after every density block, so a scope inside a density still maps md", () => {
    expect(core.indexOf('[data-control-scope="row"]')).toBeGreaterThan(
      core.lastIndexOf("data-aurora-density"),
    );
  });
});

/** Anything that sets a min-height at mobile size must release it at md. */
function assertMinHeightReleased(cls: string, name: string) {
  if (/\bmin-h-11\b/.test(cls) && /\bmd:h-10\b/.test(cls)) {
    expect(
      cls,
      `${name}: has md:h-10 but keeps min-h-11 at md — the min-height wins and it renders 44px`,
    ).toMatch(/\bmd:min-h-10\b/);
  }
}

describe("not yet on the tokens: form fields, option rows and the form CTA — flat h-11 on every viewport", () => {
  const FIELDS: Array<[string, string]> = [
    // `min-h-11` with no fixed `h-11`, on purpose: an option row grows when its
    // label wraps. `toContain("h-11")` below passes on the substring; do not
    // "fix" that by giving the row a fixed height.
    ["OptionGrid option", OPTION_CLASS],
    // A form choice is a field: a min-height, so a track whose
    // segments wrap at 200 % text can grow.
    ["SegmentedControl size=field track", SEGMENT_TRACK_SIZE.field],
  ];

  it.each(FIELDS)("%s is 44px", (name, cls) => {
    expect(cls, name).toContain("h-11");
    expect(cls, name).toContain("min-h-11");
  });

  it.each(FIELDS)("%s does NOT step down at md", (name, cls) => {
    expect(
      cls,
      `${name}: fields stay 44px — md:h-10 belongs to row controls`,
    ).not.toMatch(/\bmd:h-10\b/);
  });

  it.each(FIELDS)("%s never uses the lg breakpoint", (name, cls) => {
    // sign-in shipped `h-11 lg:h-10`, a third breakpoint the canon does not have.
    expect(cls, `${name}: the breakpoint is always md`).not.toMatch(
      /\blg:h-\d/,
    );
  });

  it.each(FIELDS)("%s has no md height or min-height at all", (name, cls) => {
    expect(cls, `${name}: a flat control carries no md height`).not.toMatch(
      /\bmd:(min-)?h-/,
    );
  });
});

describe("not yet on the tokens: row controls — h-11 md:h-10, with the min-height released", () => {
  const ROWS: Array<[string, string]> = [
    ["TOOLBAR_CONTROL", TOOLBAR_CONTROL],
    ["TOOLBAR_BUTTON", TOOLBAR_BUTTON],
  ];

  // A height or, for the Button's text sizes, a minimum height (a label
  // that wraps at 200 % text grows the button instead of being clipped).
  it.each(ROWS)("%s steps 44 → 40 at md", (name, cls) => {
    expect(cls, name).toMatch(/(^|\s)(min-)?h-11(\s|$)/);
    expect(cls, name).toMatch(/(^|\s)md:(min-)?h-10(\s|$)/);
  });

  it.each(ROWS)(
    "%s releases its min-height at md (the bug class)",
    (name, cls) => {
      assertMinHeightReleased(cls, name);
    },
  );

  it.each(ROWS)("%s never uses the lg breakpoint", (name, cls) => {
    expect(cls, `${name}: the breakpoint is always md`).not.toMatch(
      /\blg:h-\d/,
    );
  });
});

describe("on the tokens: fields and buttons read --au-control-h-*", () => {
  // A field and a standalone or form button are 44px (`md`), 40px inside a row scope
  // (CONTROL_ROW_SCOPE re-points the token); a coarse pointer lifts `sm` to 44.
  const ON_TOKENS: Array<[string, string, string]> = [
    ["FIELD_CLASS", FIELD_CLASS, "h-control-md"],
    ["Button size=sm", buttonVariants({ size: "sm" }), "h-control-sm"],
    ["Button size=md", buttonVariants({ size: "md" }), "min-h-control-md"],
    ["Button size=lg", buttonVariants({ size: "lg" }), "min-h-control-lg"],
    ["Button size=xl", buttonVariants({ size: "xl" }), "min-h-control-xl"],
    [
      "Button size=icon (deprecated)",
      buttonVariants({ size: "icon" }),
      "size-control-md",
    ],
  ];

  it.each(ON_TOKENS)("%s reads its token", (name, cls, token) => {
    expect(cls.split(/\s+/), name).toContain(token);
  });

  it.each(ON_TOKENS)(
    "%s carries no fixed pixel height and no breakpoint step",
    (name, cls) => {
      expect(cls, name).not.toMatch(/(^|\s)(min-)?h-(10|11)(\s|$)/);
      expect(cls, name).not.toMatch(/\b(md|lg):(min-)?h-/);
    },
  );

  it("the deprecated `cta` keeps its old look: 44px at every width with 20px padding", () => {
    const cta = buttonVariants({ size: "cta" }).split(" ");
    expect(cta).toEqual(expect.arrayContaining(["min-h-11", "px-5"]));
    expect(cta.some((t) => t.startsWith("md:min-h-"))).toBe(false);
  });

  it("the deprecated `row` renders exactly `md`, and a Button without a size is `md`", () => {
    expect(buttonVariants({ size: "row" })).toBe(
      buttonVariants({ size: "md" }),
    );
    expect(buttonVariants({})).toBe(buttonVariants({ size: "md" }));
  });
});

describe("the segmented control", () => {
  const SCOPED = "in-data-[control-scope=row]:";
  const words = (cls: string) => cls.split(/\s+/);
  const heights = (cls: string) =>
    words(cls).filter((c) => /(^|:)(min-)?h-/.test(c));
  const ROW_TOKEN = `${SCOPED}min-h-control-row`;

  it("md standing alone: the segment reads the row height, the track grows round it", () => {
    expect(words(SEGMENT_SIZE.md)).toContain(
      "min-h-(--segment-h,var(--au-control-h-row))",
    );
    expect(heights(SEGMENT_TRACK_SIZE.md)).toEqual([
      "min-h-(--segment-track-h,var(--au-control-h-row))",
      ROW_TOKEN,
    ]);
  });

  it("row: the track is the control, 44 and 40 from md, its segments stretch", () => {
    expect(heights(SEGMENT_TRACK_SIZE.row).slice(0, 3)).toEqual([
      "min-h-11",
      "md:min-h-10",
      "pointer-coarse:min-h-11",
    ]);
    expect(heights(SEGMENT_SIZE.row)).toEqual([]);
  });

  it("in a row scope every unscoped height of row has a scoped one that sorts after it", () => {
    expect(heights(SEGMENT_TRACK_SIZE.row).slice(3)).toEqual([
      ROW_TOKEN,
      `${SCOPED}md:min-h-control-row`,
      `${SCOPED}pointer-coarse:min-h-control-row`,
    ]);
    expect(words(SEGMENT_SIZE.md)).toContain(`${SCOPED}min-h-0`);
  });

  // An app's recipe sets the hooks in a layer below the utilities: a class
  // that declared one would beat it.
  it("its components only read the hooks, and never declare one", () => {
    const ui = "packages/svelte/src/lib/components/ui";
    for (const file of [
      `${ui}/segmented-control/segment-class.ts`,
      `${ui}/segmented-control/segmented-control.svelte`,
      `${ui}/tabs/Tabs.svelte`,
      ...readdirSync("packages/svelte/src/lib/styles")
        .filter((name) => name.endsWith(".css"))
        .map((name) => `packages/svelte/src/lib/styles/${name}`),
    ])
      expect(readFileSync(file, "utf8"), file).not.toMatch(
        // The well's colour roles (--segment-track, -track-edge) are no hooks.
        /--segment-(h|track-h|track-radius|radius|px|text|on-ink|on-weight|chip-edge)\s*:|style:--segment-/,
      );
  });

  it("row reads no hook", () => {
    expect(SEGMENT_TRACK_SIZE.row + SEGMENT_SIZE.row).not.toContain(
      "--segment-",
    );
  });
});

describe("hulls — min-h-11, 40 from md under a fine pointer, no fixed height", () => {
  /**
   * The third family, and the reason it cannot live in ROWS above: a hull is
   * the transparent 44/40 HIT AREA around a smaller visible thing. It sets a
   * MINIMUM height and no height at all, so `toContain("h-11")` — which ROWS
   * asserts — is false for it by design. Asserting the wrong family's rule
   * would either fail honestly or, worse, tempt someone to add `h-11` to a
   * hull and pin the capsule's own height to the hull's.
   *
   * What it owes instead is the pair: whatever raises the minimum at mobile
   * size must release it at md, or the hull renders 44px at desktop inside a
   * 40px row — the same shape, one component over.
   */
  const HULLS: Array<[string, string]> = [["PILL_HULL", PILL_HULL]];

  it.each(HULLS)("%s is a 44 → 40 minimum, not a height", (name, cls) => {
    expect(cls, name).toContain("min-h-11");
    // The step to 40 follows the pointer, not the window: a tablet's finger
    // keeps its 44px target. A plain `md:min-h-10` would drop a touch iPad
    // to 40.
    expect(cls, name).toMatch(/(^|\s)pointer-fine:min-h-10(\s|$)/);
    expect(
      cls,
      `${name}: a hull sets no height of its own — the capsule inside it does`,
    ).not.toMatch(/(?<!min-)\bh-\d/);
  });

  it.each(HULLS)("%s never uses the lg breakpoint", (name, cls) => {
    expect(cls, `${name}: the breakpoint is always md`).not.toMatch(
      /\blg:(min-)?h-\d/,
    );
  });
});

describe("the guard itself", () => {
  it("catches a min-h-11 that forgot its md release", () => {
    expect(() =>
      assertMinHeightReleased("h-11 min-h-11 md:h-10", "synthetic"),
    ).toThrow();
    expect(() =>
      assertMinHeightReleased("h-11 min-h-11 md:h-10 md:min-h-10", "synthetic"),
    ).not.toThrow();
  });
});

describe("ProblemFlag — a chip at StatusPill md; only the link's target grows", () => {
  const source = readFileSync(
    "packages/svelte/src/lib/components/ui/ProblemFlag.svelte",
    "utf8",
  );
  const pills = source.match(/<StatusPill\b[^>]*>/g) ?? [];

  it("draws a StatusPill md (28 tall, text-body) like the chips beside it, with no min-height", () => {
    // Min-h-11 md:min-h-10 drew a third chip height (40-44)
    // next to the 22/28 StatusPills, and later a hand-rolled 12px chip. The
    // drawing IS the chip; the target is the hit-area's job.
    expect(pills.length).toBe(2);
    for (const pill of pills) expect(pill).toContain('size="md"');
    expect(source).not.toMatch(/\bmin-h-(?:9|10|11)\b/);
  });

  it("the link grows its target to 44 on a coarse pointer (hit-area), the static pill does not", () => {
    expect(source).toMatch(/<a[\s\S]*?hit-area[\s\S]*?<\/a>/);
    const statics = pills.filter((p) => p.includes("data-testid={testId}"));
    expect(statics.length).toBe(1);
    expect(statics[0]).not.toContain("hit-area");
  });

  it("keeps a focus indicator in forced-colors (the focus-ring outline, never outline-none)", () => {
    // The outline is the indicator, and forced colours keep it.
    expect(source).toContain("focus-visible:focus-ring");
    expect(source).not.toContain("outline-none");
    expect(source).not.toMatch(/focus-visible:ring-2/);
  });
});

describe("on the tokens: Input, Select, Combobox and Textarea", () => {
  // Their size tables are not exported: read them from the source, one line
  // per size (`sm: "…",`).
  const sizeTable = (file: string) => {
    const src = readFileSync(file, "utf8");
    const block =
      /const SIZE: Record<ControlSize, string> = \{([\s\S]*?)\};/.exec(
        src,
      )?.[1] ?? "";
    return Object.fromEntries(
      [...block.matchAll(/^\s*(sm|md|lg|xl): "([^"]*)"/gm)].map((m) => [
        m[1]!,
        m[2]!,
      ]),
    ) as Record<string, string>;
  };
  const INPUT = sizeTable(
    "packages/svelte/src/lib/components/ui/input/input.svelte",
  );
  const TEXTAREA = sizeTable(
    "packages/svelte/src/lib/components/ui/textarea/textarea.svelte",
  );
  const SELECT = sizeTable(
    "packages/svelte/src/lib/components/ui/select/select.svelte",
  );
  const COMBOBOX = sizeTable(
    "packages/svelte/src/lib/components/ui/combobox/combobox.svelte",
  );
  const SIZES = ["sm", "md", "lg", "xl"] as const;

  it.each(SIZES)(
    "Input size=%s reads --au-control-h-%s as a minimum, with no pixel height or breakpoint step",
    (size) => {
      const cls = INPUT[size]!;
      expect(cls.split(/\s+/)).toContain(
        `min-h-[calc(var(--au-control-h-${size})*var(--field-box,1))]`,
      );
      expect(cls).not.toMatch(/(^|\s)(min-)?h-(10|11)(\s|$)/);
      expect(cls).not.toMatch(/\b(md|lg):(min-)?h-/);
    },
  );

  it.each(SIZES)(
    "Select and Combobox size=%s stand at Input's height, inset and corner",
    (size) => {
      const box = (c: string) =>
        c.split(/\s+/).filter((t) => /^(min-h-|px-|rounded-)/.test(t));
      // `md` is FIELD_CLASS's own: only its height is named again. Input names its default
      // corner at `sm` too.
      const input = box(INPUT[size]!).filter((t) =>
        size === "md" ? t.startsWith("min-h-") : t !== "rounded-control",
      );
      expect(box(SELECT[size]!)).toEqual(input);
      expect(box(COMBOBOX[size]!)).toEqual(input);
    },
  );

  it.each(SIZES)(
    "Textarea size=%s sets the same type as Input size=%s, and no control height",
    (size) => {
      const cls = TEXTAREA[size]!;
      const type = (c: string) =>
        c.split(/\s+/).filter((t) => /^(pointer-(fine|coarse):)?text-/.test(t));
      expect(type(cls)).toEqual(type(INPUT[size]!));
      expect(cls).not.toMatch(/(^|\s)(min-)?h-control-/);
    },
  );
});
