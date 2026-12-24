// @vitest-environment node
/**
 * The Handbook's budget script and the module-id guard behind it (HP-2), run on
 * a fixture build so a change to either is judged on a pull request, where no
 * Storybook build runs. The datasets' two printed forms (quoted keys inside
 * JSON.parse, bare keys in an object literal) and the places a dataset must not
 * be (the preview entry, a page chunk) were once unguarded.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  datasetOf,
  misplacedDatasets,
} from "../../apps/docs/scripts/dataset-chunks";
import {
  grown,
  HEADROOM,
  readBaselines,
} from "../../apps/docs/scripts/site-budgets.mjs";

const SCRIPT = resolve("apps/docs/scripts/check-handbook-budgets.mjs");
const TMP = fileTempRoot("hb-budgets");

/** Rows as Rolldown prints them: quoted inside JSON.parse, or as a bare literal. */
const quoted = (rows: string) => `a=JSON.parse(\`[${rows}]\`)`;
const SHA = (n: number) => `{"date":"2026-11-0${n}","sha":"abc1234${n}"}`;
const DATA = {
  changelog: quoted(Array.from({ length: 6 }, (_, i) => SHA(i)).join(",")),
  icons: `a=[${Array.from({ length: 6 }, (_, i) => `{name:\`i${i}\`,callers:${i}}`).join(",")}]`,
  "choose-missing": `a=[${Array.from({ length: 9 }, () => "{component:`A`,docsId:null,group:`G`}").join(",")}]`,
  titles: `a=[${Array.from({ length: 6 }, (_, i) => `{title:\`T${i}\`,file:\`x/T${i}.stories.svelte\`,docsId:\`t${i}--docs\`}`).join(",")}]`,
};

function build(extra: Record<string, string> = {}, entryExtra = "") {
  const root = mkdtempSync(join(TMP, "case-"));
  const assets = join(root, "assets");
  mkdirSync(assets, { recursive: true });
  writeFileSync(join(root, "index.html"), "<html></html>");
  writeFileSync(
    join(assets, "iframe-AAAAAAAA.css"),
    ".md\\:pt-8{} .me-auto{} .\\@2xl\\:flex-row{} .bg-sphere-ideeller-tint{}",
  );
  writeFileSync(join(assets, "iframe-AAAAAAAA.js"), `var x=1;${entryExtra}`);
  for (const [name, body] of Object.entries(DATA))
    writeFileSync(
      join(assets, `kit-data-${name}-BBBBBBBB.js`),
      `var ${name.replace("-", "_")};${body}`,
    );
  for (const [file, body] of Object.entries(extra))
    writeFileSync(join(assets, file), body);
  return root;
}
const run = (root: string) => {
  const r = spawnSync("node", [SCRIPT, "--handbook", root], {
    encoding: "utf8",
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

describe("check-handbook-budgets", () => {
  it("passes a build where every dataset has its own chunk, in either printed form", () => {
    const r = run(build({ "Page-CCCCCCCC.js": "export{};" }));
    expect(r.out).not.toContain("✗");
    expect(r.code).toBe(0);
  });

  it("fails a dataset appended to the preview entry", () => {
    const r = run(build({}, DATA.titles));
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/iframe-AAAAAAAA\.js carries the titles dataset/);
  });

  it("fails a small dataset printed as an object literal inside a page chunk", () => {
    const r = run(build({ "components-CCCCCCCC.js": DATA.icons }));
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/components-CCCCCCCC\.js carries the icons dataset/);
  });

  it("fails choose-missing and a quoted changelog inside a page chunk", () => {
    const r = run(
      build({
        "A-CCCCCCCC.js": DATA["choose-missing"],
        "B-CCCCCCCC.js": DATA.changelog,
      }),
    );
    expect(r.out).toMatch(/A-CCCCCCCC\.js carries the choose-missing dataset/);
    expect(r.out).toMatch(/B-CCCCCCCC\.js carries the changelog dataset/);
  });

  it("fails a dataset chunk that carries a second dataset", () => {
    const r = run(
      build({ "kit-data-icons-BBBBBBBB.js": `${DATA.icons};${DATA.titles}` }),
    );
    expect(r.out).toMatch(/carries two datasets \(icons, titles\)/);
  });

  it("fails a chunk that statically reaches more datasets than a component page reads", () => {
    const empty = ["usage", "tokens", "status", "contrast", "choose"];
    const all = [...Object.keys(DATA), ...empty];
    const r = run(
      build({
        "Page-CCCCCCCC.js": all
          .map((n, i) => `import{x as v${i}}from"./kit-data-${n}-BBBBBBBB.js";`)
          .join(""),
        ...Object.fromEntries(
          empty.map((n) => [`kit-data-${n}-BBBBBBBB.js`, "export{};"]),
        ),
      }),
    );
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/Page-CCCCCCCC\.js reaches 9 datasets/);
  });

  it("roots the Welcome check at the MDX chunk that imports the stories chunk", () => {
    const r = run(
      build({
        "Start-CCCCCCCC.js": `import{x}from"./Start.stories-DDDDDDDD.js";`,
        "Start.stories-DDDDDDDD.js": `import{x}from"./kit-data-changelog-BBBBBBBB.js";`,
      }),
    );
    expect(r.out).toMatch(/Start-CCCCCCCC\.js \(Welcome\) pulls the changelog/);
  });

  // The preview entry is a baseline plus room (apps/docs/site-budgets.json):
  // padded to sizes either side of that budget, read from the real file.
  const previewJs = readBaselines(resolve(".")).handbook.previewJs.bytes!;
  const padded = (bytes: number) =>
    `/*${"x".repeat(bytes - "var x=1;".length - 4)}*/`;

  it("passes a preview entry that grew within the room over its baseline, and prints the room", () => {
    const bytes = Math.round(previewJs * (1 + HEADROOM / 2));
    const r = run(build({}, padded(bytes)));
    expect(r.code).toBe(0);
    expect(r.out).toMatch(
      /✓ preview entry JS: [\d.]+ KB raw, .* = baseline [\d.]+ KB \+ 10 % .*; room [\d.]+ KB \(\d+ % of the budget\)/,
    );
  });

  it("fails a preview entry past the room and prints the baseline to record", () => {
    const bytes = grown(previewJs) + 1;
    const r = run(build({}, padded(bytes)));
    expect(r.code).toBe(1);
    expect(r.out).toContain(
      `"handbook.previewJs": {"bytes":${bytes},"why":"${bytes} + 10 %: <`,
    );
    expect(r.out).toContain("apps/docs/site-budgets.json");
  });
});

