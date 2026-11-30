<!--
	A review step as a chip: Aurora's StatusPill in the step's tone. A waiting
	(`open`) step wears the brand face by default: the brand tint with the open
	tone's four-dash ring in the label's ink. A docs-local stand-in, built from
	the kit alone.
-->
<script lang="ts">
	import { StatusPill } from '@aurora/svelte/status-pill';
	import type { Tone } from '@aurora/svelte/tone';

	let {
		tone,
		label,
		face = 'brand',
		class: className
	}: {
		tone: Tone;
		label: string;
		/** How a waiting (`open`) chip looks: the brand tint or the open tone. */
		face?: 'open' | 'brand';
		class?: string;
	} = $props();

	const brandFace = $derived(tone === 'open' && face === 'brand');
</script>

<StatusPill
	tone={brandFace ? 'brand' : tone}
	markTone={brandFace ? 'open' : undefined}
	class={className}
	style={brandFace ? '--tone-dot: var(--brand-on-tint)' : undefined}
	data-tone={tone}
	data-face={tone === 'open' ? face : undefined}>{label}</StatusPill
>
