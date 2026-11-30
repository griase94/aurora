<!-- A copyable fact in the meta row: source path, import line. -->
<script lang="ts">
  import CodeText from "../../handbuch/CodeText.svelte";
  import Copy from "@lucide/svelte/icons/copy";
  import Check from "@lucide/svelte/icons/check";
  import { t } from "../i18n/strings";
  import { announce } from "../route.svelte";
  /** `oneLine`: the value is cut with an ellipsis at every width (the whole of it is the title and what Copy copies), so the chip stays one row on a phone. */
  let { label, value, oneLine = false }: { label: string; value: string; oneLine?: boolean } = $props();
  let done = $state(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      /* sandboxed */
    }
    done = true;
    announce(t("copied.what", { what: label }));
    setTimeout(() => (done = false), 1400);
  }
</script>

<button
  type="button"
  onclick={copy}
  class="group inline-flex min-h-8 max-w-full items-center gap-2 rounded-lg border border-(--sc-chrome-edge) bg-(--sc-chrome-sunk) px-2.5 text-left text-meta hover:border-ink-300 [@media(pointer:coarse)]:min-h-11"
  aria-label="{t('copy')} {label}: {value}"
  title={oneLine ? value : undefined}
>
  <span class="shrink-0 font-medium text-ink-500">{label}</span>
  <!-- Below sm the value wraps, after a / or at a space only (CodeText): a
       phone reader sees the whole path, never "AmountField.svelt|e". -->
  <code class="sc-mono min-w-0 text-meta text-ink-900 {oneLine ? 'truncate' : 'py-1 sm:truncate sm:py-0'}">{#if oneLine}{value}{:else}<CodeText text={value} />{/if}</code>
  {#if done}<Check class="size-3.5 shrink-0 text-(--sc-pass)" />{:else}<Copy class="size-3.5 shrink-0 text-ink-500 group-hover:text-ink-900" />{/if}
</button>
