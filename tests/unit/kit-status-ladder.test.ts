// @vitest-environment node
/**
 * kit:gen and Atlas grade a component on one ladder
 * (apps/docs/src/lib/kit/status-ladder.ts). The ladder reproduces every status
 * kit:gen wrote, so a folder of several components, graded per component in
 * Atlas, is graded by the same rule.
 */
import { readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { canonicalProps, storyFacts } from "../../apps/docs/scripts/kit-index";
import { describe, expect, it, vi } from "vitest";

// ensureKitGen runs the monorepo's kit:gen, which reads the reference app
// (KIT_APP_ROOT): the story facts below read the same trees.
vi.hoisted(() => {
  process.env["KIT_APP_ROOT"] ??= new URL("../..", import.meta.url).pathname;
});
import {
  countsAsGap,
  ladderRung,
  ladderStatus,
  publicStatus,
} from "../../apps/docs/src/lib/kit/status-ladder";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const rows = JSON.parse(
  readFileSync(
    resolve(REPO, "apps/docs/src/lib/kit/generated/kit-status.json"),
    "utf8",
  ),
) as {
  folder: string;
  status: string;
  hasStory: boolean;
  hasLocalTest: boolean;
  guards: string[];
  callers: number;
  gaps: number;
}[];

describe("the two gap counters", () => {
  it("kit:gen's dated gaps equal the story facts' gaps for every row", () => {
    // kit:gen counts dated gaps from the stories' raw text; Atlas
    // reads them through storyFacts and countsAsGap. Two implementations
    // of one number: pinned together here.
    const facts = storyFacts();
    const off = rows
      .map((r) => {
        const abs = resolve(REPO, r.folder);
        const isFile = r.folder.endsWith(".svelte");
        const dir = isFile ? dirname(abs) : abs;
        const stem = isFile ? basename(r.folder, ".svelte") : null;
        const mine = facts.filter(
          (f) =>
            dirname(resolve(REPO, f.file)) === dir &&
            (!stem || basename(f.file).startsWith(`${stem}.`)),
        );
        const n = mine.reduce(
          (sum, f) => sum + f.knownIssues.filter(countsAsGap).length,
          0,
        );
        return n === r.gaps
          ? null
          : `${r.folder}: kit:gen ${r.gaps}, facts ${n}`;
      })
      .filter(Boolean);
    expect(off).toEqual([]);
  });
});

describe("the status ladder", () => {
  it("reproduces every status kit:gen wrote", () => {
    expect(rows.length).toBeGreaterThan(40);
    const off = rows
      .filter((r) => ladderStatus(ladderRung(r)) !== r.status)
      .map((r) => `${r.folder}: ${r.status}`);
    expect(off).toEqual([]);
  });

  it("climbs story, test, callers, gaps in that order", () => {
    const base = {
      hasStory: true,
      hasLocalTest: true,
      guards: [],
      callers: 3,
      gaps: 0,
    };
    expect(ladderRung({ ...base, hasStory: false, callers: 0 })).toBe(
      "noStory",
    );
    expect(ladderRung({ ...base, hasLocalTest: false })).toBe("noTest");
    expect(
      ladderRung({ ...base, hasLocalTest: false, guards: ["g.test.ts"] }),
    ).toBe("full");
    expect(ladderRung({ ...base, callers: 2, gaps: 1 })).toBe("fewCallers");
    expect(ladderRung({ ...base, gaps: 1 })).toBe("gaps");
    expect(ladderStatus("gaps")).toBe("gap");
    expect(ladderStatus("local")).toBe("stable");
    expect(ladderStatus("fewCallers")).toBe("unverified");
  });

  it("counts dated gaps, never notes", () => {
    expect(countsAsGap({ date: "2026-10-01", kind: "gap" })).toBe(true);
    expect(countsAsGap({ date: "2026-10-01", kind: "note" })).toBe(false);
    expect(countsAsGap({ date: "soon", kind: "gap" })).toBe(false);
  });
});

describe("the public status words (the contract both sites call)", () => {
  it("say Stable, Beta or Deprecated and nothing else", () => {
    expect(publicStatus("stable")).toBe("Stable");
    expect(publicStatus("gap")).toBe("Beta");
    expect(publicStatus("unverified")).toBe("Beta");
    // Deprecated wins over every rung.
    expect(publicStatus("stable", true)).toBe("Deprecated");
    expect(publicStatus("gap", true)).toBe("Deprecated");
    expect(publicStatus("unverified", true)).toBe("Deprecated");
  });
});

describe("the chooser's canonical props", () => {
  const target = {
    deprecatedVariants: { safe: "success", danger: "critical" },
    deprecatedSizes: { cta: "lg" },
  };
  it("rewrites a retired alias to its canonical value", () => {
    expect(canonicalProps(['variant="safe"'], target)).toEqual([
      'variant="success"',
    ]);
    expect(canonicalProps(['size="cta"', 'variant="danger"'], target)).toEqual([
      'size="lg"',
      'variant="critical"',
    ]);
  });
  it("passes everything else through", () => {
    expect(
      canonicalProps(
        ['variant="success"', "disabled", 'tone="safe"', 'size="md"'],
        target,
      ),
    ).toEqual(['variant="success"', "disabled", 'tone="safe"', 'size="md"']);
    expect(canonicalProps(['variant="safe"'], {})).toEqual(['variant="safe"']);
  });
});
