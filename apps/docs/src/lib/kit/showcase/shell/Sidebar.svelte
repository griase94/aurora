<!-- The left index, grouped by job. Sticky with its own scroll at ≥ 1024 px;
     the same list lives in the drawer below that.

     Every group lists its live entries; whatever has no entry yet folds into
     one "Not on show yet" disclosure at the group's end, so a click in the
     index lands on a demo (internal build only: the public build lists what
     is on show and nothing else). No status or layer glyphs per row: status is a text badge on the page and the Status table; a
     deprecated component alone keeps its badge here, so nobody picks it by
     accident. The current page is a tint, never a bar. -->
<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { ui } from "../route.svelte";
  import { t, L } from "../i18n/strings";
  import { GROUPS } from "../groups";
  import { INDEX, INDEX_BY_ID, statusFor } from "../meta";
  import MarkIcon from "./MarkIcon.svelte";
  import { CHAPTERS, PATTERNS } from "../pages";
  import { TEMPLATES } from "../templates/registry";
  import StatusBadge from "./StatusBadge.svelte";
  import { INTERNAL } from "../public";
  import { ws, wsIsToday } from "../ws";

  let {
    onnavigate,
    only,
  }: {
    onnavigate?: () => void;
    /** The Tour's moment frame shows the page links and Foundations alone. */
    only?: "pages-foundations";
  } = $props();

  const byGroup = $derived(
    GROUPS.map((g) => {
      const inGroup = INDEX.filter((i) => i.group === g.id).sort((a, b) => a.title.localeCompare(b.title));
      return { g, live: inGroup.filter((i) => i.meta), stubs: INTERNAL ? inGroup.filter((i) => !i.meta && !i.partOf) : [] };
    }).filter((x) => x.live.length || x.stubs.length),
  );

  /**
   * WS-5: the chapters not built yet. A and B list only what is on show (B
   * adds the Tour); C keeps them as honest "not on show yet" rows; the 29.09
   * build promised them as "soon".
   */
  const planned = $derived(!INTERNAL ? "hide" : wsIsToday("WS-5") ? "soon" : ws("WS-5") === "C" ? "stub" : "hide");
  const tour = $derived(ws("WS-5") === "B");

  /**
   * The page the reader is on. A part's route (#/c/sort-button) opens its
   * whole's page, so the whole's row is current there (the sidebar marked nothing and stayed at the top on part routes).
   */
  const here = $derived.by(() => {
    const m = /^\/c\/(.+)$/.exec(ui.path);
    const whole = m ? INDEX_BY_ID.get(m[1]!)?.partOf : undefined;
    return whole ? `/c/${whole}` : ui.path;
  });
  function current(path: string): boolean {
    return here === path;
  }

  // The current page in view inside its own scroller (the aside or the
  // drawer), never the page: arriving from a link or the palette, ZoneMeter
  // sat 3,700 px down an 840 px sidebar. Scrolled by hand, no focus moved.
  let nav: HTMLElement | undefined = $state();
  $effect(() => {
    void ui.path;
    requestAnimationFrame(() => {
      const link = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      let box: HTMLElement | null = nav ?? null;
      while (box && box.scrollHeight <= box.clientHeight + 1) box = box.parentElement;
      if (!link || !box || box === document.scrollingElement || box === document.body) return;
      const r = link.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (r.top < b.top + 8 || r.bottom > b.bottom - 8) box.scrollTop += r.top - b.top - b.height / 3;
    });
  });
  const row =
    "group flex min-h-8 items-center gap-2 rounded-lg px-2.5 text-body leading-5 transition-colors duration-(--sc-dur-quick) [@media(pointer:coarse)]:min-h-11";
  const rowIdle = "text-ink-700 hover:bg-secondary hover:text-ink-900";
  const rowOn = "bg-secondary font-semibold text-ink-900";
  const head = "px-2.5 pb-1.5 text-meta font-semibold text-ink-500";
</script>

