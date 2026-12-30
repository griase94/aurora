<script module lang="ts">
  import { AmountField, HeroPair } from "./index.js";
  import { DateField } from "../date-field/index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "amount-field",
    title: "AmountField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte",
    importFrom: "@aurora/svelte/hero-field",
    importName: "AmountField",
    parts: ["hero-pair", "sign-caption"],
    line: { en: "The big amount field, in integer cents", de: "Das große Betragsfeld, in ganzen Cent" },
    keywords: ["money", "amount", "betrag", "euro", "cents", "currency", "geld", "hero"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      size: { type: "select", options: ["hero", "strong", "field"], default: "hero" },
      direction: { type: "select", options: ["out", "in", "gift", "neutral"], default: "out" },
      sign: { type: "select", options: ["none", "minus", "plus"], default: "none" },
      value: { type: "text", default: "23,80" },
      invalid: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<FieldGroup label="Betrag" for="betrag"${a["invalid"] ? ' error="Gib einen Betrag über 0 € ein."' : ""}>\n  {#snippet children({ describedBy, invalid })}\n    <AmountField id="betrag" name="betragCents"${a["size"] && a["size"] !== "hero" ? ` size="${a["size"]}"` : ""}${a["direction"] !== "neutral" ? ` direction="${a["direction"] ?? "out"}"` : ""}${a["sign"] && a["sign"] !== "none" ? ` sign="${a["sign"]}"` : ""} value="${a["value"] ?? "23,80"}" aria-describedby={describedBy} aria-invalid={invalid}${a["disabled"] ? " disabled" : ""} onchange={(cents) => (betragCents = cents)} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () => `import { FieldGroup } from "@aurora/svelte/field-group";\nlet betragCents = $state<number | null>(2380);`,
    demos: [
      {
        id: "pair",
        title: { en: "On one ruler with the date (HeroPair)", de: "Auf einem Lineal mit dem Datum (HeroPair)" },
        note: { en: "The pair at the top of every entry dialog: the amount and DateField at size hero share one height.", de: "Das Paar oben in jedem Erfassungsdialog: Betrag und DateField in der Größe hero teilen eine Höhe." },
        render: pair,
      },
      {
        id: "types",
        title: { en: "One accent per direction", de: "Ein Akzent pro Richtung" },
        note: { en: "Ausgabe, Einnahme and Spende keep their money colour; the digits stay tabular.", de: "Ausgabe, Einnahme und Spende behalten ihre Geldfarbe; die Ziffern bleiben tabellarisch." },
        render: types,
      },
    ],
    matrix: { prop: "direction", rows: ["out", "in", "gift"], states: ["rest", "focus", "invalid", "disabled"], cell },
    rules: [
      {
        good: goodCents,
        bad: badFloat,
        goodWhy: { en: "Money is integer cents underneath; the field shows German form and submits cents.", de: "Geld sind darunter ganze Cent; das Feld zeigt deutsche Form und schickt Cent." },
        badWhy: { en: "A plain number input: a dot, no euro, no cents contract, and the phone keyboard guesses.", de: "Ein nacktes Zahlenfeld: ein Punkt, kein Euro, kein Cent-Vertrag, und die Handytastatur rät." },
      },
    ],
    a11y: {
      role: "textbox (inputmode=decimal) + a hidden integer-cents input",
      focus: { en: "The field takes the one ring; the € and sign glyphs are aria-hidden.", de: "Das Feld bekommt den einen Ring; € und Vorzeichen sind aria-hidden." },
      provedBy: ["packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts"],
    },
  };
  let ids = 0;
  const nextId = () => `sc-amount-${++ids}`;
</script>

{#snippet playground(a: Args)}
  <!-- One id per render: the stage, the strip and the quick look each draw
       this field, and a shared id pointed every label at the first one. -->
  {@const id = nextId()}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Betrag" for={id} error={a.invalid ? "Gib einen Betrag über 0 € ein." : undefined}>
      {#snippet children({ describedBy, invalid })}
        {#key `${a.value}-${a.direction}-${a.size}`}
          <AmountField
            {id}
            name="betragCents"
            size={a.size as never}
            direction={a.direction as never}
            sign={a.sign as never}
            value={String(a.value ?? "")}
            disabled={Boolean(a.disabled)}
            aria-describedby={describedBy}
            aria-invalid={invalid}
          />
        {/key}
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet labelled(id: string, label: string, direction: string, sign: string, value: string, s = "rest")}
  <FieldGroup {label} for={id}>
    {#snippet children({ describedBy })}
      <AmountField {id} name={id} direction={direction as never} sign={sign as never} {value} disabled={s === "disabled"} aria-invalid={s === "invalid" ? true : undefined} aria-describedby={describedBy} />
    {/snippet}
  </FieldGroup>
{/snippet}
{#snippet cell(v: string, s: string)}
  <div class="w-56">{@render labelled(`sc-am-${v}-${s}`, "Betrag", v, "none", "1.234,56", s)}</div>
{/snippet}
{#snippet pair()}
  <div class="w-full max-w-md {CARD_SURFACE} p-4">
    <HeroPair>
      <FieldGroup label="Betrag" for="sc-pair-betrag">
        {#snippet children({ describedBy })}<AmountField id="sc-pair-betrag" name="betrag" direction="out" value="23,80" sign="minus" aria-describedby={describedBy} />{/snippet}
      </FieldGroup>
      <FieldGroup label="Datum" for="sc-pair-datum">
        {#snippet children({ describedBy })}<DateField id="sc-pair-datum" size="hero" name="datum" value="2026-09-14" aria-describedby={describedBy} />{/snippet}
      </FieldGroup>
    </HeroPair>
  </div>
{/snippet}
{#snippet types()}
  <div class="flex w-full max-w-xs flex-col gap-2">
    {@render labelled("sc-am-a", "Ausgabe", "out", "minus", "23,80")}
    {@render labelled("sc-am-e", "Einnahme", "in", "plus", "69,00")}
    {@render labelled("sc-am-s", "Spende", "gift", "none", "250,00")}
  </div>
{/snippet}
{#snippet goodCents()}<div class="w-60 max-w-full">{@render labelled("sc-am-g", "Betrag", "out", "none", "1.234,56")}</div>{/snippet}
{#snippet badFloat()}
  <label class="flex w-60 max-w-full flex-col gap-1.5 text-body font-medium text-ink-900"
    >Betrag<input type="number" value="1234.5" class="h-11 rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-ink-900" /></label
  >
{/snippet}
