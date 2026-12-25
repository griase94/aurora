<script module lang="ts">
  import * as Fieldset from "./index.js";
  import * as Field from "../field/index.js";
  import { Input } from "../input/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "fieldset",
    title: "Fieldset",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/fieldset/FieldsetRoot.svelte",
    importFrom: "@aurora/svelte/fieldset",
    importName: "Fieldset",
    importNamespace: true,
    parts: ["fieldset-legend"],
    line: { en: "Several controls that answer one question, or a section of a long form" },
    keywords: ["fieldset", "legend", "group", "section", "form section"],
    stage: { mode: "inline", width: "narrow" },
    tileShape: "tall",
    controls: {
      variant: { type: "select", options: ["group", "section"], default: "group" },
      heading: {
        type: "select",
        options: ["title", "caps", "lead"],
        default: "title",
        only: { key: "variant", is: "section", why: { en: "only a section has a heading" } },
      },
      error: { type: "boolean", default: false, label: { en: "group error" } },
    },
    playground,
    tile,
    code: (a) =>
      `<Fieldset.Root variant="${a["variant"] ?? "group"}"${a["variant"] === "section" && (a["heading"] ?? "title") !== "title" ? ` heading="${a["heading"]}"` : ""}${a["error"] ? ' error="The postcode does not match the city."' : ""}>\n  <Fieldset.Legend>Home address</Fieldset.Legend>\n  <Field.Root name="postcode" width="xs">\n    <Field.Label>Postcode</Field.Label>\n    <Input />\n  </Field.Root>\n  <Field.Root name="city">\n    <Field.Label>City</Field.Label>\n    <Input />\n  </Field.Root>\n</Fieldset.Root>`,
    codeScript: () => `import * as Field from "@aurora/svelte/field";\nimport { Input } from "@aurora/svelte/input";`,
    a11y: {
      role: "group (fieldset), named by its legend; a section's legend holds a heading",
      focus: { en: "Not focusable itself." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Fieldset.Root
      variant={(a.variant as never) ?? "group"}
      heading={a.heading as never}
      error={a.error ? "The postcode does not match the city." : undefined}
    >
      <Fieldset.Legend>Home address</Fieldset.Legend>
      <Field.Root name="postcode" width="xs">
        <Field.Label>Postcode</Field.Label>
        <Input autocomplete="postal-code" />
      </Field.Root>
      <Field.Root name="city">
        <Field.Label>City</Field.Label>
        <Input autocomplete="address-level2" />
      </Field.Root>
    </Fieldset.Root>
  </div>
{/snippet}
{#snippet tile()}{@render playground({})}{/snippet}
