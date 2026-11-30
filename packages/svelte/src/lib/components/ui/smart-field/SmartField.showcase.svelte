<script module lang="ts">
  import { SmartField } from "./index.js";
  import SmartMoment from "./SmartMoment.svelte";
  import { memberNoMask, validateMemberNo } from "./demo-masks.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "smart-field",
    title: "SmartField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/smart-field/SmartField.svelte",
    importFrom: "@aurora/svelte/smart-field",
    importName: "SmartField",
    // Kit facts' summary runs to 33 words; the page header takes 32 at most.
    summary: {
      en: "The shell every smart input is built from: structure forms itself, the caret never jumps, an impossible character is refused with a small gesture, and a right value blooms.",
      de: "Die Hülle, aus der jedes smarte Feld gebaut ist: die Struktur formt sich selbst, der Cursor springt nie, ein unmögliches Zeichen wird mit einer kleinen Geste abgewiesen, und ein richtiger Wert blüht auf.",
    },
    line: { en: "The engine under every smart field: mask, refusal, ring and check", de: "Der Motor unter jedem smarten Feld: Maske, Abweisung, Ring und Haken" },
    keywords: ["smart", "field", "mask", "validate", "ring", "refusal", "foundation", "mitgliedsnummer"],
    // FieldLine is the one line under a smart field (FieldGroup draws it once
    // a smart field sits inside); SmartStill and SmartMoment freeze a moment
    // of the field for a specimen page, and are never app code.
    parts: ["field-line", "smart-still", "smart-moment"],
    partSelectors: { "field-line": "[data-smart-line]", "smart-still": "[data-smart-still]" },
    partNotes: {
      "field-line": {
        en: "FieldLine is the one line under the field (outlined): the hint at rest, then what the field has to say, in one place with one stable id.",
        de: "FieldLine ist die eine Zeile unter dem Feld (umrandet): in Ruhe der Hinweis, dann was das Feld zu sagen hat, an einem Ort mit einer festen id.",
      },
      "smart-still": {
        en: "SmartStill freezes one moment of a real field (outlined, in the moments below): it types through the engine and holds the ring, the ghost or a refused key still. A specimen still, never app code.",
        de: "SmartStill friert einen Moment eines echten Felds ein (umrandet, in den Momenten unten): es tippt durch den Motor und hält Ring, Geist oder abgewiesene Taste fest. Ein Standbild für Musterseiten, nie App-Code.",
      },
      "smart-moment": {
        en: "SmartMoment is one captioned still in a sheet of moments (outlined, below): the caption names the moment and how to reach it. For specimen pages only.",
        de: "SmartMoment ist ein beschrifteter Standbild-Moment in einem Bogen (umrandet, unten): die Beschriftung nennt den Moment und wie man hinkommt. Nur für Musterseiten.",
      },
    },
    stage: { mode: "inline", width: "narrow" },
    controls: {
      value: { type: "text", default: "20260718" },
      size: { type: "select", options: ["default", "pair", "hero"], default: "default" },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<FieldGroup label="Mitgliedsnummer" for="mitgliedsnummer">\n  {#snippet children({ describedBy, invalid })}\n    <SmartField id="mitgliedsnummer" name="mitgliedsnummer" value="${a["value"] ?? "20260718"}"${a["size"] && a["size"] !== "default" ? ` size="${a["size"]}"` : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} numeric mask={memberNoMask} validate={validateMemberNo} {describedBy} {invalid} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () =>
      `import { FieldGroup } from "@aurora/svelte/field-group";\n// A product field brings its own mask and validate; the Handbuch's demo masks are not exported.\nimport { plainMask, type Validation } from "@aurora/svelte/smart-field";\nconst memberNoMask = plainMask;\nconst validateMemberNo = (raw: string): Validation<string> => (raw.length === 8 ? { verdict: "valid", canonical: raw } : { verdict: "empty", progress: raw.length / 8 });`,
    demos: [
      {
        id: "moments",
        title: { en: "Three moments, held still", de: "Drei Momente, festgehalten" },
        note: {
          en: "The same field typed through its engine and frozen: the ring filling, a refused key, the check.",
          de: "Dasselbe Feld, durch seinen Motor getippt und angehalten: der Ring füllt sich, eine abgewiesene Taste, der Haken.",
        },
        render: moments,
      },
    ],
    a11y: {
      role: "textbox with a polite line under it; a refused key is said once, never typed",
      focus: {
        en: "The one field ring; the charge ring at the trailing edge fills as the value completes and turns into the check.",
        de: "Der eine Feld-Ring; der Ladering am Ende füllt sich, während der Wert vollständig wird, und wird zum Haken.",
      },
      hit: { en: "44 px tall; 16 px type, so iOS never zooms.", de: "44 px hoch; 16-px-Schrift, damit iOS nie zoomt." },
      provedBy: ["packages/svelte/src/lib/components/ui/smart-field/SmartField.test.ts", "packages/svelte/src/lib/components/ui/smart-field/edit-model.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div lang="de" class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Mitgliedsnummer" for="sc-smart" hint="Acht Ziffern, wie auf dem Ausweis.">
      {#snippet children({ describedBy, invalid })}
        {#key `${a.value}-${a.size}`}
          <SmartField
            id="sc-smart"
            name="mitgliedsnummer"
            value={String(a.value ?? "")}
            size={a.size as never}
            readonly={Boolean(a.readonly)}
            disabled={Boolean(a.disabled)}
            numeric
            mask={memberNoMask}
            validate={validateMemberNo}
            {describedBy}
            {invalid}
          />
        {/key}
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet memberField(id: string)}
  <FieldGroup label="Mitgliedsnummer" for={id} hint="Acht Ziffern, wie auf dem Ausweis.">
    {#snippet children({ describedBy, invalid })}
      <SmartField {id} name={id} numeric mask={memberNoMask} validate={validateMemberNo} {describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
{/snippet}
{#snippet moments()}
  <div lang="de" class="grid w-full grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-x-6 gap-y-5 {CARD_SURFACE} p-4">
    <SmartMoment title="Typing: the ring fills" how="Typed 2026, four of eight digits." type="2026">
      {@render memberField("sc-sm-ring")}
    </SmartMoment>
    <SmartMoment title="A refused key, mid-pop" how="Typed 2026, then a: the line says why." type="2026a">
      {@render memberField("sc-sm-refuse")}
    </SmartMoment>
    <SmartMoment title="Complete: the check" how="All eight digits; the ring bloomed into the check." type="20260718" frozen={false}>
      {@render memberField("sc-sm-check")}
    </SmartMoment>
  </div>
{/snippet}
