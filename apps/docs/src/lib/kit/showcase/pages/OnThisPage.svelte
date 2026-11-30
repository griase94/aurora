<!-- "On this page": the page's own sections as one row of links under
     the header. From md it sticks under the top bar while the page scrolls
     and marks the section in view, so a 6,000 px page is one click from any
     of its parts. On a phone it stays in the flow (the stage pins itself
     there). Built from the sections the page renders, never a fixed list.

     The section in view is read from the sections' positions on every scroll
     (the last head above the band under the bars; the first item at the top
     of the page), not from intersection events, which went stale. A link is
     the page's own route plus `s=<section>` (#/c/button?s=matrix), so a copied
     link, a new tab and Back all land on the section; the page scrolls to the
     `s` it was opened with. Sections stop below the bars: this component
     sets the document's scroll padding to the bars' measured height. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "../i18n/strings";
  import { ui, hrefFor, setQuery } from "../route.svelte";
  import { holdAnchor } from "../anchor";

  let { items }: { items: { id: string; label: string }[] } = $props();
  let current = $state("");
  let bar: HTMLElement | undefined = $state();
  /** The section key in the address: its id without the "sec-" prefix. */
  const key = (id: string) => id.replace(/^sec-/, "");

  /** The bars' height: the app bar, and from md the sticky bar under it. */
  function barsBottom(): number {
    // The app bar's height as pixels: --chrome-bar-h is in rem, plus the safe area.
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;height:calc(var(--chrome-bar-h) + env(safe-area-inset-top, 0px))";
    document.body.append(probe);
    const app = probe.getBoundingClientRect().height;
    probe.remove();
    const sticky = bar && getComputedStyle(bar).position === "sticky" ? bar.getBoundingClientRect().height : 0;
    return app + sticky;
  }

  onMount(() => {
    const root = document.documentElement;
    const before = root.style.scrollPaddingTop;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const line = barsBottom();
      root.style.scrollPaddingTop = `${Math.ceil(line) + 8}px`;
      // The last section whose head is above the line under the bars; the
      // first one while none is yet.
      let found = items[0]?.id ?? "";
      for (const i of items) {
        const h = document.getElementById(i.id);
        const top = (h?.closest("section") ?? h)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line + 24) found = i.id;
      }
      current = found;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    // A link opened with its section in the address (a new tab, a copied
    // link): hold that section under the bars while the page settles.
    const open = ui.query["s"];
    const stopHold = open
      ? holdAnchor(() => {
          const h = document.getElementById(`sec-${open}`);
          return h?.closest("section") ?? h;
        })
      : () => {};
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
      stopHold();
      root.style.scrollPaddingTop = before;
    };
  });
  function go(ev: MouseEvent, id: string) {
    // A modified click or a middle click is the browser's: the href is a route.
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
    ev.preventDefault();
    setQuery({ s: key(id) });
    const h = document.getElementById(id);
    holdAnchor(() => h?.closest("section") ?? h ?? null, {
      smooth: !ui.reduced,
      onLanded: () => {
        h?.setAttribute("tabindex", "-1");
        h?.focus({ preventScroll: true });
      },
    });
  }
</script>

{#if items.length > 2}
  <nav
    bind:this={bar}
    aria-label={t("cp.onThisPage")}
    class="-mx-4 -my-8 w-[calc(100%+2rem)] basis-auto! px-4 sm:-mx-8 sm:-my-7 sm:w-[calc(100%+4rem)] sm:px-8 md:sticky md:top-[calc(var(--chrome-bar-h)+env(safe-area-inset-top,0px))] md:z-20 md:bg-(--sc-chrome-bg)/92 md:backdrop-blur-md"
    data-on-this-page
  >
    <ol class="flex items-center gap-1 overflow-x-auto overscroll-x-contain py-2 text-body whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <li class="pr-2 text-meta font-semibold text-ink-500" aria-hidden="true">{t("cp.onThisPage")}</li>
      {#each items as i (i.id)}
        {@const on = current === i.id}
        <li>
          <a
            href={hrefFor(ui.path, { ...ui.query, s: key(i.id) })}
            onclick={(ev) => go(ev, i.id)}
            aria-current={on ? "location" : undefined}
            class="inline-flex min-h-8 items-center rounded-lg px-2.5 transition-colors duration-(--sc-dur-quick) [@media(pointer:coarse)]:min-h-11 {on ? 'bg-secondary font-medium text-ink-900' : 'text-ink-700 hover:bg-secondary hover:text-ink-900'}"
            >{i.label}</a
          >
        </li>
      {/each}
    </ol>
  </nav>
{/if}
