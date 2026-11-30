<!--
	A proportional ring ("17 of 20, 85 %"): the value arc in the income green
	on a recessive track, the percent and a caption at the centre as text on
	the type roles. A docs-local stand-in for an application's mini chart; kit
	tokens only.
-->
<script lang="ts">
	let {
		value,
		total,
		caption = 'gezahlt',
		size = 76
	}: { value: number; total: number; caption?: string; size?: number } = $props();

	const pct = $derived(total > 0 ? Math.round((value / total) * 100) : 0);
	const R = 33;
	const C = 2 * Math.PI * R;
	const offset = $derived(C * (1 - Math.max(0, Math.min(pct, 100)) / 100));
</script>

<div
	data-slot="progress-ring"
	class="relative flex-none"
	style:width="{size / 16}rem"
	style:height="{size / 16}rem"
	role="img"
	aria-label="{value} von {total}, {pct} Prozent {caption}"
>
	<svg viewBox="0 0 84 84" class="block size-full" aria-hidden="true">
		<circle cx="42" cy="42" r={R} fill="none" style:stroke="var(--dataviz-track)" stroke-width="8.5" />
		<circle
			cx="42"
			cy="42"
			r={R}
			fill="none"
			style:stroke="var(--type-einnahme)"
			stroke-width="8.5"
			stroke-linecap="round"
			stroke-dasharray={C.toFixed(2)}
			stroke-dashoffset={offset.toFixed(2)}
			transform="rotate(-90 42 42)"
		/>
	</svg>
	<div class="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
		<span class="text-lead leading-none font-bold tabular-nums text-ink-900">{pct}<span class="ml-px text-micro font-semibold">%</span></span>
		<span class="mt-0.5 text-micro leading-none font-medium text-ink-500">{caption}</span>
	</div>
</div>
