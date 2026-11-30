<!-- A Foundations chapter. The title leads at the page's left edge, where
     every movement's title sits, with the lede beside it on the instrument
     column's edge from 56rem (the emblem tile stood before the title and reversed the reading order Home uses; the emblem stays on the
     chapter's door on Home). No section number: the chapters
     carry no sequence a reader needs (finish review, 31.10). On one column
     the emblem goes and the heading leads.
     Where older doctrine disagrees with the code, the note lives at the end,
     behind "Notes for maintainers": the page itself speaks with the code's
     authority (code > newer ruling > older brief > older plate). -->
<script lang="ts">
  import { INTERNAL } from "../../public";
  import Prose from "../../shell/Prose.svelte";
  import type { Snippet } from "svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { t } from "../../i18n/strings";
  import { CHAPTERS } from "../../pages";
  import Tpl from "../../shell/Tpl.svelte";
  import LayerBadge from "../../shell/LayerBadge.svelte";
  let {
    slug,
    title,
    lede,
    doctrine = "",
    slots = {},
    children,
  }: { slug: string; title: string; lede: string; doctrine?: string; slots?: Record<string, string>; children: Snippet } = $props();
  const live = CHAPTERS.filter((c) => c.live);
  const idx = $derived(live.findIndex((c) => c.slug === slug));
  const next = $derived(live[idx + 1]);
  const layer = $derived(CHAPTERS.find((c) => c.slug === slug)?.layer ?? "core");
</script>

<!-- A size container: the header and every movement go two-column by the
     chapter's own width (56rem), not the viewport's. -->
<article class="@container flex flex-col gap-12 lg:gap-(--sc-space-chapter)" data-chapter={slug}>
  <header class="sc-field grid grid-cols-1 gap-x-12 gap-y-3 @[56rem]:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)] @[56rem]:items-start">
    <h1 class="sc-display text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-ink-900">{title}</h1>
    <div class="flex flex-col gap-3 @[56rem]:pt-2">
      <p class="sc-prose text-lead leading-7 text-ink-700"><Tpl text={lede} {slots} /></p>
      <!-- The layer sits under the lede, never above the heading (no eyebrow). -->
      <p class="flex"><LayerBadge {layer} /></p>
    </div>
  </header>
  {@render children()}
  <!-- Maintainer notes are internal-build content. -->
  {#if doctrine && INTERNAL}
    <details class="group rounded-2xl bg-(--sc-chrome-sunk) px-5 py-1" data-maintainers>
      <summary class="flex min-h-11 cursor-pointer list-none items-center gap-2 text-body font-medium text-ink-700 [&::-webkit-details-marker]:hidden">
        <ChevronRight class="size-4 transition-transform group-open:rotate-90" aria-hidden="true" />{t("f.maintainers")}
      </summary>
      <p class="sc-prose pb-4 pl-6 text-body leading-6 text-ink-700"><Prose text={doctrine} /></p>
    </details>
  {/if}
  {#if next}
    <a href="#/f/{next.slug}" class="sc-edge group flex items-center justify-between gap-4 rounded-2xl px-6 py-5 ring-1 ring-(--sc-chrome-edge) hover:ring-ink-300">
      <span class="text-title-s font-semibold text-ink-900">{t("f.next", { name: t(next.title) })}</span>
      <ArrowRight class="size-5 text-ink-500 transition-transform group-hover:translate-x-1" aria-hidden="true" />
    </a>
  {/if}
</article>
