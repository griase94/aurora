<script lang="ts">
	import IconSwap from "./IconSwap.svelte";

	let {
		swapped = false,
		draw = false,
		label = undefined,
		alt = false,
		inButton = false,
	}: { swapped?: boolean; draw?: boolean; label?: string; alt?: boolean; inButton?: boolean } = $props();
</script>

{#snippet swap()}
	<IconSwap {swapped} {draw} {label}>
		{#snippet a()}<svg data-testid="glyph-a" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" /></svg>{/snippet}
		{#snippet b()}<svg data-testid="glyph-b" viewBox="0 0 24 24"
				>{#if alt}<polyline data-testid="alt-shape" points="4 12 10 18 20 6" />{:else}<path d="M20 6 9 17l-5-5" />{/if}</svg
			>{/snippet}
	</IconSwap>
{/snippet}

{#if inButton}
	<button type="button">{@render swap()} Kopieren</button>
{:else}
	{@render swap()}
{/if}
