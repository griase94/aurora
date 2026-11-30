<!-- Type & numbers, the money half: the money ruler and the gap before
     € and %. Its own file so the Type chapter and the money moment's frame
     (FrameView, #frame=/m/money) show the same two movements. -->
<script lang="ts">
  import Movement from "./Movement.svelte";
  import Prose from "../../shell/Prose.svelte";
  import MoneyRuler from "../../instruments/MoneyRuler.svelte";
  import { t, type StringKey } from "../../i18n/strings";
  import { formatMoney } from "../../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { pctOne } from "../../../stand-ins/format";
  import { ws, hairline } from "../../ws";
  import { INTERNAL } from "../../public";

  /**
   * The gap before the unit, three ways (WS-1). A: main's no-break space is
   * the rule and the 29.09 hairline sits beside it as the proposal. B: the
   * hairline is the rule, as on 29.09, and U+00A0 is the text channel's.
   */
  const nbsp = formatMoney(123456);
  const pct = pctOne(31.5);
  const plain = (s: string) => s.replace(/[\u00a0\u202f\u2009\u2060]+(?=[€%])/gu, " ");
  const hairRule = $derived(ws("WS-1") === "B");
  /** The public build shows the rule and the plain space; the hairline is a proposal, so it stays internal. */
  const GAPS = $derived<{ key: StringKey; money: string; pct: string; rule: boolean; proposal?: boolean }[]>(
    hairRule
      ? [
          { key: "type.gap.hair", money: hairline(nbsp), pct: hairline(pct), rule: true },
          { key: "type.gap.nbsp", money: nbsp, pct, rule: false },
          { key: "type.gap.space", money: plain(nbsp), pct: plain(pct), rule: false },
        ]
      : [
          { key: "type.gap.nbsp.rule", money: nbsp, pct, rule: true },
          { key: "type.gap.hair.proposed", money: hairline(nbsp), pct: hairline(pct), rule: false, proposal: true },
          { key: "type.gap.space", money: plain(nbsp), pct: plain(pct), rule: false },
        ],
  );
  /** The code points between the last digit and the unit, as U+XXXX. */
  function gapOf(s: string): string {
    const m = s.match(/\d([^\d]*?)[€%]/u);
    return [...(m?.[1] ?? "")].map((c) => "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")).join(" + ") || "—";
  }
</script>

<div class="flex flex-col gap-12 lg:gap-(--sc-space-chapter)" data-type-money>
  <Movement id="type-money" title={t("type.ruler")} wide>
    {#snippet prose()}<p><Prose text={t("type.ruler.lede")} /></p>{/snippet}
    <MoneyRuler />
  </Movement>

  <Movement id="type-gap" title={t("type.gap")} wide>
    {#snippet prose()}
      {#if hairRule}
        <p>{t("type.gap.rule")}</p>
        <p class="text-body text-ink-500">{t("type.gap.decided")}</p>
      {:else}
        <p>{t("type.gap.rule.main")}</p>
        {#if INTERNAL}
          <p><span class="inline-flex rounded-full border border-(--sc-chrome-edge) px-2 py-0.5 text-meta font-semibold text-ink-700" data-ws="WS-1" data-gap-proposal>{t("f.proposedPlain")}</span></p>
          <p class="text-body text-ink-700">{t("type.gap.proposal")}</p>
        {/if}
      {/if}
    {/snippet}
    <ol class="flex flex-col divide-y divide-(--sc-chrome-edge) rounded-2xl border border-(--sc-chrome-edge) bg-card" data-gap-table data-gap-rule={hairRule ? "hairline" : "nbsp"}>
      {#each GAPS.filter((g) => INTERNAL || !g.proposal) as g (g.key)}
        <li class="grid grid-cols-1 items-center gap-x-6 gap-y-2 px-5 py-4 @xl:grid-cols-[13rem_minmax(0,1fr)]" data-rule={g.rule ? "" : undefined}>
          <span class="flex flex-col gap-0.5">
            <span class="text-body font-semibold {g.rule ? 'text-ink-900' : 'text-ink-700'}">{t(g.key)}</span>
            <span class="sc-num sc-mono text-meta text-ink-500" data-gap-cp={gapOf(g.money)}>{t("type.gap.measured", { cp: gapOf(g.money) })}</span>
          </span>
          <span class="flex flex-wrap items-baseline gap-x-8 gap-y-1 text-ink-900" lang="de">
            <span class="sc-num text-[clamp(1.9rem,4vw,2.6rem)] leading-none font-bold tracking-[-0.02em]" data-gap-sample>{g.money}</span>
            <span class="sc-num text-[clamp(1.4rem,3vw,1.9rem)] leading-none font-semibold">{g.pct}</span>
          </span>
        </li>
      {/each}
    </ol>
  </Movement>
</div>
