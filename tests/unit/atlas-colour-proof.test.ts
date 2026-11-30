// @vitest-environment node
/**
 * The Colour chapter's "tested · floor" line is a claim about the guards: the
 * contrast table (tests/unit/helpers/aurora-contrast-pairs.ts, measured into
 * kit-contrast.json by kit:gen) pins the chip's pair in that theme. The proof
 * matched on mode names once ("hell"/"Nacht"); the table was renamed to
 * Light/Dark and every chip silently lost its proof. This test runs the
 * page's own matcher (colour-proof.ts) on the chips' tokens, resolved the way
 * the guard resolves them, so a rename on either side turns it red.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MODES, px } from "./helpers/aurora-tokens";
import {
  findProof,
  hexRgb,
  type ContrastRow,
} from "../../apps/docs/src/lib/kit/showcase/instruments/colour-proof";
import {
  TRACKS,
  UNPINNED,
  chipKey,
} from "../../apps/docs/src/lib/kit/showcase/instruments/colour-chips";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const ROWS = JSON.parse(
  readFileSync(
    resolve(REPO, "apps/docs/src/lib/kit/generated/kit-contrast.json"),
    "utf8",
  ),
) as ContrastRow[];

/** A token resolved to its composited pixel, as the guard measures it. */
function rgb(token: string, mode: (typeof MODES)[number][1]) {
  const hex = px(token, mode);
  const c = hexRgb(hex);
  if (!c) throw new Error(`${token} resolves to ${hex}, not a colour`);
  return c;
}

const chips = TRACKS.flatMap((t) => t.chips).filter(
  (c) => c.kind !== "surface",
);

describe("Colour chips and the contrast guard", () => {
  it("the table names its themes the way the page asks for them", () => {
    expect([...new Set(ROWS.map((r) => r.mode))].sort()).toEqual([
      "Dark",
      "Light",
    ]);
  });

  it("the ink and Sphären text chips are proven in both themes", () => {
    const must = chips.filter(
      (c) =>
        (/^--ink-(900|700|500)$/.test(c.fg) && c.bg === "--card") ||
        /^--sphere-.*-ink$/.test(c.fg),
    );
    expect(must.length).toBeGreaterThanOrEqual(7);
    for (const c of must)
      for (const [mode, tokens] of MODES)
        expect(
          findProof(
            ROWS,
            mode as "Light" | "Dark",
            rgb(c.fg, tokens),
            rgb(c.bg, tokens),
          ),
          `${chipKey(c)} in ${mode}`,
        ).toBeDefined();
  });

  it("every chip is proven, or listed in UNPINNED with its reason", () => {
    const unproven = chips
      .filter((c) =>
        MODES.some(
          ([mode, tokens]) =>
            !findProof(
              ROWS,
              mode as "Light" | "Dark",
              rgb(c.fg, tokens),
              rgb(c.bg, tokens),
            ),
        ),
      )
      .map(chipKey);
    const unlisted = unproven.filter((k) => !(k in UNPINNED));
    expect(
      unlisted,
      "add a pair to the contrast table, or list it in UNPINNED",
    ).toEqual([]);
    const stale = Object.keys(UNPINNED).filter((k) => !unproven.includes(k));
    expect(stale, "proven now: delete from UNPINNED").toEqual([]);
  });
});
