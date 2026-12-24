<script module lang="ts">
  import * as Field from "../field/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { NumberField, type NumberFieldSteppers } from "./index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "number-field",
    title: "NumberField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/number-field/NumberField.svelte",
    importFrom: "@aurora/svelte/number-field",
    importName: "NumberField",
    line: { en: "A number as the reader's language writes it, with step buttons that fit the pointer" },
    keywords: ["number", "quantity", "stepper", "spinner", "percent", "unit", "hours", "zahl", "menge"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      steppers: { type: "select", options: ["auto", "trailing", "split", "stacked", "none"], default: "auto" },
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      unit: { type: "text", default: "h" },
      invalid: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<Field.Root name="hours">\n  <Field.Label>Hours</Field.Label>\n  <NumberField bind:value={hours} min={0} max={24} step={0.25}${a["unit"] ? ` unit="${a["unit"]}"` : ""}${a["steppers"] && a["steppers"] !== "auto" ? ` steppers="${a["steppers"]}"` : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["invalid"] ? " invalid" : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} />\n</Field.Root>`,
    codeScript: () => `import * as Field from "@aurora/svelte/field";\n\nlet hours = $state<number | null>(1.5);`,
    demos: [
      {
        id: "kinds",
        title: { en: "A quantity, a percentage, a rate and a temperature" },
        note: { en: "Each is as wide as its number. Only the field that takes a negative number shows the sign key to a finger." },
        render: kinds,
      },
    ],
    a11y: {
      role: "spinbutton",
      focus: { en: "The one focus ring, on the frame. The step buttons are out of the tab order: the arrow keys do the same." },
      hit: { en: "44 px targets under a finger, one on each side of the number." },
      provedBy: ["packages/svelte/src/lib/components/ui/number-field/NumberField.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Field.Root name="hours">
      <Field.Label>Hours</Field.Label>
      <NumberField
        value={1.5}
        min={0}
        max={24}
        step={0.25}
        unit={String(a["unit"] ?? "h")}
        steppers={(a["steppers"] ?? "auto") as NumberFieldSteppers}
        size={(a["size"] ?? "md") as "md"}
        invalid={a["invalid"] ? true : undefined}
        readonly={Boolean(a["readonly"])}
        disabled={Boolean(a["disabled"])}
      />
    </Field.Root>
  </div>
{/snippet}
{#snippet tile()}{@render playground({})}{/snippet}
{#snippet kinds()}
  <div class="form-rows flex w-full max-w-sm flex-col {CARD_SURFACE} p-4">
    <Field.Root><Field.Label>Guests</Field.Label><NumberField value={12} min={1} max={80} step={1} /></Field.Root>
    <Field.Root><Field.Label>Discount</Field.Label><NumberField value={0.15} min={0} max={1} format={{ style: "percent" }} /></Field.Root>
    <Field.Root><Field.Label>Power used</Field.Label><NumberField value={1234.5} min={0} unit="kWh" /></Field.Root>
    <Field.Root><Field.Label>Temperature</Field.Label><NumberField value={-4} min={-40} max={60} unit="°C" /></Field.Root>
  </div>
{/snippet}
