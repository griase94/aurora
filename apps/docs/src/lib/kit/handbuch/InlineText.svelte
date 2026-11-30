<script lang="ts">
	import CodeText from "./CodeText.svelte";
	import { inlineParts } from "./inline";

	/**
	 * One line of page text with `code` spans rendered as code (inline.ts).
	 * A code span breaks only after `/` (breakable.ts), never at a hyphen.
	 */
	let { text, codeClass = "bg-secondary text-ink-900 rounded px-1 py-px text-xs" }: { text: string; codeClass?: string } = $props();
</script>

{#each inlineParts(text) as p, i (i)}{#if p.code}<code class={codeClass}><CodeText text={p.text} /></code>{:else}{p.text}{/if}{/each}
