// @vitest-environment node
/**
 * The generic rules of `apps/docs/scripts/check-atlas-public.mjs` (a process
 * label, an internal tool's name, a bare issue number) live in a
 * configuration file, `apps/docs/scripts/atlas-public-rules.json`. The
 * script reads that file, or the file `ATLAS_PUBLIC_RULES` names. This file
 * proves each default rule on a fixture it must catch and a near-miss it must
 * not, that the default file is what the script loads, and that an override
 * replaces or extends the rules as documented.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_RULES_FILE,
  loadRules,
} from "../../apps/docs/scripts/atlas-public-rules.mjs";
import { fileTempRoot } from "../_helpers/temp-root.js";

const REPO = resolve(__dirname, "..", "..");
const CHECK = join(REPO, "apps/docs/scripts/check-atlas-public.mjs");
const TMP = fileTempRoot("atlas-public-rules");

/** A planted public build with `planted` in a meta chunk. */
function build(planted: string): string {
  const dir = mkdtempSync(join(TMP, "build-"));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "index.html"), "<!doctype html><title>Atlas</title>");
  writeFileSync(
    join(dir, "assets/facts-abc123.js"),
    'export default {"packages/svelte/src/lib/components/ui/badge/badge.svelte":{slug:"badge"}};',
  );
  writeFileSync(join(dir, "assets/meta-def456.js"), planted);
  return dir;
}

function rulesFile(content: unknown): string {
  const dir = mkdtempSync(join(TMP, "rules-"));
  const file = join(dir, "rules.json");
  writeFileSync(
    file,
    typeof content === "string" ? content : JSON.stringify(content),
  );
  return file;
}

const run = (dir: string, rules?: string) =>
  spawnSync(process.execPath, [CHECK, dir], {
    encoding: "utf8",
    env: {
      ...process.env,
      ATLAS_PUBLIC_RULES: rules ?? "",
    },
  });

const HOUSE = {
  id: "house-word",
  kind: "a house word",
  pattern: String.raw`\bfrobnicate\b`,
};

describe("an override of the rules", () => {
  it("replaces the default rules", () => {
    const rules = rulesFile({ markers: [], prose: [HOUSE] });
    const own = run(build("/* we frobnicate the row */"), rules);
    expect(own.status).toBe(1);
    expect(own.stderr).toContain("carries a house word");
    // a default rule no longer applies
    const dropped = run(build("/* Fixed in #331 for the row */"), rules);
    expect(dropped.stderr).toBe("");
    expect(dropped.status).toBe(0);
  });

  it("extends the default rules when it says so", () => {
    const rules = rulesFile({ extends: "default", prose: [HOUSE] });
    const own = run(build("/* we frobnicate the row */"), rules);
    expect(own.status).toBe(1);
    expect(own.stderr).toContain("carries a house word");
    const kept = run(build("/* Fixed in #331 for the row */"), rules);
    expect(kept.status).toBe(1);
    expect(kept.stderr).toContain("carries a bare issue number");
  });

  it("takes its own markers", () => {
    const rules = rulesFile({ markers: ["Lorem marker"], prose: [] });
    const own = run(build("const a = 1; // Lorem marker"), rules);
    expect(own.status).toBe(1);
    expect(own.stderr).toContain('contains "Lorem marker"');
    const dropped = run(build("const a = 'Studio decision';"), rules);
    expect(dropped.status).toBe(0);
  });

  it("names the rules file on success, and allows a note", () => {
    const rules = rulesFile({
      note: "n",
      markers: ["Lorem marker"],
      prose: [],
    });
    const r = run(build("/* clean */"), rules);
    expect(r.status).toBe(0);
    expect(r.stdout + r.stderr).toContain(rules);
  });

  it.each([
    ["a missing file", "/nonexistent/atlas-public-rules.json"],
    ["malformed JSON", "{ not json"],
    [
      "a rule with no pattern",
      { markers: [], prose: [{ id: "x", kind: "y" }] },
    ],
    [
      "a pattern that is no regular expression",
      { markers: [], prose: [{ id: "x", kind: "y", pattern: "(" }] },
    ],
    ["prose that is no list", { markers: [], prose: "no" }],
    ["a file that lists no rules", {}],
    ["no markers and no prose at all", { markers: [], prose: [] }],
    ["a misspelled key", { markers: ["x"], Prose: [HOUSE] }],
    ["a prose entry that is no object", { prose: [null] }],
  ])("fails loudly on %s", (_name, content) => {
    const rules =
      typeof content === "string" && content.startsWith("/")
        ? content
        : rulesFile(content);
    const r = run(build("/* clean */"), rules);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("check-atlas-public:");
    expect(r.stderr).toContain("rules");
  });
});

