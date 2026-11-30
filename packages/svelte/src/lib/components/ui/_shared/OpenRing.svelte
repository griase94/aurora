<!--
	OpenRing — the ONE mark of the `open` tone: a ring in four dashes (on its
	way, not there yet), drawn on Lucide's 24-unit grid with Lucide's stroke,
	caps and props, so it sits in an icon slot beside CircleCheck or
	TriangleAlert as one of the family (its circle is theirs: r 10).

	Every open mark in the kit is this glyph, at every scale: the StatusPill
	ring (dot slot and icon slot), the Callout icon, the toast-free open
	notice and, with `core`, the Timeline's current step (ring plus a centre
	dot: a target, „you are here"). The four dashes centre on 12, 3, 6 and 9
	o'clock and span 44° each, so the gaps stay open under the round caps
	even at the dot slot's heavier stroke.

	StatusMedallion is the named exception: a medallion names the STEP (an
	inbox, a clock, a shield), not the tone (status-tone.ts, Tone chapter).
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type Circle from '@lucide/svelte/icons/circle';

	/** Lucide's icon props, read off one icon (the barrel import is fenced). */
	type LucideProps = ComponentProps<typeof Circle>;

	let {
		size = 24,
		strokeWidth = 2,
		color = 'currentColor',
		core = false,
		class: className,
		...restProps
	}: Omit<LucideProps, 'iconNode' | 'children'> & {
		/** Add the centre dot: the open step a record waits at (Timeline). */
		core?: boolean;
	} = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke={color}
	stroke-width={strokeWidth}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	data-glyph="open-ring"
	class={['lucide-icon lucide lucide-open-ring', className]}
	{...restProps}
>
	<path d="M8.254 2.728A10 10 0 0 1 15.746 2.728" />
	<path d="M21.272 8.254A10 10 0 0 1 21.272 15.746" />
	<path d="M15.746 21.272A10 10 0 0 1 8.254 21.272" />
	<path d="M2.728 15.746A10 10 0 0 1 2.728 8.254" />
	{#if core}<circle data-slot="open-ring-core" cx="12" cy="12" r="3.5" fill={color} stroke="none" />{/if}
</svg>
