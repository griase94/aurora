<script module lang="ts">
  import { FieldGroup } from "./index.js";
  import { Input } from "../input/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { IBAN_ZU_KURZ } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "field-group",
    title: "FieldGroup",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/field-group/FieldGroup.svelte",
    importFrom: "@aurora/svelte/field-group",
    importName: "FieldGroup",
    line: { en: "Label, field, hint and error, wired as one", de: "Label, Feld, Hinweis und Fehler in einem" },
    keywords: ["form", "field", "label", "hint", "error", "validation", "optional", "feld"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      label: { type: "text", default: "Verwendungszweck" },
      hint: { type: "text", default: "Steht später auf dem Kontoauszug." },
      error: { type: "text", default: "" },
      optional: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<FieldGroup label="${a["label"] ?? "Verwendungszweck"}" for="zweck"${a["hint"] ? ` hint="${a["hint"]}"` : ""}${a["error"] ? ` error="${a["error"]}"` : ""}${a["optional"] ? " optional" : ""}>\n  {#snippet children({ describedBy, invalid })}\n    <Input id="zweck" aria-describedby={describedBy} aria-invalid={invalid} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () => `import { Input } from "@aurora/svelte/input";`,
    demos: [
      {
        id: "error",
        title: { en: "The error replaces the hint and names the fix", de: "Der Fehler ersetzt den Hinweis und nennt die Lösung" },
        note: { en: "Edge, icon and sentence together, so the state never rests on red alone.", de: "Kante, Symbol und Satz zusammen, damit der Zustand nie nur an Rot hängt." },
        render: err,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "`optional` marks the one field that may stay empty, with a quiet word beside the label.", de: "`optional` markiert das eine Feld, das leer bleiben darf, mit einem leisen Wort neben dem Label." },
        badWhy: { en: "A typed „(optional)“ or `*` in the label: read aloud as part of the name, and the next form types it differently.", de: "Ein getipptes „(optional)“ oder `*` im Label: wird als Teil des Namens vorgelesen, und das nächste Formular tippt es anders." },
      },
    ],
    a11y: {
      role: "label + control; the hint or the error is the control's description",
      focus: { en: "The control inside takes focus; the error is announced with it.", de: "Das Feld darin bekommt den Fokus; der Fehler wird mit angesagt." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup
      label={String(a.label || "Verwendungszweck")}
      for="sc-fg"
      hint={a.hint ? String(a.hint) : undefined}
      error={a.error ? String(a.error) : undefined}
      optional={Boolean(a.optional)}
    >
      {#snippet children({ describedBy, invalid })}<Input id="sc-fg" placeholder="z. B. Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet iban(id: string)}
  <FieldGroup label="IBAN" for={id} hint="Für die Erstattung deiner Auslagen." error={IBAN_ZU_KURZ.error}>
    {#snippet children({ describedBy, invalid })}<Input {id} value={IBAN_ZU_KURZ.value} placeholder={IBAN_ZU_KURZ.placeholder} aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}
  </FieldGroup>
{/snippet}
{#snippet err()}<div class="w-full max-w-sm {CARD_SURFACE} p-4">{@render iban("sc-fg-iban")}</div>{/snippet}
<!-- The wall shows what the group adds: a hint and an error under one label,
     for a value that is there (an empty field cannot be "21 long"). -->
{#snippet tile()}<div class="w-full {CARD_SURFACE} p-4">{@render iban("sc-fg-tile")}</div>{/snippet}
{#snippet ruleDo()}
  <div class="w-full max-w-sm {CARD_SURFACE} p-4">
    <FieldGroup label="Notiz" for="sc-fg-do" optional>
      {#snippet children({ describedBy, invalid })}<Input id="sc-fg-do" aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-full max-w-sm {CARD_SURFACE} p-4">
    <FieldGroup label="Notiz (optional)" for="sc-fg-dont">
      {#snippet children({ describedBy, invalid })}<Input id="sc-fg-dont" aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
