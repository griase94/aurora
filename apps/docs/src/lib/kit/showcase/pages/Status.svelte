<!-- Honest status: every component's status and reason (kit:gen's ladder),
     guards, callers, and the known gaps the Handbuch pages record.

     Two lists, each in one structure at every width: a row is a table row
     from the width where its columns fit, and a stacked card below it
     (name and mark, then why, then guards and callers), so a phone never
     shows the "what" with the "why" off-screen to the right. The axe table
     that stood here was a hand-typed sweep from 25.09 with one row no longer
     true; it is gone, and the one real finding it held (Tabs matrix cells
     without panels) is fixed in the specimen.

     The public build shows a maturity table instead: every
     component on show, its family, Stable / Beta / Deprecated, and the way
     to its API in the Handbook. The ladder's reasons, the guards, the
     callers and the dated findings are maintainer content and stay in the
     internal build. -->
<script lang="ts">
  import CodeText from "../../handbuch/CodeText.svelte";
  import StatusMark from "../shell/StatusMark.svelte";
  import MarkIcon from "../shell/MarkIcon.svelte";
  import Inline from "../shell/Inline.svelte";
  import { t, L, day } from "../i18n/strings";
  import { ui } from "../route.svelte";
  import { INDEX, INDEX_BY_ID, statusFor, type Mark } from "../meta";
  import { KNOWN_GAPS } from "../findings";
  import { GROUPS } from "../groups";
  import { API } from "../api";
  import StatusBadge from "../shell/StatusBadge.svelte";
  import { PUBLIC, inPackage } from "../public";
  import { publicStatus, type PublicStatus } from "../status-vocab";
  import { handbookUrl } from "../meta";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";

  /** Props without a note, so the kit's JSDoc debt burns down in view. */
  function undocumented(file: string): { open: number; all: number } {
    const props = API[file]?.props ?? [];
    return { open: props.filter((p) => !p.description).length, all: props.length };
  }

  const order: Record<Mark, number> = { gap: 0, unreviewed: 1, stable: 2, deprecated: 3, none: 4 };
  const rows = $derived(
    INDEX.map((i) => ({ i, s: statusFor(i.file, !!i.meta || !!i.partOf) })).sort(
      (a, b) => order[a.s.mark] - order[b.s.mark] || a.i.title.localeCompare(b.i.title),
    ),
  );
  // A zero is not a status: only the marks something stands on are counted.
  const counts = $derived(
    (["stable", "unreviewed", "gap", "deprecated", "none"] as Mark[])
      .map((m) => ({ m, n: rows.filter((r) => r.s.mark === m).length }))
      .filter((c) => c.n > 0),
  );
  /** Findings are recorded in English; in the German chrome they say so. */
  const findingLang = $derived(ui.lang === "de" ? "en" : undefined);

  function jump(id: string) {
    const h = document.getElementById(id);
    h?.scrollIntoView({ block: "start" });
    h?.focus({ preventScroll: true });
  }
  /** A count jumps to the first row of its own mark, not to the board's top. */
  function jumpTo(m: Mark) {
    const row = document.querySelector<HTMLElement>(`[data-board-row][data-mark="${m}"]`);
    if (!row) return jump("board-h");
    row.scrollIntoView({ block: "start" });
    row.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
  }
  /** Components that have at least one dated gap, whatever their mark. */
  const gapComponents = $derived(new Set(KNOWN_GAPS.map((f) => f.on[0])).size);
  const MARK_WORD: Record<Mark, string> = {
    stable: "status.stable",
    unreviewed: "status.unreviewed",
    gap: "status.gap",
    deprecated: "status.deprecated",
    none: "status.none",
  };
  /** The register's link size on every pointer: 24 px on a fine one, 44 px on touch. */
  const linkCls =
    "inline-flex min-h-6 items-center underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11";
  /** A gap row names its first gap, not "1 dated known gap": its first clause, which jumps to the gap's row. */
  const firstGap = (id: string) => KNOWN_GAPS.find((f) => f.on[0] === id);
  const gapsOf = (id: string) => KNOWN_GAPS.filter((f) => f.on[0] === id).length;
  function clause(text: string): string {
    const m = /^(.{12,}?)(?:[;:]|\.(?=\s|$)|\s[–—]\s)/.exec(text);
    const c = (m?.[1] ?? text).trim();
    return c.length > 110 ? c.slice(0, 108).replace(/\s+\S*$/, "") + " …" : c;
  }
  function jumpFinding(id: string) {
    const row = document.getElementById(`finding-${id}`);
    if (!row) return;
    row.scrollIntoView({ block: "center" });
    row.focus({ preventScroll: true });
  }
