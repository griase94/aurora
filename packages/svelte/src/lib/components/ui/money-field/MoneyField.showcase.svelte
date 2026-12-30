<script module lang="ts">
  import { MoneyField } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "money-field",
    title: "MoneyField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/money-field/MoneyField.svelte",
    importFrom: "@aurora/svelte/money-field",
    importName: "MoneyField",
    line: { en: "An amount in euros, with sums typed straight in", de: "Ein Betrag in Euro, Summen direkt eingetippt" },
    keywords: ["money", "amount", "betrag", "euro", "cents", "sum", "rechnen", "smart", "field"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      cents: { type: "number", default: 2460, min: 0, step: 1, label: { en: "the amount in cents", de: "der Betrag in Cent" } },
      size: { type: "select", options: ["default", "strong", "hero"], default: "default" },
      calculate: { type: "boolean", default: true, label: { en: "sums (12,40 + 8,20)", de: "Summen (12,40 + 8,20)" } },
      pasteBeside: { type: "select", options: ["ask", "take"], default: "ask", label: { en: "a number beside a pasted amount", de: "eine Zahl neben einem eingefügten Betrag" } },
      groupCut: { type: "select", options: ["digits", "ask"], default: "digits", label: { en: "a deletion inside a group", de: "Löschen in einer Tausendergruppe" } },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<FieldGroup label="Betrag" for="betrag">\n  {#snippet children({ describedBy, invalid })}\n    <MoneyField id="betrag" name="betrag" cents={${Number(a["cents"] ?? 2460)}}${a["size"] && a["size"] !== "default" ? ` size="${a["size"]}"` : ""}${a["calculate"] === false ? " calculate={false}" : ""}${a["pasteBeside"] === "take" ? ' pasteBeside="take"' : ""}${a["groupCut"] === "ask" ? ' groupCut="ask"' : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} oncents={(c) => (betrag = c)} {describedBy} {invalid} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: (a) =>
      `import { FieldGroup } from "@aurora/svelte/field-group";\n// Integer cents, never a float.\nlet betrag = $state<number | null>(${Number(a["cents"] ?? 2460)});`,
    a11y: {
      role: "textbox (decimal) that formats on leave; a sum shows its working in the line under it",
      focus: {
        en: "The one field ring; typing + or − starts a sum, and leaving the field settles it to one amount.",
        de: "Der eine Feld-Ring; ein + oder − beginnt eine Summe, und beim Verlassen wird sie zu einem Betrag.",
      },
      hit: { en: "44 px tall; 16 px type, so iOS never zooms.", de: "44 px hoch; 16-px-Schrift, damit iOS nie zoomt." },
      provedBy: ["packages/svelte/src/lib/components/ui/money-field/MoneyField.test.ts", "packages/svelte/src/lib/components/ui/money-field/money-expr.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div lang="de" class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Betrag" for="sc-money" hint="Mehrere Belege? Einfach mit + rechnen.">
      {#snippet children({ describedBy, invalid })}
        {#key `${a.cents}-${a.size}-${a.calculate}`}
          <MoneyField
            id="sc-money"
            name="betrag"
            cents={Number(a.cents ?? 2460)}
            size={a.size as never}
            calculate={a.calculate !== false}
            pasteBeside={a.pasteBeside as never}
            groupCut={a.groupCut as never}
            readonly={Boolean(a.readonly)}
            disabled={Boolean(a.disabled)}
            {describedBy}
            {invalid}
          />
        {/key}
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
