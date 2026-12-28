// @vitest-environment node
/**
 * The quiet actions in a Callout and in a tinted toast lay a wash of their own
 * ink under a pointer and while they are pressed. The label holds 4.5:1 on it
 * in both modes and every set of status tones. The shares are read from the
 * components.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contrast } from "../../packages/tokens/src/lib/brand/color";
import { brandTokenMaps } from "../../packages/tokens/src/lib/brand/contract";
import { resolveColor } from "../../packages/tokens/src/lib/brand/resolve";
import { TOKENS } from "../../packages/tokens/src/lib/tokens/index";

const CSS = readFileSync(
  join(
    resolve(__dirname, "..", ".."),
    "packages/svelte/src/lib/components/ui/callout/Callout.svelte",
  ),
  "utf8",
);

/** The declarations of the one rule whose selector ends in `state`. */
function rule(style: string, state: string): string {
  const found = CSS.split(":global(").filter((part) => {
    const [selector = "", body = ""] = part.split("{");
    return (
      selector.includes(`data-action-style='${style}'`) &&
      selector.trimEnd().replace(/\)$/, "").trimEnd().endsWith(state) &&
      body !== ""
    );
  });
  expect(found, `${style} ${state}`).toHaveLength(1);
  return found[0]!.split("{")[1]!.split("}")[0]!;
}
const share = (declarations: string, of: RegExp) =>
  Number(of.exec(declarations)![1]);

const INK = share(
  rule("ghost", ":is(:hover, :active)"),
  /var\(--tone-on-tint\) (\d+)%, var\(--ink-900\)/,
);
const WASHES = {
  hover: share(rule("ghost", "):hover"), /currentColor (\d+)%/),
  press: share(rule("ghost", "):active"), /currentColor (\d+)%/),
};

const CASES = (["classic", "pop"] as const).flatMap((tones) =>
  (["light", "dark"] as const).flatMap((mode) =>
    (["critical", "warn", "success", "info"] as const).map((tone) => ({
      tones,
      mode,
      tone,
    })),
  ),
);

/** The label's ink and a wash of it: the label holds 4.5:1 on the wash. */
function holds(
  { tones, mode, tone }: (typeof CASES)[number],
  share: number,
  washes: Record<string, number>,
) {
  const maps = brandTokenMaps({}, TOKENS, { tones });
  const hex = (value: string) => {
    const { r, g, b } = resolveColor(value, maps[mode], mode);
    const two = (v: number) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, "0");
    return `#${two(r)}${two(g)}${two(b)}`;
  };
  const ink = `color-mix(in oklab, var(--au-${tone}-on-tint) ${share}%, var(--au-ink-1))`;
  for (const [state, wash] of Object.entries(washes))
    expect(
      contrast(
        hex(ink),
        hex(`color-mix(in oklab, ${ink} ${wash}%, var(--au-${tone}-tint))`),
      ),
      state,
    ).toBeGreaterThanOrEqual(4.5);
}

describe("the label of a ghost action in a Callout", () => {
  it.each(CASES)("$tone, $mode, $tones", (at) => holds(at, INK, WASHES));
});

const TOAST = readFileSync(
  join(
    resolve(__dirname, "..", ".."),
    "packages/svelte/src/lib/components/ui/toast/Toaster.svelte",
  ),
  "utf8",
);
/** The declarations of the toast action's rule: every face's, or one's own. */
function toastRule(face: string, state: string): string {
  const selector = `:global([data-sonner-toaster]${face} [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]${state}) {`;
  expect(TOAST.split(selector), selector).toHaveLength(2);
  return TOAST.split(selector)[1]!.split("}")[0]!;
}

describe("the label of the action in a tinted toast", () => {
  const ink = share(
    toastRule('[data-face="tint"]', ":is(:hover, :active)"),
    /currentColor (\d+)%, var\(--ink-900\)/,
  );
  const washes = {
    hover: share(toastRule("", ":hover"), /currentColor (\d+)%/),
    press: share(toastRule("", ":active"), /currentColor (\d+)%/),
  };
  it.each(CASES)("$tone, $mode, $tones", (at) => holds(at, ink, washes));
});
