<script lang="ts">
  import { onMount, flushSync } from "svelte";
  import { Toaster } from "../../../../../../packages/svelte/src/lib/components/ui/toast/index.js";
  import TopBar from "./shell/TopBar.svelte";
  import Sidebar from "./shell/Sidebar.svelte";
  import Colophon from "./shell/Colophon.svelte";
  import { SHELL_W } from "./shell/frame";
  import Home from "./pages/Home.svelte";
  import NotFound from "./pages/NotFound.svelte";
  import PageSkeleton from "./pages/PageSkeleton.svelte";
  import { PAGES } from "./pages/lazy";
  import { ui, startRouter, setTheme, setQuery } from "./route.svelte";
  import { t } from "./i18n/strings";
  import { entryFor } from "./registry";
  import { INDEX_BY_ID } from "./meta";
  import { CHAPTERS, PATTERNS } from "./pages";
  import { TEMPLATE_BY_ID } from "./templates/registry";
  import { INTERNAL } from "./public";
  import { ws } from "./ws";
  import { typing, inWidget, isPaletteKey } from "./frame/hotkeys";
  import { startPrefetch } from "./pages/prefetch";
  import { watchToastSpecimen } from "./frame/toast-watch";

  const FOUNDATION = { colour: PAGES.colour, duo: PAGES.duo, type: PAGES.type, shape: PAGES.shape, motion: PAGES.motion, density: PAGES.density, icons: PAGES.icons };
  let paletteQuery = $state("");
  startRouter();

  const segs = $derived(ui.path.split("/").filter(Boolean));
  const peek = $derived(segs[0] === "c" && ui.query["peek"] === "1");
  const peekFrom = $derived(ui.query["from"] === "all" ? "all" : "home");
  // The quick look opens over the page it came from, so the page is not remounted.
  const pageKey = $derived(peek ? (peekFrom === "all" ? "/all" : "/") : ui.path);
  /**
   * One shell frame on every route (BRIEF: no lost island at 2560/3440): the
   * header, the sidebar and main share SHELL_W, so the sidebar and the logo
   * keep one x on every page and only main's content changes width. What a
   * page does with a wide main is its own: the wall and the status board
   * (and Compose and the templates, whose phone and desk stand side by side there) take
   * 150rem from 112rem; a component page goes two-pane from 136rem
   * (ComponentPage); a Foundations chapter or Adopt takes 120rem, its prose
   * kept to its measure; Home and the patterns take 96rem. From 112rem the
   * column centres in main, so main's margins match on both sides and the
   * top bar's search (centred over main too) shares its axis (finish review:
   * pinned to the sidebar, Home left 40 to 47 % of a 2560 or 3440 screen
   * empty on the right).
   */
  const routeKind = $derived<"wide" | "component" | "chapter" | "narrow">(
    pageKey === "/all" || segs[0] === "status" || pageKey === "/p/compose-kasse" || segs[0] === "t"
      ? "wide"
      : segs[0] === "c" && !peek
        ? "component"
        : segs[0] === "f" || segs[0] === "adopt"
          ? "chapter"
          : "narrow",
  );
  const contentW = $derived(
    {
      wide: "max-w-[76rem] min-[112rem]:max-w-[150rem]",
      component: "max-w-[76rem] min-[136rem]:max-w-[150rem]",
      chapter: "max-w-[76rem] min-[112rem]:max-w-[120rem]",
      narrow: "max-w-[76rem] min-[112rem]:max-w-[96rem]",
    }[routeKind],
  );

  function openPalette() {
    paletteQuery = "";
    ui.paletteOpen = true;
    flushSync();
    document.getElementById("sc-palette-input")?.focus();
  }

  function onKey(e: KeyboardEvent) {
    if (isPaletteKey(e)) {
      e.preventDefault();
      if (ui.paletteOpen) ui.paletteOpen = false;
      else openPalette();
      return;
    }
    // While the palette is opening, a printable key that has not reached the
    // input yet is appended to the query: the first keystroke is never lost.
    if (ui.paletteOpen) {
      const input = document.getElementById("sc-palette-input") as HTMLInputElement | null;
      if (input && document.activeElement !== input && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        paletteQuery += e.key;
        input.focus();
      }
      return;
    }
    if (!ui.singleKeys || typing(e) || inWidget(e) || e.metaKey || e.ctrlKey || e.altKey || ui.keysOpen || ui.drawerOpen) return;
    const k = e.key;
    if (k === "/") {
      e.preventDefault();
      openPalette();
    } else if (k === "?") {
      e.preventDefault();
      ui.keysOpen = true;
    } else if (k === "n" || k === "N") {
      setTheme(ui.theme === "night" ? "day" : "night");
    } else if ((k === "i" || k === "I") && stageHere()) {
      // Inspect and Anatomy live on a component page's stage only: on Home
      // I set a hidden mode that showed nothing and rode on to the next
      // page. X has a layer on Home's plate too.
      setQuery({ inspect: ui.query["inspect"] === "1" ? undefined : "1" });
    } else if (k === "x" || k === "X") {
      setQuery({ xray: ui.query["xray"] === "1" ? undefined : "1" });
    } else if ((k === "a" || k === "A") && stageHere()) {
      setQuery({ anatomy: ui.query["anatomy"] === "1" ? undefined : "1" });
    }
  }

  const stageHere = () => document.querySelector("[data-section=stage]") !== null;

  // Links inside a specimen that would leave the showcase (StatTile's CTA,
  // TransactionRow's href) are stopped: a specimen never navigates away.
  function onClickCapture(e: MouseEvent) {
    const a = (e.target as Element | null)?.closest?.("a[href]");
    if (!a || !a.closest("[data-specimen]")) return;
    const href = a.getAttribute("href") ?? "";
    if (!href.startsWith("#/")) e.preventDefault();
  }

  // Routes are warmed on intent and in idle time (pages/prefetch.ts).
  onMount(() => startPrefetch());

  // Whether a ToastSpecimen (which draws its own Toaster) is on the page.
  let toastSpecimen = $state(false);
  onMount(() => watchToastSpecimen((on) => (toastSpecimen = on)));

  const overlays = $state({ drawer: false, palette: false, keys: false });
  $effect(() => {
    if (ui.drawerOpen) overlays.drawer = true;
    if (ui.paletteOpen) overlays.palette = true;
    if (ui.keysOpen) overlays.keys = true;
  });

  let main: HTMLElement | undefined = $state();
  let lastPath = "";
  /** Ends the previous route's wait for its heading. */
  let stopFocusWait = () => {};
  /**
   * After a route change, focus moves to the new page's h1, so a screen
   * reader announces where it arrived and Tab continues from the top of the
   * new page. A lazily loaded page renders its h1 once its code is in, so the
   * wait watches `main` for it rather than counting frames: 60 frames (about
   * 1 s) ran out on a slow load and left focus on main. Only a page that
   * shows no h1 within 10 s hands focus to main instead.
   */
  function focusHeading() {
    stopFocusWait();
    let observer: MutationObserver | undefined;
    let cap: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      clearTimeout(cap);
    };
    stopFocusWait = stop;
    const land = () => {
      const h = main?.querySelector<HTMLElement>("h1");
      if (!h) return false;
      stop();
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
      return true;
    };
    // One frame first, as before: the old page's h1 is gone by then.
    frame = requestAnimationFrame(() => {
      if (land() || !main) return;
      observer = new MutationObserver(() => void land());
      observer.observe(main, { childList: true, subtree: true });
      cap = setTimeout(() => {
        stop();
        main?.focus({ preventScroll: true });
      }, 10_000);
    });
  }
  $effect(() => {
    const p = pageKey;
    if (lastPath && p !== lastPath) focusHeading();
    lastPath = p;
  });

  /** The document title names the page, so tabs, history and shared links are told apart. */
  const docTitle = $derived.by(() => {
    const kit = t("brand.kit");
    if (peek) return `${t("nav.all")} · ${kit}`;
    // The tab says what the site is, as the static head does: "Aurora Atlas".
    if (segs.length === 0) return `${kit} ${t("brand.name")}`;
    if (segs[0] === "c" && segs[1]) {
      const it = INDEX_BY_ID.get(segs[1]);
      // A part's route is its whole's page: name the page, the part after it.
      const whole = it?.partOf ? INDEX_BY_ID.get(it.partOf) : undefined;
      if (it && whole) return `${whole.title} (${it.title}) · ${kit}`;
      return `${it?.title ?? t("nf.title")} · ${kit}`;
    }
    if (segs[0] === "f") {
      const c = CHAPTERS.find((x) => x.slug === segs[1]);
      return c ? `${t(c.title)} · ${t("nav.foundations")} · ${kit}` : `${t("nf.title")} · ${kit}`;
    }
    if (segs[0] === "p") {
      const pt = PATTERNS.find((x) => x.id === segs[1]);
      return pt ? `${t(pt.title)} · ${t("nav.patterns")} · ${kit}` : `${t("nf.title")} · ${kit}`;
    }
    if (segs[0] === "t") {
      if (!segs[1]) return `${t("nav.templates")} · ${kit}`;
      const tpl = TEMPLATE_BY_ID.get(segs[1]);
      return tpl ? `${tpl.title} · ${t("nav.templates")} · ${kit}` : `${t("nf.title")} · ${kit}`;
    }
    if (segs[0] === "all") return `${t("nav.all")} · ${kit}`;
    if (segs[0] === "status") return `${t("nav.status")} · ${kit}`;
    // The title already names Aurora: no "· Aurora" after it.
    if (segs[0] === "adopt") return t("adopt.title");
    if (segs[0] === "tour" && ws("WS-5") === "B") return `${t("tour.title")} · ${kit}`;
    return `${t("nf.title")} · ${kit}`;
  });
  $effect(() => {
    document.title = docTitle;
  });
