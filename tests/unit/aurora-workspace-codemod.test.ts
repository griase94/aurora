// @vitest-environment node
/**
 * The workspace move's path codemod (scripts/codemods/aurora-workspace.mjs):
 * where each old path went, how a specifier that no longer lands is
 * written again, that code samples keep their text, and that the repo has
 * nothing left to repath.
 */
import { describe, expect, it } from "vitest";
import {
  KEEP_MARK,
  moved,
  oldPlace,
  respecify,
  rewritePaths,
  rewriteSpecifiers,
  run,
  sampleRanges,
} from "../../scripts/codemods/aurora-workspace.mjs";

describe("the move table", () => {
  it("sends each kit root to its package, and back", () => {
    const pairs: [string, string][] = [
      [
        "src/lib/components/ui/button/button.svelte",
        "packages/svelte/src/lib/components/ui/button/button.svelte",
      ],
      [
        "src/lib/engines/query/codec.ts",
        "packages/svelte/src/lib/engines/query/codec.ts",
      ],
      ["src/lib/utils.ts", "packages/svelte/src/lib/utils.ts"],
      ["src/lib/aurora/sveltekit.ts", "packages/svelte/src/lib/sveltekit.ts"],
      ["src/lib/themes/aurora.css", "packages/tokens/src/lib/aurora.css"],
      ["src/lib/themes/index.ts", "packages/tokens/src/lib/index.ts"],
    ];
    for (const [from, to] of pairs) {
      expect(moved(from), from).toBe(to);
      expect(oldPlace(to), to).toBe(from);
    }
  });

  it("leaves what stayed in the app where it is", () => {
    expect(moved("src/lib/themes/aurora-mail.ts")).toBeNull();
    expect(moved("src/lib/components/admin/Sidebar.svelte")).toBeNull();
    expect(moved("src/lib/utilsx/a.ts")).toBeNull();
    expect(oldPlace("src/lib/mail/theme.ts")).toBe("src/lib/mail/theme.ts");
  });
});

describe("respecify", () => {
  const BUTTON = "packages/svelte/src/lib/components/ui/button/button.svelte";

  it("writes a package file's `$lib` import of its own package relatively", () => {
    expect(respecify(BUTTON, "$lib/utils.js")).toBe("../../../utils.js");
    expect(respecify(BUTTON, "$lib/components/ui/gate-line/index.js")).toBe(
      "../gate-line/index.js",
    );
  });

  it("keeps `$lib` for what stayed in the app, and every specifier that lands", () => {
    expect(respecify(BUTTON, "$lib/kit/fixtures/verein.js")).toBeNull();
    expect(respecify(BUTTON, "./index.js")).toBeNull();
    expect(respecify(BUTTON, "bits-ui")).toBeNull();
  });

  it("writes an app file's import of a kit internal as a path into the package", () => {
    expect(
      respecify(
        "tests/unit/x.test.ts",
        "$lib/components/ui/smart-field/still.js",
      ),
    ).toBe("../../packages/svelte/src/lib/components/ui/smart-field/still.js");
  });
});

describe("code samples", () => {
  const file = "src/lib/kit/start/x.ts";

  it("leaves an import spelled inside a template or a string alone", () => {
    const text = [
      "const sample = `<script>",
      '\timport { Button } from "$lib/components/ui/button/index.js";',
      "</script>`;",
      "const fixture = \"\\tconst m = import('$lib/components/ui/iban-field/index.js');\";",
      'import { cn } from "$lib/utils.js";',
      "",
    ].join("\n");
    const out = rewriteSpecifiers(file, text)!;
    expect(out).toContain(
      'import { Button } from "$lib/components/ui/button/index.js";',
    );
    expect(out).toContain("import('$lib/components/ui/iban-field/index.js')");
    expect(out).toContain(
      'import { cn } from "../../../../packages/svelte/src/lib/utils.js";',
    );
  });

  it("finds template bodies around `${}` holes, and MDX fences", () => {
    const ts = "const a = `x${'y'}z`;";
    expect(sampleRanges(ts, false).map(([a, b]) => ts.slice(a, b + 1))).toEqual(
      ["`x$", "'y'", "}z`"],
    );
    const mdx =
      "import X from './x';\n\n```svelte\nimport Y from '$lib/y';\n```\n";
    const [fence] = sampleRanges(mdx, true);
    expect(mdx.slice(fence![0], fence![1])).toContain("import Y");
    expect(mdx.slice(fence![0], fence![1])).not.toContain("import X");
  });
});

describe("rewritePaths", () => {
  it("repaths prose and configs once, and keeps a marked line", () => {
    const text = [
      "see src/lib/components/ui/button/button.svelte:12",
      '@import "../src/lib/styles/fonts.css";',
      `const legacy = "src/lib/components/ui/"; // ${KEEP_MARK}`,
    ].join("\n");
    const once = rewritePaths(text)!;
    expect(once).toBe(
      [
        "see packages/svelte/src/lib/components/ui/button/button.svelte:12",
        '@import "../packages/svelte/src/lib/styles/fonts.css";',
        `const legacy = "src/lib/components/ui/"; // ${KEEP_MARK}`,
      ].join("\n"),
    );
    expect(rewritePaths(once)).toBeNull();
  });
});

describe("the repo", () => {
  it("has nothing left to repath", () => {
    expect(run({ write: false })).toEqual([]);
  }, 60_000);
});
