<!-- Plate I: Anna's Auslage, the Saldo tile with its sparkline, the
     Beiträge-Quote ring, and a Callout: kit components on the wash, reading
     the one shared scene state, with docs-local stand-ins (stand-ins/) for the
     application parts around them (file line, stat tiles). Rendered
     twice by the dusk line.

     On a phone the plate is two columns, the Auslage and the Saldo side by
     side with the seam resting in the gutter between them, so Day and Night
     are both above the fold and Freigeben on one side moves the other. -->
<script lang="ts">
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import { IdChip } from "../../../../../../../packages/svelte/src/lib/components/ui/id-chip/index.js";
  import ReviewChip from "../../stand-ins/ReviewChip.svelte";
  import FileLine from "../../stand-ins/FileLine.svelte";
  import { Avatar } from "../../../../../../../packages/svelte/src/lib/components/ui/avatar/index.js";
  import { Callout } from "../../../../../../../packages/svelte/src/lib/components/ui/callout/index.js";
  import StatTile from "../../stand-ins/StatTile.svelte";
  import MiniSparkline from "../../stand-ins/MiniSparkline.svelte";
  import ProgressRing from "../../stand-ins/ProgressRing.svelte";
  import { formatMoney } from "../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { formatMoney as formatAmount } from "../../../../../../../packages/svelte/src/lib/engines/money/index.js";
  import { REVIEW_STATUS } from "../../stand-ins/review-status";
  import { BEITRAG, MITGLIEDER_GESAMT } from "../../fixtures/verein";
  import type { Tone } from "../../../../../../../packages/svelte/src/lib/components/ui/tone/index.js";
  import Check from "@lucide/svelte/icons/check";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import X from "@lucide/svelte/icons/x";
  import { tick } from "svelte";
  import { CARD_SURFACE, CARD_PAD, CARD_PAD_COMPACT } from "../../../../../../../packages/svelte/src/lib/components/ui/card-class";
  import Xr from "../stage/Xr.svelte";
  import { scene, approve, reject, resetScene, saldoCents, saldoSeries, AUSLAGE_CENTS } from "./scene.svelte";
  import { ws } from "../ws";
  import { ui } from "../route.svelte";
  import { t } from "../i18n/strings";
  /** Whole euros through the kit's money engine. */
  const eurWhole = (cents: number) => formatAmount(cents, { whole: true });

  let { compact = false, twin = false }: { compact?: boolean; twin?: boolean } = $props();
  const saldo = $derived(formatMoney(saldoCents()));
  const saldoMain = $derived(saldo.replace(/,\d\d\s€$/, ""));
  const saldoTail = $derived(saldo.slice(saldoMain.length));

  /**
   * WS-2: the chip after Freigeben. A is the flow's own word and tone
   * („Freigegeben" in the approved look, the info blue); B lends it success;
   * C wears the brand face of a waiting step.
   */
  const before = REVIEW_STATUS.in_pruefung;
  const after = REVIEW_STATUS.geprueft;
  const rejected = REVIEW_STATUS.abgelehnt;
  const chip = $derived.by((): { tone: Tone; label: string; face?: "open" | "brand" } => {
    if (scene.rejected) return { tone: rejected.tone, label: rejected.label };
    if (!scene.approved) return { tone: before.tone, label: before.label };
    const w = ws("WS-2");
    if (w === "B") return { tone: "success", label: after.label };
    if (w === "C") return { tone: "open", label: after.label, face: "brand" };
    return { tone: after.tone, label: after.label };
  });
  /** WS-3: B, a delta chip on the Saldo; C, the sparkline's end point pulses. */
  const delta = $derived(scene.fresh && ws("WS-3") === "B");
  const pulse = $derived(scene.fresh && ws("WS-3") === "C");
  const deltaLabel = formatMoney(-AUSLAGE_CENTS);
  /** WS-3 B reserves the delta chip's line, so the plate never grows and shrinks around it. */
  const deltaSlot = $derived(ws("WS-3") === "B");

  /**
   * One button that changes its label, variant and handler: keyboard focus
   * stays on it through Freigeben and Rückgängig (an {#if} swap dropped focus
   * to the body). The page's live region says what happened.
   */
  /** Decided either way: the one button undoes it. */
  const decided = $derived(scene.approved || scene.rejected);
  const amount = formatMoney(AUSLAGE_CENTS);
  function toggle() {
    if (twin) return;
    if (decided) {
      resetScene();
      ui.announce = t("home.announce.reset");
    } else {
      approve();
      ui.announce = t("home.announce.approved", { amt: formatMoney(AUSLAGE_CENTS) });
    }
  }
  let host: HTMLElement | undefined = $state();
  async function onReject() {
    if (twin || decided) return;
    reject();
    ui.announce = t("home.announce.rejected");
    // Ablehnen hides itself; focus moves to the one button that undoes it.
    await tick();
    host?.querySelector<HTMLElement>("[data-hero-action]")?.focus();
  }
