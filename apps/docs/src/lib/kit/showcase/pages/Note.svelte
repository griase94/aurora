<!-- A JSDoc note in English chrome: {@link} as code, German marked lang="de". -->
<script lang="ts">
  import { noteParts } from "../note";
  import { keepUnits } from "../shell/units";
  let { text }: { text: string } = $props();
  const parts = $derived(noteParts(text));
</script>

{#each parts as p, i (i)}{#if p.k === "code"}{#if p.href}<a href={p.href} class="underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
        ><code class="sc-mono text-meta text-ink-900">{p.s}</code></a
      >{:else}<code class="sc-mono text-meta text-ink-900">{p.s}</code>{/if}{:else if p.k === "de"}<span lang="de" title={p.gloss}>{p.s}</span>{:else}{keepUnits(p.s)}{/if}{/each}
