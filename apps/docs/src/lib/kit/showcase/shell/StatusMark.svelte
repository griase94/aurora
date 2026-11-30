<!-- A status mark: a shape AND a colour, never colour alone. The reason is
     the tooltip and the accessible description. -->
<script lang="ts">
  import type { Mark } from "../meta";
  import MarkIcon from "./MarkIcon.svelte";
  import { t } from "../i18n/strings";
  let { mark, reason = "", label = true, size = "sm" }: { mark: Mark; reason?: string; label?: boolean; size?: "sm" | "md" } = $props();
  const text = $derived(t(mark === "none" ? "status.none" : (`status.${mark}` as "status.stable")));
  const tone: Record<Mark, string> = {
    stable: "text-(--sc-pass)",
    unreviewed: "text-ink-500",
    gap: "text-(--sc-warn)",
    deprecated: "text-ink-500",
    none: "text-ink-500",
  };
</script>

<span
  class="inline-flex items-center gap-1.5 whitespace-nowrap {tone[mark]} {size === 'md' ? 'text-body' : 'text-meta'} font-medium"
  title={reason ? `${text}: ${reason}` : text}
>
  <MarkIcon {mark} />
  {#if label}<span>{text}</span>{:else}<span class="sc-sr">{text}</span>{/if}
</span>
