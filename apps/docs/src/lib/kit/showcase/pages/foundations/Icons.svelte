<!-- 07 Icons & mark: the one icon set, drawn from the kit's own use;
     the size roles are drawn with the utilities they name (icon-sm, icon-md,
     icon-lg), so the page proves them.
     The grid is every Lucide icon the kit imports (kit:gen's kit-icons.json,
     through virtual:kit-icons), each its real component; then the three size
     roles, the rule for an icon beside a label and an icon alone, and
     Aurora's mark. The internal build shows how often each icon is used. -->
<script lang="ts">
  import ICONS from "virtual:kit-icons";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import Prose from "../../shell/Prose.svelte";
  import AuroraMark from "../../shell/AuroraMark.svelte";
  import { Button } from "../../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import Check from "@lucide/svelte/icons/check";
  import Pencil from "@lucide/svelte/icons/pencil";
  import X from "@lucide/svelte/icons/x";
  import { t } from "../../i18n/strings";
  import { INTERNAL } from "../../public";

  const SIZES = [
    { role: "icon-sm", px: 14, use: "icons.size.sm" },
    { role: "icon-md", px: 16, use: "icons.size.md" },
    { role: "icon-lg", px: 20, use: "icons.size.lg" },
  ] as const;
  let filter = $state("");
  const shown = $derived(ICONS.filter((i) => !filter || i.name.includes(filter.trim().toLowerCase())));
</script>

<Chapter slug="icons" title={t("f.icons")} lede={t("icons.lede", { n: ICONS.length })}>
  <Movement id="icons-set" title={t("icons.set")}>
    {#snippet prose()}
      <p><Prose text={t("icons.set.why")} /></p>
    {/snippet}
    <div class="flex flex-col gap-3">
      <label class="flex max-w-xs flex-col gap-1 text-meta font-semibold text-ink-500" data-chrome>
        {t("icons.filter")}
        <input
          type="search"
          class="h-10 rounded-lg border border-(--sc-chrome-edge) bg-card px-3 text-body font-normal text-ink-900 outline-none focus-visible:ring-2 focus-visible:ring-(--sc-focus) [@media(pointer:coarse)]:h-11"
          bind:value={filter}
          placeholder={t("icons.filter.placeholder")}
        />
      </label>
      <!-- What the filter found, said to a screen reader. -->
      <p class="sc-sr" role="status" data-icon-count>{shown.length ? t("icons.count", { n: shown.length }) : t("icons.none", { q: filter })}</p>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2" data-icon-grid>
        {#each shown as i (i.name)}
          <li class="flex flex-col items-center gap-2 rounded-xl bg-card px-2 pt-4 pb-2.5 ring-1 ring-(--sc-chrome-edge)" data-icon={i.name}>
            <i.icon class="size-5 text-ink-900" aria-hidden="true" />
            <code class="sc-mono line-clamp-2 max-w-full text-center text-micro leading-4 text-ink-700 [overflow-wrap:anywhere]" title={i.name}>{i.name}</code>
            {#if INTERNAL}<span class="sc-num text-micro text-ink-500">{t("icons.uses", { n: i.callers })}</span>{/if}
          </li>
        {:else}
          <li class="col-span-full text-body text-ink-500">{t("icons.none", { q: filter })}</li>
        {/each}
      </ul>
    </div>
  </Movement>

  <Movement id="icons-size" title={t("icons.size")}>
    {#snippet prose()}
      <p><Prose text={t("icons.size.why")} /></p>
    {/snippet}
    <div class="grid grid-cols-1 gap-3 @lg:grid-cols-3">
      {#each SIZES as s (s.role)}
        <figure class="m-0 flex flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-(--sc-chrome-edge)">
          <span class="flex items-center gap-3 text-ink-900" aria-hidden="true"><Check class={s.role} /><Pencil class={s.role} /><X class={s.role} /></span>
          <figcaption class="flex flex-col gap-0.5">
            <span class="text-body font-semibold text-ink-900"><code class="sc-mono">{s.role}</code> · {s.px} px</span>
            <span class="text-body leading-5 text-ink-700">{t(s.use)}</span>
          </figcaption>
        </figure>
      {/each}
    </div>
  </Movement>

  <Movement id="icons-label" title={t("icons.label")}>
    {#snippet prose()}
      <p><Prose text={t("icons.label.why")} /></p>
    {/snippet}
    <div class="grid grid-cols-1 gap-3 @lg:grid-cols-2">
      <figure class="m-0 flex flex-col overflow-hidden rounded-2xl ring-1 ring-(--sc-chrome-edge)">
        <div class="sc-ground-neutral flex min-h-28 items-center justify-center p-6" lang="de" data-specimen="icons-labelled">
          <Button variant="secondary"><Pencil aria-hidden="true" />Bearbeiten</Button>
        </div>
        <figcaption class="bg-card px-4 py-3 text-body leading-5 text-ink-700"><Prose text={t("icons.label.with")} /></figcaption>
      </figure>
      <figure class="m-0 flex flex-col overflow-hidden rounded-2xl ring-1 ring-(--sc-chrome-edge)">
        <div class="sc-ground-neutral flex min-h-28 items-center justify-center p-6" lang="de" data-specimen="icons-alone">
          <Button variant="ghost" size="icon" aria-label="Beleg entfernen"><X aria-hidden="true" /></Button>
        </div>
        <figcaption class="bg-card px-4 py-3 text-body leading-5 text-ink-700"><Prose text={t("icons.label.alone")} /></figcaption>
      </figure>
    </div>
  </Movement>

  <Movement id="icons-mark" title={t("icons.mark")}>
    {#snippet prose()}
      <p><Prose text={t("icons.mark.why")} /></p>
    {/snippet}
    <div class="flex flex-wrap items-end gap-6 rounded-2xl bg-card p-6 text-ink-900 ring-1 ring-(--sc-chrome-edge)">
      {#each [16, 24, 32, 56] as size (size)}
        <span class="flex flex-col items-center gap-2"><AuroraMark {size} /><span class="sc-num text-micro text-ink-500">{size} px</span></span>
      {/each}
    </div>
  </Movement>
</Chapter>
