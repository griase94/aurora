// @vitest-environment node
/**
 * The public site ships no maintainer status rows (maintainer content ships
 * in internal builds only): `apps/docs/scripts/check-atlas-public.mjs` reads
 * EVERY emitted file of a public build, the Atlas's and, on the composed
 * site, the Handbook's (handbook/) and the agent index's (kit.json,
 * llms*.txt, c/ and p/), for the ladder's evidence (caller counts and lists,
 * guard lists, a component's own rung, kit:gen's reasons) and for repository
 * paths outside packages/ and apps/docs. Proved by inversion on a planted
 * build: a clean one passes, each planted shape fails, in any file.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";

const REPO = resolve(__dirname, "..", "..");
const CHECK = join(REPO, "apps/docs/scripts/check-atlas-public.mjs");
const TMP = fileTempRoot("atlas-public-check");

/**
 * A planted public build: a facts chunk, an index, and `planted` written to
 * `file` (a meta chunk by default).
 */
function build(planted: string, file = "assets/meta-def456.js"): string {
  const dir = mkdtempSync(join(TMP, "build-"));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "index.html"), "<!doctype html><title>Atlas</title>");
  writeFileSync(
    join(dir, "assets/facts-abc123.js"),
    'export default {"packages/svelte/src/lib/components/ui/badge/badge.svelte":{slug:"badge"}};',
  );
  mkdirSync(join(dir, dirname(file)), { recursive: true });
  writeFileSync(join(dir, file), planted);
  return dir;
}

/** Where a planted shape may sit: any file type, any folder, the Handbook's too. */
const FILES = [
  "assets/meta-def456.js",
  "assets/ComponentPage-0a1b2c.js",
  "assets/style-9f8e7d.css",
  "frame.html",
  "data/rows.json",
  "handbook/assets/DetailPage.stories-C23eSkd3.js",
  "handbook/iframe.html",
  "kit.json",
  "catalog.json",
  "llms-full.txt",
  "p/foundations-voice.md",
];

const run = (dir: string) =>
  spawnSync(process.execPath, [CHECK, dir], { encoding: "utf8" });

// An app's own test files: paths outside packages/ and apps/docs.
const appTest = "src/lib/components/sample/X.test.ts";
const rootTest = "tests/unit/sample-kit.test.ts";

