<script module lang="ts">
  import { CopyField, CopyAnnouncer } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  // The bank form's order. The visible label is the value itself where the
  // value is short and exact (IBAN, Betrag), the field's name where the value
  // is a sentence; the accessible name is always "{label} kopieren".
  const FIELDS = [
    { field: "empfaenger", label: "Anna Huber", value: "Anna Huber" },
    { field: "iban", label: "DE02 7001 0080 0001 2345 67", value: "DE02700100800001234567" },
    { field: "betrag", label: "23,80", value: "23,80" },
    { field: "verwendungszweck", label: "Verwendungszweck", value: "Erstattung AUS-2026-0042" },
  ];

  export const entry: ShowcaseEntry = {
    id: "copy-field",
    title: "CopyField",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/copy-field/CopyField.svelte",
    importFrom: "@aurora/svelte/copy-field",
    importName: "CopyField",
    parts: ["copy-announcer"],
    partArgs: { "copy-announcer": { copied: true } },
    partSelectors: { "copy-announcer": '[data-slot="copy-field-copied"]' },
    partNotes: {
      "copy-announcer": {
        en: "CopyAnnouncer has no visible form: it speaks „IBAN kopiert“ through the page's one polite region while the field shows „Kopiert“ (outlined).",
        de: "CopyAnnouncer hat keine sichtbare Form: es sagt „IBAN kopiert“ über die eine höfliche Live-Region der Seite, während das Feld „Kopiert“ zeigt (umrandet).",
      },
    },
    tileShape: "wide",
    tileWidth: 520,
    line: { en: "One value into the bank form, in one tap", de: "Ein Wert ins Bankformular, mit einem Tipp" },
    keywords: ["copy", "clipboard", "iban", "transfer", "überweisung", "kopieren"],
    stage: { mode: "inline", width: "wide", maxZoom: 1.1 },
    strip: false,
    controls: {
      ibanMissing: { type: "boolean", default: false, label: { en: "IBAN missing", de: "IBAN fehlt" } },
      copied: { type: "boolean", default: false, label: { en: "IBAN copied", de: "IBAN kopiert" } },
    },
    playground,
    code: (a) =>
      `<CopyAnnouncer bind:this={announcer} />\n<CopyField field="iban" label="${a["ibanMissing"] ? "IBAN fehlt" : "DE02 7001 0080 0001 2345 67"}" value="${a["ibanMissing"] ? "" : "DE02700100800001234567"}"${a["ibanMissing"] ? " disabled" : ""} onCopied={(l) => announcer?.announce(l)} />`,
    codeScript: () => `import { CopyAnnouncer } from "@aurora/svelte/copy-field";\nlet announcer = $state<CopyAnnouncer | undefined>();`,
    demos: [
      {
        id: "gap",
        title: { en: "A missing IBAN keeps its place", de: "Eine fehlende IBAN behält ihren Platz" },
        note: { en: "Disabled and named for the gap, so the bank order holds and the gap shows.", de: "Gesperrt und nach der Lücke benannt, damit die Reihenfolge hält und die Lücke sichtbar ist." },
        render: gap,
      },
      {
        id: "icon",
        title: { en: "Beside a value that is already shown", de: "Neben einem Wert, der schon dasteht" },
        note: { en: "display=\"icon\": the bank-form table shows each value with its label, so the button is only the glyph. Same name „IBAN kopieren“, same morph.", de: "display=\"icon\": die Bankformular-Tabelle zeigt jeden Wert mit seinem Namen, also ist der Knopf nur das Symbol. Gleicher Name „IBAN kopieren“, gleicher Wechsel." },
        render: iconRows,
      },
    ],
    a11y: {
      role: "button (name: '{label} kopieren'); one CopyAnnouncer per page says 'kopiert'",
      focus: { en: "The one focus ring around the chip.", de: "Der eine Fokusring um den Chip." },
      hit: { en: "A flat 44 px at every width, like the fields.", de: "Flache 44 px bei jeder Breite, wie die Felder." },
    },
  };
</script>

{#snippet card(missing: boolean, copied: boolean)}
  <div class="w-full {CARD_SURFACE} p-4">
    <p class="pb-3 text-body font-semibold text-ink-900">Überweisung an Anna Huber</p>
    <div class="flex flex-wrap gap-2">
      {#each FIELDS as f (f.field)}
        {#if f.field === "iban" && missing}
          <CopyField field="iban" label="IBAN fehlt" value="" disabled />
        {:else}
          <CopyField {...f} copied={f.field === "iban" && copied} />
        {/if}
      {/each}
    </div>
    <CopyAnnouncer />
  </div>
{/snippet}
{#snippet playground(a: Args)}{@render card(Boolean(a.ibanMissing), Boolean(a.copied))}{/snippet}
{#snippet iconRows()}
  <div class="w-full max-w-lg {CARD_SURFACE} p-4">
    <ul class="divide-y divide-hairline border-t border-hairline">
      {#each [{ field: "iban", name: "IBAN", shown: "DE02 7001 0080 0001 2345 67", value: "DE02700100800001234567" }, { field: "betrag", name: "Betrag", shown: "23,80 EUR", value: "23,80" }] as r (r.field)}
        <li class="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-x-3 py-1.5">
          <span class="text-meta text-ink-500">{r.name}</span>
          <span class="text-body text-ink-900 tabular-nums">{r.shown}</span>
          <CopyField display="icon" field={r.field} label={r.name} value={r.value} />
        </li>
      {/each}
    </ul>
    <CopyAnnouncer />
  </div>
{/snippet}
{#snippet gap()}<div class="w-full max-w-lg">{@render card(true, false)}</div>{/snippet}
