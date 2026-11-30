<!--
	One booking as a ledger row on Aurora's EntityRow: the money type's glyph
	tile, the title, a meta line with optional warn chips, and the signed
	amount in the type's AA-safe ink. A docs-local stand-in for the ledger row
	an application builds from the kit.
-->
<script lang="ts">
	import { EntityRow } from '@aurora/svelte/entity-row';
	import { formatMoney, MONEY_TYPE_AMOUNT, MONEY_TYPE_GLYPH, MONEY_TYPE_TILE } from '@aurora/svelte/money-display';
	import { toneIcon } from '@aurora/svelte/tone';

	let {
		type,
		title,
		metaLine,
		metaChips = [],
		amountCents,
		href
	}: {
		type: 'ausgabe' | 'einnahme' | 'spende';
		title: string;
		metaLine: string;
		metaChips?: { label: string; kind?: 'warn' | 'neutral' }[];
		amountCents: number;
		href?: string;
	} = $props();

	const Glyph = $derived(MONEY_TYPE_GLYPH[type]);
	const WarnMark = toneIcon.warn;
</script>

{#snippet leading()}
	<span class="flex size-[34px] items-center justify-center rounded-control {MONEY_TYPE_TILE[type]}" aria-hidden="true">
		<Glyph class="size-icon-md" strokeWidth={2} />
	</span>
{/snippet}
{#snippet meta()}
	<span class="tabular-nums">{metaLine}</span>
	{#each metaChips as chip (chip.label)}
		<span
			class={'rounded-full px-1.5 py-px text-micro font-medium ' +
				(chip.kind === 'warn'
					? 'inline-flex items-center gap-0.5 bg-severity-warn-tint text-severity-warn-on-tint'
					: 'border border-hairline bg-card text-ink-500')}
			>{#if chip.kind === 'warn'}<WarnMark class="size-3 shrink-0" aria-hidden="true" />{/if}{chip.label}</span
		>
	{/each}
{/snippet}
{#snippet trailing()}
	<span class="block text-right text-lead font-semibold whitespace-nowrap tabular-nums {MONEY_TYPE_AMOUNT[type]}">{formatMoney(amountCents, 'always')}</span>
{/snippet}

<EntityRow variant="flush" {title} {href} {leading} {meta} {trailing} />
