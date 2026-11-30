<script module lang="ts">
  import { FactsTable, type FactRow } from "./index.js";
  import FactsRow from "./FactsRow.svelte";
  import { StatusPill } from "../status-pill/index.js";
  import { CARD_SURFACE, CARD_PAD } from "../card-class";
  import { formatMoney } from "../money/money.svelte";
  import { REGELBEITRAG_CENTS } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  // One Auslage of the shared Verein (Anna Huber's watering cans, AUS-2026-0042:
  // 23,80 €, submitted 14.09., as the review, CopyField and AmountField say).
  const IBAN = "DE89 3704 0044 0532 0130 00";
  const ROWS: FactRow[] = [
    { label: "Betrag", value: formatMoney(2_380), variant: "amount", tone: "ausgabe" },
    { label: "Eingereicht", value: "14.09.2026", variant: "date" },
    { label: "Kennung", value: "AUS-2026-0042", variant: "num" },
    { label: "IBAN", value: IBAN, variant: "iban" },
    { label: "Zweck", value: "Gießkannen und Kokosfaser für die Hochbeete am Nordzaun, Quittung vom Baumarkt" },
  ];

  export const entry: ShowcaseEntry = {
    id: "facts-table",
    title: "FactsTable",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/facts-table/FactsTable.svelte",
    importFrom: "@aurora/svelte/facts-table",
    importName: "FactsTable",
    tileShape: "tall",
    tileWidth: 360,
    line: { en: "Key and value on one right-hand ruler", de: "Schlüssel und Wert an einem rechten Lineal" },
    keywords: ["facts", "table", "key value", "details", "definition list", "iban", "fakten"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    parts: ["facts-row"],
    partNotes: {
      "facts-row": {
        en: "A row whose value is markup (a link beside a pill, a note under it), on the table's own label column and hairline.",
        de: "Eine Zeile, deren Wert Markup ist (ein Link neben einer Pille, ein Hinweis darunter), auf der Labelspalte und Haarlinie der Tabelle.",
      },
    },
    partSelectors: { "facts-row": '[data-slot="kv"]:has(a)' },
    controls: {
      labelWidth: { type: "select", options: ["7.5rem", "150px", "200px"], default: "150px", initial: "7.5rem" },
      tone: { type: "select", options: ["ausgabe", "einnahme", "spende"], default: "ausgabe", label: { en: "amount tone", de: "Betrags-Ton" } },
    },
    playground,
    tile,
    code: (a) =>
      `<FactsTable${a["labelWidth"] && a["labelWidth"] !== "150px" ? `\n  labelWidth="${a["labelWidth"]}"` : ""}\n  rows={[\n    { label: "Betrag", value: formatMoney(2400), variant: "amount", tone: "${a["tone"] ?? "ausgabe"}" },\n    { label: "Kennung", value: "AUS-2026-0042", variant: "num" },\n    { label: "IBAN", value: "${IBAN}", variant: "iban" },\n  ]}\n/>`,
    codeScript: () => `import { formatMoney } from "@aurora/svelte/money-display";`,
    demos: [
      {
        id: "variants",
        title: { en: "Every value variant", de: "Jede Wert-Variante" },
        note: { en: "text, num, date, an amount in each money tone, and an IBAN that never breaks.", de: "text, num, date, ein Betrag in jedem Geld-Ton und eine IBAN, die nie umbricht." },
        render: variants,
      },
    ],
    rules: [
      {
        good: goodIban,
        bad: badIban,
        goodWhy: { en: "An IBAN is read digit by digit into a bank form: whole, in groups, never cut.", de: "Eine IBAN wird Ziffer für Ziffer ins Bankformular gelesen: ganz, in Gruppen, nie gekürzt." },
        badWhy: { en: "An ellipsis in the middle of an IBAN is a transfer that cannot be made.", de: "Eine Auslassung mitten in einer IBAN ist eine Überweisung, die nicht geht." },
      },
    ],
    a11y: {
      role: "a description list: each label names its value",
      focus: { en: "Not focusable.", de: "Nicht fokussierbar." },
      provedBy: ["packages/svelte/src/lib/components/ui/facts-table/FactsTable.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} {CARD_PAD}">
    <FactsTable labelWidth={String(a.labelWidth ?? "150px")} rows={ROWS.map((r, i) => (i === 0 ? { ...r, tone: a.tone as never } : r))}>
      <FactsRow label="Von" align="start">
        <span class="inline-flex flex-wrap items-center gap-1.5 font-normal">
          <a class="font-medium text-primary-text underline-offset-2 hover:underline" href="#/c/facts-table">Anna Huber</a>
          <StatusPill tone="info">Mitglied</StatusPill>
        </span>
      </FactsRow>
    </FactsTable>
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-full {CARD_SURFACE} {CARD_PAD}"><FactsTable labelWidth="7.5rem" rows={[ROWS[0]!, ROWS[2]!, ROWS[3]!]} /></div>
{/snippet}
{#snippet variants()}
  <div class="w-full {CARD_SURFACE} {CARD_PAD}">
    <FactsTable
      labelWidth="7.5rem"
      rows={[
        { label: "Mitglied", value: "Huber, Anna" },
        { label: "Nummer", value: "M-0001", variant: "num" },
        { label: "Eintritt", value: "01.04.2024", variant: "date" },
        { label: "Beitrag", value: formatMoney(REGELBEITRAG_CENTS), variant: "amount", tone: "einnahme" },
        { label: "Auslage", value: formatMoney(-2_400), variant: "amount", tone: "ausgabe" },
        { label: "Spende", value: formatMoney(25_000), variant: "amount", tone: "spende" },
        { label: "IBAN", value: IBAN, variant: "iban" },
      ]}
    />
  </div>
{/snippet}
{#snippet goodIban()}<div class="w-full {CARD_SURFACE} {CARD_PAD}"><FactsTable labelWidth="7.5rem" rows={[{ label: "IBAN", value: IBAN, variant: "iban" }]} /></div>{/snippet}
{#snippet badIban()}<div class="w-full {CARD_SURFACE} {CARD_PAD}"><FactsTable labelWidth="7.5rem" rows={[{ label: "IBAN", value: "DE89 3704 … 30 00" }]} /></div>{/snippet}
