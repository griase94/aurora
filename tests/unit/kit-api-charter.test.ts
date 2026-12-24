// @vitest-environment node
/**
 * The API charter's ratchet (packages/svelte/CHARTER.md).
 *
 * apps/docs/kit-api.exceptions.json records, per public component and rule,
 * how many violations it had when the charter was written. The counts only
 * go down. This file fails when
 *  (a) a component has more violations of a rule than its baseline count
 *      (a second undocumented prop fails as surely as the first);
 *  (b) a baseline count is above today's: lower it (the ratchet);
 *  (c) a component outside the recorded population has any exception: a new
 *      public component meets the charter from its first commit;
 *  (d) the baseline holds more than the base it replaces (the growth guard):
 *      a count raised, a rule added to an entry, a component added to the
 *      population. The base is the pull request's base in CI (HEAD^1 of the
 *      merge checkout), else KIT_API_BASE, else the merge base with
 *      origin/main. In a pull request a base that does not resolve fails the
 *      test: the guard never skips in silence where it matters.
 * It also keeps the checker's rule table and CHARTER.md in step, and proves
 * the ratchet by inversion on scratch copies of real components.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseSvelte } from "svelte/compiler";
import { beforeAll, describe, expect, it } from "vitest";
import {
  analyzeComponent,
  BASELINE_PATH,
  baselineAt,
  baselineGrowth,
  baselineOf,
  buildReport,
  charterReference,
  charterSections,
  CHARTER_PATH,
  checkKit,
  compareBaseline,
  DENSITY_PENDING,
  diffProblems,
  publicComponents,
  readBaseline,
  REPO,
  RULES,
  type Baseline,
  type KitApiReport,
} from "../../apps/docs/scripts/kit-api";
import { charterBlocks } from "../../apps/docs/src/lib/kit/start/charter-blocks";

let report: KitApiReport;
let baseline: Baseline;

/** The ref the growth guard compares with, or null when none is reachable. */
function baseRef(): string | null {
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: REPO,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  const candidates = [
    process.env["KIT_API_BASE"],
    process.env["GITHUB_EVENT_NAME"] === "pull_request" ? "HEAD^1" : undefined,
  ];
  for (const ref of candidates)
    if (ref)
      try {
        return git("rev-parse", "--verify", `${ref}^{commit}`);
      } catch {
        /* not in this checkout */
      }
  try {
    return git("merge-base", "HEAD", "origin/main");
  } catch {
    return null;
  }
}

beforeAll(() => {
  report = checkKit();
  baseline = readBaseline();
}, 60_000);

describe("kit-api charter baseline", () => {
  it("finds the kit's public components", () => {
    // A broken entry walk would pass every check below on an empty kit.
    expect(report.components.length).toBeGreaterThan(50);
    expect(report.components.map((c) => c.key)).toContain(
      "button/button.svelte",
    );
  });

  it("(a) no component breaks a rule its baseline entry does not hold", () => {
    const { added } = compareBaseline(report, baseline);
    expect(
      added.map((a) => `${a.key} ${a.rule}: ${a.messages.join("; ")}`),
    ).toEqual([]);
  });

  it("(b) the baseline only shrinks: a fixed violation is deleted from it", () => {
    const { stale, unknownRules } = compareBaseline(report, baseline);
    expect(stale.map((s) => `${s.key} ${s.rule}`)).toEqual([]);
    expect(unknownRules.map((u) => `${u.key} ${u.rule}`)).toEqual([]);
  });

  it("(c) a component added after the baseline has no exception", () => {
    const { newWithExceptions, gone } = compareBaseline(report, baseline);
    expect(newWithExceptions).toEqual([]);
    expect(gone).toEqual([]);
  });

  it("records every inline waiver", () => {
    const { waivers } = compareBaseline(report, baseline);
    expect(waivers.map((w) => `${w.key} ${w.rule}`)).toEqual([]);
  });

  it("(d) holds no more than the base it replaces", () => {
    const ref = baseRef();
    const inPullRequest = process.env["GITHUB_EVENT_NAME"] === "pull_request";
    if (!ref) {
      // A pull request always has its base (CI checks out depth 2): a
      // missing one is a broken checkout, not a pass.
      expect(
        inPullRequest,
        "no base for the growth guard (HEAD^1, KIT_API_BASE, origin/main)",
      ).toBe(false);
      console.warn(
        `kit-api: the growth guard did not run: no base resolves (set KIT_API_BASE or fetch origin/main)`,
      );
      return;
    }
    const base = baselineAt(ref);
    if (!base) {
      // The base predates the baseline: the change that brings it in.
      console.warn(
        `kit-api: the growth guard did not run: ${ref.slice(0, 12)} has no ${BASELINE_PATH}`,
      );
      return;
    }
    expect(baselineGrowth(baseline, base)).toEqual([]);
  });

  it("is the file the checker writes: sorted, counts above zero", () => {
    const written = baselineOf(report, baseline.population, baseline.renamed);
    expect(baseline.exceptions).toEqual(written.exceptions);
    expect(baseline.population).toEqual(
      [...new Set(baseline.population)].sort(),
    );
    for (const [key, rules] of Object.entries(baseline.exceptions)) {
      expect(Object.keys(rules), key).toEqual(Object.keys(rules).sort());
      for (const n of Object.values(rules)) expect(n, key).toBeGreaterThan(0);
    }
  });
});

