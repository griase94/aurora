<!--
	A status medallion: a round tint in a kit tone with an inset ring and one
	glyph. A waiting (`open`) medallion wears the brand face, as ReviewChip
	does. A docs-local stand-in built from the kit's tone styles.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '@aurora/svelte/utils';
	import { toneGlyph, toneStyle, type Tone } from '@aurora/svelte/tone';

	let {
		tone = 'neutral',
		size = 'lg',
		icon,
		class: className
	}: { tone?: Tone; size?: 'sm' | 'md' | 'lg'; icon?: Snippet; class?: string } = $props();

	const face = $derived<Tone>(tone === 'open' ? 'brand' : tone);
	const Glyph = $derived(toneGlyph[tone]);
	const sizeClass = {
		sm: 'size-12 [&_svg]:size-5.5',
		md: 'size-16 [&_svg]:size-7',
		lg: 'size-23 [&_svg]:size-10'
	} as const;
</script>

<div
	class={cn(
		'grid shrink-0 place-items-center rounded-full ring-4 ring-(--tone-edge) ring-inset text-(--tone-on-tint) forced-colors:outline-2 forced-colors:-outline-offset-2 forced-colors:outline-[CanvasText]',
		face === 'brand' ? 'bg-gradient-brand-soft' : 'bg-(--tone-tint)',
		sizeClass[size],
		className
	)}
	style={toneStyle(face)}
	data-tone={tone}
	data-slot="medallion"
	aria-hidden="true"
>
	{#if icon}{@render icon()}{:else}<Glyph />{/if}
</div>
