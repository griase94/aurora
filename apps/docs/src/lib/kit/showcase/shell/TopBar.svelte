<script lang="ts">
  import { SHELL_W } from "./frame";
  import { SegmentedControl } from "../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import Search from "@lucide/svelte/icons/search";
  import Menu from "@lucide/svelte/icons/menu";
  import Moon from "@lucide/svelte/icons/moon";
  import Sun from "@lucide/svelte/icons/sun";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import AuroraMark from "./AuroraMark.svelte";
  import { ui, setTheme, setLang, setBrand, BRANDS, HAS_BRANDS, type Brand } from "../route.svelte";
  import { t, brandOption } from "../i18n/strings";
  import { HANDBOOK_BASE } from "../meta";

  let { openPalette }: { openPalette: () => void } = $props();
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const iconBtn =
    "inline-grid size-11 shrink-0 place-items-center rounded-lg text-ink-700 hover:bg-secondary hover:text-ink-900 transition-colors duration-(--sc-dur-quick)";
</script>

<header
  data-chrome
  data-top-bar
  class="sticky top-0 z-(--sc-z-topbar) border-b border-(--sc-chrome-edge) bg-(--sc-chrome-bg) pt-[env(safe-area-inset-top,0px)]"
>
  <!-- The row spans the shell frame (shell/frame.ts), the same box as the
       sidebar and main on every route, so the mark sits over the sidebar's
       edge at 2560 and 3440 whatever the page. The row is a pixel short of
       3.5rem so the bar with its border is exactly 3.5rem (--chrome-bar-h):
       a 57 px bar made every short page scroll by 1 px. From 100rem
       (main's column centres in main, App.svelte), the row is a grid
       whose first track is the sidebar (16.5rem less the row's padding) and
       whose other three tracks span main exactly, so the search sits on the
       content's axis instead of the viewport's. -->
  <div
    class="mx-auto flex h-[calc(3.5rem-1px)] w-full {SHELL_W} items-center gap-2 px-3 sm:gap-3 lg:px-5 min-[100rem]:grid min-[100rem]:grid-cols-[15.25rem_minmax(0,1fr)_26rem_minmax(0,1fr)] min-[100rem]:gap-0 min-[100rem]:pr-0"
  >
    <button type="button" class="{iconBtn} lg:hidden" aria-label={t("menu.open")} aria-expanded={ui.drawerOpen} onclick={() => (ui.drawerOpen = true)}>
      <Menu class="size-5" />
    </button>
    <a href="#/" class="flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-ink-900" aria-label="Aurora · Atlas">
      <AuroraMark size={30} class="text-ink-900" />
      <span class="flex items-baseline gap-1.5 text-lead leading-none tracking-[-0.01em]">
        <span class="font-semibold">Aurora</span>
        <span class="text-ink-500 max-[400px]:hidden" aria-hidden="true">·</span>
        <span class="font-medium text-ink-700 max-[400px]:hidden">Atlas</span>
      </span>
    </a>

    <div class="flex min-w-0 flex-1 justify-center px-1 sm:px-4 min-[100rem]:col-start-3 min-[100rem]:px-0">
      <button
        type="button"
        onclick={openPalette}
        aria-keyshortcuts="Meta+K Control+K /"
        class="hidden h-10 w-full min-w-0 max-w-[26rem] items-center gap-2.5 rounded-lg border [@media(pointer:coarse)]:h-11 border-(--sc-chrome-edge) bg-(--sc-chrome-sunk) px-3 text-left text-sm text-ink-500 transition-colors duration-(--sc-dur-quick) hover:border-ink-300 hover:text-ink-700 sm:flex"
      >
        <!-- The visible words are the name (WCAG 2.5.3): a speech user says
             what they see. -->
        <Search class="size-4 shrink-0" aria-hidden="true" />
        <span class="flex-1 truncate">{t("search.placeholder")}</span>
        <kbd aria-hidden="true" class="sc-mono rounded-md border border-(--sc-chrome-edge) bg-background px-1.5 py-0.5 text-micro text-ink-500">{isMac ? "⌘" : "Ctrl"} K</kbd>
      </button>
    </div>

    <button type="button" class="{iconBtn} sm:hidden" aria-label={t("search.label")} onclick={openPalette}>
      <Search class="size-5" />
    </button>
    <button
      type="button"
      class="{iconBtn} lg:hidden"
      aria-label={ui.theme === "night" ? t("theme.day") : t("theme.night")}
      onclick={() => setTheme(ui.theme === "night" ? "day" : "night")}
    >
      {#if ui.theme === "night"}<Sun class="size-5" />{:else}<Moon class="size-5" />{/if}
    </button>

    <div class="hidden items-center gap-2 lg:flex min-[100rem]:col-start-4 min-[100rem]:justify-self-end min-[100rem]:pr-5">
      <SegmentedControl
        size="row"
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
          size="row"
          class="[@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
          aria-label={t("brand.label")}
          value={ui.brand}
          onValueChange={(v) => setBrand(v as Brand)}
          options={BRANDS.map((b) => ({ value: b, label: brandOption(b) }))}
        />
      {/if}
      <!-- The hint says what DE changes: the chrome, not the English prose.
           Shown on hover and on keyboard focus (a title showed it to a
           mouse only), and read as the switch's description. -->
      <span class="group relative inline-flex">
      <SegmentedControl
        size="row"
        class="[@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
        aria-label={t("lang.label")}
        aria-describedby="lang-hint"
        value={ui.lang}
        onValueChange={(v) => setLang(v as "en" | "de")}
        options={[
          { value: "en", label: "EN" },
          { value: "de", label: "DE" },
        ]}
      />
      <span
        id="lang-hint"
        role="tooltip"
        class="pointer-events-none absolute top-full right-0 z-40 mt-2 hidden w-72 rounded-lg bg-ink-900 px-3 py-2 text-meta leading-5 text-background shadow-(--elev-2-drop) group-hover:block group-focus-within:block"
        >{t("lang.hint")}</span
      >
      </span>
      {#if HANDBOOK_BASE}
        <a
          href={HANDBOOK_BASE}
          target="_blank"
          rel="noopener"
          class="inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-ink-700 hover:bg-secondary hover:text-ink-900"
        >
          {t("handbook")}<ArrowUpRight class="size-4" aria-hidden="true" />
        </a>
      {/if}
    </div>
  </div>
</header>