</script>

{#snippet saldoValue()}<span class="sc-num">{saldoMain}<span class="text-lg font-semibold text-ink-500">{saldoTail}</span></span>{/snippet}
{#snippet saldoSub()}<span lang="de">Stand heute · 1 Konto</span>{/snippet}
{#snippet saldoViz()}<MiniSparkline series={saldoSeries()} label="Saldo-Verlauf bis heute" height={compact ? 64 : 120} />{/snippet}
{#snippet quoteValue()}<span lang="de">{BEITRAG.bezahlt}<span class="text-lg font-semibold text-ink-500">&nbsp;von {MITGLIEDER_GESAMT}</span></span>{/snippet}
{#snippet quoteSub()}<span lang="de" class="text-balance">Mitglieder haben gezahlt</span>{/snippet}
{#snippet quoteViz()}
  <div class="flex items-center justify-between gap-3">
    <div>
      <span class="block text-lg font-extrabold tabular-nums" style:color="var(--positive-text)">{eurWhole(BEITRAG.eingegangenCents)}</span>
      <span class="text-micro whitespace-nowrap text-ink-500" lang="de">Soll {eurWhole(BEITRAG.sollCents)}</span>
    </div>
    <ProgressRing value={BEITRAG.bezahlt} total={MITGLIEDER_GESAMT} />
  </div>
{/snippet}
{#snippet actions(full: boolean)}
  <!-- The kit's decision grammar (DecisionBand): one basis for both answers,
       Freigeben the filled CTA, Ablehnen the quiet secondary with its X
       (there is a Beleg). The phone card's half-width button keeps
       „Rückgängig" on one line by leaving its icon out. -->
  <Xr name="Button">
    <Button lang="de" variant={decided ? "secondary" : "primary"} size="md" class={full ? "flex-[1_1_8.5rem]" : "min-w-max flex-1 px-3 @max-[7.5rem]:px-2"} onclick={toggle} tabindex={twin ? -1 : undefined} data-hero-action
      >{#if decided}{#if full}<RotateCcw class="size-4" />{/if}Rückgängig{:else}<Check class="size-4 {full ? '' : '@max-[8.5rem]:hidden'}" />Freigeben{/if}</Button
    >
  </Xr>
  {#if full}<Xr name="Button"><Button lang="de" variant="secondary" size="md" class="flex-[1_1_8.5rem] {decided ? 'invisible' : ''}" onclick={onReject} tabindex={twin || decided ? -1 : undefined} aria-hidden={decided ? "true" : undefined} data-hero-reject><X class="size-4" />Ablehnen</Button></Xr>{/if}
{/snippet}

{#if compact}
  <!-- Phone: two columns, the seam rests in the gutter between them. Below
       24rem the gutter and the card inset tighten, so Freigeben and the
       status chip keep their words inside the card at 320 and 375. -->
  <div bind:this={host} class="grid grid-cols-2 items-stretch gap-4 max-[24rem]:gap-3" lang="de" data-hero-scene data-compact>
    <div data-dusk-a class="@container min-w-0">
      <article class="{CARD_SURFACE} {CARD_PAD_COMPACT} flex h-full flex-col gap-2.5 max-[24rem]:[--card-pad:0.75rem]">
        <!-- Below 8.5rem of card the chip drops its leading mark, so
             „Freigegeben" stays one word (at 320 it broke inside the word); the word carries the state, the tone stays. -->
        <Xr name="StatusPill"><ReviewChip tone={chip.tone} label={chip.label} face={chip.face} class="@max-[8.5rem]:[&>span:first-child]:hidden" /></Xr>
        <div>
          <p class="text-body font-semibold text-ink-900">Anna Huber</p>
          <p class="text-meta text-ink-500">Gießkannen für die Hochbeete</p>
        </div>
        <!-- The amount and its € never part: sized by the card, not the phone. -->
        <p class="sc-num mt-auto text-[min(1.625rem,13cqi)] leading-none font-extrabold tracking-[-0.025em] whitespace-nowrap text-ink-900">{formatMoney(AUSLAGE_CENTS)}</p>
        <div class="flex">{@render actions(false)}</div>
      </article>
    </div>
    <div data-dusk-b class="@container min-w-0">
      <article class="{CARD_SURFACE} {CARD_PAD_COMPACT} relative flex h-full flex-col gap-1 max-[24rem]:[--card-pad:0.75rem]" class:sc-spark-pulse={pulse}>
        <!-- The label and WS-3 B's delta chip share a wrapping row, the chip's
             place reserved while it rests: at 320 the chip sat over "SALDO",
             and a chip that came and went moved the figure. -->
        <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p class="text-micro font-bold tracking-[0.02em] text-ink-500 uppercase">Saldo</p>
          {#if deltaSlot}<span class="sc-delta-chip rounded-2xl bg-(--money-expense-tint) px-2 py-px text-micro font-semibold whitespace-nowrap text-(--money-expense-text) tabular-nums {delta ? 'sc-delta' : 'invisible'}" aria-hidden={delta ? undefined : "true"} data-saldo-delta={delta ? "" : undefined}>{deltaLabel}</span>{/if}
        </div>
        <!-- Figure and € in one run, sized by the card (320: the € fell to a line of its own). -->
        <p class="sc-num text-[min(1.3125rem,11.5cqi)] leading-tight font-bold tracking-[-0.02em] whitespace-nowrap text-ink-900">{saldoMain}<span class="text-[0.7em] text-ink-500">{saldoTail}</span></p>
        <p class="text-micro text-ink-500">Stand heute</p>
        <div class="mt-auto pt-2">{@render saldoViz()}</div>
      </article>
    </div>
  </div>
{:else}
  <div bind:this={host} class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] items-start gap-10" lang="de" data-hero-scene>
    <!-- A: Anna's Auslage -->
    <div data-dusk-a class="min-w-0">
        <article class="{CARD_SURFACE} {CARD_PAD}">
          <div class="flex items-center justify-between gap-3">
            <Xr name="IdChip"><IdChip value="AUS-2026-0042" /></Xr>
            <Xr name="StatusPill"><ReviewChip tone={chip.tone} label={chip.label} face={chip.face} /></Xr>
          </div>
          <div class="mt-5 flex items-center gap-3">
            <Xr name="Avatar"><Avatar name="Anna Huber" /></Xr>
            <div class="min-w-0">
              <p class="text-lead font-semibold text-ink-900">Anna Huber</p>
              <p class="line-clamp-2 text-body text-pretty text-ink-500">Gießkannen &amp; Kokosfaser für die Hochbeete</p>
            </div>
          </div>
          <p class="mt-5 text-micro font-bold tracking-[0.04em] text-ink-500 uppercase">Auslage</p>
          <p class="sc-num text-figure-xl font-extrabold text-ink-900">{formatMoney(AUSLAGE_CENTS)}</p>
          <div class="mt-4"><FileLine fileName="Quittung_Baumarkt_0914.jpg" meta="JPG · eingereicht am 14.09.2026" /></div>
          <div class="mt-5 flex items-center gap-2">{@render actions(true)}</div>
        </article>
    </div>

    <!-- B: the Kasse side. The tiles are static (no href): the plate is one
         picture you tap to move the line, and a tile door here opened a
         component page, not the screen it named. The component pages
         stay one X-ray tag or one search away. -->
    <div data-dusk-b class="flex min-w-0 flex-col gap-4">
      <div class="grid grid-cols-2 items-stretch gap-4">
        <div class="contents" class:sc-delta-tile={delta} class:sc-delta-rest={deltaSlot && !delta} class:sc-spark-pulse={pulse} data-saldo-delta={delta ? "" : undefined}>
          <StatTile
            label="Saldo"
            chip={deltaSlot ? { label: deltaLabel, per: "Auslage Anna", variant: "down" } : undefined}
            value={saldoValue}
            sub={saldoSub}
            viz={saldoViz}
          />
        </div>
        <StatTile
          label="Beiträge-Quote"
          chip={{ label: `${BEITRAG.offen} offen`, per: `${eurWhole(BEITRAG.offenCents)} Rest`, variant: "warn" }}
          value={quoteValue}
          sub={quoteSub}
          viz={quoteViz}
        />
      </div>
      <!-- Both Callouts share one cell, so the plate keeps the taller one's
           height through Freigeben; the page's live region announces the
           change once, so neither Callout is a status region of its own. -->
      <Xr name="Callout">
        {@const shown = scene.approved ? "approved" : scene.rejected ? "rejected" : "waiting"}
        <div class="grid [&>*]:col-start-1 [&>*]:row-start-1" data-hero-callout={shown}>
          <div class={shown === "approved" ? "" : "invisible"} aria-hidden={shown === "approved" ? undefined : "true"}><Callout tone="success" title="Unterwegs zurück zu Anna" subtitle="{amount} gehen mit der nächsten Überweisung raus. Der Saldo zeigt es schon." /></div>
          <div class={shown === "rejected" ? "" : "invisible"} aria-hidden={shown === "rejected" ? undefined : "true"}><Callout tone="critical" title="Abgelehnt" subtitle="Anna bekommt eine Mail mit dem Grund und kann den Beleg neu hochladen. Der Saldo bleibt, wie er ist." /></div>
          <div class={shown === "waiting" ? "" : "invisible"} aria-hidden={shown === "waiting" ? undefined : "true"}><Callout tone="neutral" title="Anna wartet auf {amount}" subtitle="Beleg liegt vor. Ein Klick auf Freigeben, und es geht los." /></div>
        </div>
      </Xr>
    </div>
  </div>
{/if}

<style>
  /* WS-3 B: the delta chip answers Freigeben in the other half, then rests.
     The StatTile marks its chip (stat-tile-chip); a position count broke
     when the hero tiles lost their footer. Reduced motion: it appears
     and leaves without the fade. */
  .sc-delta-tile :global([data-slot="stat-tile-chip"]),
  .sc-delta {
    animation: sc-delta 4.2s var(--sc-ease-stage) both;
  }
  /* WS-3 B at rest: the chip's line stays reserved, unseen and unread. */
  .sc-delta-rest :global([data-slot="stat-tile-chip"]) {
    visibility: hidden;
  }
  @keyframes sc-delta {
    0% {
      opacity: 0;
      translate: 0 3px;
    }
    9%,
    86% {
      opacity: 1;
      translate: 0 0;
    }
    100% {
      opacity: 0;
    }
  }
  /* WS-3 C: the sparkline's end point rings twice. Reduced motion: one
     still ring for the same moment. */
  .sc-spark-pulse :global([data-slot="mini-sparkline"] > span) {
    animation: sc-pulse 1.4s var(--sc-ease-stage) 2;
  }
  @keyframes sc-pulse {
    0% {
      box-shadow: 0 0 0 0 color-mix(in oklab, var(--positive-text) 55%, transparent);
    }
    100% {
      box-shadow: 0 0 0 12px color-mix(in oklab, var(--positive-text) 0%, transparent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sc-delta-tile :global([data-slot="stat-tile-chip"]),
    .sc-delta {
      animation: none;
    }
    .sc-spark-pulse :global([data-slot="mini-sparkline"] > span) {
      animation: none;
      box-shadow: 0 0 0 4px color-mix(in oklab, var(--positive-text) 35%, transparent);
    }
  }
</style>
