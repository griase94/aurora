<script module lang="ts">
  import { EmailField } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "email-field",
    title: "EmailField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/email-field/EmailField.svelte",
    importFrom: "@aurora/svelte/email-field",
    importName: "EmailField",
    line: { en: "The e-mail address: typos caught, the domain completed", de: "Die E-Mail-Adresse: Tippfehler erkannt, die Domain ergänzt" },
    keywords: ["email", "e-mail", "mail", "address", "adresse", "domain", "typo", "smart", "field"],
    // The suggestion row every smart field shares (a typo's fix, a domain's
    // starters, an undo); the e-mail field shows it first.
    parts: ["smart-suggestion"],
    partSelectors: { "smart-suggestion": ".smart-sugg" },
    partNotes: {
      "smart-suggestion": {
        en: "SmartSuggestion is the offer under the field (outlined): here „gmail.com?“ for a typed „gmial.com“. EmailField, MoneyField, PostcodeCity and the smart DateField share it.",
        de: "SmartSuggestion ist das Angebot unter dem Feld (umrandet): hier „gmail.com?“ für ein getipptes „gmial.com“. EmailField, MoneyField, PostcodeCity und das smarte DateField teilen es.",
      },
    },
    stage: { mode: "inline", width: "narrow" },
    controls: {
      value: { type: "text", default: "julia.berger@gmial.com" },
      size: { type: "select", options: ["default", "hero"], default: "default" },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<FieldGroup label="E-Mail-Adresse" for="email">\n  {#snippet children({ describedBy, invalid })}\n    <EmailField id="email" name="email" value="${a["value"] ?? "julia.berger@gmial.com"}"${a["size"] && a["size"] !== "default" ? ` size="${a["size"]}"` : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} {describedBy} {invalid} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () => `import { FieldGroup } from "@aurora/svelte/field-group";`,
    a11y: {
      role: "textbox (type email) with a polite line under it that names a typo and offers the fix",
      focus: {
        en: "The one field ring; a suggested domain is taken with Tab or → at the end, and the line says what changed.",
        de: "Der eine Feld-Ring; eine vorgeschlagene Domain übernimmst du mit Tab oder → am Ende, und die Zeile sagt, was sich geändert hat.",
      },
      hit: { en: "44 px tall; 16 px type, so iOS never zooms.", de: "44 px hoch; 16-px-Schrift, damit iOS nie zoomt." },
      provedBy: ["packages/svelte/src/lib/components/ui/email-field/EmailField.test.ts", "packages/svelte/src/lib/components/ui/email-field/email-suggest.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div lang="de" class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="E-Mail-Adresse" for="sc-email" hint="Die Adresse, mit der du im Verein bist.">
      {#snippet children({ describedBy, invalid })}
        {#key `${a.value}-${a.size}`}
          <EmailField
            id="sc-email"
            name="email"
            value={String(a.value ?? "")}
            size={a.size as never}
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
