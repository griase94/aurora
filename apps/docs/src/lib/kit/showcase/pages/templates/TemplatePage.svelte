<!-- One screen template: live in every state at phone, tablet and desktop
     width, then everything its manifest says about using it. The screen is a
     real iframe (#frame=/t/<id>), so breakpoints, dvh and fixed bars are real.
     The controls stand above the stage and only change what is inside it. -->
<script lang="ts">
  import { SegmentedControl } from "../../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import { Select } from "../../../../../../../../packages/svelte/src/lib/components/ui/select/index.js";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import CodeText from "../../../handbuch/CodeText.svelte";
  import CopyChip from "../../shell/CopyChip.svelte";
  import StatusBadge from "../../shell/StatusBadge.svelte";
  import Frame from "../../stage/Frame.svelte";
  import { METAS } from "../../registry";
  import { ui, q, setQuery, hrefFor } from "../../route.svelte";
  import { t } from "../../i18n/strings";
  import { TEMPLATE_BY_ID } from "../../templates/registry";
  import { DEFAULT_DENSITY, DENSITIES, SCREENS, SCREEN_KEYS, densityOf, drawnScreen, screenOf, type Screen } from "../../templates/view";

  let { id }: { id: string } = $props();

  // The router opens this page for a known id only.
  const m = $derived(TEMPLATE_BY_ID.get(id)!);

  const first = $derived(m.states[0]!.id);
  const shownState = $derived(m.states.find((s) => s.id === q.get("state")) ?? m.states[0]!);
  const density = $derived(densityOf(q.get("density")));
  const asked = $derived(screenOf(q.get("vp")));

  let room = $state(0);
  const drawn = $derived(drawnScreen(asked, room));
  /** The width asked for has no readable scale in this window: the caption says what shows instead. */
  const note = $derived(room > 0 && asked !== "390" && drawn.w !== SCREENS[asked].w ? t("tpl.vp.fellback", { asked, w: drawn.w }) : "");

  /** From 136rem phone and desktop stand side by side, as on Compose; below it the Width control picks one. */
  // Read before the first render: a frame drawn alone and then again beside its twin would load twice,
  // and the first load, cut off, counts as a failed request.
  const wide = typeof matchMedia === "function" ? matchMedia("(min-width: 136rem)") : null;
  let both = $state(wide?.matches ?? false);
  $effect(() => {
    if (!wide) return;
    const on = () => (both = wide.matches);
    wide.addEventListener("change", on);
    return () => wide.removeEventListener("change", on);
  });

  const route = $derived(`/t/${m.id}?state=${shownState.id}&density=${density}`);
  const alone = $derived(
    "#frame=" + hrefFor(`/t/${m.id}`, { state: shownState.id, density, theme: ui.theme, lang: ui.lang, brand: ui.brand }).slice(1),
  );

  /** The component page of an entry: the one named like it where several share the entry. */
  function pageOf(entry: string) {
    const hits = METAS.filter((x) => x.importFrom === entry);
    return hits.find((x) => entry.endsWith(`/${x.id}`)) ?? hits[0];
  }

  // What a person who likes the screen came for stands first. Each line runs as pasted:
  // without a folder, `add` copies under the app's lib folder and says where.
  const commands = $derived([
    { label: t("tpl.take.add"), value: `pnpm exec aurora-templates add ${m.id}` },
    { label: t("tpl.take.show"), value: `pnpm exec aurora-templates show ${m.id}` },
    { label: t("tpl.take.list"), value: "pnpm exec aurora-templates list" },
  ]);

  const h2 = "text-title leading-7 font-semibold tracking-[-0.018em] text-ink-900";
  const sectionCls = "grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,0.5fr)_minmax(0,1.5fr)]";
  const list = "flex min-w-0 max-w-3xl flex-col divide-y divide-(--sc-chrome-edge) [&>li]:py-3 [&>li:first-child]:pt-0 [&>li:last-child]:pb-0";
  const link = "text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900";
</script>

{#snippet select(sid: string, label: string, value: string, options: { value: string; label: string }[], pick: (v: string) => void)}
  <Select id={sid} aria-label={label} {value} onchange={(e) => pick(e.currentTarget.value)}>
    {#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
  </Select>
{/snippet}

<!-- A segmented row from sm where the options are few; a Select below it and
     for a longer list, so no option is ever cut off or scrolled away. -->
{#snippet choice(name: string, label: string, value: string, options: { value: string; label: string }[], pick: (v: string) => void)}
  {@const few = options.length <= 4}
  <!-- On a phone the long list takes the row; two short ones share the next, so the stage starts sooner. -->
  <div class="flex min-w-0 flex-col gap-2 {few ? 'max-sm:min-w-[40%] max-sm:flex-1' : 'max-sm:w-full'}" data-control={name}>
    <span class="text-meta font-semibold text-ink-500">{label}</span>
    <div class={few ? "sm:hidden" : "sm:w-72"}>{@render select(`tpl-${name}`, label, value, options, pick)}</div>
    {#if few}
      <!-- As tall as the Select beside it, so the labels above the two stand on one line. -->
      <div class="items-center max-sm:hidden sm:flex sm:min-h-11">
        <SegmentedControl size="row" aria-label={label} {value} onValueChange={pick} items={options} />
      </div>
    {/if}
  </div>
{/snippet}

{#snippet stage(s: Screen, name: string, frameNote: string)}
  <figure class="m-0 flex min-w-0 flex-col items-center gap-2">
    {#if both}<figcaption class="sc-twin-label rounded-full bg-card px-2.5 py-0.5 text-micro font-semibold text-ink-700">{name}</figcaption>{/if}
    <Frame {route} theme={ui.theme} lang={ui.lang} width={s.w} height={s.h} device={s.device} title={t("stage.frame", { name: m.title, w: s.w })} note={frameNote} />
  </figure>
{/snippet}

<article class="flex flex-col gap-14" data-page="template">
  <div class="flex flex-col gap-8">
    <header class="flex max-w-3xl flex-col items-start gap-3">
      <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900" lang="en">{m.title}</h1>
      <p class="text-lead leading-7 text-pretty text-ink-700" lang="en">{m.purpose}</p>
      <p class="flex flex-wrap items-center gap-2 text-body text-ink-500"><StatusBadge word={m.status} size="md" />{t(`tpl.frame.${m.frame}`)}</p>
    </header>

    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-end gap-x-6 gap-y-4" role="group" aria-label={t("tpl.controls")} data-chrome data-template-controls>
        {@render choice("state", t("tpl.state"), shownState.id, m.states.map((s) => ({ value: s.id, label: s.title })), (v) => setQuery({ state: v === first ? undefined : v }))}
        {#if !both}
          {@render choice("vp", t("tpl.width"), asked, SCREEN_KEYS.map((k) => ({ value: k, label: k })), (v) => setQuery({ vp: v === "390" ? undefined : v }))}
        {/if}
        {@render choice("density", t("stage.density"), density, DENSITIES.map((d) => ({ value: d, label: t(`stage.density.${d}`) })), (v) => setQuery({ density: v === DEFAULT_DENSITY ? undefined : v }))}
        <a
          href={alone}
          target="_blank"
          rel="noopener"
          class="inline-flex min-h-11 items-center gap-1.5 text-body font-medium {link}"
          data-template-alone>{t("tpl.alone")}<span class="sc-sr">{` (${t("newTab")})`}</span><ArrowUpRight class="size-4" aria-hidden="true" /></a
        >
      </div>

      <!-- What the chosen state shows and what to try in it, where the state is chosen. -->
      {#if shownState.note}<p class="max-w-3xl text-body leading-6 text-pretty text-ink-700" lang="en" data-template-note>{shownState.note}</p>{/if}

      <!-- On a phone the card bleeds to the screen's edges, so the frame shows
           at 100 % there, as on Compose. -->
      <div class="sc-ground-wash min-w-0 rounded-(--radius-stage) border border-(--sc-chrome-edge) p-4 max-[30rem]:-mx-4 max-[30rem]:rounded-none max-[30rem]:border-x-0 max-[30rem]:px-0 sm:p-8" data-specimen="template" data-template-stage={both ? "both" : asked}>
        <div bind:clientWidth={room} class={both ? "grid grid-cols-[25.5rem_minmax(0,1fr)] items-start gap-8" : ""}>
          {#if both}
            {@render stage(SCREENS["390"], "390", "")}
            {@render stage(SCREENS["1280"], "1280", "")}
          {:else}
            {@render stage(drawn, asked, note)}
          {/if}
        </div>
      </div>
    </div>
  </div>

  <section aria-labelledby="tpl-take" class={sectionCls} data-section="take">
    <div class="flex flex-col gap-2">
      <h2 id="tpl-take" class={h2}>{t("tpl.take")}</h2>
      <p class="text-body leading-6 text-ink-700">{t("tpl.take.note")}</p>
    </div>
    <ul class="flex min-w-0 flex-col items-start gap-2">
      {#each commands as c (c.value)}<li class="max-w-full min-w-0"><CopyChip label={c.label} value={c.value} /></li>{/each}
    </ul>
  </section>

  <section aria-labelledby="tpl-use" class={sectionCls} data-section="use">
    <h2 id="tpl-use" class={h2}>{t("tpl.use")}</h2>
    <ul class="flex max-w-3xl list-disc flex-col gap-2 pl-5 text-body leading-6 text-ink-700" lang="en">
      {#each m.useWhen as u (u)}<li>{u}</li>{/each}
    </ul>
  </section>

  {#if m.notFor.length}
    <section aria-labelledby="tpl-not" class={sectionCls} data-section="not-for">
      <h2 id="tpl-not" class={h2}>{t("tpl.not")}</h2>
      <ul class={list}>
        {#each m.notFor as n (n.case)}
          <li class="flex flex-col gap-1 text-body leading-6">
            <span class="text-ink-700" lang="en">{n.case}</span>
            <span class="text-ink-500"
              >{t("tpl.not.instead")}{" "}{#if TEMPLATE_BY_ID.has(n.instead)}<a href="#/t/{n.instead}" class="font-medium {link}" lang="en">{TEMPLATE_BY_ID.get(n.instead)!.title}</a>{:else}<span class="font-medium text-ink-900" lang="en">{n.instead}</span>{/if}</span
            >
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section aria-labelledby="tpl-adapt" class={sectionCls} data-section="adapt">
    <h2 id="tpl-adapt" class={h2}>{t("tpl.adapt")}</h2>
    <ol class={list} lang="en">
      {#each m.adapt as a (a.place)}
        <li class="flex flex-col gap-1 text-body leading-6">
          <span class="font-semibold text-ink-900">{a.place}</span>
          <span class="text-ink-700">{a.change}</span>
        </li>
      {/each}
    </ol>
  </section>

  <section aria-labelledby="tpl-decide" class={sectionCls} data-section="decisions">
    <h2 id="tpl-decide" class={h2}>{t("tpl.decide")}</h2>
    <ul class={list}>
      {#each m.decisions as d (d.id)}
        <li class="flex flex-col gap-1 text-body leading-6">
          <span class="font-semibold text-ink-900" lang="en">{d.question}</span>
          <span class="text-ink-700"><span class="text-ink-500">{t("tpl.decide.default")}</span>{" "}<span lang="en">{d.default}</span></span>
          {#if d.options?.length}
            <div class="text-ink-700">
              <span class="text-ink-500">{t("tpl.decide.options")}</span>
              <ul class="list-disc pl-5" lang="en">{#each d.options as o (o)}<li>{o}</li>{/each}</ul>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  </section>

  {#if m.data.length}
    <section aria-labelledby="tpl-data" class={sectionCls} data-section="data">
      <h2 id="tpl-data" class={h2}>{t("tpl.data")}</h2>
      <ul class={list}>
        {#each m.data as d (d.prop)}
          <li class="flex flex-col gap-1">
            <p class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <code class="sc-mono text-body font-semibold text-ink-900">{d.prop}</code>
              <code class="sc-mono min-w-0 text-meta wrap-anywhere text-ink-500">{d.type}</code>
              {#if d.required}<span class="text-meta font-medium text-ink-700">{t("tpl.data.required")}</span>{/if}
            </p>
            <p class="text-body leading-6 text-ink-700" lang="en">{d.meaning}</p>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section aria-labelledby="tpl-states" class={sectionCls} data-section="states">
    <h2 id="tpl-states" class={h2}>{t("tpl.states")}</h2>
    <ul class={list} lang="en">
      {#each m.states as s (s.id)}
        <li class="flex flex-col gap-1 text-body leading-6">
          <span class="font-semibold text-ink-900">{s.title}</span>
          {#if s.note}<span class="text-ink-700">{s.note}</span>{/if}
        </li>
      {/each}
    </ul>
  </section>

  <section aria-labelledby="tpl-parts" class={sectionCls} data-section="parts">
    <h2 id="tpl-parts" class={h2}>{t("tpl.parts")}</h2>
    <ul class="flex flex-wrap content-start gap-2">
      {#each m.entries as e (e)}
        {@const page = pageOf(e)}
        <li class="max-w-full">
          {#if page}
            <a href="#/c/{page.id}" class="inline-flex min-h-9 items-center rounded-full border border-(--sc-chrome-edge) px-3.5 text-body font-medium text-ink-900 hover:border-ink-300 [@media(pointer:coarse)]:min-h-11" title={e}>{page.title}</a>
          {:else}
            <code class="sc-mono inline-flex min-h-9 max-w-full items-center rounded-full bg-(--sc-chrome-sunk) px-3.5 text-meta text-ink-700 [@media(pointer:coarse)]:min-h-11"><span class="min-w-0"><CodeText text={e} /></span></code>
          {/if}
        </li>
      {/each}
    </ul>
  </section>

  {#if m.gaps.length}
    <section aria-labelledby="tpl-gaps" class={sectionCls} data-section="gaps">
      <h2 id="tpl-gaps" class={h2}>{t("tpl.gaps")}</h2>
      <ul class={list}>
        {#each m.gaps as g (g.what)}
          <li class="flex flex-col gap-1 text-body leading-6">
            <span class="font-semibold text-ink-900" lang="en">{g.what}</span>
            <span class="text-ink-700"><span class="text-ink-500">{t("tpl.gaps.standIn")}</span>{" "}<span lang="en">{g.standIn}</span></span>
            {#if g.issue}
              <a href={g.issue} target="_blank" rel="noopener" class="inline-flex min-h-6 w-fit items-center gap-1 text-meta {link} [@media(pointer:coarse)]:min-h-11"
                >{t("tpl.gaps.issue")}<span class="sc-sr">{` (${t("newTab")})`}</span><ArrowUpRight class="size-3.5" aria-hidden="true" /></a
              >
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</article>
