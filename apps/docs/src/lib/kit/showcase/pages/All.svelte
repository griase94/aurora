<!-- All of Aurora: the full wall plus the register — every component,
     human-named, grouped by job, internals folded under their parent. Each
     row leads to a page or a stub; the register links to Status, which lists
     the same components by status with a link to each one's API.

     The wall is grouped by family too, the register's own groups, each
     under a sticky head with an anchor (#/all?family=<id>, the component
     page's breadcrumb links there) and a row of family links on top. Each
     family packs flush (pack.ts), so no family ends on an empty cell. -->
<script lang="ts">
  import { Input } from "../../../../../../../packages/svelte/src/lib/components/ui/input/index.js";
  import Wall from "../wall/Wall.svelte";
  import QuickLook from "../wall/QuickLook.svelte";
  import StatusBadge from "../shell/StatusBadge.svelte";
  import { INTERNAL } from "../public";
  import { peek, setQuery } from "../route.svelte";
  import { holdAnchor } from "../anchor";
  import { settling } from "../wall/work";
  import { t, L } from "../i18n/strings";
  import { GROUPS } from "../groups";
  import { INDEX, LIVE, INDEX_BY_ID, statusFor } from "../meta";
  import { ui } from "../route.svelte";
  import { norm } from "../search";
  import { ws } from "../ws";

  // WS-10: how a phone meets the wall before the register. A: every tile;
  // B: the first 24 and a button for the rest; C: every tile under a
  // sticky Wall | Register switch.
  const phone = $derived(ws("WS-10"));
  function jump(id: string) {
    const h = document.getElementById(id);
    h?.scrollIntoView({ block: "start" });
    h?.focus({ preventScroll: true });
  }

  let { peekId }: { peekId?: string } = $props();

  /** The wall's families, in the register's order; only those with something on show. */
  const families = GROUPS.map((g) => ({ g, items: LIVE.filter((i) => i.group === g.id) })).filter((f) => f.items.length);
  /**
   * A family link (the breadcrumb's, or one of the row on top) brings its head
   * under the bar and keeps it there while the tiles above it settle: the
   * address carries `family=<id>`, and holdAnchor (anchor.ts) re-places the
   * head after every height change until the reader acts. The old two timed
   * scrolls landed 2,500 to 6,300 px off at phone and tablet widths, and
   * moved focus to a heading off screen.
   */
  let nudge = $state(0);
  function toFamily(id: string) {
    setQuery({ family: id });
    nudge++;
  }
  $effect(() => {
    const id = ui.query["family"];
    const clicked = nudge > 0;
    if (typeof id !== "string" || !id) return;
    return holdAnchor(() => document.getElementById(`family-${id}`)?.closest("section") ?? null, {
      smooth: clicked && !ui.reduced,
      // Focus follows only a click, and only once the head is in view.
      onLanded: clicked ? () => document.getElementById(`family-${id}`)?.focus({ preventScroll: true }) : undefined,
      // A long scroll starts many tiles' code on the way: the ones above the
      // head can mount after a second's quiet, so the hold waits for the wall.
      settling,
    });
  });
  let filter = $state("");
  let draft = $state("");
  let timer: ReturnType<typeof setTimeout>;
  const rows = $derived.by(() => {
    const q = norm(filter);
    return GROUPS.map((g) => ({
      g,
      // The public build lists what is on show (a page or a part of one).
      items: INDEX.filter((i) => i.group === g.id && (INTERNAL || !!i.meta || !!i.partOf))
        .filter((i) => !q || norm(i.title + " " + i.id + " " + i.file + " " + (i.meta ? i.meta.summary.en : "")).includes(q))
        .sort((a, b) => a.title.localeCompare(b.title)),
    })).filter((x) => x.items.length);
  });
</script>

<div class="flex flex-col gap-14" data-page="all">
  <header class="flex max-w-3xl flex-col gap-3">
    <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{t("all.title")}</h1>
    <p class="text-lead leading-7 text-ink-700">{t("all.lede")}</p>
    <!-- The register is a wall's length away on a phone: one step there. -->
    <button
      type="button"
      class="inline-flex min-h-11 w-fit items-center gap-1.5 text-body font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 {phone === 'C' ? 'sm:hidden' : ''}"
      onclick={() => jump("register-h")}
      data-jump-register>{t("all.jump")}</button
    >
  </header>

  {#if phone === "C"}
    <!-- WS-10 C: a sticky switch on phones, Wall | Register, under the top bar. -->
    <nav
      aria-label={t("all.switch")}
      class="sticky top-[calc(var(--chrome-bar-h)+env(safe-area-inset-top,0px))] z-20 -mx-4 -mt-10 flex gap-1 bg-(--sc-chrome-bg)/90 px-4 py-2 backdrop-blur sm:hidden"
      data-wall-switch
    >
      <button type="button" class="min-h-11 flex-1 rounded-lg bg-(--sc-chrome-sunk) text-body font-semibold text-ink-900" onclick={() => jump("wall-h")}>{t("all.switch.wall")}</button>
      <button type="button" class="min-h-11 flex-1 rounded-lg text-body font-semibold text-ink-700 hover:bg-(--sc-chrome-sunk)" onclick={() => jump("register-h")}>{t("all.switch.register")}</button>
    </nav>
  {/if}

  <section aria-labelledby="wall-h" class="flex flex-col gap-10">
    <h2 id="wall-h" tabindex="-1" class="sc-sr">{t("home.wall.title")}</h2>
    <nav aria-label={t("all.families")} class="-mt-6" data-family-nav>
      <ul class="flex flex-wrap gap-1.5">
        {#each families as { g, items } (g.id)}
          <li>
            <a
              href="#/all?family={g.id}"
              onclick={(ev) => {
                ev.preventDefault();
                toFamily(g.id);
              }}
              class="inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-body text-ink-700 ring-1 ring-(--sc-chrome-edge) ring-inset transition-colors duration-(--sc-dur-quick) hover:bg-secondary hover:text-ink-900 [@media(pointer:coarse)]:min-h-11"
              >{L(g.title)}<span class="sc-num text-meta text-ink-500">{items.length}</span></a
            >
          </li>
        {/each}
      </ul>
    </nav>
    {#each families as { g, items }, k (g.id)}
      <section aria-labelledby="family-{g.id}" class="flex flex-col gap-3" data-wall-family={g.id}>
        <!-- The family head sticks under the bar while its tiles scroll by. -->
        <div class="sticky top-[calc(var(--chrome-bar-h)+env(safe-area-inset-top,0px))] z-10 -mx-4 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 bg-(--sc-chrome-bg)/92 px-4 py-2.5 backdrop-blur-md sm:-mx-8 sm:px-8" data-family-head>
          <h3 id="family-{g.id}" tabindex="-1" class="text-title-s font-semibold tracking-[-0.01em] text-ink-900 outline-none">{L(g.title)}</h3>
          <p class="text-body text-ink-500">{L(g.job)}</p>
        </div>
        <Wall {items} onopen={(id) => peek(id, "all")} pattern={false} stubs={k === families.length - 1} preload={k === 0 ? 6 : 0} />
      </section>
    {/each}
  </section>

  <!-- From 112rem the register takes the wall's width, its groups in two
       columns, instead of a 72rem island under a 150rem wall. CSS columns,
       not grid rows: a short group no longer waits for its neighbour (220 px holes between Actions and Choice), and the reading order runs
       down the first column, then the second, as the DOM does. -->
  <section aria-labelledby="register-h" class="flex max-w-[72rem] flex-col gap-5 min-[112rem]:max-w-none">
    <div class="flex flex-wrap items-end justify-between gap-4 border-t border-(--sc-chrome-edge) pt-6">
      <div class="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h2 id="register-h" tabindex="-1" class="scroll-mt-20 text-display font-semibold tracking-[-0.02em] text-ink-900 outline-none">{t("all.register")}</h2>
        <!-- The same list with a status filter and a link to each API lives on Status. -->
        <a href="#/status" class="inline-flex min-h-6 items-center text-body font-medium text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900 hover:decoration-ink-900 [@media(pointer:coarse)]:min-h-11" data-register-status>{t("all.register.status")}</a>
      </div>
      <div class="w-full max-w-xs" data-chrome>
        <label for="reg-filter" class="sc-sr">{t("all.filter")}</label>
        <Input
          id="reg-filter"
          type="search"
          placeholder={t("all.filter")}
          value={draft}
          oninput={(e) => {
            draft = (e.currentTarget as HTMLInputElement).value;
            clearTimeout(timer);
            timer = setTimeout(() => (filter = draft), 120);
          }}
        />
      </div>
    </div>
    {#if rows.length === 0}
      <p class="text-ink-500">{t("all.none", { q: filter })}</p>
    {/if}
    <div class="flex flex-col gap-8 min-[112rem]:block min-[112rem]:columns-2 min-[112rem]:gap-x-10" data-register>
      {#each rows as { g, items } (g.id)}
        <div class="flex flex-col gap-2 min-[112rem]:mb-8 min-[112rem]:break-inside-avoid">
          <h3 id="reg-{g.id}" class="flex flex-wrap items-baseline gap-x-3 text-lead font-semibold text-ink-900">{L(g.title)}<span class="text-body font-normal text-ink-500">{L(g.job)}</span></h3>
          <!-- A table from sm; below it each row stacks (name and mark, then
               the file), so nothing sits off-screen behind a sideways scroll.
               A region that can scroll must take focus, or a keyboard never
               reaches its far columns (axe scrollable-region-focusable). -->
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="rounded-xl sc-scroll-x border border-(--sc-chrome-edge)" role="region" aria-labelledby="reg-{g.id}" tabindex="0">
            <!-- svelte-ignore a11y_no_redundant_roles -->
            <table role="table" class="w-full text-left text-body max-sm:block">
              <!-- svelte-ignore a11y_no_redundant_roles -->
              <thead role="rowgroup" class="sc-sr">
                <!-- svelte-ignore a11y_no_redundant_roles -->
                <tr role="row"><th role="columnheader" scope="col">{t("all.col.component")}</th><th role="columnheader" scope="col">{t("all.col.status")}</th></tr>
              </thead>
              <!-- svelte-ignore a11y_no_redundant_roles -->
              <tbody role="rowgroup" class="max-sm:block">
                {#each items as i (i.id)}
                  {@const s = statusFor(i.file, !!i.meta || !!i.partOf)}
                  <!-- svelte-ignore a11y_no_redundant_roles -->
                  <tr role="row" class="border-t border-(--sc-chrome-edge) align-top first:border-t-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-3 max-sm:px-4 max-sm:py-2" data-register-row={i.id}>
                    <th role="rowheader" scope="row" class="px-4 py-2.5 font-medium max-sm:block max-sm:p-0 sm:w-[34%]">
                      <a href="#/c/{i.id}" class="inline-flex min-h-6 items-center [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">{i.title}</a>
                      {#if i.partOf}
                        <span class="mt-0.5 block text-meta font-normal text-ink-500">{t("all.partOf", { whole: INDEX_BY_ID.get(i.partOf)?.title ?? i.partOf })}</span>
                      {/if}
                      {#if INTERNAL && i.row?.internals.length}
                        <span class="mt-0.5 block text-meta font-normal text-ink-500">{t("all.internals", { n: i.row.internals.length, list: i.row.internals.map((x) => x.replace(".svelte", "")).join(", ") })}</span>
                      {/if}
                      <!-- The file is a muted second line (internal build only), cut in the
                           middle so its name survives; the whole path is the title (a path column broke "SelectionBarMessagesProvider.s / velte"). -->
                      {#if INTERNAL}
                        {@const path = i.file.replace("src/lib/components/", "").replace("packages/svelte/src/lib/components/", "")}
                        <span class="sc-mono mt-0.5 block truncate text-micro font-normal text-ink-500" title={i.file} data-register-file>{path.length > 52 ? path.slice(0, 20) + "…" + path.slice(-30) : path}</span>
                      {/if}
                    </th>
                    <!-- Each cell's first line is as tall as the name's link (44 px on a
                         coarse pointer), so the three sit on one line. -->
                    <td role="cell" class="px-4 py-2.5 text-right max-sm:block max-sm:self-start max-sm:p-0"><div class="flex min-h-6 items-center justify-end [@media(pointer:coarse)]:min-h-11">{#if s.mark === "none"}<span class="text-meta text-ink-500">{t("status.none")}</span>{:else}<StatusBadge mark={s.mark} reason={s.reason} />{/if}</div></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>

<QuickLook id={peekId} onclose={() => peek(null, "all")} />
