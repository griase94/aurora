<script lang="ts">
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import AuroraMark from "./AuroraMark.svelte";
  import { t } from "../i18n/strings";
  import { INVENTORY, HANDBOOK_BASE } from "../meta";
  import { ui } from "../route.svelte";
  /**
   * The build stamp in the reader's language, the same fields in both:
   * 30.10.2026, 14:05 in German, 2026-10-30 14:05 in English (German dropped the time).
   */
  const at = $derived.by(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(INVENTORY.build.at);
    return ui.lang === "de" && m ? `${m[3]}.${m[2]}.${m[1]}${m[4] ? `, ${m[4]}` : ""}` : INVENTORY.build.at;
  });
  /** The page content's width, so the colophon's left edge is the page's. */
  let { width = "max-w-[76rem]" }: { width?: string } = $props();
</script>

<footer data-chrome class="mt-16 border-t border-(--sc-chrome-edge)">
  <div class="mx-auto flex {width} flex-col gap-8 px-4 py-12 sm:px-8 min-[56rem]:flex-row min-[56rem]:items-start min-[56rem]:justify-between">
    <div class="flex max-w-md flex-col gap-3">
      <div class="flex items-center gap-2.5 text-ink-900">
        <AuroraMark size={28} />
        <span class="text-lead font-semibold">Aurora · Atlas</span>
      </div>
      <p class="text-sm leading-6 text-ink-700">{t("colophon.built")}</p>
      <p class="sc-num text-xs text-ink-500">{t("colophon.last", { at, sha: INVENTORY.build.sha })}</p>
    </div>
    <div class="flex flex-wrap gap-x-12 gap-y-6 text-sm">
      {#if HANDBOOK_BASE}
      <div class="flex flex-col gap-2">
        <span class="text-meta font-semibold whitespace-nowrap text-ink-500">{t("handbook")}</span>
        <a class="inline-flex min-h-6 items-center gap-1 whitespace-nowrap [@media(pointer:coarse)]:min-h-11 text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900" href={HANDBOOK_BASE} target="_blank" rel="noopener"
          >{t("handbook.open")}<ArrowUpRight class="size-3.5" aria-hidden="true" /></a
        >
      </div>
      {/if}
      {#if HANDBOOK_BASE}
      <!-- The agent index is the Handbuch's (kit:gen, one generator): it lives at the Handbuch root. -->
      <div class="flex flex-col gap-2">
        <span class="text-meta font-semibold whitespace-nowrap text-ink-500">{t("colophon.machine")}</span>
        <a class="sc-mono inline-flex min-h-6 items-center [@media(pointer:coarse)]:min-h-11 text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900" href="{HANDBOOK_BASE}kit.json">kit.json</a>
        <a class="sc-mono inline-flex min-h-6 items-center [@media(pointer:coarse)]:min-h-11 text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900" href="{HANDBOOK_BASE}llms.txt">llms.txt</a>
      </div>
      {/if}
    </div>
  </div>
</footer>
