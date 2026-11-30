// @vitest-environment node
/**
 * ESLint rule `aurora/kit-entry` (scripts/lint/kit-entry.mjs), run on planted
 * files through a config of its own (the rule alone, the TypeScript and Svelte
 * parsers), so it needs no repository's lint setup: app code is held to the
 * package entries, tooling may reach a kit internal, core never imports itself
 * by its package name. The rule decides by the planted path, so the same file
 * passes in a tree with or without an application.
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { ESLint } from "eslint";
import sveltePlugin from "eslint-plugin-svelte";
import ts from "typescript-eslint";
import { kitEntryRule } from "../../scripts/lint/kit-entry.mjs";

const REPO = resolve(__dirname, "..", "..");
const eslint = new ESLint({
  cwd: REPO,
  cache: false,
  overrideConfigFile: true,
  overrideConfig: [
    ...sveltePlugin.configs["flat/base"],
    { files: ["**/*.ts"], languageOptions: { parser: ts.parser } },
    {
      files: ["**/*.svelte"],
      languageOptions: { parserOptions: { parser: ts.parser } },
    },
    {
      files: ["**/*.{ts,js,mjs,svelte}"],
      plugins: { aurora: { rules: { "kit-entry": kitEntryRule } } },
      rules: { "aurora/kit-entry": "error" },
    },
  ],
});

async function messages(rel: string, code: string) {
  const [result] = await eslint.lintText(code, {
    filePath: resolve(REPO, rel),
  });
  return (result?.messages ?? [])
    .filter((m) => m.ruleId === "aurora/kit-entry")
    .map((m) => m.message);
}

const svelte = (body: string) => `<script lang="ts">\n${body}\n</script>\n`;

describe("aurora/kit-entry", () => {
  it("names the entry for a deep import into the package an entry serves", async () => {
    const got = await messages(
      "src/routes/app/x/+page.svelte",
      svelte(
        "\timport ConfirmDialog from '../../../../packages/svelte/src/lib/components/ui/ConfirmDialog.svelte';\n\tvoid ConfirmDialog;",
      ),
    );
    expect(got).toEqual([
      expect.stringContaining("Import from `@aurora/svelte/confirm-dialog`"),
    ]);
  });

  it("catches a relative path into the kit as well", async () => {
    const got = await messages(
      "src/lib/components/admin/X.ts",
      'import { cn } from "../../../../packages/svelte/src/lib/utils.js";\nexport const x = cn;\n',
    );
    expect(got).toEqual([expect.stringContaining("`@aurora/svelte/utils`")]);
  });

  it("refuses an @aurora path that is not an entry", async () => {
    const got = await messages(
      "src/lib/components/admin/X.ts",
      [
        'import Button from "@aurora/svelte/button/button.svelte";',
        'import { toneStyle } from "@aurora/svelte/_shared/tone";',
        'import { Button as B } from "@aurora/svelte/button";',
        'import "@aurora/svelte/dropdown-menu/dropdown-menu.css";',
        "export { Button, toneStyle, B };",
        "",
      ].join("\n"),
    );
    expect(got).toEqual([
      expect.stringContaining(
        "`@aurora/svelte/button/button.svelte` is not an Aurora entry",
      ),
      expect.stringContaining(
        "`@aurora/svelte/_shared/tone` is not an Aurora entry",
      ),
    ]);
  });

  it("leaves the docs app's `$kit` aliases alone: they are not in the `@aurora/` namespace, so the rule has nothing to say about them", async () => {
    const code = [
      'import Stage from "$kit/handbuch/Stage.svelte";',
      'import { KitHeader } from "$kit-blocks";',
      "export { Stage, KitHeader };",
      "",
    ].join("\n");
    expect(
      await messages("src/lib/components/admin/X.stories.ts", code),
    ).toEqual([]);
    expect(
      await messages(
        "packages/svelte/src/lib/components/ui/X.stories.ts",
        code,
      ),
    ).toEqual([]);
    // App code has no such alias, so the app's own build rejects it; the lint
    // rule needs no carve-out and no special case for it.
    expect(await messages("src/lib/components/admin/X.ts", code)).toEqual([]);
  });

  it("calls a kit internal internal in app code, and lets tests and the app's tools reach it", async () => {
    const line = (up: string) =>
      `import { typeInto } from '${up}packages/svelte/src/lib/components/ui/smart-field/still.js';\nexport const t = typeInto;\n`;
    expect(
      await messages("src/lib/components/admin/X.ts", line("../../../../")),
    ).toEqual([expect.stringContaining("is internal to Aurora (typeInto)")]);
    expect(await messages("tests/unit/x.test.ts", line("../../"))).toEqual([]);
    expect(
      await messages(
        "tools/aurora-studio/specimens/parts/x.ts",
        line("../../../../"),
      ),
    ).toEqual([]);
  });

  it("keeps a package on relative paths, never its own package name", async () => {
    const got = await messages(
      "packages/svelte/src/lib/components/ui/badge/x.ts",
      'import { Button } from "@aurora/svelte/button";\nexport { Button };\n',
    );
    expect(got).toEqual([
      expect.stringContaining(
        "never by its package name `@aurora/svelte/button`",
      ),
    ]);
  });

  it("lets a package name the other package, and the app's mail layer name both", async () => {
    expect(
      await messages(
        "packages/svelte/src/lib/components/ui/badge/x.ts",
        'import { resolveMode } from "@aurora/tokens";\nexport { resolveMode };\n',
      ),
    ).toEqual([]);
    expect(
      await messages(
        "src/lib/mail/x.ts",
        'import { TONES } from "@aurora/svelte/tone/vocabulary";\nimport { TOKENS } from "@aurora/tokens/tokens";\nexport { TONES, TOKENS };\n',
      ),
    ).toEqual([]);
    expect(
      await messages(
        "src/lib/mail/x.ts",
        'import { TONES } from "../../../packages/svelte/src/lib/styles/tone.js";\nexport { TONES };\n',
      ),
    ).toEqual([expect.stringContaining("`@aurora/svelte/tone/vocabulary`")]);
  });

  it("does not check the kit site", async () => {
    expect(
      await messages(
        "apps/docs/src/lib/kit/foundations/x.ts",
        'import { CHIP_ROW } from "$lib/components/ui/chip-row-class.js";\nexport { CHIP_ROW };\n',
      ),
    ).toEqual([]);
  });
});