</script>

<svelte:window onkeydown={onKey} />
<svelte:document onclickcapture={onClickCapture} />

  <a
    href="#main"
    onclick={(e) => {
      e.preventDefault();
      main?.focus();
    }}
    class="sr-only z-[100] rounded-lg bg-ink-900 px-4 py-3 text-sm font-semibold text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    data-chrome>{t("skip")}</a
  >
  <TopBar {openPalette} />
  <div class="mx-auto flex w-full {SHELL_W}">
    <aside
      class="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[16.5rem] shrink-0 overflow-y-auto border-r border-(--sc-chrome-edge) bg-(--sc-chrome-bg) lg:block"
      style="scrollbar-width: thin"
    >
      <Sidebar />
    </aside>
    <main bind:this={main} id="main" tabindex="-1" class="min-w-0 flex-1 overflow-x-clip outline-none" data-route={ui.path}>
      <!-- At least a viewport tall while a lazy page loads, so it lands
           without first showing the colophon and then pushing it off (CLS
           0.14 on a cold visit). Once the page is there (an element child),
           the colophon follows the content: a short page kept a 200 px band
           of nothing above it at 390. -->
      <!-- From 112rem the column centres in main with the width its route
           takes (contentW): Home grows to 96rem there, so it stands about
           380 px from its navigation at 2560 instead of the 900 px a centred
           76rem Home did, and no route leaves its right side empty. -->
      <div class="mx-auto min-h-[calc(100dvh-3.5rem)] has-[>*]:min-h-0 w-full {contentW} px-4 pt-8 pb-10 sm:px-8 lg:pt-10 min-[112rem]:px-12">
        {#key pageKey}
          <!-- One branch per page, peek or not: a quick look opened from the
               wall keeps the very wall it came from (a second branch
               remounted it, threw the scroll to the register and lost the
               tile focus returns to). -->
          {#if pageKey === "/all"}
            {#await PAGES.all() then AllPage}<AllPage peekId={peek ? segs[1] : undefined} />{/await}
          {:else if segs.length === 0 || peek}
            <Home peekId={peek ? segs[1] : undefined} />
          {:else if segs[0] === "c" && segs[1]}
            {@const item = INDEX_BY_ID.get(segs[1])}
            {#if item?.meta || item?.partOf}
              {#await Promise.all([PAGES.component(), entryFor(item.meta ? item.id : item.partOf!)])}
                <PageSkeleton />
              {:then [ComponentPage, e]}
                <ComponentPage entry={e} part={item.partOf ? item : undefined} />
              {/await}
            {:else if item}
              {#await PAGES.stub() then StubPage}<StubPage {item} />{/await}
            {:else}<NotFound />{/if}
          {:else if segs[0] === "f" && segs[1] && segs[1] in FOUNDATION}
            {#await FOUNDATION[segs[1] as keyof typeof FOUNDATION]() then Page}<Page />{/await}
          {:else if INTERNAL && segs[0] === "f" && CHAPTERS.some((c) => c.slug === segs[1] && !c.live)}
            {#await import("./pages/PlannedChapter.svelte") then { default: Planned }}<Planned slug={segs[1]!} />{/await}
          {:else if segs[0] === "p" && segs[1] === "auslage-review"}
            {#await PAGES.review() then Page}<Page />{/await}
          {:else if segs[0] === "p" && segs[1] === "compose-kasse"}
            {#await PAGES.compose() then Page}<Page />{/await}
          {:else if segs[0] === "t" && !segs[1]}
            {#await PAGES.templates() then Page}<Page />{/await}
          {:else if segs[0] === "t" && TEMPLATE_BY_ID.has(segs[1]!)}
            {#await PAGES.template() then Page}<Page id={segs[1]!} />{/await}
          {:else if segs[0] === "status"}
            {#await PAGES.status() then StatusPage}<StatusPage />{/await}
          {:else if segs[0] === "adopt"}
            {#await PAGES.adopt() then AdoptPage}<AdoptPage />{/await}
          {:else if segs[0] === "tour" && ws("WS-5") === "B"}
            {#await PAGES.tour() then TourPage}<TourPage />{/await}
          {:else}<NotFound />{/if}
        {/key}
      </div>
      <Colophon width={contentW} />
    </main>
  </div>
  <!-- The drawer, the ⌘K palette and the keys list load the first time
       they open, so their dialogs stay out of the first load (initial JS ≤ 250 KB gzip). Once loaded they stay mounted. -->
  {#if overlays.drawer}{#await import("./shell/Drawer.svelte") then { default: Drawer }}<Drawer />{/await}{/if}
  {#if overlays.palette}{#await import("./shell/Palette.svelte") then { default: Palette }}<Palette bind:query={paletteQuery} />{/await}{/if}
  {#if overlays.keys}{#await import("./shell/KeysOverlay.svelte") then { default: KeysOverlay }}<KeysOverlay />{/await}{/if}
  <div class="sc-sr" aria-live="polite" data-live-region>{ui.announce}</div>
<!-- Unmounted, not hidden, while a ToastSpecimen is on the page: sonner keeps
     one global list of toast heights, and a display:none Toaster measures every
     toast at 0 px, which collapses the specimen's expanded stack. -->
{#if !toastSpecimen}<Toaster position="bottom-end" />{/if}
