<!-- A Foundations chapter that is planned but not on show (07 to 09): the
     address is real, so it says what the chapter will show, opens the
     Handbook page that already covers the ground where there is one, and
     lists the live chapters second (it read as an error page). -->
<script lang="ts">
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import { t, type StringKey } from "../i18n/strings";
  import { CHAPTERS } from "../pages";
  import { HANDBOOK_BASE } from "../meta";
  import StatusMark from "../shell/StatusMark.svelte";

  let { slug }: { slug: string } = $props();
  const c = $derived(CHAPTERS.find((x) => x.slug === slug)!);
  const live = CHAPTERS.filter((x) => x.live);
  /** What each planned chapter will show, and its Handbook page where one exists. */
  const PLAN: Record<string, { will: StringKey; docs?: string }> = {
    icons: { will: "f.planned.icons", docs: "foundations-icons--docs" },
    states: { will: "f.planned.states", docs: "foundations-states--docs" },
    a11y: { will: "f.planned.a11y" },
  };
  const plan = $derived(PLAN[slug]);
  const docs = $derived(plan?.docs && HANDBOOK_BASE ? `${HANDBOOK_BASE}?path=/docs/${plan.docs}` : "");
</script>

<!-- The live chapters' header grid (Chapter.svelte): the numeral in the label
     column, the name and what it will show on the instrument column's edge,
     so a planned chapter's left edges match every live one at every width
     (a 42rem block on the column's left edge at 2560). The h1 is the
     chapter's name; its state is a chip, not a sentence. -->
<article class="@container flex flex-col gap-10" data-planned-chapter={slug}>
  <header class="sc-field grid grid-cols-1 gap-x-12 gap-y-2 @[56rem]:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)] @[56rem]:items-end">
    <span class="sc-display sc-num -ml-[0.06em] text-[clamp(3.75rem,11vw,9.5rem)] leading-[0.8] font-[200] tracking-[-0.06em] text-ink-500 @[56rem]:pb-1" aria-hidden="true">{c.n}</span>
    <div class="flex flex-col items-start gap-3 pb-1">
      <h1 class="sc-display text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance text-ink-900">{t(c.title)}</h1>
      <span class="inline-flex rounded-full bg-(--sc-chrome-sunk) px-2.5 py-1" data-planned-chip><StatusMark mark="none" size="md" /></span>
    </div>
  </header>
  <div class="grid grid-cols-1 gap-x-12 gap-y-5 @[56rem]:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)]">
  <div class="flex max-w-2xl flex-col items-start gap-5 @[56rem]:col-start-2">
  {#if plan}<p class="sc-prose text-lead leading-7 text-ink-700">{t(plan.will)}</p>{/if}
  {#if docs}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
    <a href={docs} class="inline-flex min-h-11 items-center gap-1.5 text-lead font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900" data-planned-docs
      >{t("f.planned.docs")}<ArrowUpRight class="size-4" aria-hidden="true" /></a
    >
  {/if}
  <div class="mt-4 flex flex-col gap-1">
    <p class="text-body text-ink-500">{t("f.planned.body")}</p>
    <ul class="flex flex-col">
      {#each live as l (l.slug)}
        <li>
          <a href="#/f/{l.slug}" class="group inline-flex min-h-11 items-center gap-3 text-lead text-ink-900"
            ><span class="sc-num text-body text-ink-500">{l.n}</span><span class="underline decoration-ink-300 underline-offset-4 group-hover:decoration-ink-900">{t(l.title)}</span></a
          >
        </li>
      {/each}
    </ul>
  </div>
  </div>
  </div>
</article>