describe("kit-api ratchet, proven by inversion", () => {
  /** A scratch copy of a kit component with `inject` added to its props. */
  function brokenCopy(
    pick: (c: KitApiReport["components"][number]) => boolean,
    inject: string,
  ): { report: KitApiReport; key: string } {
    const target = publicComponents().find((c) => {
      const r = report.components.find((x) => x.key === c.key);
      return r && pick(r);
    });
    if (!target) throw new Error("no component to invert");
    const text = readFileSync(target.file, "utf8");
    const at = text.lastIndexOf("let {", text.indexOf("$props()"));
    const source = `${text.slice(0, at)}let { ${inject}, ${text.slice(at + 5)}`;
    const broken = analyzeComponent({
      source,
      file: target.file,
      key: target.key,
      name: target.name,
      entry: target.entry,
      aliases: target.aliases,
      exportedTypes: target.exportedTypes,
    });
    return {
      key: target.key,
      report: buildReport(
        report.components.map((c) => (c.key === target.key ? broken : c)),
      ),
    };
  }

  it("fails on a violation introduced into a compliant component", () => {
    const { report: r } = brokenCopy(
      (c) => c.violations.length === 0 && !!c.root.tag,
      "ariaLabel, onChange",
    );
    const diff = compareBaseline(r, baseline);
    expect(diff.added.map((a) => a.rule).sort()).toEqual([
      "C-ARIA-1",
      "C-VALUE-1",
    ]);
    expect(diffProblems(diff).some((p) => p.startsWith("NEW"))).toBe(true);
  });

  it("fails on a second violation of a rule the component is already baselined for", () => {
    const { report: r, key } = brokenCopy(
      (c) =>
        !!baseline.exceptions[c.key]?.["C-ARIA-1"] &&
        !!baseline.exceptions[c.key]?.["C-VALUE-1"],
      "ariaKeyshortcuts, onValueChanged",
    );
    const diff = compareBaseline(r, baseline);
    expect(
      diff.added.map((a) => `${a.key} ${a.rule} ${a.count - a.allowed}`).sort(),
    ).toEqual([`${key} C-ARIA-1 1`, `${key} C-VALUE-1 1`]);
  });

  it("fails on a baseline count above today's", () => {
    const [key, rules] = Object.entries(baseline.exceptions)[0]!;
    const [rule, n] = Object.entries(rules)[0]!;
    const padded: Baseline = {
      ...baseline,
      exceptions: {
        ...baseline.exceptions,
        [key]: { ...rules, [rule]: n + 1 },
      },
    };
    expect(compareBaseline(report, padded).stale).toContainEqual({
      key,
      rule,
      count: n,
      recorded: n + 1,
    });
    const emptied: Baseline = {
      ...baseline,
      exceptions: { ...baseline.exceptions, [key]: {} },
    };
    expect(compareBaseline(report, emptied).added.length).toBeGreaterThan(0);
  });

  it("fails on an exception for a component outside the population", () => {
    const grown: Baseline = {
      ...baseline,
      exceptions: {
        ...baseline.exceptions,
        "new-thing/NewThing.svelte": { "C-DOC-1": 1 },
      },
    };
    expect(compareBaseline(report, grown).newWithExceptions).toEqual([
      "new-thing/NewThing.svelte",
    ]);
  });

  it("the growth guard fails on a raised count, a new rule and a grown population", () => {
    const [key, rules] = Object.entries(baseline.exceptions)[0]!;
    const [rule, n] = Object.entries(rules)[0]!;
    const missing = RULES.map((r) => r.id).find((id) => !(id in rules))!;
    const grown: Baseline = {
      ...baseline,
      population: [...baseline.population, "new-thing/NewThing.svelte"].sort(),
      exceptions: {
        ...baseline.exceptions,
        [key]: { ...rules, [rule]: n + 1, [missing]: 1 },
        "new-thing/NewThing.svelte": { "C-DOC-1": 1 },
      },
    };
    // A one-line JSON edit passes (a) to (c) against itself ...
    const self = compareBaseline(report, grown);
    expect(self.newWithExceptions).toEqual([]);
    // ... and the guard against the base still catches every growth.
    const grownLines = baselineGrowth(grown, baseline);
    expect(grownLines).toHaveLength(4);
    expect(grownLines.join("\n")).toContain(`${key} ${rule}: ${n} → ${n + 1}`);
    expect(grownLines.join("\n")).toContain(`${key} ${missing}: 0 → 1`);
    expect(grownLines.join("\n")).toContain("population: new-thing");
    expect(baselineGrowth(baseline, baseline)).toEqual([]);
  });

  it("the growth guard follows a renamed component, and only with its counts", () => {
    const [old, rules] = Object.entries(baseline.exceptions)[0]!;
    const now = old.replace(/([^/]+)$/, "Renamed$1");
    const move = (
      b: Baseline,
      extra: Record<string, number> = {},
    ): Baseline => {
      const { [old]: _gone, ...rest } = b.exceptions;
      return {
        ...b,
        population: b.population.map((k) => (k === old ? now : k)).sort(),
        exceptions: { ...rest, [now]: { ...rules, ...extra } },
      };
    };
    // Moved without a word: the new key looks like a new component.
    const moved = baselineGrowth(move(baseline), baseline);
    expect(moved.some((l) => l.includes(`population: ${now}`))).toBe(true);
    expect(moved.some((l) => l.includes(`${now} `))).toBe(true);
    // Moved with \`renamed\`: the same counts pass ...
    const renamed = { ...move(baseline), renamed: { [old]: now } };
    expect(baselineGrowth(renamed, baseline)).toEqual([]);
    // ... and a raised one still fails.
    const [rule, n] = Object.entries(rules)[0]!;
    const raised = {
      ...move(baseline, { [rule]: n + 1 }),
      renamed: { [old]: now },
    };
    expect(baselineGrowth(raised, baseline)).toEqual([
      `GROWN    ${now} ${rule}: ${n} → ${n + 1}; the baseline only shrinks`,
    ]);
  });

  it("a rename never hands a new component a living one's allowance", () => {
    const [old, rules] = Object.entries(baseline.exceptions)[0]!;
    const now = old.replace(/([^/]+)$/, "Copy$1");
    // The old component is still there, and a new one claims its counts.
    const copied: Baseline = {
      ...baseline,
      population: [...baseline.population, now].sort(),
      exceptions: { ...baseline.exceptions, [now]: { ...rules } },
      renamed: { [old]: now },
    };
    const lines = baselineGrowth(copied, baseline);
    expect(lines.some((l) => l.includes(`population: ${now}`))).toBe(true);
    expect(lines.some((l) => l.startsWith(`GROWN    ${now} `))).toBe(true);
    // Two old keys onto one new key: neither rename is honoured.
    const [other] = baseline.population.filter((k) => k !== old);
    const { [old]: _a, ...rest } = baseline.exceptions;
    const merged: Baseline = {
      ...baseline,
      population: baseline.population
        .filter((k) => k !== old && k !== other)
        .concat(now)
        .sort(),
      exceptions: { ...rest, [now]: { ...rules } },
      renamed: { [old]: now, [other!]: now },
    };
    expect(
      baselineGrowth(merged, baseline).some((l) =>
        l.includes(`population: ${now}`),
      ),
    ).toBe(true);
  });

  it("says where a physical side or a literal time sits: a style attribute is not <style>", () => {
    const source = `<script lang="ts">
	let { ref = $bindable(null), class: className, ...rest } = $props();
</script>

<div bind:this={ref} data-slot="fixture" class={className} style="margin-left: 4px; transition: opacity 200ms" {...rest}></div>

<style>
	div { padding-right: 2px; }
</style>
`;
    const c = analyzeComponent({
      source,
      file: "/virtual/ui/fixture/Fixture.svelte",
      key: "fixture/Fixture.svelte",
    });
    const msg = (rule: string) =>
      c.violations.filter((v) => v.rule === rule).map((v) => v.message);
    expect(msg("C-RTL-1").join("\n")).toMatch(
      /margin-left:` in a style attribute \(line 5\)/,
    );
    expect(msg("C-RTL-1").join("\n")).toMatch(/padding-right:` in <style>/);
    expect(msg("C-MOTION-1").join("\n")).toMatch(
      /literal duration 200ms in a style attribute \(line 5\)/,
    );
  });

  it("says a style: directive sits in a style attribute, not in <style>", () => {
    const source = `<script lang="ts">
	let { ref = $bindable(null), class: className, gap = 4, ...rest } = $props();
</script>

<div bind:this={ref} data-slot="fixture" class={className} style:margin-left={gap} style:transition="opacity 200ms" {...rest}></div>
`;
    const c = analyzeComponent({
      source,
      file: "/virtual/ui/fixture/Fixture.svelte",
      key: "fixture/Fixture.svelte",
    });
    const msg = (rule: string) =>
      c.violations
        .filter((v) => v.rule === rule)
        .map((v) => v.message)
        .join("\n");
    expect(msg("C-RTL-1")).toMatch(
      /margin-left:` in a style attribute \(line 5\)/,
    );
    expect(msg("C-RTL-1")).not.toContain("<style>");
    expect(msg("C-MOTION-1")).toMatch(
      /literal duration 200ms in a style attribute \(line 5\)/,
    );
    expect(msg("C-MOTION-1")).not.toContain("<style>");
  });

  it("reports a waiver for a rule that takes none, and still counts the code under it", () => {
    const fixed = RULES.find((r) => !r.waivable && r.id === "C-RTL-1");
    expect(fixed, "C-RTL-1 is not waivable").toBeDefined();
    const source = `<script lang="ts">
	let { ref = $bindable(null), class: className, ...rest } = $props();
</script>

<!-- kit-api-allow C-RTL-1: the arrow points right in every language -->
<div bind:this={ref} data-slot="fixture" class={["ml-2", className]} {...rest}></div>
`;
    const c = analyzeComponent({
      source,
      file: "/virtual/ui/fixture/Fixture.svelte",
      key: "fixture/Fixture.svelte",
    });
    expect(c.waivers).toEqual([]);
    const rtl = c.violations.filter((v) => v.rule === "C-RTL-1");
    expect(rtl.map((v) => v.line)).toEqual([5, 6]);
    expect(rtl[0]!.message).toContain("cannot be waived");
  });

  it("reports a waiver that names no rule, and waives nothing with it", () => {
    const source = `<script lang="ts">
	let { ref = $bindable(null), class: className, ...rest } = $props();
</script>

<!-- kit-api-allow C-RESP-01: a typo of the waivable rule -->
<div bind:this={ref} data-slot="fixture" class={["max-sm:hidden", className]} {...rest}></div>
`;
    const c = analyzeComponent({
      source,
      file: "/virtual/ui/fixture/Fixture.svelte",
      key: "fixture/Fixture.svelte",
    });
    expect(c.waivers).toEqual([]);
    const typo = c.violations.filter((v) => v.rule === "C-RESP-01");
    expect(typo.map((v) => v.line)).toEqual([5]);
    expect(typo[0]!.message).toMatch(
      /no rule has that id; the waivable rules are C-RESP-1/,
    );
    expect(
      c.violations.filter((v) => v.rule === "C-RESP-1").map((v) => v.line),
    ).toEqual([6]);
  });

  it("fails on an unrecorded waiver, and a waiver covers only the next line", () => {
    const source = `<script lang="ts">
	let { ref = $bindable(null), class: className, ...rest } = $props();
</script>

<!-- kit-api-allow C-RESP-1: docks to the viewport like a sheet -->
<div bind:this={ref} data-slot="fixture" class={["max-sm:hidden", className]} {...rest}>
	<span class="md:block"></span>
</div>
`;
    const c = analyzeComponent({
      source,
      file: "/virtual/ui/fixture/Fixture.svelte",
      key: "fixture/Fixture.svelte",
    });
    expect(c.waivers).toHaveLength(1);
    // The waiver took line 6; line 7 still counts.
    expect(c.violations.map((v) => `${v.rule} ${v.line}`)).toEqual([
      "C-RESP-1 7",
    ]);
    const diff = compareBaseline(buildReport([c]), {
      population: ["fixture/Fixture.svelte"],
      exceptions: { "fixture/Fixture.svelte": { "C-RESP-1": 1 } },
      waivers: {},
      renamed: {},
    });
    expect(diff.waivers).toEqual([
      {
        key: "fixture/Fixture.svelte",
        rule: "C-RESP-1",
        count: 1,
        recorded: 0,
      },
    ]);
  });
});

describe("kit-api CLI", () => {
  it("writes the whole --json report through a pipe", () => {
    const run = spawnSync(
      join(REPO, "apps/docs/node_modules/.bin/tsx"),
      ["scripts/kit-api.ts", "--json"],
      {
        cwd: join(REPO, "apps/docs"),
        stdio: ["ignore", "pipe", "pipe"],
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    expect(run.status, run.stderr).toBe(0);
    // A cut-off report (process.exit before the pipe drained) ends at 64 KiB.
    expect(run.stdout.length).toBeGreaterThan(65_536);
    const parsed = JSON.parse(run.stdout) as KitApiReport;
    expect(parsed.components.length).toBe(report.components.length);
  }, 60_000);
});

describe("CHARTER.md and the checker agree", () => {
  const charter = readFileSync(join(REPO, CHARTER_PATH), "utf8");
  const sections = charterSections(charter);

  it("has one section per checked rule, and checks every C- rule it states", () => {
    const stated = sections
      .filter((s) => s.id.startsWith("C-"))
      .map((s) => s.id)
      .sort();
    expect(stated).toEqual(RULES.map((r) => r.id).sort());
  });

  it("gives every rule a statement and a do/don't pair", () => {
    for (const s of sections) {
      expect(s.text.length, s.id).toBeGreaterThan(40);
      expect(s.do, `${s.id} do`).toBeTruthy();
      expect(s.dont, `${s.id} don't`).toBeTruthy();
    }
  });

  it("numbers each family of review rules from 1", () => {
    const review = sections.filter((s) => s.id.startsWith("R-"));
    expect(review.length).toBeGreaterThan(5);
    const families = new Map<string, number[]>();
    for (const { id } of review) {
      const [, family, number] = /^(R-[A-Z]+)-(\d+)$/.exec(id)!;
      families.set(family!, [...(families.get(family!) ?? []), Number(number)]);
    }
    for (const [family, numbers] of families)
      expect(numbers, family).toEqual(numbers.map((_, i) => i + 1));
  });

  it("is in the package's files, so it ships in the tarball", () => {
    const pkg = JSON.parse(
      readFileSync(join(REPO, "packages/svelte/package.json"), "utf8"),
    ) as { files: string[] };
    expect(pkg.files).toContain("CHARTER.md");
  });

  it("renders on the Handbook page as paragraphs, lists and tables", () => {
    for (const s of sections)
      expect(charterBlocks(s.text).length, s.id).toBeGreaterThan(0);
    const snippets = charterBlocks(
      sections.find((s) => s.id === "C-SNIPPET-1")!.text,
    );
    const table = snippets.find((b) => b.kind === "table");
    expect(table && table.kind === "table" && table.head[0]).toBe("Name");
    expect(table && table.kind === "table" && table.rows.length).toBe(9);
    const actions = charterBlocks(
      sections.find((s) => s.id === "C-CALLBACK-2")!.text,
    );
    const list = actions.find((b) => b.kind === "ul");
    expect(
      list && list.kind === "ul" && list.items.map((i) => i.split(":")[0]),
    ).toEqual(["`onConfirm`", "`onCommit`", "`onDismiss`"]);
  });

  it("keeps its reference component free of findings", () => {
    const [component, caller] = charterReference(charter);
    expect(component?.lang).toBe("svelte");
    expect(caller?.code).toContain("<ChoiceList");
    const r = analyzeComponent({
      source: component!.code,
      // Where a new component lives: its relative imports resolve.
      file: join(
        REPO,
        "packages/svelte/src/lib/components/ui/choice-list/ChoiceList.svelte",
      ),
      key: "choice-list/ChoiceList.svelte",
      name: "ChoiceList",
      entry: "@aurora/svelte/choice-list",
      exportedTypes: new Set(["ChoiceListProps"]),
    });
    expect(r.violations).toEqual([]);
    // It is a real component: generic, ref, class and rest on its root.
    expect(r.generic).toBe(true);
    expect(r.root).toMatchObject({
      ref: true,
      class: true,
      rest: true,
      slot: "choice-list",
    });
  });

  it("gives examples an agent can copy: valid Svelte, short lines", () => {
    for (const s of sections)
      for (const [which, code, lang] of [
        ["do", s.do, s.doLang],
        ["dont", s.dont, s.dontLang],
      ] as const) {
        if (!code) continue;
        const label = `${s.id} ${which}`;
        if (lang === "svelte")
          expect(
            () => parseSvelte(code, { modern: true }),
            label,
          ).not.toThrow();
        for (const line of code.split("\n"))
          expect(
            line.replace(/\t/g, "  ").length,
            `${label}: ${line}`,
          ).toBeLessThanOrEqual(76);
      }
  });

  it("names the baseline it describes", () => {
    expect(charter).toContain(BASELINE_PATH);
  });
});

