<!--
	InfoMark — the bare „i" of the info tone for a ROUND container (the
	StatusMedallion): Lucide's Info without its circle, on Lucide's 24-unit
	grid with its stroke and caps. The medallion is already the circle, so
	the circled Info inside it drew three rings (toneGlyph, Tone chapter),
	while success, critical and neutral already go bare.

	Two strokes: the dot (a zero-length segment, round caps) and the stem,
	scaled up to fill the grid the way the bare Check does.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type Circle from '@lucide/svelte/icons/circle';

	/** Lucide's icon props, read off one icon (the barrel import is fenced). */
	type LucideProps = ComponentProps<typeof Circle>;
	/** Named, so svelte-package can write this component's types. */
	type Props = Omit<LucideProps, 'iconNode' | 'children'>;

	let {
		size = 24,
		strokeWidth = 2,
		color = 'currentColor',
		class: className,
		...restProps
	}: Props = $props();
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
	data-glyph="info-mark"
	class={['lucide-icon lucide lucide-info-mark', className]}
	{...restProps}
>
	<path d="M12 5h.01" />
	<path d="M12 10v9" />
</svg>
