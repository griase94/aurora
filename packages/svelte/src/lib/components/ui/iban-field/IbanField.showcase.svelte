<script module lang="ts">
  import { IbanField } from "./index.js";
  import { demoResolveBank } from "./demo-banks.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  /** The specimen's bank lookup: a handful of demo banks, never a product's data. */
  const resolveBank = demoResolveBank();

  export const entry: ShowcaseEntry = {
    id: "iban-field",
    title: "IbanField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/iban-field/IbanField.svelte",
    importFrom: "@aurora/svelte/iban-field",
    importName: "IbanField",
    parts: ["iban-text"],
    // Kit facts' summary runs to 45 words; the page header takes 32 at most.
    summary: {
      en: "The IBAN field: groups of four form by themselves, a character that cannot stand there is refused, the bank names itself, and a wrong IBAN is caught, never guessed.",
      de: "Das IBAN-Feld: Vierergruppen bilden sich von selbst, ein Zeichen, das dort nicht stehen kann, wird abgewiesen, die Bank nennt sich selbst, und eine falsche IBAN fällt auf, ohne zu raten.",
    },
    line: { en: "The IBAN: grouped, checked as it is typed, the bank named", de: "Die IBAN: gruppiert, beim Tippen geprüft, die Bank genannt" },
    keywords: ["iban", "bank", "konto", "account", "sepa", "erstattung", "smart", "field"],
    stage: { mode: "inline", width: "narrow" },
    // A grouped IBAN needs about 22rem to read whole; at the default 150 px
    // the strip's cells clipped it to „DE8…“.
    strip: { prop: "size", minWidth: "24rem" },
    controls: {
      value: { type: "text", default: "DE89370400440532013000" },
      size: { type: "select", options: ["default", "hero"], default: "default" },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<FieldGroup label="IBAN" for="iban">\n  {#snippet children({ describedBy, invalid })}\n    <IbanField id="iban" name="iban" value="${a["value"] ?? "DE89370400440532013000"}"${a["size"] && a["size"] !== "default" ? ` size="${a["size"]}"` : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} {resolveBank} {describedBy} {invalid} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () =>
      `import { FieldGroup } from "@aurora/svelte/field-group";\nimport type { ResolveBank } from "@aurora/svelte/iban-field";\n// The product's own bank lookup; core ships no bank data.\nconst resolveBank: ResolveBank = async () => "unknown";`,
    a11y: {
      role: "textbox in groups of four, with a polite line that names the bank or the one wrong digit",
      focus: {
        en: "The one field ring; the number pad comes up on touch while the account part is all digits.",
        de: "Der eine Feld-Ring; auf Touch-Geräten kommt der Ziffernblock, solange der Kontoteil nur Ziffern hat.",
      },
      hit: { en: "44 px tall; 16 px type, so iOS never zooms.", de: "44 px hoch; 16-px-Schrift, damit iOS nie zoomt." },
      provedBy: ["packages/svelte/src/lib/components/ui/iban-field/IbanField.test.ts", "packages/svelte/src/lib/components/ui/iban-field/iban.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <!-- A width of its own, as on its Handbook page: in a strip cell the card
       shrank to the input's intrinsic width and clipped the IBAN. -->
  <div lang="de" class="w-[24rem] max-w-full {CARD_SURFACE} p-4">
    <FieldGroup label="IBAN" for="sc-iban" hint="Für die Erstattung auf dein Konto.">
      {#snippet children({ describedBy, invalid })}
        {#key `${a.value}-${a.size}`}
          <IbanField
            id="sc-iban"
            name="iban"
            value={String(a.value ?? "")}
            size={a.size as never}
            readonly={Boolean(a.readonly)}
            disabled={Boolean(a.disabled)}
            {resolveBank}
            {describedBy}
            {invalid}
          />
        {/key}
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
