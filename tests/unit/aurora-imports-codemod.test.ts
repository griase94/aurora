// @vitest-environment node
/**
 * The import codemod (scripts/codemods/aurora-imports.mjs) on planted
 * files: each import form an app file uses, the leftovers it must refuse to
 * guess, and a second run that changes nothing. It runs against the repo's
 * real entries, so a renamed export shows up here first.
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { buildPublicMap } from "../../scripts/codemods/aurora-exports.mjs";
import {
  createRewriter,
  rewriteFile,
  rewriteLine,
  rewriteStoryLines,
} from "../../scripts/codemods/aurora-imports.mjs";

const REPO = resolve(__dirname, "..", "..");
const rw = createRewriter(buildPublicMap(REPO));
const run = (rel: string, text: string) => rewriteFile(rel, text, rw);
const page = (body: string) => `<script lang="ts">\n${body}\n</script>\n`;
const ROUTE = "src/routes/app/x/+page.svelte";

describe("rewriteFile", () => {
  it("turns a family index import into its entry, names unchanged", () => {
    const r = run(
      ROUTE,
      page("\timport { Button } from '$lib/components/ui/button/index.js';"),
    );
    expect(r.text).toBe(
      page("\timport { Button } from '@aurora/svelte/button';"),
    );
  });

  it("turns a default import of a component file into a named import, aliased when the local name differs", () => {
    const r = run(
      ROUTE,
      page(
        [
          "\timport ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';",
          "\timport HeroDateField from '$lib/components/ui/date-field/DateField.svelte';",
        ].join("\n"),
      ),
    );
    expect(r.text).toBe(
      page(
        [
          "\timport { ConfirmDialog } from '@aurora/svelte/confirm-dialog';",
          "\timport { DateField as HeroDateField } from '@aurora/svelte/date-field';",
        ].join("\n"),
      ),
    );
  });

  it("sends a module-script export to the family that hands it out", () => {
    const r = run(
      ROUTE,
      page(
        "\timport { formatMoney } from '$lib/components/ui/money/money.svelte';",
      ),
    );
    expect(r.text).toContain(
      "import { formatMoney } from '@aurora/svelte/money-display';",
    );
  });

  it("splits one import across the entries its names come from, and merges imports of one entry", () => {
    const r = run(
      "src/lib/components/admin/x.ts",
      [
        'import { CARD_SURFACE } from "$lib/components/ui/card-class.js";',
        'import { LEDGER_PILL, CARD_PAD } from "../ui/list-status-track.js";',
        'import { type Tone, toneStyle } from "$lib/components/ui/_shared/tone.js";',
        "",
      ].join("\n"),
    );
    // list-status-track has no CARD_PAD: the second import is left whole.
    expect(r.leftovers.map((l) => l.why)).toEqual(["not public: CARD_PAD"]);
    expect(r.text).toContain(
      'import { CARD_SURFACE } from "@aurora/svelte/classes";',
    );
    // The vocabulary's own entry, server-safe, where the names are
    // declared; `/tone` hands them on beside the glyphs.
    expect(r.text).toContain(
      'import { type Tone, toneStyle } from "@aurora/svelte/tone/vocabulary";',
    );
  });

  it("merges two imports that land in one entry", () => {
    const r = run(
      "src/lib/components/admin/x.ts",
      [
        'import { CARD_SURFACE } from "$lib/components/ui/card-class.js";',
        'import { LEDGER_PILL } from "$lib/components/ui/list-status-track.js";',
        "",
      ].join("\n"),
    );
    expect(r.text).toBe(
      'import { CARD_SURFACE, LEDGER_PILL } from "@aurora/svelte/classes";\n',
    );
  });

  it("prints a long import over lines, without a trailing comma in a .svelte file", () => {
    const r = run(
      ROUTE,
      page(
        "\timport { EntityRow, EntityList, RowActionsMenu, KEBAB_TRIGGER, type EntityRowProps } from '$lib/components/ui/entity-row/index.js';",
      ),
    );
    expect(r.text).toBe(
      page(
        [
          "\timport {",
          "\t\tEntityRow,",
          "\t\tEntityList,",
          "\t\tRowActionsMenu,",
          "\t\tKEBAB_TRIGGER,",
          "\t\ttype EntityRowProps",
          "\t} from '@aurora/svelte/entity-row';",
        ].join("\n"),
      ),
    );
  });

  it("keeps `import type` and namespace imports", () => {
    const r = run(
      "src/lib/x.ts",
      [
        'import type { ListQueryState } from "$lib/engines/query/types.js";',
        'import * as Dialog from "$lib/components/ui/dialog/index.js";',
        "",
      ].join("\n"),
    );
    expect(r.text).toBe(
      [
        'import type { ListQueryState } from "@aurora/svelte/query";',
        'import * as Dialog from "@aurora/svelte/dialog";',
        "",
      ].join("\n"),
    );
  });

  it("rewrites dynamic imports, typeof import() and a family stylesheet", () => {
    const r = run(
      ROUTE,
      page(
        [
          "\ttype F = typeof import('$lib/components/ui/email-field/index.js').EmailField;",
          "\tconst m = import('$lib/components/ui/iban-field/index.js');",
          "\timport '$lib/components/ui/dropdown-menu/dropdown-menu.css';",
        ].join("\n"),
      ),
    );
    expect(r.text).toBe(
      page(
        [
          "\ttype F = typeof import('@aurora/svelte/email-field').EmailField;",
          "\tconst m = import('@aurora/svelte/iban-field');",
          "\timport '@aurora/svelte/dropdown-menu/dropdown-menu.css';",
        ].join("\n"),
      ),
    );
  });

  it("spells out `export *` from a deep file as named re-exports of its entry", () => {
    const r = run(
      "src/lib/domain/x.ts",
      'export * from "$lib/engines/date/zone.js";\n',
    );
    expect(r.text).toMatch(
      /^export \{ [^}]*todayIn[^}]* \} from "@aurora\/svelte\/date";\n$/,
    );
  });

  it("leaves what no entry hands out, and says so", () => {
    const text = page(
      [
        "\timport DateCalendar from '$lib/components/ui/date-field/DateCalendar.svelte';",
        "\timport { typeInto } from '$lib/components/ui/smart-field/still.js';",
      ].join("\n"),
    );
    const r = run("tools/aurora-studio/specimens/X.svelte", text);
    expect(r.text).toBe(text);
    expect(r.leftovers.map((l) => l.why)).toEqual([
      "not public: default (DateCalendar)",
      "not public: typeInto",
    ]);
  });

  it("does not touch a non-kit import or one already on an entry, so a second run is a no-op", () => {
    const text = page(
      [
        "\timport { Button } from '@aurora/svelte/button';",
        "\timport Foo from '$lib/components/admin/Foo.svelte';",
        "\timport { berlinYmd } from '$lib/domain/year.js';",
      ].join("\n"),
    );
    expect(run(ROUTE, text).text).toBe(text);
    const once = run(
      ROUTE,
      page("\timport { Input } from '$lib/components/ui/input/index.js';"),
    ).text;
    expect(run(ROUTE, once).text).toBe(once);
  });
});

describe("docs import lines", () => {
  it("rewrite a $lib line to its entry and leave other lines alone", () => {
    expect(
      rewriteLine(
        ROUTE,
        'import { Button } from "$lib/components/ui/button/index.js";',
        rw,
      ),
    ).toBe('import { Button } from "@aurora/svelte/button";');
    expect(
      rewriteLine(ROUTE, 'import X from "$lib/components/admin/X.svelte";', rw),
    ).toBe('import X from "$lib/components/admin/X.svelte";');
    expect(
      rewriteLine(
        ROUTE,
        'import { Gone } from "$lib/components/ui/button/index.js";',
        rw,
      ),
    ).toBeNull();
  });

  it("decode an attribute line's entities and print it as an expression, not as HTML", () => {
    const story =
      '<PageHeader name="FormFooter" importLine="import FormFooter from &quot;$lib/components/ui/FormFooter.svelte&quot;;" />';
    expect(
      rewriteStoryLines(
        "packages/svelte/src/lib/components/ui/FormFooter.stories.svelte",
        story,
        rw,
      ).text,
    ).toBe(
      `<PageHeader name="FormFooter" importLine={'import { FormFooter } from "@aurora/svelte/form-footer";'} />`,
    );
  });

  it("leave an example line in a comment as it is", () => {
    const story =
      ' * `importLine="import { X } from …"` hands the block the component X';
    expect(
      rewriteStoryLines("src/lib/components/admin/X.stories.svelte", story, rw)
        .text,
    ).toBe(story);
  });
});
