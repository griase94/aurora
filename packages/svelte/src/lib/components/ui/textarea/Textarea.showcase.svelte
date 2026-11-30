<script module lang="ts">
  import { Textarea } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { Input } from "../input/index.js";

  const REASON = "Der Beleg ist unleserlich. Bitte lad ihn noch einmal hoch, am besten als Foto bei Tageslicht.";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "textarea",
    title: "Textarea",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/textarea/textarea.svelte",
    importFrom: "@aurora/svelte/textarea",
    importName: "Textarea",
    tileShape: "tall",
    tileWidth: 360,
    line: { en: "The multi-line field that grows with its text", de: "Das mehrzeilige Feld, das mit seinem Text wächst" },
    keywords: ["textarea", "multiline", "text", "begründung", "notiz", "comment"],
    stage: { mode: "inline", width: "narrow" },
    // No rows control: where the browser sizes a field to its content,
    // rows sets no height (a dated gap on the Handbuch page), so the knob
    // changed nothing on the stage. Filled shows what the field does do.
    controls: {
      filled: { type: "boolean", default: false },
      invalid: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<FieldGroup label="Begründung" for="grund" hint="Anna sieht diesen Satz in ihrer Mail."${a["invalid"] ? ' error="Schreib kurz, warum."' : ""}>\n  {#snippet children({ describedBy, invalid })}\n    <Textarea id="grund" rows={3} aria-describedby={describedBy} aria-invalid={invalid}${a["disabled"] ? " disabled" : ""} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () => `import { FieldGroup } from "@aurora/svelte/field-group";`,
    rules: [
      {
        good: goodRows,
        bad: badOne,
        goodWhy: { en: "A Textarea for a reason: the whole sentence stays in view and the field grows with it.", de: "Ein Textarea für eine Begründung: der ganze Satz bleibt im Blick, das Feld wächst mit." },
        badWhy: { en: "An Input for a reason: the sentence runs out of sight sideways while it is written.", de: "Ein Input für eine Begründung: der Satz läuft beim Schreiben seitlich aus dem Blick." },
      },
    ],
    a11y: {
      role: "textbox (multiline)",
      focus: { en: "The one field focus ring, the same as Input.", de: "Der eine Feld-Fokusring, derselbe wie bei Input." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Begründung" for="sc-ta" hint="Anna sieht diesen Satz in ihrer Mail." error={a.invalid ? "Schreib kurz, warum." : undefined}>
      {#snippet children({ describedBy, invalid })}
        <Textarea id="sc-ta" rows={3} value={a.filled ? REASON : undefined} placeholder="Warum wurde die Auslage abgelehnt?" disabled={Boolean(a.disabled)} aria-describedby={describedBy} aria-invalid={invalid} />
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet goodRows()}<div class="w-64 max-w-full"><Textarea rows={3} value={REASON} aria-label="Begründung" /></div>{/snippet}
{#snippet badOne()}<div class="w-64 max-w-full"><Input value={REASON} aria-label="Begründung" /></div>{/snippet}
<!-- The wall shows the field grown with a written reason. -->
{#snippet tile()}{@render playground({ filled: true })}{/snippet}
