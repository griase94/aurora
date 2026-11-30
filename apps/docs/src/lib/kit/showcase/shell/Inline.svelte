<!-- Prose from a Handbuch page with its `code` spans set as code, the way the
     Handbuch shows them: raw backticks read as noise on #/status. The
     punctuation touching a span stays on its line, and the span's own edge
     spaces go („aria-label ;“, a line starting „, with“). -->
<script lang="ts">
  import CodeText from "../../handbuch/CodeText.svelte";
  import { glue } from "./prose-split";
  import { keepUnits } from "./units";
  let { text }: { text: string } = $props();
  const runs = $derived(glue(text.split(/`([^`]+)`/)));
</script>

{#each runs as r, i (i)}{#if r.code}<span class="whitespace-nowrap">{r.before}<code class="sc-mono rounded bg-(--sc-chrome-sunk) px-[0.25em] py-px text-[0.92em] whitespace-normal text-ink-900"><CodeText text={r.text} /></code>{r.after}</span>{:else}{keepUnits(r.text)}{/if}{/each}