</script>

{#if PUBLIC}
  {@const shown = rows.filter((r) => r.s.mark !== "none" && !r.i.partOf)}
  {@const byWord = (["stable", "beta", "deprecated"] as PublicStatus[]).map((w) => ({ w, n: shown.filter((r) => publicStatus(r.s.mark) === w).length })).filter((c) => c.n)}
  <div class="flex flex-col gap-10" data-page="status" data-public-status>
    <header class="flex max-w-3xl flex-col gap-3">
      <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{t("status.public.title")}</h1>
      <p class="sc-prose text-lead leading-7 text-ink-700">{t("status.public.lede")}</p>
      <dl class="mt-2 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3" data-status-counts>
        {#each byWord as c (c.w)}
          <div class="flex flex-col gap-1.5 rounded-xl bg-(--sc-chrome-sunk) px-4 py-3">
            <dt class="flex items-center justify-between gap-2"><StatusBadge word={c.w} sunk /><span class="sc-num text-title font-semibold text-ink-900">{c.n}</span></dt>
            <dd class="text-body leading-5 text-ink-700">{t(`status.public.means.${c.w}`)}</dd>
          </div>
        {/each}
      </dl>
    </header>
    <section aria-labelledby="board-h" class="flex max-w-[60rem] flex-col gap-4">
      <h2 id="board-h" tabindex="-1" class="scroll-mt-20 text-title font-semibold tracking-[-0.015em] text-ink-900 outline-none">{t("status.board")}</h2>
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <table role="table" class="w-full text-left text-body" data-status-board>
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <thead role="rowgroup" class="text-meta text-ink-500">
          <!-- svelte-ignore a11y_no_redundant_roles -->
          <tr role="row" class="border-b border-(--sc-chrome-edge)">
            <th role="columnheader" scope="col" class="py-2.5 pr-4 font-semibold">{t("all.col.component")}</th>
            <th role="columnheader" scope="col" class="py-2.5 pr-4 font-semibold max-sm:hidden">{t("status.col.family")}</th>
            <th role="columnheader" scope="col" class="py-2.5 pr-4 font-semibold">{t("all.col.status")}</th>
            <th role="columnheader" scope="col" class="py-2.5 font-semibold"><span class="sc-sr">{t("cp.api")}</span></th>
          </tr>
        </thead>
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <tbody role="rowgroup">
          {#each [...shown].sort((a, b) => a.i.title.localeCompare(b.i.title)) as { i, s } (i.id)}
            {@const hb = handbookUrl(i.file, i.meta?.handbook)}
            <!-- svelte-ignore a11y_no_redundant_roles -->
            <tr role="row" class="border-b border-(--sc-chrome-edge) align-middle" data-board-row={i.id} data-status={publicStatus(s.mark)}>
              <th role="rowheader" scope="row" class="py-2 pr-4 font-medium"><a href="#/c/{i.id}" class="text-ink-900 {linkCls}">{i.title}</a>{#if !inPackage(i.file, i.meta?.importFrom)}<span class="mt-0.5 block text-meta font-normal text-ink-500 sm:hidden" data-product-note>{t("cp.product")}</span>{/if}</th>
              <td role="cell" class="py-2 pr-4 text-ink-500 max-sm:hidden">{L(GROUPS.find((g) => g.id === i.group)?.title)}</td>
              <td role="cell" class="py-2 pr-4"><StatusBadge mark={s.mark} />{#if !inPackage(i.file, i.meta?.importFrom)}<span class="ml-2 text-meta text-ink-500 max-sm:hidden" data-product-note>{t("cp.product")}</span>{/if}</td>
              <td role="cell" class="py-2 text-right">{#if hb}<a href={hb} target="_blank" rel="noopener" class="gap-1 whitespace-nowrap text-ink-700 hover:text-ink-900 {linkCls}">{t("cp.api.short")}<span class="sc-sr">{`: ${i.title} (${t("newTab")})`}</span><ArrowUpRight class="size-3.5" aria-hidden="true" /></a>{/if}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </section>
  </div>
{:else}
<div class="flex flex-col gap-12" data-page="status">
  <header class="flex max-w-3xl flex-col gap-3">
    <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{t("status.title")}</h1>
    <p class="text-lead leading-7 text-ink-700">{t("status.lede")}</p>
    <!-- Two different counts, named as what they count: components by their
         status mark (each a step to the board), and the known gaps below. -->
    <!-- Two by two on a phone: flex-wrap left Deprecated alone on a row (polish). -->
    <dl class="mt-2 grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:flex-wrap" data-status-counts>
      {#each counts as c (c.m)}
        <div class="flex flex-col gap-0.5">
          <dt><StatusMark mark={c.m} size="md" /></dt>
          <dd class="sc-num text-body text-ink-500">
            <button type="button" class="{linkCls} text-left" onclick={() => jumpTo(c.m)}><span class="sc-sr">{`${t(MARK_WORD[c.m] as "status.stable")}: `}</span>{t("status.count.components", { n: c.n })}</button>
          </dd>
        </div>
      {/each}
    </dl>
    <!-- Inline, with the dot glued to the link by a no-break space: when the
         count wraps it starts its line, never the dot (390 DE). -->
    <p class="text-body" data-count-findings>
      <button type="button" onclick={() => jump("gaps-h")} class="gap-1.5 font-medium text-(--sc-warn) {linkCls}"
        ><MarkIcon mark="gap" />{t("status.gaps")}</button
      ><span class="text-ink-500" aria-hidden="true">&nbsp;·</span>
      <span class="sc-num whitespace-nowrap text-ink-500">{t("status.count.findingsOn", { n: KNOWN_GAPS.length, c: gapComponents })}</span>
    </p>
    <p class="text-body text-ink-500">{t("status.legend")}</p>
  </header>

  <!-- Both lists share the board's 84rem cap, rules included: at 2560 the
       finding ran 1250 px (about 170 characters) a line (polish). -->
  <section aria-labelledby="gaps-h" class="flex max-w-[84rem] flex-col gap-4">
    <div class="flex flex-col gap-1.5 border-t border-(--sc-chrome-edge) pt-5">
      <h2 id="gaps-h" tabindex="-1" class="scroll-mt-20 text-title font-semibold tracking-[-0.015em] text-ink-900 outline-none">{t("status.gaps")}</h2>
      <p class="text-lead text-ink-700">{t("status.gaps.lede")}</p>
    </div>
    <!-- A table only from xl: at 768 and 1024 the four columns cut the date
         and squeezed the finding into a 200 px column. -->
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <table role="table" class="w-full table-fixed text-left text-body max-xl:block" data-findings>
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <thead role="rowgroup" class="text-meta text-ink-500 max-xl:sr-only">
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <tr role="row" class="bg-(--sc-chrome-sunk)">
          <th role="columnheader" scope="col" class="rounded-tl-xl px-4 py-2.5 font-semibold">{t("status.col.finding")}</th>
          <th role="columnheader" scope="col" class="w-[11rem] px-4 py-2.5 font-semibold">{t("status.col.component")}</th>
          <th role="columnheader" scope="col" class="w-[18rem] px-4 py-2.5 font-semibold">{t("status.col.where")}</th>
          <th role="columnheader" scope="col" class="w-[8rem] rounded-tr-xl px-4 py-2.5 font-semibold">{t("status.col.date")}</th>
        </tr>
      </thead>
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <tbody role="rowgroup" class="max-xl:flex max-xl:flex-col max-xl:gap-2">
        {#each KNOWN_GAPS as f (f.id)}
          <!-- svelte-ignore a11y_no_redundant_roles -->
          <tr role="row" id="finding-{f.id}" tabindex="-1" class="scroll-mt-24 align-top outline-none focus-visible:ring-2 focus-visible:ring-(--sc-focus) xl:border-t xl:border-(--sc-chrome-edge) max-xl:flex max-xl:flex-col max-xl:gap-1.5 max-xl:rounded-xl max-xl:bg-(--sc-chrome-sunk) max-xl:px-4 max-xl:py-3" data-finding>
            <td role="cell" class="leading-6 text-ink-900 max-xl:block xl:px-4 xl:py-3" lang={findingLang}>
              <span class="mr-1 inline-flex translate-y-0.5 text-(--sc-warn)"><MarkIcon mark="gap" class="size-3.5" /></span><Inline text={L(f.what)} />
            </td>
            <td role="cell" class="font-semibold max-xl:inline max-xl:text-meta xl:px-4 xl:py-3">
              <!-- A gap on a part with no page of its own names it as text:
                   a link led to "Nothing on show here". -->
              {#if INDEX_BY_ID.get(f.on[0] ?? "")?.meta || INDEX_BY_ID.get(f.on[0] ?? "")?.partOf}<a class="text-ink-900 {linkCls}" href="#/c/{f.on[0]}">{f.component}</a
                >{:else}<span class="text-ink-900" data-finding-unlinked>{f.component}</span>{/if}
            </td>
            <td role="cell" class="sc-mono text-meta [overflow-wrap:anywhere] text-ink-500 max-xl:block xl:px-4 xl:py-3">{#if f.where}<CodeText text={f.where} />{/if}</td>
            <td role="cell" class="sc-num text-meta whitespace-nowrap text-ink-700 max-xl:block xl:px-4 xl:py-3 xl:text-body"><time datetime={f.date}>{day(f.date)}</time></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>

  <!-- A size container: the board is a table only where its own box is wide
       enough for a readable Reason column (60rem: Reason at least 16rem
       beside the name, the mark and the guards); narrower, every row stacks.
       A viewport breakpoint left Reason 2 to 83 px wide next to the sidebar
       at 768 to 1180. Notes and callers ride in the name's meta line. -->
  <section aria-labelledby="board-h" class="@container flex max-w-[84rem] flex-col gap-4">
    <h2 id="board-h" tabindex="-1" class="scroll-mt-20 border-t border-(--sc-chrome-edge) pt-5 text-title font-semibold tracking-[-0.015em] text-ink-900 outline-none">{t("status.board")}</h2>
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <!-- Capped at 84rem: Reason keeps a reading measure (about 80ch) and
         Guards stays near its name; at 2560 Reason ran 1550 px wide. -->
    <table role="table" class="w-full max-w-[84rem] text-left text-body @max-[60rem]:block @[60rem]:table-fixed" data-status-board>
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <thead role="rowgroup" class="text-meta text-ink-500 @max-[60rem]:sr-only">
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <tr role="row" class="bg-(--sc-chrome-sunk)">
          <th role="columnheader" scope="col" class="w-[15rem] rounded-tl-xl px-4 py-2.5 font-semibold">{t("all.col.component")}</th>
          <th role="columnheader" scope="col" class="w-[9.5rem] px-4 py-2.5 font-semibold">{t("all.col.status")}</th>
          <th role="columnheader" scope="col" class="px-4 py-2.5 font-semibold">{t("status.col.reason")}</th>
          <th role="columnheader" scope="col" class="w-[18rem] rounded-tr-xl px-4 py-2.5 font-semibold">{t("status.col.guards")}</th>
        </tr>
      </thead>
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <tbody role="rowgroup" class="@max-[60rem]:block">
        {#each rows as { i, s } (i.id)}
          {@const u = undocumented(i.file)}
          {@const g1 = s.mark === "gap" ? firstGap(i.id) : undefined}
          {@const gn = g1 ? gapsOf(i.id) : 0}
          <!-- svelte-ignore a11y_no_redundant_roles -->
          <tr role="row" data-mark={s.mark} class="border-t border-(--sc-chrome-edge) align-top @max-[60rem]:grid @max-[60rem]:grid-cols-[minmax(0,1fr)_auto] @max-[60rem]:items-center @max-[60rem]:gap-x-3 @max-[60rem]:gap-y-1 @max-[60rem]:py-3" data-board-row={i.id}>
            <th role="rowheader" scope="row" class="font-medium @max-[60rem]:block @[60rem]:px-4 @[60rem]:py-2.5" data-board-cell>
              <a href="#/c/{i.id}" class="text-ink-900 {linkCls}">{i.title}</a>
              <!-- Group and callers on one line, the dot bound to what follows it;
                   props without a note on a line of its own, so no line
                   ever starts or ends with a separator. -->
              <span class="block text-meta font-normal text-ink-500" data-board-meta
                >{L(GROUPS.find((g) => g.id === i.group)?.title)}{" "}<span class="whitespace-nowrap"><span aria-hidden="true">·&nbsp;</span>{t("status.callers.n", { n: s.callers })}</span>{#if u.all}<span class="block {u.open ? 'text-ink-700' : ''}" data-undocumented={u.open}><span class="sc-sr">{", "}</span>{t("status.notes.line", { open: u.open, all: u.all })}</span>{/if}</span
              >
            </th>
            <td role="cell" class="@max-[60rem]:block @max-[60rem]:self-start @[60rem]:px-4 @[60rem]:py-2.5" data-board-cell><StatusMark mark={s.mark} /></td>
            <td role="cell" class="text-ink-700 @max-[60rem]:col-span-2 @max-[60rem]:block @[60rem]:px-4 @[60rem]:py-2.5" data-board-cell data-board-reason>
              {#if g1}
                <button type="button" class="inline text-left text-ink-700 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 [@media(pointer:coarse)]:py-2.5" onclick={() => jumpFinding(g1.id)} lang={findingLang} data-board-reason-link><Inline text={clause(L(g1.what))} /></button>{#if gn > 1}{" "}<span class="whitespace-nowrap text-ink-500">{t("status.gaps.more", { n: gn - 1 })}</span>{/if}
              {:else}{s.reason}{/if}
            </td>
            <!-- One guard per line, broken only after a hyphen when it must;
                 a folder's shared guards say so, instead of crediting each part. -->
            <td role="cell" class="sc-mono text-meta text-ink-500 @max-[60rem]:col-span-2 @max-[60rem]:flex @max-[60rem]:flex-wrap @max-[60rem]:gap-x-1 @[60rem]:px-4 @[60rem]:py-2.5" data-board-cell>
              <span class="mr-1 font-sans @[60rem]:hidden">{t("status.col.guards")}:</span>
              {#each s.guards as g, k (g)}<span class="block @max-[60rem]:inline">{g.split("/").pop()}{#if k < s.guards.length - 1}<span class="@[60rem]:hidden">,</span>{/if}</span>{:else}{#if s.folderGuards}<span class="font-sans">{t("status.folderGuards", { n: s.folderGuards })}</span>{:else}—{/if}{/each}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
</div>
{/if}
