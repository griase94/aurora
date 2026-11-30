<script module lang="ts">
  import Money, { moneyBooked } from "./money.svelte";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  // Stored amounts, as the app stores them: an Ausgabe is positive and its
  // kind signs it. A negative Ausgabe is a refund (inked as income), which
  // is the mistake moneySignMismatch warns about, never the demo.
  const ROWS: { label: string; cents: number; kind: "einnahme" | "ausgabe" | "spende" }[] = [
    { label: "Beitrag Anna Huber", cents: 6_900, kind: "einnahme" },
    { label: "Gießkannen, Kokosfaser", cents: 2_380, kind: "ausgabe" },
    { label: "Spende Pflanzenmarkt", cents: 25_000, kind: "spende" },
    { label: "Saatgut & Jungpflanzen", cents: 128_400, kind: "ausgabe" },
    { label: "Zinsen", cents: 1_240, kind: "einnahme" },
  ];
  const SALDO = ROWS.reduce((s, r) => s + moneyBooked(r.cents, r.kind), 0);

  export const entry: ShowcaseEntry = {
    id: "money",
    title: "Money",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/money/money.svelte",
    importFrom: "@aurora/svelte/money-display",
    importName: "Money",
    line: { en: "Integer cents in, 1.234,56 € out, coloured by what it is", de: "Ganze Cent rein, 1.234,56 € raus, gefärbt nach dem, was es ist" },
    keywords: ["money", "amount", "euro", "cents", "format", "betrag", "geld", "formatmoney", "kind"],
    controls: {
      valueInCents: { type: "number", default: 123456, step: 1, label: { en: "cents", de: "Cent" } },
      kind: { type: "select", options: ["neutral", "einnahme", "ausgabe", "spende", "saldo"], default: "neutral" },
      forceSign: { type: "select", options: ["auto", "always", "never"], default: "auto" },
    },
    playground,
    code: (a) =>
      `<Money valueInCents={${a["valueInCents"] ?? 123456}}${a["kind"] && a["kind"] !== "neutral" ? ` kind="${a["kind"]}"` : ""}${a["forceSign"] && a["forceSign"] !== "auto" ? ` forceSign="${a["forceSign"]}"` : ""} />\n<!-- as text anywhere: {formatMoney(${a["valueInCents"] ?? 123456})} -->`,
    demos: [
      {
        id: "ledger",
        title: { en: "A ledger column", de: "Eine Buchungsspalte" },
        note: { en: "Tabular figures: every comma sits under the one above it; the kind decides the colour, the sign never twice.", de: "Tabellenziffern: jedes Komma steht unter dem darüber; die Art entscheidet die Farbe, das Vorzeichen nie doppelt." },
        render: ledger,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "An Ausgabe passed as 2380 cents: Money books it as a minus (a real one), in German form, in the expense ink.", de: "Eine Ausgabe, übergeben als 2380 Cent: Money bucht sie als Minus (ein echtes), in deutscher Form, in der Ausgabenfarbe." },
        badWhy: { en: "A float through toLocaleString: a hyphen for a minus, no type ink, and euros that drift by a cent.", de: "Ein Float durch toLocaleString: ein Bindestrich statt Minus, keine Buchungsfarbe, und Euro, die um einen Cent driften." },
      },
    ],
    a11y: {
      role: "none (text)",
      focus: { en: "Not focusable. Screen readers read the formatted text, minus included.", de: "Nicht fokussierbar. Screenreader lesen den gesetzten Text, Minus eingeschlossen." },
      provedBy: ["packages/svelte/src/lib/components/ui/money/money.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <span class="text-figure-xl font-semibold text-ink-900 tabular-nums"
    ><Money valueInCents={Number(a.valueInCents ?? 0)} kind={a.kind === "neutral" ? undefined : (a.kind as never)} forceSign={a.forceSign as never} /></span
  >
{/snippet}
{#snippet ledger()}
  <dl class="grid w-full max-w-sm grid-cols-[1fr_max-content] gap-x-6 gap-y-1.5 {CARD_SURFACE} px-5 py-4 text-body">
    {#each ROWS as r (r.label)}
      <dt class="min-w-0 text-ink-700">{r.label}</dt>
      <dd class="text-right tabular-nums"><Money valueInCents={r.cents} kind={r.kind} /></dd>
    {/each}
    <dt class="border-t border-hairline pt-1.5 font-semibold text-ink-900">Saldo</dt>
    <dd class="border-t border-hairline pt-1.5 text-right font-semibold tabular-nums"><Money valueInCents={SALDO} kind="saldo" /></dd>
  </dl>
{/snippet}
{#snippet ruleDo()}<span class="text-figure-s tabular-nums"><Money valueInCents={2_380} kind="ausgabe" /></span>{/snippet}
{#snippet ruleDont()}<span class="text-figure-s font-medium text-ink-900 tabular-nums">{(-23.8).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</span>{/snippet}