<nav bind:this={nav} aria-label={t("nav.label")} class="flex flex-col gap-6 px-3 pt-5 pb-10 text-sm" data-chrome>
  <div class="flex flex-col gap-0.5">
    <a href="#/" class="{row} {current('/') ? rowOn : rowIdle}" aria-current={current("/") ? "page" : undefined} onclick={onnavigate}>{t("nav.overview")}</a>
    {#if tour}<a href="#/tour" class="{row} {current('/tour') ? rowOn : rowIdle}" aria-current={current("/tour") ? "page" : undefined} onclick={onnavigate} data-nav-tour>{t("nav.tour")}</a>{/if}
    <a href="#/all" class="{row} {current('/all') ? rowOn : rowIdle}" aria-current={current("/all") ? "page" : undefined} onclick={onnavigate}>{t("nav.all")}</a>
    <a href="#/status" class="{row} {current('/status') ? rowOn : rowIdle}" aria-current={current("/status") ? "page" : undefined} onclick={onnavigate}
      >{t("nav.status")}</a
    >
    <a href="#/adopt" class="{row} {current('/adopt') ? rowOn : rowIdle}" aria-current={current("/adopt") ? "page" : undefined} onclick={onnavigate}
      >{t("nav.adopt")}</a
    >
  </div>

  <div role="group" aria-labelledby="nav-found" class="flex flex-col gap-0.5">
    <h2 id="nav-found" class={head}>{t("nav.foundations")}</h2>
    {#each CHAPTERS as c (c.slug)}
      {#if c.live}
        <a href="#/f/{c.slug}" class="{row} {current('/f/' + c.slug) ? rowOn : rowIdle}" aria-current={current("/f/" + c.slug) ? "page" : undefined} onclick={onnavigate}>
          {t(c.title)}
        </a>
      {:else if planned !== "hide"}
        <a href="#/f/{c.slug}" class="{row} text-ink-500 hover:text-ink-700" data-planned={planned} onclick={onnavigate}>
          {t(c.title)}
          {#if planned === "soon"}
            <span class="ml-auto text-meta">{t("nav.soon")}</span>
          {:else}
            <span class="ml-auto inline-flex items-center gap-1 text-meta whitespace-nowrap" title={t("status.none")}><MarkIcon mark="none" class="size-3.5" /> {t("nav.notYet")}</span>
          {/if}
        </a>
      {/if}
    {/each}
  </div>

  {#if !only}
  <div role="group" aria-labelledby="nav-comp" class="flex flex-col gap-4">
    <h2 id="nav-comp" class={head}>{t("nav.components")}</h2>
    {#each byGroup as { g, live, stubs } (g.id)}
      <!-- data-route-group: the Atlas sweep tests the pages one group at a time (app#741). -->
      <div class="flex flex-col gap-0.5" data-route-group={g.id}>
        <h3 class="px-2.5 pb-1 text-body font-semibold text-ink-900">{L(g.title)}</h3>
        <ul class="flex flex-col gap-0.5">
          {#each live as i (i.id)}
            {@const s = statusFor(i.file, true)}
            <li>
              <a
                href="#/c/{i.id}"
                class="{row} {current('/c/' + i.id) ? rowOn : rowIdle}"
                aria-current={current("/c/" + i.id) ? "page" : undefined}
                onclick={onnavigate}
              >
                <span class="min-w-0 flex-1 truncate">{i.title}</span>
                {#if s.mark === "deprecated"}<StatusBadge mark={s.mark} />{/if}
              </a>
            </li>
          {/each}
        </ul>
        {#if stubs.length}
          <details class="group/stubs" open={stubs.some((i) => current("/c/" + i.id))}>
            <summary
              class="{row} cursor-pointer list-none text-body text-ink-500 hover:bg-secondary hover:text-ink-900 [&::-webkit-details-marker]:hidden"
            >
              <ChevronRight class="size-3.5 transition-transform group-open/stubs:rotate-90" aria-hidden="true" />
              {t("nav.stubs", { n: stubs.length })}
            </summary>
            <ul class="flex flex-col gap-0.5 pl-3">
              {#each stubs as i (i.id)}
                <li>
                  <a
                    href="#/c/{i.id}"
                    class="{row} {current('/c/' + i.id) ? rowOn : 'text-ink-500 hover:bg-secondary hover:text-ink-900'}"
                    aria-current={current("/c/" + i.id) ? "page" : undefined}
                    onclick={onnavigate}
                  >
                    <span class="min-w-0 flex-1 truncate">{i.title}</span>
                    <MarkIcon mark="none" class="size-3.5" />
                  </a>
                </li>
              {/each}
            </ul>
          </details>
        {/if}
      </div>
    {/each}
  </div>

  <div role="group" aria-labelledby="nav-pat" class="flex flex-col gap-0.5">
    <h2 id="nav-pat" class={head}>{t("nav.patterns")}</h2>
    {#each PATTERNS as p (p.id)}
      <a href="#/p/{p.id}" class="{row} {current('/p/' + p.id) ? rowOn : rowIdle}" aria-current={current("/p/" + p.id) ? "page" : undefined} onclick={onnavigate}
        >{t(p.title)}</a
      >
    {/each}
  </div>

  <div role="group" aria-labelledby="nav-tpl" class="flex flex-col gap-0.5" data-nav-templates>
    <h2 id="nav-tpl" class={head}>{t("nav.templates")}</h2>
    <a href="#/t" class="{row} {current('/t') ? rowOn : rowIdle}" aria-current={current("/t") ? "page" : undefined} onclick={onnavigate}>{t("nav.templates.all")}</a>
    {#each TEMPLATES as m (m.id)}
      <a href="#/t/{m.id}" class="{row} {current('/t/' + m.id) ? rowOn : rowIdle}" aria-current={current("/t/" + m.id) ? "page" : undefined} lang="en" onclick={onnavigate}
        >{m.title}</a
      >
    {/each}
  </div>
  {/if}
</nav>
