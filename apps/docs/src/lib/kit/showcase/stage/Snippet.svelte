<!-- The usage snippet, with a copy button that says so, and a polite
     announcement through the page's one live region. -->
<script lang="ts">
  import Copy from "@lucide/svelte/icons/copy";
  import Check from "@lucide/svelte/icons/check";
  import { t } from "../i18n/strings";
  import { announce } from "../route.svelte";

  let { code, label = "", compact = false }: { code: string; label?: string; compact?: boolean } = $props();
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout>;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      /* sandboxed: the text is still selectable */
    }
    copied = true;
    announce(t("copied"));
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1400);
  }

  type Tok = { s: string; c: string };
  // A tiny Svelte/HTML highlighter: tags, attributes, strings, braces. Ink
  // tones and the measure blue; never pink.
  function tokens(src: string): Tok[] {
    const out: Tok[] = [];
    const re = /(<\/?[A-Za-z][\w.:-]*|\/?>)|("[^"]*")|(\{[^}\n]*\})|(\b(?:import|from|let|const|export|lang)\b)|([a-zA-Z-:]+(?==))|(\/\/[^\n]*)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      if (m.index > last) out.push({ s: src.slice(last, m.index), c: "text-ink-700" });
      const cls = m[1]
        ? "text-ink-900 font-semibold"
        : m[2]
          ? "text-(--sc-measure)"
          : m[3]
            ? "text-ink-900"
            : m[4]
              ? "text-ink-900 font-semibold"
              : m[5]
                ? "text-ink-700 italic"
                : "text-ink-500";
      out.push({ s: m[0], c: cls });
      last = m.index + m[0].length;
    }
    if (last < src.length) out.push({ s: src.slice(last), c: "text-ink-700" });
    return out;
  }
  const toks = $derived(tokens(code));
</script>

<div class="relative overflow-hidden rounded-xl border border-(--sc-chrome-edge) bg-(--sc-chrome-sunk)" data-snippet>
  <div class="flex items-center justify-between gap-3 border-b border-(--sc-chrome-edge) py-1 pr-1 pl-4">
    <span class="sc-mono text-meta text-ink-500">{label || "Svelte 5"}</span>
    <button
      type="button"
      onclick={copy}
      class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-meta font-medium text-ink-700 hover:bg-secondary hover:text-ink-900 [@media(pointer:coarse)]:min-h-11"
      aria-label={copied ? t("copied") : `${t("copy")} ${label}`.trim()}
    >
      {#if copied}<Check class="size-3.5" />{t("copied")}{:else}<Copy class="size-3.5" />{t("copy")}{/if}
    </button>
  </div>
  <!-- A sideways scroller must take keyboard focus to scroll (WCAG 2.1.1, axe scrollable-region-focusable). -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <pre class="sc-scroll-x sc-mono m-0 {compact ? 'max-h-64' : ''} p-4 text-body leading-[1.65]" tabindex="0" role="region" aria-label={`${label || "Svelte 5"} · ${t("code")}`}><code>{#each toks as tk, i (i)}<span class={tk.c}>{tk.s}</span>{/each}</code></pre>
</div>
