<!-- The money ruler. Type an amount: it is parsed by the app's own
     parseBetragCents, stored as integer cents, and set with formatMoney —
     a real U+2212 minus, the gap before € that WS-1 puts in force (main's
     no-break space, or the proposed hairline), de-DE grouping. Switch
     tabular figures off and the ledger column wobbles.

     The set amount is one unbreakable run sized by its card and its own
     length (container units over the character count), so the highlighted
     minus never parts from its digits and a long amount never clips its €:
     the ruler exists to show exactly that. Input that is not an amount (a
     letter, an exponent, a third decimal) is refused with the format that
     works, not silently re-read. -->
<script lang="ts">
  import { formatMoney } from "../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { rulerCents } from "./ruler-parse";
  import { Input } from "../../../../../../../packages/svelte/src/lib/components/ui/input/index.js";
  import Check from "@lucide/svelte/icons/check";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import InkSwitch from "../shell/InkSwitch.svelte";
  import { t } from "../i18n/strings";
  import { wsGap } from "../ws";

  let raw = $state("-1234,5");
  let tabular = $state(true);
  const cents = $derived(rulerCents(raw));
  const set = $derived(cents === null ? "" : wsGap(formatMoney(cents, "auto")));
  /** A booking per row, so the column reads as a ledger, not seven floating figures. */
  const LEDGER: [number, string, string][] = [
    [6_900, "12.09.", "Beitrag Lea Brandl"],
    [-2_380, "14.09.", "Auslage Anna Huber"],
    [25_000, "15.09.", "Spende Bäckerei Mayr"],
    [-128_400, "18.09.", "Saatgut Frühjahr"],
    [111_110, "21.09.", "Hoffest Einnahmen"],
    [-4_320, "22.09.", "Porto Rundbrief"],
  ];
  /** An amount split at its decimal comma: the ledger aligns both halves on the comma column. */
  const split = (s: string) => {
    const i = s.lastIndexOf(",");
    return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)];
  };
  /** Size the set amount by its length too: about 0.62 em per tabular glyph, in container units. */
  const fit = $derived(`min(clamp(2.4rem, 5vw, 3.5rem), ${(158 / Math.max(6, [...set].length)).toFixed(2)}cqi)`);
  const isGap = (ch: string) => ch === "\u{2009}" || ch === "\u{00A0}" || ch === "\u{202F}";
  const chars = $derived([...set].map((ch) => ({ ch, kind: ch === "\u{2212}" ? "minus" : isGap(ch) ? "gap" : ch === "\u{2060}" ? "joiner" : "" })));
  /** The code points between the last digit and €, as the legend names them. */
  const gapCp = $derived(
    [...(set.match(/\d([^\d€]*)€/u)?.[1] ?? "")].map((c) => "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")).join(" + "),
  );
</script>

{#snippet pass(label: string)}
  <li class="flex items-center gap-1.5">
    <span class="grid size-4 shrink-0 place-items-center rounded-full bg-(--sc-measure) text-(--sc-on-measure) forced-color-adjust-none" aria-hidden="true"><Check class="size-3" strokeWidth={3} /></span>{label}
  </li>
{/snippet}

<div class="grid grid-cols-1 gap-4 @4xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] @4xl:items-start" data-money-ruler>
  <div class="@container flex min-w-0 flex-col gap-5 rounded-2xl border border-(--sc-chrome-edge) bg-card p-6" data-chrome>
    <label class="flex flex-col gap-2">
      <span class="text-body font-medium text-ink-900">{t("type.ruler.input")}</span>
      <!-- inputmode text: the iOS decimal keypad has no minus key. -->
      <Input bind:value={raw} inputmode="text" autocomplete="off" spellcheck={false} aria-invalid={cents === null ? "true" : undefined} aria-describedby={cents === null ? "money-ruler-invalid" : undefined} class="sc-num max-w-xs font-mono text-base" />
    </label>
    <div class="flex flex-col gap-1">
      <span class="text-meta font-semibold text-ink-500">{t("type.ruler.set")}</span>
      {#if cents === null}
        <p id="money-ruler-invalid" class="flex items-start gap-1.5 text-lead text-(--sc-fail)" data-ruler-invalid><TriangleAlert class="mt-1 size-4 shrink-0" aria-hidden="true" />{t("type.ruler.invalid")}</p>
      {:else}
        <p class="sc-num leading-none font-bold tracking-[-0.025em] whitespace-nowrap text-ink-900" style:font-size={fit} lang="de" data-money-out={set}>
          {#each chars as c, i (i)}{#if c.kind === "joiner"}{c.ch}{:else if c.kind}<span class="relative rounded-[3px] bg-(--sc-measure-tint) {c.kind === 'gap' ? 'inline-block min-w-[0.12em]' : ''}" data-gap-char={c.kind === "gap" ? "U+" + c.ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0") : undefined}>{c.ch}</span>{:else}{c.ch}{/if}{/each}
        </p>
        <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-meta text-ink-700" data-ruler-legend>
          {#if chars.some((c) => c.kind === "minus")}{@render pass(t("type.ruler.minus"))}{/if}
          {@render pass(t("type.ruler.gap", { cp: gapCp }))}
        </ul>
      {/if}
    </div>
    <div class="flex flex-col gap-1">
      <span class="text-meta font-semibold text-ink-500">{t("type.ruler.cents")}</span>
      <code class="sc-mono sc-num text-title-s text-ink-900" data-cents={cents ?? ""}>{cents === null ? "—" : t("type.ruler.centsValue", { n: String(cents) })}</code>
    </div>
  </div>
  <div class="flex flex-col gap-4 rounded-2xl border border-(--sc-chrome-edge) bg-card p-6">
    <div data-chrome><InkSwitch bind:checked={tabular} label={t("type.ruler.tabular")} hint={t("type.ruler.tabular.note")} /></div>
    <!-- Two columns that meet at the comma; the dashed hairline is the
         comma column, so switching tabular figures off shows the digits
         wobble against a line that stays put. -->
    <ol class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline text-title font-semibold whitespace-nowrap text-ink-900" style:font-variant-numeric={tabular ? "tabular-nums" : "proportional-nums"} lang="de" data-ledger>
      {#each [...LEDGER, ...(cents === null ? [] : [[cents, "", t("type.ruler.yours")] as [number, string, string]])] as [c, date, what], i (i)}
        {@const [whole, frac] = split(wsGap(formatMoney(c, "always")))}
        <!-- A screen reader hears one row, "Beitrag Lea Brandl, 12.09., +69,00 €", not the two halves the comma column splits the amount into. -->
        <li class="col-span-3 grid grid-cols-subgrid items-baseline border-b border-(--sc-chrome-edge) py-1.5 last:border-b-0 {i === LEDGER.length ? 'text-(--sc-measure)' : ''}">
          <span class="sc-sr" lang={i === LEDGER.length ? undefined : "de"}>{what}{date ? `, ${date}` : ""}, {whole}{frac}</span>
          <span class="flex min-w-0 items-baseline gap-2 pr-4 text-body font-normal whitespace-normal {i === LEDGER.length ? '' : 'text-ink-700'}" lang={i === LEDGER.length ? undefined : "de"} aria-hidden="true"
            >{#if date}<span class="sc-num text-meta text-ink-500">{date}</span>{/if}<span>{what}</span></span
          ><span class="text-right" aria-hidden="true">{whole}</span><span class="border-l border-dashed border-(--sc-measure)/45" aria-hidden="true">{frac}</span>
        </li>
      {/each}
    </ol>
  </div>
</div>