describe("dataset-chunks (module ids)", () => {
  const g = (n: string) =>
    `/repo/apps/docs/src/lib/kit/generated/kit-${n}.json`;
  const d = (n: string) => `/repo/apps/docs/src/lib/kit/handbuch/data/${n}.ts`;

  it("names a dataset from its JSON or its reader, and nothing else", () => {
    expect(datasetOf(g("usage"))).toBe("usage");
    expect(datasetOf(`${g("icons")}?import`)).toBe("icons");
    expect(datasetOf(d("choose-missing"))).toBe("choose-missing");
    expect(datasetOf(d("pick"))).toBeNull();
    expect(datasetOf(d("types"))).toBeNull();
    expect(
      datasetOf("/repo/apps/docs/src/lib/kit/handbuch/Block.svelte"),
    ).toBeNull();
  });

  it("accepts a dataset in its own chunk and flags every other place", () => {
    expect(
      misplacedDatasets([
        {
          fileName: "assets/kit-data-usage-AbCdEf12.js",
          moduleIds: [g("usage"), d("usage")],
        },
        { fileName: "assets/iframe-AbCdEf12.js", moduleIds: ["/repo/x.ts"] },
      ]),
    ).toEqual([]);
    const bad = misplacedDatasets([
      { fileName: "assets/iframe-AbCdEf12.js", moduleIds: [g("titles")] },
      {
        fileName: "assets/kit-data-usage-AbCdEf12.js",
        moduleIds: [g("usage"), g("tokens")],
      },
      { fileName: "assets/Page-AbCdEf12.js", moduleIds: [g("components")] },
    ]);
    expect(bad).toHaveLength(3);
    expect(bad[0]).toMatch(/iframe-AbCdEf12\.js carries the titles dataset/);
    expect(bad[1]).toMatch(/carries tokens besides usage/);
    expect(bad[2]).toMatch(/Atlas's record/);
  });
});
