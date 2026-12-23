<!-- The Auslage review: kit parts (with docs-local stand-ins for the
     medallion and the timeline's words), a real state. Freigeben and Ablehnen move
     the chip, the medallion, the timeline and the Callout. Each step removes
     the button that was pressed, so focus moves to the next step's button
     (it fell to <body>, a sidebar's length from the card). -->
<script lang="ts">
  import { Button } from "../../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import { IdChip } from "../../../../../../../../packages/svelte/src/lib/components/ui/id-chip/index.js";
  import ReviewChip from "../../../stand-ins/ReviewChip.svelte";
  import Medallion from "../../../stand-ins/Medallion.svelte";
  import { FactsTable } from "../../../../../../../../packages/svelte/src/lib/components/ui/facts-table/index.js";
  import ReviewTimeline, { type TimelineEvent } from "../../../stand-ins/ReviewTimeline.svelte";
  import { Callout } from "../../../../../../../../packages/svelte/src/lib/components/ui/callout/index.js";
  import { Avatar } from "../../../../../../../../packages/svelte/src/lib/components/ui/avatar/index.js";
  import { formatMoney } from "../../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { REVIEW_STATUS } from "../../../stand-ins/review-status";
  import Check from "@lucide/svelte/icons/check";
  import X from "@lucide/svelte/icons/x";
  import Send from "@lucide/svelte/icons/send";
  import Clock from "@lucide/svelte/icons/clock";
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import Xr from "../../stage/Xr.svelte";
  import { CARD_SURFACE, CARD_PAD } from "../../../../../../../../packages/svelte/src/lib/components/ui/card-class";
  import { tick } from "svelte";
  import { review, type ReviewStep } from "./review.svelte";

  let actions: HTMLDivElement | undefined = $state();
  async function go(step: ReviewStep) {
    review.step = step;
    await tick();
    actions?.querySelector<HTMLElement>("[data-slot=button]")?.focus();
  }

  let { compact = false }: { compact?: boolean } = $props();
  const p = $derived(REVIEW_STATUS[review.step]);
  const events = $derived.by((): TimelineEvent[] => {
    const s = review.step;
    const ev: TimelineEvent[] = [{ title: "Eingereicht von Anna", timestamp: "14.09.2026 · 18:42", state: "done" }];
    if (s === "eingegangen") return [...ev, { title: "Prüfung", state: "pending" }, { title: "Überweisung", state: "pending" }];
    // A rejection is decided in review: the review step stays in the history.
    if (s === "abgelehnt")
      return [
        ...ev,
        { title: "In Prüfung bei Julia", timestamp: "15.09.2026 · 08:10", state: "done" },
        { title: "Abgelehnt von Julia", timestamp: "16.09.2026 · 09:05", state: "reject", detail: "Beleg unleserlich, bitte neu hochladen." },
      ];
    ev.push({ title: "In Prüfung bei Julia", timestamp: "15.09.2026 · 08:10", state: s === "in_pruefung" ? "now" : "done" });
    if (s === "in_pruefung") return [...ev, { title: "Überweisung", state: "pending" }];
    ev.push({ title: "Freigegeben", timestamp: "16.09.2026 · 09:05", state: s === "geprueft" ? "now" : "done" });
    if (s === "geprueft") return [...ev, { title: "Überweisung", state: "pending" }];
    return [...ev, { title: "Überwiesen an Anna", timestamp: "17.09.2026 · 11:30", state: "done" }];
  });
  const facts = $derived(
    compact
      ? // The headline already says the amount; a second one in another ink was noise.
        [{ label: "Zweck", value: "Gießkannen & Kokosfaser" }]
      : // The figure above is the amount; a Betrag row in a second ink said it twice.
        [
          { label: "Zweck", value: "Gießkannen & Kokosfaser für die Hochbeete" },
          { label: "Eingereicht", value: "14.09.2026", variant: "date" as const },
          { label: "Beleg", value: "Quittung_Baumarkt_0914.jpg", block: true },
          // In full, as the kit's FactsTable rule asks (never hand-masked); the
          // timeline's payout names the same account by its last digits.
          { label: "IBAN", value: "DE02 7001 0080 0001 2345 67", variant: "iban" as const },
          { label: "Sphäre", value: "Ideeller Bereich" },
        ],
  );
</script>

<div class="grid grid-cols-1 gap-5 {compact ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]' : 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]'}" lang="de" data-review-card data-step={review.step}>
  <!-- The kit's card recipe (CARD_SURFACE, CARD_PAD), not a hand-rolled one;
       X-ray tags components, and a recipe is not one. -->
  <article class="{CARD_SURFACE} {CARD_PAD} flex flex-col gap-5">
    <header class="flex flex-wrap items-center gap-3">
      <Xr name="Avatar"><Avatar name="Anna Huber" /></Xr>
      <!-- Never narrower than the id: an id cut short is no id. The status
           chip wraps to its own line instead. -->
      <div class="min-w-max flex-1">
        <p class="text-lead font-semibold text-ink-900">Anna Huber</p>
        <Xr name="IdChip"><IdChip value="AUS-2026-0042" /></Xr>
      </div>
      <!-- In the compact card the medallion's line says the status: one chip
           more said it twice. -->
      {#if !compact}<Xr name="StatusPill"><ReviewChip tone={p.tone} label={p.label} /></Xr>{/if}
    </header>
    <div class="flex items-center gap-4">
      <Medallion tone={p.medallion} size="sm">
          {#snippet icon()}
            {#if review.step === "abgelehnt"}<X />{:else if review.step === "erstattet"}<CircleCheck />{:else if review.step === "geprueft"}<Send />{:else}<Clock />{/if}
          {/snippet}
      </Medallion>
      <!-- The full card says the status once, in its chip; the compact card
           has no chip, so its medallion's line says it (three times). -->
      <div>
        <p class="text-micro font-bold tracking-[0.04em] text-ink-500 uppercase">{compact ? p.label : "Auslage"}</p>
        <p class="sc-num text-figure-s leading-none font-extrabold tracking-[-0.02em] text-ink-900">{formatMoney(2380)}</p>
      </div>
    </div>
    <Xr name="FactsTable"><FactsTable rows={facts} labelWidth="6rem" /></Xr>
    <div class="flex flex-wrap gap-2" bind:this={actions} data-review-actions>
      {#if review.step === "eingegangen" || review.step === "in_pruefung"}
        <!-- The kit's decision grammar (DecisionBand): one basis for both
             answers; with a Beleg, Ablehnen is the quiet secondary with its X. -->
        <Xr name="Button"><Button size="md" class="flex-[1_1_8.5rem]" onclick={() => go("geprueft")}><Check class="size-4" />Freigeben</Button></Xr>
        <Xr name="Button"><Button size="md" variant="secondary" class="flex-[1_1_8.5rem]" onclick={() => go("abgelehnt")}><X class="size-4" />Ablehnen</Button></Xr>
      {:else if review.step === "geprueft"}
        <Xr name="Button"><Button size="md" variant="primary" tone="success" onclick={() => go("erstattet")}><Send class="size-4" />Als überwiesen markieren</Button></Xr>
      {:else}
        <!-- Back to the start of the flow: submitted, not mid-review. -->
        <Xr name="Button"><Button size="md" variant="secondary" onclick={() => go("eingegangen")}><RotateCcw class="size-4" />Von vorn</Button></Xr>
      {/if}
    </div>
  </article>
  <div class="flex flex-col gap-4">
    <Xr name="Callout">
      {#if review.step === "abgelehnt"}
        <Callout tone="critical" title="Abgelehnt" subtitle="Anna bekommt eine Mail mit dem Grund und kann den Beleg neu hochladen." role="status" />
      {:else if review.step === "erstattet"}
        <Callout tone="success" title="Erledigt: {formatMoney(2380)} sind zurück bei Anna" subtitle="Die Buchung steht in der Kasse, der Beleg hängt dran." role="status" />
      {:else if review.step === "geprueft"}
        <Callout tone="open" title="Freigegeben" subtitle="Jetzt nur noch überweisen. Annas IBAN steht in ihren Daten." role="status" />
      {:else}
        <!-- Nothing is checked yet: the Callout says what is there, not a verdict. -->
        <Callout tone="neutral" title={review.step === "eingegangen" ? "Neu eingegangen" : "Wartet auf deine Prüfung"} subtitle="Der Beleg ist angehängt. Schau ihn dir an, dann gib frei oder lehn ab." role="status" />
      {/if}
    </Xr>
    <div class="{CARD_SURFACE} {CARD_PAD}">
      <!-- Under the pattern page's h1 an h2; inside Home's In use section an h3. -->
      <svelte:element this={compact ? "h3" : "h2"} class="mb-3 text-body font-semibold text-ink-900">Verlauf</svelte:element>
      <Xr name="Timeline"><ReviewTimeline {events} /></Xr>
    </div>
  </div>
</div>
