<!-- Chrome prose that names code: every code-shaped run inside the sentence
     (a --token, a file, a class, an attribute, formatMoney, U+202F; see
     prose-split.ts) renders as code that never breaks at its hyphens. The
     text stays the same string, so a copy reads exactly what the reader saw.
     A long run (a compound selector, a path) breaks only where CodeText
     allows: between brackets and after a slash (320 px clip). The
     punctuation touching a run stays on its line (prose-split glue). -->
<script lang="ts">
  import CodeText from "../../handbuch/CodeText.svelte";
  import { glue, proseParts } from "./prose-split";
  import { keepUnits } from "./units";
  let { text }: { text: string } = $props();
  const runs = $derived(glue(proseParts(text)));
</script>

{#each runs as r, i (i)}{#if r.code}<span class="whitespace-nowrap">{r.before}<code class="sc-mono text-[0.92em] whitespace-normal"><CodeText text={r.text} /></code>{r.after}</span>{:else}{keepUnits(r.text)}{/if}{/each}
