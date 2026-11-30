<!-- ⌘K. Built on the kit's own Dialog and Input, as an ARIA combobox:
     arrow keys move, Enter opens (or copies a token), Esc closes. The input
     takes focus synchronously and the query clears on every open. With no
     query it is never blank: the places this browser opened last,
     then a few suggested starting points. -->
<script lang="ts">
  import * as Dialog from "../../../../../../../packages/svelte/src/lib/components/ui/dialog/index.js";
  import { Input } from "../../../../../../../packages/svelte/src/lib/components/ui/input/index.js";
  import Search from "@lucide/svelte/icons/search";
  import CornerDownLeft from "@lucide/svelte/icons/corner-down-left";
  import ComponentIcon from "@lucide/svelte/icons/component";
  import Puzzle from "@lucide/svelte/icons/puzzle";
  import CircleDashed from "@lucide/svelte/icons/circle-dashed";
  import BookA from "@lucide/svelte/icons/book-a";
  import Layers from "@lucide/svelte/icons/layers";
  import LayoutTemplate from "@lucide/svelte/icons/layout-template";
  import LayoutGrid from "@lucide/svelte/icons/layout-grid";
  import Keyboard from "@lucide/svelte/icons/keyboard";
  import FileText from "@lucide/svelte/icons/file-text";
  import { ui, announce } from "../route.svelte";
  import { t } from "../i18n/strings";
  import { search, type Hit } from "../search";
  import StatusBadge from "./StatusBadge.svelte";
  import { INDEX_BY_ID, statusFor } from "../meta";
  import { L } from "../i18n/strings";

  /** This browser's recent picks (localStorage, a per-viewer convenience; nothing breaks without it). */
  const RECENT_KEY = "atlas.palette.recent";
  function readRecent(): Hit[] {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as Hit[];
      return Array.isArray(raw) ? raw.filter((h) => typeof h?.href === "string" && h.href.startsWith("#/")).slice(0, 4) : [];
    } catch {
      return [];
    }
  }
  function remember(h: Hit) {
    if (!h.href || h.kind === "token" || h.id === "all-fallback") return;
    try {
      const keep = { kind: h.kind, id: h.id, title: h.title, sub: h.sub, href: h.href, score: 0 };
      localStorage.setItem(RECENT_KEY, JSON.stringify([keep, ...readRecent().filter((r) => r.href !== h.href)].slice(0, 4)));
    } catch {
      /* storage blocked: no recents, nothing else changes */
    }
  }
  /** Where a first visit usually wants to go. */
  function suggested(): Hit[] {
    const button = INDEX_BY_ID.get("button");
    return [
      { kind: "page" as const, id: "s-adopt", title: t("nav.adopt"), sub: t("search.suggest.adopt"), href: "#/adopt", score: 0 },
      { kind: "page" as const, id: "s-colour", title: t("f.colour"), sub: t("search.suggest.colour"), href: "#/f/colour", score: 0 },
      ...(button?.meta ? [{ kind: "component" as const, id: button.id, title: button.title, sub: L(button.meta.line), href: `#/c/${button.id}`, score: 0 }] : []),
      { kind: "page" as const, id: "s-review", title: t("p.review"), sub: t("search.suggest.review"), href: "#/p/auslage-review", score: 0 },
      { kind: "page" as const, id: "s-compose", title: t("p.compose"), sub: t("search.suggest.compose"), href: "#/p/compose-kasse", score: 0 },
    ];
  }

  let { query = $bindable("") }: { query?: string } = $props();
  let active = $state(0);
  const found = $derived(ui.paletteOpen ? search(query, ui.theme) : []);
  /** A search never dead-ends: with nothing found, the one option is the whole kit. */
  const none = $derived(ui.paletteOpen && !!query.trim() && found.length === 0);
  const recent = $derived(ui.paletteOpen && !query.trim() ? readRecent() : []);
  const idle = $derived(ui.paletteOpen && !query.trim() ? [...recent, ...suggested().filter((s) => !recent.some((r) => r.href === s.href))] : []);
  const hits = $derived<Hit[]>(
    none ? [{ kind: "page", id: "all-fallback", title: t("nav.all"), sub: t("search.empty", { q: query.trim() }), href: "#/all", score: 0 }] : query.trim() ? found : idle,
  );
  /** The runs of the list: Recent and Suggested without a query (each a named group), else one flat run. */
  const groups = $derived<{ key: "recent" | "suggested" | null; from: number; to: number }[]>(
    query.trim()
      ? [{ key: null, from: 0, to: hits.length }]
      : [
          { key: "recent" as const, from: 0, to: recent.length },
          { key: "suggested" as const, from: recent.length, to: hits.length },
        ].filter((g) => g.to > g.from),
  );
  $effect(() => {
    void query;
    active = 0;
  });

  const kindLabel = (h: Hit) =>
    h.kind === "component"
      ? t("search.kind.component")
      : h.kind === "part"
        ? t("search.kind.part")
        : h.kind === "stub"
        ? t("search.kind.stub")
        : h.kind === "token"
          ? t("search.kind.token")
          : h.kind === "term"
            ? t("search.kind.term")
            : t("search.kind.page");

  /**
   * One drawn glyph per kind of result, in the shell's one stroke: a component, a part of
   * one, a planned one (dashed), a glossary term, a foundation chapter, a
   * pattern, the whole kit, the keyboard list, any other page. Token results
   * show their own colour instead.
   */
  const kindIcon = (h: Hit) =>
    h.kind === "component"
      ? ComponentIcon
      : h.kind === "part"
        ? Puzzle
        : h.kind === "stub"
          ? CircleDashed
          : h.kind === "term"
            ? BookA
            : h.action === "keys"
              ? Keyboard
              : h.href?.startsWith("#/f/")
                ? Layers
                : h.href?.startsWith("#/p/")
                  ? LayoutTemplate
                  : h.href === "#/all"
                    ? LayoutGrid
                    : FileText;

  function choose(h: Hit | undefined) {
    if (!h) return;
    if (h.kind === "token" && h.copy) {
      void navigator.clipboard?.writeText(h.copy).catch(() => {});
      announce(t("copied.what", { what: h.copy }));
      ui.paletteOpen = false;
      return;
    }
    remember(h);
    ui.paletteOpen = false;
    if (h.action === "keys") ui.keysOpen = true;
    else if (h.href) location.hash = h.href.slice(1);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      active = Math.min(hits.length - 1, active + 1);
      scrollActive();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      active = Math.max(0, active - 1);
      scrollActive();
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(hits[active]);
    }
  }
  function scrollActive() {
    queueMicrotask(() => document.getElementById(`sc-opt-${active}`)?.scrollIntoView({ block: "nearest" }));
  }
