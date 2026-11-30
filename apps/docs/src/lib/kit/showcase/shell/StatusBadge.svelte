<!-- The public status: Stable, Beta or Deprecated as a quiet text badge,
     the same words the Handbook uses. Words, never a
     glyph or a colour alone; no pink (pink marks identity and the primary
     action, never status). `reason` (internal build only) is the tooltip
     and the accessible description of the internal rung behind it. -->
<script lang="ts">
  import type { Mark } from "../meta";
  import { publicStatus, type PublicStatus } from "../status-vocab";
  import { t } from "../i18n/strings";
  import { INTERNAL } from "../public";

  /**
   * `mark` is a component's status mark; `word` is a public word already
   * decided elsewhere (the Status counts), so it is never mapped back to a
   * mark. `sunk` is for a badge on the sunk chrome ground, where the Stable
   * fill would vanish: every word is drawn as a ring there.
   */
  let {
    mark,
    word: given,
    reason = "",
    size = "sm",
    sunk = false,
  }: { mark?: Mark; word?: PublicStatus; reason?: string; size?: "sm" | "md"; sunk?: boolean } = $props();
  const status = $derived(given ?? (mark ? publicStatus(mark) : null));
  const label = $derived(status ? t(`status.public.${status}`) : "");
  const tone = $derived(
    status === "stable" && sunk
      ? "text-ink-900 ring-1 ring-(--sc-chrome-edge) ring-inset"
      : status === "stable"
      ? "bg-(--sc-chrome-sunk) text-ink-900"
      : status === "beta"
        ? "text-ink-700 ring-1 ring-(--sc-chrome-edge) ring-inset"
        : "text-ink-500 ring-1 ring-(--sc-chrome-edge) ring-inset",
  );
</script>

{#if status}
  <span
    class="inline-flex shrink-0 items-center rounded-full px-2 font-medium whitespace-nowrap {size === 'md' ? 'min-h-6 text-body' : 'min-h-5 text-meta'} {tone}"
    title={INTERNAL && reason ? `${label}: ${reason}` : undefined}
    data-status-badge={status}>{label}</span
  >
{/if}
