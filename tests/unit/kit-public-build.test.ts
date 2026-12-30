// @vitest-environment node
/**
 * The public Handbook (`KIT_PUBLIC=1`, `pnpm site:atlas`) carries no
 * maintainer pages: its story list leaves the Workshop folder out, and the
 * site:atlas script hands the flag to the Storybook build itself, not only
 * to kit-gen.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  HANDBOOK_STORIES,
  INTERNAL_KIT_DIRS,
  publicStories,
} from "../../apps/docs/.storybook/handbook-stories";

import {
  MAINTAINER_DATASETS,
  MAINTAINER_TAGS,
  publicDatasets,
  publicIndexers,
  publicTags,
  remarkPublicElide,
  stripAppWhere,
  stripMaintainerMeta,
} from "../../apps/docs/.storybook/public-elide";

const REPO = resolve(__dirname, "..", "..");
const TMP = fileTempRoot("kit-public");

const el = (name: string, ...children: unknown[]) => ({
  type: "mdxJsxFlowElement",
  name,
  children,
});
const page = () => ({
  type: "root",
  children: [
    { type: "heading", children: [{ type: "text", value: "Props" }] },
    el("KitMaintainer", { type: "paragraph", children: [] }),
    {
      type: "paragraph",
      children: [{ type: "text", value: "kept" }, el("KitInternalOnly")],
    },
    el("Canvas"),
  ],
});

describe("the public site's environment", () => {
  it("hands the preview Storybook's variables only, not the build host's VITE_ ones", async () => {
    const { default: main } = await import("../../apps/docs/.storybook/main");
    // Storybook's own prefixes, as a config that already names them brings them.
    const config = await main.viteFinal!(
      { envPrefix: ["VITE_", "STORYBOOK_"], plugins: [] },
      {} as never,
    );
    expect(config.envPrefix).toBe("STORYBOOK_");
  });

  it("gives the Atlas no VITE_ variable either", async () => {
    const { default: atlas } =
      await import("../../apps/docs/src/lib/kit/showcase/vite.config");
    expect(atlas).toMatchObject({ envPrefix: "ATLAS_CLIENT_" });
  });
});

describe("the public elision", () => {
  it("drops maintainer blocks before the page compiles, only in a public build", () => {
    const tree = page();
    remarkPublicElide({ enabled: true })(tree as never);
    expect(JSON.stringify(tree)).not.toMatch(/KitMaintainer|KitInternalOnly/);
    expect(JSON.stringify(tree)).toMatch(/kept|Canvas|Props/);
    const internal = page();
    remarkPublicElide({ enabled: false })(internal as never);
    expect(JSON.stringify(internal)).toMatch(/KitMaintainer/);
    expect(MAINTAINER_TAGS).toEqual(["KitMaintainer", "KitInternalOnly"]);
  });

  it("removes a stories file's history and guards, through strings and brackets", () => {
    const src = [
      "const kit = {",
      '\tpurpose: "Keep [this] one",',
      "\tguards: [",
      '\t\t"tests/unit/a.test.ts",',
      "\t],",
      "\thistory: [",
      '\t\t{ date: "2026-10-26", ruling: "The owner picks ] a [ thing, `x`", ref: "a.svelte" },',
      "\t\t{ date: `2026-10-27`, ruling: 'it\\'s ]' },",
      "\t],",
      '\tstatus: "stable",',
      "};",
    ].join("\n");
    const out = stripMaintainerMeta(src);
    expect(out).toContain('purpose: "Keep [this] one"');
    expect(out).toContain('status: "stable"');
    expect(out).not.toMatch(/The owner picks|guards|history|a\.test\.ts/);
    // Quoted keys (a JSON-shaped meta) go too.
    const json = [
      "const kit = {",
      '\t"guards": [',
      '\t\t"tests/unit/a.test.ts"',
      "\t],",
      '\t"knownIssues": [],',
      '\t"history": [',
      '\t\t{ "date": "2026-10-26", "ruling": "x ]" }',
      "\t]",
      "};",
    ].join("\n");
    const kept = stripMaintainerMeta(json);
    expect(kept).toContain('"knownIssues": []');
    expect(kept).not.toMatch(/guards|history|a\.test\.ts/);
    expect(stripMaintainerMeta("const a = 1;")).toBe("const a = 1;");
  });

  it("removes a canon row's guard path, keeps the row", () => {
    const src = [
      "canon: [",
      '	{ size: "Card", classes: "p-6", guard: "tests/unit/a.test.ts" },',
      '	{ guard: "tests/e2e/b.spec.ts", size: "Title", classes: "h1" },',
      "],",
    ].join("\n");
    const out = stripMaintainerMeta(src);
    expect(out).toContain('{ size: "Card", classes: "p-6" }');
    expect(out).toContain('{ size: "Title", classes: "h1" }');
    expect(out).not.toMatch(/guard|\.test\.ts|\.spec\.ts/);
  });

  it("drops a Known gap's `where` that names the app's own file, keeps the package's", () => {
    const src = [
      "knownIssues: [",
      "\t{",
      '\t\tdate: "2026-10-06",',
      '\t\twhat: "A gap",',
      '\t\twhere: "src/lib/components/admin/customers/EditCustomerDialog.svelte:172",',
      "\t},",
      "\t{",
      '\t\twhat: "Another",',
      '\t\twhere: "packages/svelte/src/lib/components/ui/pagination/pagination.svelte:51",',
      "\t},",
      "\t{",
      '\t\twhere: "src/lib/mail/emulate.ts (emulateGmailInvert), PR #' +
        '472",',
      '\t\taxeRule: "x",',
      "\t},",
      "],",
    ].join("\n");
    const out = stripAppWhere(src);
    expect(out).not.toMatch(/EditCustomerDialog|emulate\.ts|\x2347[2]/);
    expect(out).toContain("packages/svelte/src/lib/components/ui/pagination");
    expect(out).toContain('axeRule: "x"');
    expect(stripMaintainerMeta(src)).toBe(out);
  });

  it("serves the status and title rows without the app's own files", () => {
    const dir = mkdtempSync(join(TMP, "case-"));
    mkdirSync(join(dir, "generated"));
    writeFileSync(
      join(dir, "generated/kit-status.json"),
      JSON.stringify([
        {
          folder: "src/lib/components/admin/members/BeitragCellDialog.svelte",
          status: "unverified",
          reason: "x",
        },
        {
          folder: "packages/svelte/src/lib/components/ui/button",
          status: "stable",
          reason: "y",
        },
      ]),
    );
    writeFileSync(
      join(dir, "generated/kit-titles.json"),
      JSON.stringify([
        {
          title: "Composites/BeitragCell",
          file: "src/lib/components/admin/members/BeitragCell.stories.svelte",
          docsId: "composites-beitragcell--docs",
        },
        {
          title: "Components/Actions/Button",
          file: "packages/svelte/src/lib/components/ui/button/Button.stories.svelte",
          docsId: "components-actions-button--docs",
        },
      ]),
    );
    const load = (
      publicDatasets() as unknown as { load: (id: string) => string | null }
    ).load;
    const status = JSON.parse(load(join(dir, "generated/kit-status.json"))!);
    expect(status).toEqual([
      {
        folder: "packages/svelte/src/lib/components/ui/button",
        status: "stable",
      },
    ]);
    const titles = JSON.parse(load(join(dir, "generated/kit-titles.json"))!);
    expect(titles.map((t: { title: string }) => t.title)).toEqual([
      "Components/Actions/Button",
    ]);
  });

  it("shows readers the public status words in the index tags, nothing else", async () => {
    expect(
      publicTags([
        "autodocs",
        "status:gap",
        "status:unverified",
        "status:stable",
        "visual",
        "svelte-csf-v5",
        "!dev",
      ]),
    ).toEqual(["autodocs", "status:beta", "status:stable", "!dev"]);
    expect(publicTags(undefined)).toEqual([]);
    const [wrapped] = publicIndexers([
      {
        test: /x/,
        createIndex: async () => [
          { type: "story", tags: ["status:gap", "svelte-csf-v5"] },
        ],
      },
    ]);
    expect(await wrapped!.createIndex()).toEqual([
      { type: "story", tags: ["status:beta"] },
    ]);
  });

  it("answers the tracked app screen parts with an empty list", () => {
    const load = (
      publicDatasets() as unknown as { load: (id: string) => string | null }
    ).load;
    expect(load("/r/apps/docs/src/lib/kit/tracked-screen-parts.ts")).toBe(
      "export const TRACKED_SCREEN_PARTS = [];",
    );
    expect(load("/r/apps/docs/src/lib/kit/kit-parameters.ts")).toBeNull();
    expect(load("/x/generated/kit-usage.json?import")).toBe("[]");
  });

  it("answers the usage, history and coverage datasets empty", () => {
    for (const name of ["usage", "changelog", "callers", "choose-missing"])
      expect(
        MAINTAINER_DATASETS.test(`/x/generated/kit-${name}.json`),
        name,
      ).toBe(true);
    // The badge reads the status rung and the chooser the rows: slimmed, not emptied.
    for (const name of ["status", "choose", "tokens"])
      expect(
        MAINTAINER_DATASETS.test(`/x/generated/kit-${name}.json`),
        name,
      ).toBe(false);
  });
});

describe("the public Handbook build", () => {
  it("lists every page folder but the Workshop", () => {
    const list = publicStories();
    expect(list.some((g) => g.includes("/workshop/"))).toBe(false);
    for (const dir of ["start", "foundations", "patterns", "handbuch"])
      expect(list).toContain(`../src/lib/kit/${dir}/**/*.mdx`);
    // Aurora's package globs pass through untouched.
    for (const g of HANDBOOK_STORIES.filter((x) => x.includes("packages/")))
      expect(list).toContain(g);
    expect(INTERNAL_KIT_DIRS).toEqual(["workshop"]);
  });

  it("expands only the docs app's own globs", () => {
    expect(publicStories(["start", "workshop"])).toEqual([
      "../src/lib/kit/start/**/*.stories.svelte",
      "../src/lib/kit/start/**/*.mdx",
      "../../../packages/svelte/src/lib/**/*.stories.svelte",
      "../../../packages/svelte/src/lib/**/*.mdx",
    ]);
  });

  it("site:atlas builds the Storybook with KIT_PUBLIC=1", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(REPO, "apps/docs/package.json"), "utf8"),
    ) as { scripts: Record<string, string> };
    const build = pkg.scripts["site:atlas"]!.split("&&").find((s) =>
      s.includes("storybook build"),
    );
    expect(build).toMatch(/\bKIT_PUBLIC=1\b/);
  });

  it("main.ts reads the flag for the story list and hands it to the preview", () => {
    const main = readFileSync(
      resolve(REPO, "apps/docs/.storybook/main.ts"),
      "utf8",
    );
    expect(main).toMatch(/KIT_PUBLIC \? publicStories\(\) : HANDBOOK_STORIES/);
    expect(main).toMatch(/STORYBOOK_KIT_PUBLIC/);
  });
});

describe("kit-gen in the public build", () => {
  it("links no Workshop page from what it emits", async () => {
    const { inHandbook } = await import("../../apps/docs/scripts/kit-index");
    const page = "apps/docs/src/lib/kit/workshop/Contributing.mdx";
    expect(inHandbook(page, false)).toBe(true);
    expect(inHandbook(page, true)).toBe(false);
    expect(inHandbook("apps/docs/src/lib/kit/start/Start.mdx", true)).toBe(
      true,
    );
  });
});
