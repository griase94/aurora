<!-- Which layer of Aurora a page, a track or a token belongs to: Core
     (app-agnostic, adopted as is), Brand theme (the swappable look) or
     Product (the reference app's domain). Ink only: the chrome spends no pink.
     The glyph is the same idea at every size: a full disc for the core, a
     half for the brand that sits on it, a ring for the product built around
     it. `compact` shows the glyph alone and names the layer for AT. -->
<script lang="ts">
  import type { Layer } from "../pages";
  import { t } from "../i18n/strings";

  let { layer, compact = false }: { layer: Layer; compact?: boolean } = $props();
  const label = $derived(layer === "core" ? t("layer.core") : layer === "brand" ? t("layer.brand") : layer === "product" ? t("layer.product") : t("layer.mixed"));
  const glyph = $derived(layer === "mixed" ? "core" : layer);
</script>

{#snippet mark()}
  <span class="relative inline-block size-2.5 shrink-0 rounded-full {glyph === 'core' ? 'bg-ink-700' : glyph === 'product' ? 'ring-[1.5px] ring-ink-700 ring-inset' : 'ring-[1.5px] ring-ink-700 ring-inset'}" aria-hidden="true">
    {#if glyph === "brand"}<span class="absolute inset-y-0 left-0 w-1/2 rounded-l-full bg-ink-700"></span>{/if}
  </span>
{/snippet}

{#if compact}
  <span class="ml-auto inline-flex items-center" title={label} data-layer={layer}>{@render mark()}<span class="sc-sr">{label}</span></span>
{:else}
  <span class="inline-flex items-center gap-1.5 rounded-full border border-(--sc-chrome-edge) px-2 py-0.5 text-meta font-semibold text-ink-700" data-layer={layer}>
    {@render mark()}{label}
  </span>
{/if}
