<script lang="ts">
	/**
	 * FlagFacet: one statement to switch on ("Receipt missing"), as one
	 * checkbox row with its count. Off means "any", never "only without": a flag narrows
	 * or it does nothing, so there is no third state to explain.
	 */
	import { Checkbox } from '../checkbox/index.js';
	import { cn } from '../../../utils.js';
	import { formatCount } from './labels.js';
	import type { FacetBodyProps } from './facet-body.js';
	import { useAurora } from '../_shared/aurora-context.js';

	let { facet, value, onChange, counts, idPrefix }: FacetBodyProps = $props();

	const on = $derived(value?.kind === 'flag');
	const n = $derived(counts?.['true']);
	const aurora = useAurora();
</script>

<Checkbox
	checked={on}
	onCheckedChange={(next) => onChange(next ? { kind: 'flag', on: true } : null)}
	class="-mx-2 min-h-11 w-[calc(100%+1rem)] gap-3 rounded-inner px-2 text-body hover:bg-muted pointer-fine:min-h-10"
	labelProps={{ class: 'flex min-w-0 items-center gap-3' }}
	data-testid="{idPrefix}-flag"
>
	<span class="min-w-0 flex-1 text-body text-ink-900">{facet.label}</span>
	{#if n !== undefined}
		<span class={cn('shrink-0 text-meta tabular-nums', n === 0 ? 'text-ink-500' : 'text-ink-700')}
			>{formatCount(n, aurora.locale)}</span
		>
	{/if}
</Checkbox>
