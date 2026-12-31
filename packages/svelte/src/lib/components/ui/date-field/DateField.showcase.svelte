<script module lang="ts">
  import { DateField } from "./index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { Input } from "../input/index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "date-field",
    title: "DateField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/date-field/DateField.svelte",
    importFrom: "@aurora/svelte/date-field",
    importName: "DateField",
    // The calendar glyph (DatePicker) and the shared core live inside this
    // field; the hero DateField is this component at size="hero".
    // `engine="smart"` runs SmartDateField inside the same anatomy (words,
    // the year that arrives on its own, the one live line).
    parts: ["date-field-core", "date-picker", "date-quick-picks", "smart-date-field"],
    partSelectors: {
      "date-field-core": '[data-slot="date-field"]',
      "date-picker": '[data-testid="date-field-trigger"]',
      "smart-date-field": '[data-slot="date-field"]',
    },
    partArgs: { "smart-date-field": { engine: "smart" } },
    partNotes: {
      "smart-date-field": {
        en: "SmartDateField is the field's smart engine (outlined, engine smart): the same contract on the smart-field foundation, plus words like „gestern“ and arrow steps. Not exported on its own.",
        de: "SmartDateField ist der smarte Motor des Felds (umrandet, engine smart): derselbe Vertrag auf dem Smart-Field-Fundament, dazu Wörter wie „gestern“ und Pfeilschritte. Nicht einzeln exportiert.",
      },
    },
    line: { en: "The date: typed, masked, or picked from the calendar", de: "Das Datum: getippt oder aus dem Kalender" },
    keywords: ["date", "datum", "calendar", "field", "picker", "hero", "eintritt", "heute"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      size: { type: "select", options: ["field", "strong", "row", "hero"], default: "field" },
      engine: { type: "select", options: ["mask", "smart"], default: "mask" },
      value: { type: "text", default: "2026-09-14" },
      quick: { type: "boolean", default: false, label: { en: "Heute / Gestern picks", de: "Schnellauswahl Heute / Gestern" } },
      quickAt: { type: "select", options: ["auto", "line", "inside", "label", "calendar"], default: "auto", label: { en: "Where the picks stand", de: "Platz der Schnellauswahl" } },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<FieldGroup label="Bezahlt am" for="bezahlt">\n  {#snippet children({ describedBy })}\n    <DateField id="bezahlt" name="bezahlt" label="Bezahlt am" value="${a["value"] ?? "2026-09-14"}"${a["size"] ? ` size="${a["size"]}"` : ""}${a["engine"] === "smart" ? ' engine="smart"' : ""}${a["quick"] ? ` quick={["today", "yesterday"]}` : ""}${a["quick"] && a["quickAt"] && a["quickAt"] !== "line" ? ` quickAt="${a["quickAt"]}"` : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} aria-describedby={describedBy} onchange={(iso) => (bezahlt = iso)} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: (a) => `import { FieldGroup } from "@aurora/svelte/field-group";\nlet bezahlt = $state("${a["value"] ?? "2026-09-14"}");`,
    strip: false,
    demos: [
      {
        id: "sizes",
        title: { en: "One field, three heights", de: "Ein Feld, drei Höhen" },
        note: {
          en: "field: 44 px in a form · row: 44 → 40 px from md, beside a toolbar · hero: the date beside a Betrag, on its ruler.",
          de: "field: 44 px im Formular · row: 44 → 40 px ab md, neben einer Werkzeugleiste · hero: das Datum neben einem Betrag, auf seinem Lineal.",
        },
        render: sizes,
      },
      {
        id: "bounds",
        title: { en: "A bound says why", de: "Eine Grenze sagt warum" },
        note: { en: "Outside min / max the field answers with a sentence, not a red edge alone.", de: "Außerhalb von min / max antwortet das Feld mit einem Satz, nicht nur mit roter Kante." },
        render: bounds,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One mask, one parser, the app's sentences: „14.09.2026“ typed or picked.", de: "Eine Maske, ein Parser, die Sätze der App: „14.09.2026“ getippt oder gewählt." },
        badWhy: { en: "A native date input speaks the browser's language and format and ignores the app's error sentences.", de: "Ein natives Datumsfeld spricht Sprache und Format des Browsers und übergeht die Fehlersätze der App." },
      },
    ],
    a11y: {
      role: "textbox (masked tt.mm.jjjj) + a 'Kalender öffnen' button (DatePicker)",
      focus: {
        en: "The one field ring; Alt+↓ opens the calendar, which hands focus back to the field when it closes.",
        de: "Der eine Feld-Ring; Alt+↓ öffnet den Kalender, der den Fokus beim Schließen ans Feld zurückgibt.",
      },
      hit: { en: "The calendar glyph is a 44 px target under a finger; on a phone the calendar opens as a BottomSheet.", de: "Der Kalender-Glyph ist unter dem Finger ein 44-px-Ziel; am Handy öffnet der Kalender als BottomSheet." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Bezahlt am" for="sc-df-{a.size}">
      {#snippet children({ describedBy })}
        {#key `${a.value}-${a.size}-${a.quick}-${a.quickAt}-${a.engine}`}
          <DateField
            id="sc-df-{a.size}"
            name="bezahlt"
            label="Bezahlt am"
            value={String(a.value ?? "")}
            size={a.size as never}
            engine={a.engine as never}
            quick={a.quick ? ["today", "yesterday"] : undefined}
            quickAt={a.quickAt as never}
            readonly={Boolean(a.readonly)}
            disabled={Boolean(a.disabled)}
            aria-describedby={describedBy}
          />
        {/key}
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet sizes()}
  <div class="grid w-full max-w-3xl grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] items-end gap-4">
    {#each ["field", "strong", "row", "hero"] as size (size)}
      <FieldGroup label="size {size}" for="sc-df-size-{size}">
        {#snippet children({ describedBy })}
          <DateField id="sc-df-size-{size}" name="d-{size}" label="Bezahlt am" value="2026-09-14" size={size as never} aria-describedby={describedBy} />
        {/snippet}
      </FieldGroup>
    {/each}
  </div>
{/snippet}
{#snippet bounds()}
  <div class="w-full max-w-sm {CARD_SURFACE} p-4">
    <FieldGroup label="Bezahlt am" for="sc-df-b" hint="Nur Tage in 2026.">
      {#snippet children({ describedBy })}
        <DateField id="sc-df-b" name="bezahlt" label="Bezahlt am" value="2025-12-30" min="2026-01-01" max="2026-12-31" aria-describedby={describedBy} />
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet ruleDo()}
  <div class="w-full max-w-sm {CARD_SURFACE} p-4">
    <FieldGroup label="Bezahlt am" for="sc-df-do">
      {#snippet children({ describedBy })}<DateField id="sc-df-do" name="bezahlt-do" label="Bezahlt am" value="2026-09-14" aria-describedby={describedBy} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet ruleDont()}
  <!-- A real native date input is banned repo-wide (tests/unit/c9-date-input-lang.test.ts),
       so the Don't specimen shows what one hands a German user: the browser's mm/dd/yyyy. -->
  <div class="w-full max-w-sm {CARD_SURFACE} p-4">
    <FieldGroup label="Bezahlt am" for="sc-df-dont">
      {#snippet children({ describedBy })}<Input id="sc-df-dont" value="09/14/2026" placeholder="mm/dd/yyyy" aria-describedby={describedBy} />{/snippet}
    </FieldGroup>
  </div>
{/snippet}