describe("C-DENSITY-1: control heights come from the size tokens", () => {
  const density = (code: string, key = "probe/Probe.svelte") =>
    analyzeComponent({
      source: code,
      file: join(REPO, "packages/svelte/src/lib/components/ui", key),
      key,
      name: "Probe",
      entry: "@aurora/svelte/probe",
    }).violations.filter((v) => v.rule === "C-DENSITY-1");

  it("finds a fixed height on a native control, a role and a control component", () => {
    const found = density(`<script lang="ts">
	import { Button } from "../button/index.js";
</script>
<button type="button" class="h-9 pointer-coarse:min-h-11">a</button>
<div role="option" aria-selected="false" class="h-10">b</div>
<Button class="size-11">c</Button>
<span class="h-10">a label, not a control</span>`);
    expect(found.map((v) => v.line).sort()).toEqual([4, 4, 5, 6]);
    expect(found.find((v) => v.line === 4)!.message).toContain("h-9");
  });

  it("passes the size tokens", () => {
    expect(
      density(
        `<button type="button" class="h-control-md min-h-option size-hit">a</button>`,
      ),
    ).toEqual([]);
  });

  it("takes a waiver with a reason", () => {
    expect(
      density(`<!-- kit-api-allow C-DENSITY-1: a 40px chip that is no target -->
<button type="button" class="h-10">a</button>`),
    ).toEqual([]);
  });

  it("skips a component that has not moved onto the tokens yet", () => {
    const [pending] = [...DENSITY_PENDING];
    expect(
      density(`<button type="button" class="h-10">a</button>`, pending),
    ).toEqual([]);
  });

  it("keeps its pending list shrink-only: exactly these, never more", () => {
    // Only delete lines: a component that moves onto the tokens leaves the
    // list here and in kit-api.ts; never add one.
    expect([...DENSITY_PENDING].sort()).toEqual([
      "dropdown-menu/dropdown-menu-radio-item.svelte",
      "field-messages/ErrorSummary.svelte",
      "list-query/FacetMenu.svelte",
      "list-query/FilterSheet.svelte",
      "list-query/SearchField.svelte",
      "list-query/ViewTabs.svelte",
      "list-toolbar/ListHead.svelte",
      "list-toolbar/ListStateLine.svelte",
      "list-toolbar/SearchMode.svelte",
      "pagination/pagination.svelte",
      "selection-bar/SelectionBar.svelte",
      "stat-card/StatCardStrip.svelte",
    ]);
  });

  it("lists only components that still break the rule", () => {
    const keys = new Set(report.components.map((c) => c.key));
    for (const key of DENSITY_PENDING) {
      expect(keys.has(key), `${key} is no public component`).toBe(true);
      const source = readFileSync(
        join(REPO, "packages/svelte/src/lib/components/ui", key),
        "utf8",
      );
      expect(
        density(source, "fresh/Fresh.svelte").length,
        `${key} meets C-DENSITY-1 now: take it off DENSITY_PENDING`,
      ).toBeGreaterThan(0);
    }
  });
});
