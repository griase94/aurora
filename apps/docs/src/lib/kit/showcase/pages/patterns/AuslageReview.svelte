<!-- The Auslage review: a step control, and Freigeben / Ablehnen that really
     move the StatusTimeline, the chip and the Callout. -->
<script lang="ts">
  import { SegmentedControl } from "../../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import { Select } from "../../../../../../../../packages/svelte/src/lib/components/ui/select/index.js";
  import ReviewCard from "./ReviewCard.svelte";
  import XrayLayer from "../../stage/XrayLayer.svelte";
  import { review, STEPS, MADE, MADE_UNLISTED, type ReviewStep } from "./review.svelte";
  import { t } from "../../i18n/strings";
  import { q } from "../../route.svelte";
  import { INDEX_BY_ID } from "../../meta";

  const STEP_LABEL: Record<ReviewStep, { en: string; de: string }> = {
    eingegangen: { en: "Submitted", de: "Eingegangen" },
    in_pruefung: { en: "In review", de: "In Prüfung" },
    geprueft: { en: "Approved", de: "Freigegeben" },
    erstattet: { en: "Paid out", de: "Erstattet" },
    abgelehnt: { en: "Rejected", de: "Abgelehnt" },
  };
  import { ui } from "../../route.svelte";
  let stage: HTMLDivElement | undefined = $state();
  let steps: HTMLDivElement | undefined = $state();
  $effect(() => {
    void review.step;
    requestAnimationFrame(() => {
      // Sideways inside the row only: scrollIntoView would also move the
      // page to the row while the reader works the card below it.
      const c = steps;
      const el = c?.querySelector<HTMLElement>('[aria-checked="true"], [data-state="checked"], [aria-pressed="true"]');
      if (!c || !el) return;
      const r = el.getBoundingClientRect();
      const box = c.getBoundingClientRect();
      if (r.left < box.left || r.right > box.right) c.scrollLeft += r.left - box.left - (box.width - r.width) / 2;
    });
  });
</script>

<!-- From 136rem (about 2200 px) the header, the step control and "Made of"
     form a rail beside the card, so 2560 and 3440 are not a 1,216 px island
     with 600 px empty each side. -->
<div class="flex flex-col gap-10 min-[136rem]:grid min-[136rem]:grid-cols-[minmax(22rem,28rem)_minmax(0,1fr)] min-[136rem]:items-start min-[136rem]:gap-x-16" data-page="review">
  <!-- From xl the step control sits beside the header, so the card's own
       Freigeben and Ablehnen are in the first viewport at 1440x900 (they started at y 891 of 900). In the rail they stack again. -->
  <div class="flex flex-col gap-10 xl:flex-row xl:items-end xl:justify-between xl:gap-12 min-[136rem]:sticky min-[136rem]:top-24 min-[136rem]:col-start-1 min-[136rem]:row-start-1 min-[136rem]:flex-col min-[136rem]:items-start min-[136rem]:justify-start">
  <header class="flex max-w-3xl flex-col gap-3">
    <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{t("p.review")}</h1>
    <p class="text-lead leading-7 text-ink-700">{t("p.review.lede")}</p>
    <p class="text-body text-pretty text-ink-500"><span lang="de" class="font-semibold text-ink-700">Auslage</span>: {t("p.review.gloss")}</p>
  </header>

  <div class="flex flex-col gap-3" data-chrome>
    <label class="text-meta font-semibold text-ink-500" id="step-label" for="step-select">{t("p.review.step")}</label>
    <!-- Below sm five steps are 431 px in a 358 px row: one value from a
         list is a Select there, so every step is in reach without a
         sideways scroll ("Rejected" sat off-screen at 390). -->
    <div class="sm:hidden">
      <Select id="step-select" value={review.step} onchange={(e) => (review.step = (e.currentTarget as HTMLSelectElement).value as ReviewStep)}>
        {#each STEPS as s (s)}<option value={s}>{STEP_LABEL[s][ui.lang]}</option>{/each}
      </Select>
    </div>
    <!-- From sm the segmented row; the chosen step is always in view. -->
    <div class="sc-scroll-x max-sm:hidden" bind:this={steps}>
      <SegmentedControl
        class="w-max max-w-none flex-nowrap [@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
        aria-label={t("p.review.step")}
        value={review.step}
        onValueChange={(v) => (review.step = v as ReviewStep)}
        options={STEPS.map((s) => ({ value: s, label: STEP_LABEL[s][ui.lang] }))}
      />
    </div>
  </div>
  </div>

  <div bind:this={stage} class="sc-ground-wash sc-scroll-x relative rounded-(--radius-stage) p-4 sm:p-8 min-[136rem]:col-start-2 min-[136rem]:row-span-2 min-[136rem]:row-start-1" data-specimen="review">
    <ReviewCard />
    <XrayLayer root={stage} on={q.on("xray")} tick={review.step} />
  </div>

  <section aria-labelledby="made-h" class="flex flex-col gap-3 min-[136rem]:col-start-1 min-[136rem]:row-start-2">
    <h2 id="made-h" class="text-title font-semibold tracking-[-0.015em] text-ink-900">{t("p.review.made")}</h2>
    <ul class="flex flex-wrap gap-2">
      {#each MADE as id (id)}
        {@const it = INDEX_BY_ID.get(id)}
        <li>
          <a href="#/c/{id}" class="inline-flex min-h-9 items-center rounded-full border border-(--sc-chrome-edge) px-3.5 text-body font-medium text-ink-900 hover:border-ink-300 [@media(pointer:coarse)]:min-h-11">{it?.title ?? id}</a>
        </li>
      {/each}
      {#each MADE_UNLISTED as u (u.name)}
        <li><span class="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-(--sc-chrome-sunk) px-3.5 text-body font-medium text-ink-700 [@media(pointer:coarse)]:min-h-11" data-made-unlisted>{u.name}<span class="text-meta font-normal text-ink-500">{t("p.review.made.part")}</span></span></li>
      {/each}
    </ul>
  </section>
</div>
