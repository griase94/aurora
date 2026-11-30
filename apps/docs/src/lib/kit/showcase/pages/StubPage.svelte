<!-- A component with no entry yet: the same header, a quiet stage, its
     Handbook link, its callers, and the allowlist it sits on. The public
     build keeps only the name, its status and the way to its API
     in the Handbook: the Handbook's "View in Atlas" link may land here. -->
<script lang="ts">
  import CodeText from "../../handbuch/CodeText.svelte";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import StatusMark from "../shell/StatusMark.svelte";
  import CopyChip from "../shell/CopyChip.svelte";
  import SectionHead from "./SectionHead.svelte";
  import { t, L } from "../i18n/strings";
  import { GROUPS } from "../groups";
  import { statusFor, handbookUrl, type IndexItem } from "../meta";
  import { usageFor } from "../maintainer";
  import { findingsFor } from "../findings";
  import { PUBLIC, inPackage } from "../public";
  import StatusBadge from "../shell/StatusBadge.svelte";

  let { item }: { item: IndexItem } = $props();
  const s = $derived(statusFor(item.file, false));
  const real = $derived(statusFor(item.file, true));
  const callers = $derived(usageFor(item.file));
  const group = $derived(GROUPS.find((g) => g.id === item.group));
  const gaps = $derived(findingsFor(item.id));
</script>

{#if PUBLIC}
  {@const hb = handbookUrl(item.file)}
  <article class="flex max-w-3xl flex-col gap-4" data-stub-page={item.id} data-public-stub>
    <nav aria-label={t("cp.breadcrumb")} class="text-body text-ink-500">
      <ol class="flex flex-wrap items-center gap-1.5">
        <li><a href="#/all" class="inline-flex min-h-6 items-center hover:text-ink-900 [@media(pointer:coarse)]:min-h-11">{t("nav.components")}</a></li>
        <li aria-hidden="true">/</li>
        <li><a href="#/all?family={item.group}" class="inline-flex min-h-6 items-center hover:text-ink-900 [@media(pointer:coarse)]:min-h-11">{L(group?.title)}</a></li>
      </ol>
    </nav>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <h1 class="sc-display text-[clamp(2.1rem,4.2vw,3.1rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-ink-900">{item.title}</h1>
      <StatusBadge mark={real.mark} size="md" />
    </div>
    <p class="sc-prose text-lead leading-7 text-ink-700">{t("cp.stub.public")}</p>
    {#if !inPackage(item.file, item.meta?.importFrom)}<p class="text-body text-ink-500" data-fact-product>{t("cp.product")}</p>{/if}
    {#if hb}
      <p><a href={hb} target="_blank" rel="noopener" class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink-900 px-4 text-body font-semibold text-(--sc-chrome-bg) hover:opacity-90">{t("cp.api.link")}<span class="sc-sr">{` (${t("newTab")})`}</span><ArrowUpRight class="size-4" aria-hidden="true" /></a></p>
    {/if}
  </article>
{:else}
<article class="flex flex-col gap-12" data-stub-page={item.id}>
  <header class="flex flex-col gap-4" data-section="header">
    <nav aria-label={t("cp.breadcrumb")} class="text-body text-ink-500">
      <ol class="flex flex-wrap items-center gap-1.5">
        <li><a href="#/all" class="inline-flex items-center hover:text-ink-900 [@media(pointer:coarse)]:min-h-11">{t("nav.components")}</a></li>
        <li aria-hidden="true">/</li>
        <li>{L(group?.title)}</li>
      </ol>
    </nav>
    <div class="flex flex-wrap items-end gap-x-5 gap-y-2">
      <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{item.title}</h1>
      <span class="pb-1.5"><StatusMark mark={s.mark} reason={real.reason} size="md" /></span>
    </div>
    <p class="text-body text-ink-500">{real.reason}</p>
    <div class="flex flex-wrap items-center gap-2">
      <CopyChip label={t("cp.source")} value={item.file} />
      <span class="sc-num inline-flex min-h-8 items-center rounded-lg bg-(--sc-chrome-sunk) px-2.5 text-meta text-ink-700">{t("cp.callers", { n: real.callers })}</span>
      {#if item.row?.handbook && handbookUrl(item.file)}
        <a
          href={handbookUrl(item.file)}
          target="_blank"
          rel="noopener"
          class="inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-meta font-medium text-ink-900 [@media(pointer:coarse)]:min-h-11 underline decoration-ink-300 underline-offset-4"
          >{t("handbook.open")}<ArrowUpRight class="size-3.5" aria-hidden="true" /></a
        >
      {/if}
    </div>
  </header>

  <section aria-labelledby="stub-stage" data-section="stage" class="flex flex-col gap-4">
    <h2 id="stub-stage" class="sc-sr">{t("cp.stage")}</h2>
    <div class="grid min-h-[260px] place-items-center rounded-(--radius-stage) border border-dashed border-ink-300 bg-(--sc-chrome-sunk) px-6 py-12 text-center">
      <div class="flex max-w-md flex-col items-center gap-3">
        <span class="text-figure leading-none font-extralight text-ink-500" aria-hidden="true">○</span>
        <p class="text-title-s font-semibold text-ink-900">{t("cp.stub.stage")}</p>
        <p class="text-body leading-6 text-ink-700">{t("cp.stub.body")}</p>
      </div>
    </div>
  </section>

  {#if item.row?.internals.length}
    <section aria-labelledby="stub-int" class="flex flex-col gap-3">
      <SectionHead id="stub-int" title={t("cp.internals")} />
      <ul class="flex flex-wrap gap-2">{#each item.row.internals as i (i)}<li><code class="sc-mono rounded-md bg-(--sc-chrome-sunk) px-2 py-1 text-meta text-ink-700">{i}</code></li>{/each}</ul>
    </section>
  {/if}

  <section aria-labelledby="stub-callers" class="flex flex-col gap-3">
    <SectionHead id="stub-callers" title={t("cp.stub.callers")} />
    {#if callers.length}
      <ul class="columns-1 gap-8 text-body md:columns-2">
        {#each callers.slice(0, 24) as c (c)}<li class="sc-mono py-0.5 text-ink-700"><CodeText text={c.replace("src/lib/components/", "")} /></li>{/each}
      </ul>
    {:else}<p class="text-sm text-ink-500">{t("cp.callers.none")}</p>{/if}
  </section>

  {#if gaps.length}
    <section aria-labelledby="stub-gaps" class="flex flex-col gap-3">
      <SectionHead id="stub-gaps" title={t("cp.a11y.gaps")} />
      <ul class="flex flex-col gap-2">
        {#each gaps as g (g.id)}<li class="text-body text-ink-700">{L(g.what)}{#if g.where}<span class="text-ink-500"><span class="mx-1" aria-hidden="true">·</span>{g.where}</span>{/if}</li>{/each}
      </ul>
    </section>
  {/if}
</article>
{/if}
