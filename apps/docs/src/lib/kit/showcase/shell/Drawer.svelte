<!-- Below 1024 px the index is a drawer: the kit's own Sheet, from the left.
     The language switch moves in here. It opens on the current page: that
     link is scrolled into the drawer's middle and takes focus. -->
<script lang="ts">
  import * as Sheet from "../../../../../../../packages/svelte/src/lib/components/ui/sheet/index.js";
  import { SegmentedControl } from "../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import { ui, setLang, setTheme, setBrand, BRANDS, HAS_BRANDS, type Brand } from "../route.svelte";
  import { t, brandOption } from "../i18n/strings";
  import { HANDBOOK_BASE } from "../meta";
  import Sidebar from "./Sidebar.svelte";
</script>

<Sheet.Root bind:open={ui.drawerOpen}>
  <Sheet.Content
    side="start"
    data-chrome
    class="w-[min(20rem,88vw)] gap-0 overflow-y-auto p-0"
    data-drawer
    initialFocus={() => {
      // Centre the current link in the drawer's scroller, then focus it.
      // Once in the next frame and again when the open motion has run: a
      // scroll set while the sheet was still entering was reset to the top
      // (the link sat 5,000 px down at 390). The second pass leaves a
      // scroll the reader made alone.
      let set = -1;
      const centre = () => {
        const box = document.querySelector<HTMLElement>("[data-drawer]");
        const link = box?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!box) return;
        if (set >= 0 && box.scrollTop !== set && box.scrollTop !== 0) return;
        if (link) {
          const r = link.getBoundingClientRect();
          const b = box.getBoundingClientRect();
          box.scrollTop += r.top - b.top - (b.height - r.height) / 2;
        }
        set = box.scrollTop;
        if (!box.contains(document.activeElement) || document.activeElement === box)
          (link ?? box.querySelector<HTMLElement>("button, a[href]"))?.focus({ preventScroll: true });
      };
      requestAnimationFrame(centre);
      setTimeout(centre, 420);
      const box = document.querySelector<HTMLElement>("[data-drawer]");
      return box?.querySelector<HTMLElement>('[aria-current="page"]') ?? box?.querySelector<HTMLElement>("button, a[href]") ?? null;
    }}
  >
    <Sheet.Title class="sc-sr">{t("nav.label")}</Sheet.Title>
    <div class="flex flex-col gap-3 border-b border-(--sc-chrome-edge) px-4 pt-14 pb-4">
      <SegmentedControl
        class="[@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
        aria-label={t("theme.label")}
        value={ui.theme}
        onValueChange={(v) => setTheme(v as "day" | "night")}
        options={[
          { value: "day", label: t("theme.day") },
          { value: "night", label: t("theme.night") },
        ]}
      />
      {#if HAS_BRANDS}
        <SegmentedControl
          class="[@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
          aria-label={t("brand.label")}
          value={ui.brand}
          onValueChange={(v) => setBrand(v as Brand)}
          options={BRANDS.map((b) => ({ value: b, label: brandOption(b) }))}
        />
      {/if}
      <SegmentedControl
        class="[@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
        aria-label={t("lang.label")}
        value={ui.lang}
        onValueChange={(v) => setLang(v as "en" | "de")}
        options={[
          { value: "en", label: "EN" },
          { value: "de", label: "DE" },
        ]}
      />
      <p class="w-full text-meta text-ink-500">{t("lang.hint")}</p>
      {#if HANDBOOK_BASE}
        <a href={HANDBOOK_BASE} target="_blank" rel="noopener" class="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-700"
          >{t("handbook")}<ArrowUpRight class="size-4" aria-hidden="true" /></a
        >
      {/if}
    </div>
    <Sidebar onnavigate={() => (ui.drawerOpen = false)} />
  </Sheet.Content>
</Sheet.Root>
