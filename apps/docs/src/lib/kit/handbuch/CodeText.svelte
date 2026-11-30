<script lang="ts">
	import { codePieces } from "./breakable";

	/**
	 * A path, an import line or a code token, breaking only after `/` and at
	 * its spaces (breakable.ts). Renders the text alone; the caller owns the
	 * element around it (<code>, a table cell, a span).
	 */
	let { text }: { text: string } = $props();
</script>

{#each codePieces(text) as p, i (i)}{#if p.nowrap}<span class="whitespace-nowrap">{p.text}</span>{:else}{p.text}{/if}{#if p.breakAfter}<wbr />{/if}{/each}