</script>

<Dialog.Root bind:open={ui.paletteOpen}>
  <Dialog.Content
    data-chrome
    size="lg"
    placement="top"
    class="gap-0 overflow-hidden p-0"
    showCloseButton={false}
    onOpenAutoFocus={(e) => {
      e.preventDefault();
      document.getElementById("sc-palette-input")?.focus();
    }}
  >
    <Dialog.Title class="sc-sr">{t("search.label")}</Dialog.Title>
    <Dialog.Description class="sc-sr">{t("search.hint")}</Dialog.Description>
    <!-- Focus is drawn INSIDE the field row (an inset ring on focus-within), so
         the dialog's rounded edge can never clip it. -->
    <div class="m-1.5 flex items-center gap-2 rounded-xl px-2.5 ring-inset focus-within:ring-2 focus-within:ring-(--sc-focus)">
      <Search class="size-4 shrink-0 text-ink-500" aria-hidden="true" />
      <Input
        id="sc-palette-input"
        bind:value={query}
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls="sc-palette-list"
        aria-activedescendant={hits.length ? `sc-opt-${active}` : undefined}
        aria-autocomplete="list"
        aria-label={t("search.label")}
        placeholder={t("search.placeholder")}
        autocomplete="off"
        spellcheck={false}
        class="h-11 border-0 bg-transparent px-1 text-lead shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none dark:bg-transparent [&:focus-visible]:outline-none"
        {onkeydown}
      />
      <kbd class="sc-mono rounded border border-(--sc-chrome-edge) px-1.5 py-0.5 text-micro text-ink-500">Esc</kbd>
    </div>
    <ul id="sc-palette-list" role="listbox" aria-label={t("search.label")} class="max-h-[min(60vh,28rem)] overflow-y-auto border-t border-(--sc-chrome-edge) p-1.5">
      {#snippet option(h: Hit, i: number)}
        {@const item = INDEX_BY_ID.get(h.id)}
        <li
          id="sc-opt-{i}"
          role="option"
          aria-selected={i === active}
          class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 {i === active ? 'bg-secondary' : ''}"
          onmousemove={() => (active = i)}
          onclick={() => choose(h)}
          onkeydown={() => {}}
        >
          {#if h.kind === "token"}
            <span
              aria-hidden="true"
              data-specimen="swatch"
              class="size-6 shrink-0 rounded-md border border-(--sc-chrome-edge)"
              style:background={h.swatch ?? `var(${h.id})`}
            ></span>
          {:else}
            {@const Icon = kindIcon(h)}
            <span aria-hidden="true" data-kind-icon={h.kind} class="grid size-6 shrink-0 place-items-center rounded-md bg-(--sc-chrome-sunk) {i === active ? 'text-ink-900' : 'text-ink-700'}"
              ><Icon class="size-3.5" /></span
            >
          {/if}
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-medium text-ink-900 {h.kind === 'token' ? 'sc-mono text-body' : ''}" lang={h.kind === "term" ? "de" : undefined}>{h.title}</span>
            <span class="truncate text-xs text-ink-500 {h.kind === 'token' ? 'sc-mono' : ''}">{h.sub}</span>
          </span>
          {#if item && (h.kind === "component" || h.kind === "stub" || h.kind === "part")}
            {@const s = statusFor(item.file, !!item.meta || !!item.partOf)}
            {#if s.mark === "deprecated"}<StatusBadge mark={s.mark} />{/if}
          {/if}
          <span class="shrink-0 text-micro text-ink-500">{kindLabel(h)}</span>
          {#if i === active}<CornerDownLeft class="size-3.5 shrink-0 text-ink-500" aria-hidden="true" />{/if}
        </li>
      {/snippet}
      <!-- Without a query the list has two runs, Recent and Suggested; each is
           a group named by its heading, so a screen reader hears the grouping
           and not one flat list (the options keep their order and their ids). -->
      {#each groups as g (g.key ?? "flat")}
        {#if g.key}
          <li role="group" aria-labelledby="sc-pg-{g.key}">
            <ul role="none">
              <li id="sc-pg-{g.key}" role="presentation" class="px-2.5 pt-2 pb-1 text-meta font-semibold text-ink-500" data-palette-group>{t(g.key === "recent" ? "search.recent" : "search.suggested")}</li>
              {#each hits.slice(g.from, g.to) as h, j (h.kind + h.id)}
                {@render option(h, g.from + j)}
              {/each}
            </ul>
          </li>
        {:else}
          {#each hits as h, i (h.kind + h.id)}
            {@render option(h, i)}
          {/each}
        {/if}
      {/each}
      {#if !hits.length}
        {#if query.trim()}
          <li class="px-3 py-6 text-center text-sm text-ink-500" role="presentation">{t("search.empty", { q: query })}</li>
        {:else}
          <li class="px-3 py-5 text-center text-xs text-ink-500" role="presentation">{t("search.hint")}</li>
        {/if}
      {/if}
    </ul>
    {#if !query.trim()}<p class="border-t border-(--sc-chrome-edge) px-4 py-2 text-micro text-ink-500 [@media(pointer:coarse)]:hidden" aria-hidden="true">{t("search.hint")}</p>{/if}
    <div class="sc-sr" aria-live="polite">{query.trim() ? (none ? t("search.empty", { q: query.trim() }) : t("search.results", { n: hits.length })) : ""}</div>
  </Dialog.Content>
</Dialog.Root>