describe("check-atlas-public", () => {
  it("passes a build that carries each level only", () => {
    const r = run(
      build(
        'export const S=[{folder:"packages/svelte/src/lib/components/ui/badge",status:"stable",parts:{"packages/svelte/src/lib/components/ui/badge/badge.svelte":"stable"}}];' +
          // A specimen's proof names a kit test; a snippet names a consumer's app.css.
          'const P={provedBy:["packages/svelte/src/lib/components/ui/badge/badge.test.ts","tests/unit/control-height-canon.test.ts"]},L={label:"src/app.css"};' +
          // The Atlas's own public status object: a caller count of 0 and no folder.
          'const Z={mark:"stable",kind:"full",reason:"",guards:[],callers:0};',
      ),
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("passes kit paths in prose, ended by a sentence or a bracket", () => {
    const r = run(
      build(
        "const x={what:`proved by tests/unit/control-height-canon.test.ts. See packages/svelte/src/lib/x.ts and apps/docs/src/lib/kit/y.ts (tests/unit/kit-gen.test.ts), listed in tests/unit/kit-showcase-coverage.allowlist.txt; https://example.org/docs/a and node_modules/z/src/b.js are not ours.`};",
        "handbook/assets/CopyField.stories-x.js",
      ),
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("fails on the build host's variables, and not on the host's name", () => {
    for (const planted of [
      "var e={VITE_VERCEL_GIT_COMMIT_AUTHOR_NAME:`Sam Sample`,PROD:!0};",
      "var e={NEXT_PUBLIC_VERCEL_URL:`example.org`};",
      "var e={VERCEL_GIT_COMMIT_REF:`main`};",
      // a plain read: the value alone, as CI's site job sets it
      "var e=`build-host-probe`;",
    ]) {
      const leak = run(build(planted, "handbook/assets/build-abc123.js"));
      expect(leak.status, planted).toBe(1);
      expect(leak.stderr, planted).toContain(
        "handbook/assets/build-abc123.js: carries a build host variable",
      );
    }
    const prose = run(build('const a="Vercel serves the site";'));
    expect(prose.stderr).toBe("");
    expect(prose.status).toBe(0);
  });

  it("passes prefixed references, colours, fragments and code that only looks like a code", () => {
    const r = run(
      build(
        [
          'const a="Since app#331 and aurora#12 the row wraps";',
          'const c="#333",d="a{color:#331;fill:#123}";',
          'const h="<a href=\\"#331\\">top of page</a>";',
          'const k={D2:"A",d:"D12 is a column"};',
        ].join("\n"),
      ),
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    // a stylesheet's prose is its comments: a four-digit hex colour in a rule is code
    const css = run(
      build(
        '.a:is(:focus-visible){outline:2px solid #0000}.b{content:"step 12 of"}',
        "assets/style-1a2b.css",
      ),
    );
    expect(css.stderr).toBe("");
    expect(css.status).toBe(0);
  });

  it("passes Aurora's own issue by name, option keys in code and the kit's Studio knobs", () => {
    const r = run(
      build(
        [
          'const t="tracked in Aurora issue 103 for the locale";',
          'const v=ws(`WS-13`)===`B`,w=`<div data-ws="WS-7"></div>`;',
          'const k="a Studio knob, the Studio exploration knobs";',
        ].join("\n"),
      ),
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("passes legal citations, standards, option keys and paper sizes that only look like the round-2 codes", () => {
    const r = run(
      build(
        [
          'const a="a Spende under § 4 AO and § 10b EStG, cited in full";',
          'const b="an IBAN per ISO 13616, an A4 sheet, option B2 of the picker";',
          'const c="the review of the form, a round of applause, the r2 radius";',
          'const d="php-iban at upstream commit ad2dca24 pins the registry";',
          'const e="a key like F1 opens help; the B2B shop sells A3 posters";',
          // a section sign with its law or standard named is a citation
          'const g="im Sinne des § 5 Abs. 1 Nr. 9 KStG und der §§ 51–68 AO";',
          'const h="nach § 5 Abs. 1 Nr. 9 des Körperschaftsteuergesetzes";',
          'const i="the WOFF2 table index (W3C WOFF2 §5.1) and EPC409-09 v8.0 §5";',
          'const j="the AURORA-1 build of Aurora";',
          // a sentence-final path is not a branch; a lane with no label word,
          // the test lanes, plain and hyphenated
          'const k="read kit/sample-file.ts first; the fast lane and the DB lane";',
          'const l="the lane holds 640 px; another lane\'s run";',
          'const n="the fast-lane and the DB-lane";',
          'const m="§ 64 AO Freigrenze, the § sign alone, RFC 5322 §3.4, ISO 8601 §4";',
          // minified vendor code in a template: a call is not a bracketed code
          "const f=`then call Io(t,A0) and F(R2) or g(S12) in the runtime`;",
        ].join("\n"),
      ),
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("reads a private name in every emitted file, an SVG and an extensionless blob too", () => {
    for (const file of ["favicon.svg", "handbook/api/files/blob"]) {
      const r = run(build("<!-- drawn for Alex -->", file));
      expect(r.status, file).toBe(1);
      expect(r.stderr, file).toContain(`${file}: carries a private name`);
    }
  });

  it("passes a composed site whose Handbook names only kit paths", () => {
    const r = run(
      build(
        'const c={canon:[{size:"card",classes:"rounded-xl"}],source:"packages/svelte/src/lib/components/ui/stat-card/StatCard.svelte"};',
        "handbook/assets/StatCard.stories-CtAPJ2zo.js",
      ),
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  const shapes: [string, string][] = [
    [
      "a caller count",
      'const R={"folder":"packages/x","status":"stable","callers":4,"consumerTests":0,"siblings":1};',
    ],
    // Any key order: the count last, first, or beside a key the old rule
    // did not list.
    ["a caller count", 'const R={folder:"packages/x",callers:4};'],
    ["a caller count", 'const R={callers:4,reason:"",folder:"packages/x"};'],
    [
      "a caller count",
      'const R={folder:"packages/x",nested:{a:1},callers:12,status:"gap"};',
    ],
    ["a caller list", `const U={component:"Button",callers:["${appTest}"]};`],
    [
      "a guard list",
      'const R={"guards":["packages/svelte/src/lib/components/ui/badge/badge.test.ts"]};',
    ],
    [
      "a component's own rung",
      "const O={own:{story:!0,gaps:0,callers:[],guards:[]}};",
    ],
    [
      "a maintainer reason",
      'const R={reason:"story, a test beside it and 4 app callers"};',
    ],
    ["a maintainer reason", 'const R={reason:"needs 2 more app callers"};'],
    [
      "a path outside packages/ and apps/docs",
      `const P={provedBy:["${rootTest}"]};`,
    ],
    ["a path outside packages/ and apps/docs", `const F="${appTest}";`],
    [
      "a path outside packages/ and apps/docs",
      'const c={canon:[{size:"card",guard:"tests/unit/karten-kanon.test.ts"}]};',
    ],
    [
      "a path outside packages/ and apps/docs",
      "Measurements: `docs/design/kit/dataviz.md`.",
    ],
    // In prose and in a template literal, not only quoted.
    [
      "a path outside packages/ and apps/docs",
      `const x={what:\`renders it — ${rootTest} renders CopyField\`};`,
    ],
    [
      "a path outside packages/ and apps/docs",
      `<p>The app's test (${appTest}) holds it.</p>`,
    ],
    ["a path outside packages/ and apps/docs", `Held by ${rootTest}.`],
    // Prose classes: a maintainer's name (the stand-in every repository's
    // detector knows), a bare issue number, an owner-decision code.
    // (as comments, which every file type can carry; a stylesheet's prose is
    // its comments and its `content` strings)
    ["a private name", "/* Pinned for Alex on Monday */"],
    ["a bare issue number", "/* Fixed in #331 for the row */"],
    ["a decision code", "/* The ring is decision D2 A for now */"],
    // a name is never a code token: a one-word literal, a URL, a JSON value
    ["a private name", 'const __a={author:"Alex"};'],
    [
      "a private name",
      'const L={href:"https://github.com/Alex/private-app/issues/12"};',
    ],
    ["a private name", '{"maintainer":"Alex"}'],
    // a reference spelled out, a decision code with its option, a board id
    [
      "a spelled-out issue number",
      "/* See issue 412 and PR 845 of the app. */",
    ],
    ["a decision code", "/* Decided in decision D4: option C. */"],
    ["a decision board's id", "/* As it was decided (WS-13 B). */"],
    // a private tool by name and the maintainers' process labels
    [
      "a private tool's name",
      "/* Handbook and Studio only, never app code. */",
    ],
    [
      "a private tool's name",
      "/* show both side by side (Handbuch, Studio) */",
    ],
    ["a process label", "/* `size=hero`, removed in B5 for good */"],
    ["a process label", "/* the rows ran together (W-AB r4) */"],
    ["a process label", "/* the branch kit/sample-branch-name took them */"],
    ["a process label", "/* the strip ran wide (round 2: 384px) */"],
    ["a process label", "/* in the lists (ruling E, 25.09.2026) */"],
    // round 2 of the review: the shapes that passed before, as they stood
    [
      "a process label",
      "/* carries no outer margin (DESIGN-GUIDELINES §1.3) */",
    ],
    ["a process label", "/* a budget of 250 KB (SPEC §10.1) */"],
    ["a process label", "/* the row has gap 8, pitch 52 (spec §2.2.1) */"],
    ["a process label", "/* the guide lives in _kit/patterns/ */"],
    ["a process label", "/* cloned from dashboard-v3 */"],
    ["a process label", "/* B5 moves those importers onto toneStyle() */"],
    ["a process label", "/* the token values are B1's */"],
    ["a process label", "/* the F1 hit-area utility grows the target */"],
    ["a process label", "/* Shrink only (owner: B3). */"],
    ["a process label", "/* bank unknown, review r3 #7 */"],
    ["a process label", "/* the sum stood low (r4 critique A) */"],
    ["a process label", "/* round 2 drew a 41px sign here */"],
    // a branch slug with its review round, an audit round's code
    ["a process label", "/* after an edit (sample-branch r1). */"],
    ["a process label", "/* after an edit (kit/sample-branch, r2) */"],
    ["a process label", "/* after an edit (sample-branch\n   r1). */"],
    ["a process label", "/* Round 3 (audit P3-2, code m3): the specimens */"],
    ["a process label", "/* where buttons broke (code m3) */"],
    ["a process label", "/* The ruling-E status track */"],
    ["a process label", "/* measured at 82f11029 by grepping */"],
    ["a decision code", "/* reaches the D2 focus ring */"],
    ["a decision code", "/* Under D5 it is documented */"],
    ["a decision code", "/* CARD_PAD (24px inset, D7) */"],
    ["a finding code", "/* finished, never the result itself (S28) */"],
    ["a finding code", "/* the corner (feedback family, C05-stacking) */"],
    [
      "a finding code",
      "/* the kebab rule KEBAB-RULING (ratifiziert, Pool#33) holds */",
    ],
    ["a finding code", "/* (owner decision, g9-sample-money-axis B) */"],
    [
      "a private tool's name",
      "/* by default: studio decision, in ONE place */",
    ],
    // a bare section pointer into a private spec: the shape found, re-spelled,
    // and wrapped over two lines
    ["a section pointer", "/* This is the spec's airbag (§3.4) for lg */"],
    [
      "a section pointer",
      "/* Born with the pseudonymisation (Flow G § 2.6). */",
    ],
    ["a section pointer", "/* the rule of §4's submit holds */"],
    ["a section pointer", "/* the airbag (§\n   3.4) for lg */"],
    // a private ticket code: found, re-spelled, wrapped
    ["a ticket code", "/* later (issue draft AUR-sample-slug) */"],
    ["a ticket code", "/* the density axis of AUR2-sample-axis */"],
    ["a ticket code", "/* tracked as issue draft\n   AUR-sample-slug */"],
    // the same code in another case, and a plan code of the same kind
    ["a ticket code", "/* later (issue draft aur-sample-slug) */"],
    ["a ticket code", "/* the hero glow (follows KIT-7). */"],
    ["a ticket code", "/* the hero glow (follows kit-12). */"],
    // a section sign with a letter, and the near-citations that name no law
    ["a section pointer", "/* one tap target (§G I16) */"],
    ["a section pointer", "/* the frozen plates (§O7) */"],
    ["a section pointer", "/* see §4 PR B for the gate */"],
    ["a section pointer", "/* the §3.4 UI rule holds */"],
    ["a section pointer", "/* the §2 SPEC says so */"],
    ["a section pointer", "/* the WCAG floor and the airbag (§3.4) for lg */"],
    // a private tool by its descriptive name: found, re-spelled, wrapped
    ["a private tool's name", "/* a decision-tool specimen shows it */"],
    ["a private tool's name", "/* the Design Studio imports it */"],
    [
      "a private tool's name",
      "/* so the decision\n   tool shows the options */",
    ],
    ["a private tool's name", "/* the decision tools show it */"],
    // a branch name that ends a sentence or a clause, and wrapped
    ["a process label", "/* shipped since kit/sample-branch-name. */"],
    ["a process label", "/* since kit/sample-branch-name, every form */"],
    ["a process label", "/* shipped since\n   kit/sample-branch-name. */"],
    // a lane of the campaign named as a process label: found, re-spelled,
    // wrapped
    ["a lane label", "/* are the theme lane's work in progress */"],
    ["a lane label", "/* (review of the context lane) */"],
    ["a lane label", "/* the router seam (lane L3) */"],
    ["a lane label", "/* belongs to the Handbook IA lane */"],
    ["a lane label", "/* tokens come with the theme\n   lane */"],
    // title-cased and hyphenated
    ["a lane label", "/* The Theme Lane ships it */"],
    ["a lane label", "/* the router seam (Lane L3) */"],
    ["a lane label", "/* the theme-lane ships it */"],
    // a one-word slug with its round, and an audit code, in capitals
    ["a process label", "/* after an edit (slug R1). */"],
    ["a process label", "/* the specimens (Audit P3-2) */"],
    ["a process label", "/* where buttons broke (Code M3) */"],
  ];
  const expected = (kind: string) =>
    kind.startsWith("a path") ? "names a path outside" : `carries ${kind}`;

  it.each(shapes)("fails on %s (inversion: %s)", (kind, planted) => {
    const r = run(build(planted));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(expected(kind));
  });

  // one check run per shape: the round-2 shapes doubled the runs, so the
  // file sweep gets room beyond the 5 s default under a loaded machine
  it.each(FILES)(
    "finds the shapes in %s (inversion)",
    (file) => {
      for (const [kind, planted] of shapes) {
        const r = run(build(planted, file));
        expect(r.status, `${kind} in ${file}`).toBe(1);
        expect(r.stderr, `${kind} in ${file}`).toContain(
          `${file}: ${expected(kind)}`,
        );
      }
    },
    30_000,
  );
});
