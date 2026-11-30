<!--
	A static KPI tile: label, figure, one quiet line, a mini chart and an
	optional toned chip, on the kit's card grammar (`--card-pad`, the elev-1
	ring). The figure never wraps; it steps down with a narrow tile. A
	docs-local stand-in for an application's stat tile; no link, no door.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type StatTileChipVariant = 'up' | 'down' | 'warn' | 'crit' | 'neutral';
	export interface StatTileChip {
		label: string;
		per?: string;
		variant: StatTileChipVariant;
	}
</script>

<script lang="ts">
	let {
		label,
		sub,
		chip,
		value,
		viz
	}: { label: string; sub?: Snippet; chip?: StatTileChip; value: Snippet; viz: Snippet } = $props();

	const chipTone: Record<StatTileChipVariant, string> = {
		up: 'bg-(--type-einnahme-tint) text-(--einnahme-text)',
		down: 'bg-(--money-expense-tint) text-(--money-expense-text)',
		warn: 'bg-(--sev-warn-tint) text-(--sev-warn-on-tint)',
		crit: 'bg-(--sev-critical-tint) text-(--sev-critical-on-tint)',
		neutral: 'bg-muted text-ink-700'
	};
</script>

<div data-slot="stat-tile" class="@container relative flex h-full flex-col rounded-surface bg-card p-(--card-pad) shadow-elev-1">
	<div class="mb-3 flex items-center gap-2.5">
		<span class="text-body font-medium text-ink-700">{label}</span>
	</div>
	<div class="st-value text-figure-s font-bold whitespace-nowrap text-ink-900">{@render value()}</div>
	{#if sub}
		<p class="mt-1.5 text-meta text-ink-500">{@render sub()}</p>
	{/if}
	<div class="mt-3.5 flex flex-1 flex-col justify-center">{@render viz()}</div>
	{#if chip}
		<div class="mt-3.5 flex" data-slot="stat-tile-chip">
			<span class="inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-1 rounded-2xl px-2.5 py-0.5 text-meta font-semibold tabular-nums {chipTone[chip.variant]}">
				<span class="whitespace-nowrap">{chip.label}</span>
				{#if chip.per}<span class="inline-flex min-w-0 gap-1"><span aria-hidden="true">·</span><span class="min-w-0 font-medium">{chip.per.replace(/(\d) (€|%)/g, '$1 $2')}</span></span>{/if}
			</span>
		</div>
	{/if}
	<span class="block min-h-3.5 flex-1" aria-hidden="true"></span>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer utilities {
		/* The figure scales with the tile past about 4.6 figure widths, so an
		   eleven-character amount stays inside a narrow tile at any text size. */
		.st-value {
			font-size: min(var(--text-figure-s), 21cqi);
		}
	}
</style>
