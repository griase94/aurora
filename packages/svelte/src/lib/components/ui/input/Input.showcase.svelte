<script module lang="ts">
  import { Input } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "input",
    title: "Input",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/input/input.svelte",
    importFrom: "@aurora/svelte/input",
    importName: "Input",
    line: { en: "The one text field baseline", de: "Die eine Grundlinie für Textfelder" },
    keywords: ["text", "field", "form", "email", "search", "eingabe", "invalid"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      label: { type: "text", default: "Verwendungszweck" },
      placeholder: { type: "text", default: "z. B. Beitrag 2026" },
      invalid: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<FieldGroup label="${a["label"] ?? "Verwendungszweck"}" for="zweck"${a["invalid"] ? ' error="Sag kurz, wofür das Geld war."' : ""}>\n  {#snippet children({ describedBy, invalid })}\n    <Input id="zweck" placeholder="${a["placeholder"] ?? "z. B. Beitrag 2026"}" aria-describedby={describedBy} aria-invalid={invalid}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () => `import { FieldGroup } from "@aurora/svelte/field-group";`,
    demos: [
      {
        id: "form",
        title: { en: "Inside FieldGroup: label, optional, hint", de: "In FieldGroup: Label, optional, Hinweis" },
        note: { en: "No asterisks: the optional field says so in a quiet word, and the hint sits under the field.", de: "Keine Sternchen: das optionale Feld sagt es in einem leisen Wort, der Hinweis steht unter dem Feld." },
        render: form,
      },
    ],
    matrix: { prop: "value", rows: ["empty", "filled"], states: ["rest", "hover", "focus", "invalid", "disabled"], cell },
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "A visible label above the field (FieldGroup), with the example as a placeholder: the name stays while the person types.", de: "Ein sichtbares Label über dem Feld (FieldGroup), das Beispiel als Platzhalter: Der Name bleibt, während man tippt." },
        badWhy: { en: "The placeholder as the only label: it is gone with the first letter, too faint to read, and a screen reader may not say it.", de: "Der Platzhalter als einziges Label: Er ist mit dem ersten Buchstaben weg, zu blass zum Lesen, und ein Screenreader sagt ihn womöglich nicht." },
      },
    ],
    a11y: {
      role: "textbox",
      focus: {
        en: "The one focus ring; an invalid field keeps its critical edge and icon, and shows ring and edge together while focused.",
        de: "Der eine Fokusring; ein ungültiges Feld behält Kante und Symbol und zeigt beim Fokus Ring und Kante zusammen.",
      },
      hit: { en: "44 px tall on every viewport; 16 px type, so iOS never zooms.", de: "44 px hoch auf jedem Viewport; 16-px-Schrift, damit iOS nie zoomt." },
      provedBy: ["tests/unit/control-height-canon.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label={String(a.label || "Verwendungszweck")} for="sc-input" error={a.invalid ? "Sag kurz, wofür das Geld war." : undefined}>
      {#snippet children({ describedBy, invalid })}
        <Input
          id="sc-input"
          value={a.readonly ? "Beitrag 2026" : undefined}
          placeholder={String(a.placeholder ?? "")}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          readonly={Boolean(a.readonly)}
          disabled={Boolean(a.disabled)}
        />
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet cell(v: string, s: string)}
  <Input class="w-44" value={v === "filled" ? "Beitrag 2026" : ""} placeholder="Verwendungszweck" aria-invalid={s === "invalid" ? true : undefined} disabled={s === "disabled"} aria-label="Verwendungszweck" />
{/snippet}
{#snippet form()}
  <div class="flex w-full max-w-sm flex-col gap-4 {CARD_SURFACE} p-4">
    <FieldGroup label="Vorname" for="sc-v" required>
      {#snippet children({ describedBy })}<Input id="sc-v" value="Anna" required aria-describedby={describedBy} />{/snippet}
    </FieldGroup>
    <FieldGroup label="Telefon" for="sc-t" optional hint="Nur für Rückfragen zur Auslage.">
      {#snippet children({ describedBy })}<Input id="sc-t" type="tel" aria-describedby={describedBy} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
<!-- The wall shows a filled, read-only field: the empty "Verwendungszweck"
     state is FieldGroup's and Label's tile too. -->
{#snippet tile()}{@render playground({ label: "Verwendungszweck", placeholder: "", readonly: true })}{/snippet}
{#snippet ruleDo()}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Verwendungszweck" for="sc-input-rule">
      {#snippet children({ describedBy, invalid })}<Input id="sc-input-rule" placeholder="z. B. Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-full {CARD_SURFACE} p-4">
    <Input placeholder="Verwendungszweck" aria-label="Verwendungszweck" />
  </div>
{/snippet}