/** Per default rule: text it must catch, and a near-miss it must not. */
const FIXTURES: Record<string, [hit: string, miss: string]> = {
  "bare-issue-number": [
    "Fixed in #331 for the row",
    "Since app#331 and aurora#12 the row wraps",
  ],
  "spelled-out-issue-number": [
    "See issue 412 and PR 845 of the app.",
    "tracked in Aurora issue 103 for the locale",
  ],
  "decision-code": ["The ring is decision D2 A for now", "D12 is a column"],
  "finding-code": [
    "finished, never the result itself (S28)",
    "then call Io(t,A0) and F(R2) or g(S12) in the runtime",
  ],
  "decision-board-id": [
    "As it was decided (WS-13 B).",
    "const v=ws(`WS-13`)===`B`",
  ],
  "private-tool-name": [
    "the Design Studio imports it",
    "a Studio knob, the Studio exploration knobs",
  ],
  "section-pointer": [
    "This is the spec's airbag (§3.4) for lg",
    "a Spende under § 4 AO and § 10b EStG, cited in full",
  ],
  "ticket-code": [
    "later (issue draft AUR-sample-slug)",
    "the AURORA-1 build of Aurora",
  ],
  "lane-label": [
    "are the theme lane's work in progress",
    "the fast lane and the DB lane",
  ],
  "process-label": [
    "`size=hero`, removed in B5 for good",
    "the review of the form, a round of applause, the r2 radius",
  ],
  "process-label-slug": [
    "after an edit (sample-branch r1).",
    "a call (ab r1) and a key like F1",
  ],
};

describe("the default rules", () => {
  const defaults = loadRules({});

  it("are the file the script loads, with a fixture per rule", () => {
    const file = JSON.parse(readFileSync(DEFAULT_RULES_FILE, "utf8"));
    expect(DEFAULT_RULES_FILE).toBe(
      join(REPO, "apps/docs/scripts/atlas-public-rules.json"),
    );
    expect(defaults.markers).toEqual(file.markers);
    expect(defaults.prose.map((r) => r.id)).toEqual(
      file.prose.map((r: { id: string }) => r.id),
    );
    expect(defaults.prose.map((r) => r.id).sort()).toEqual(
      Object.keys(FIXTURES).sort(),
    );
    // the script, with no override, applies them
    const r = run(build("/* Fixed in #331 for the row */"));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("carries a bare issue number");
  });

  it.each(Object.entries(FIXTURES))("%s", (id, [hit, miss]) => {
    const rule = defaults.prose.find((r) => r.id === id)!;
    expect(rule.re.test(hit), "catches").toBe(true);
    expect(rule.re.test(miss), "lets the near-miss pass").toBe(false);
  });

  it("the marker is caught and its near-miss is not", () => {
    const [marker] = defaults.markers;
    expect(marker).toBe("Studio decision");
    const caught = run(build(`const a="${marker}";`));
    expect(caught.status).toBe(1);
    expect(caught.stderr).toContain(`contains "${marker}"`);
    const miss = run(build('const a="studio decisions";'));
    expect(miss.status).toBe(0);
  });
});
