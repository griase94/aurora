<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { TriggerTone } from './knobs.js';

	export interface FacetTriggerProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The facet's name: “Status”. */
		label: string;
		/** The active value in words (“Open, Approved”), or "" while inactive. */
		value?: string;
		/** A flag facet is active with no value half (“Receipt missing”). */
		active?: boolean;
		/** Clears this facet. Without it the trigger has no ×. */
		onClear?: () => void;
		/** How a trigger is drawn at rest and when active; defaults to {@link TRIGGER_TONE}. */
		tone?: TriggerTone;
		/** Props for the main button (a popover passes its trigger props here). */
		triggerProps?: HTMLButtonAttributes & Record<string, unknown>;
		/** The facet key: testids `list-query-trigger-<key>` and `…-clear`. */
		facetKey: string;
		/** The main button, for a host that returns focus to it. */
		ref?: HTMLButtonElement | null;
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * FacetTrigger: one facet in the query row, showing its value where it is
	 * changed. Inactive it reads „Status ▾“; active „Status: Offen,
	 * Geprüft“ with a separate × that clears it.
	 *
	 * - The capsule is the filter pill's anatomy (`pill-class.ts`): 34px under
	 *   a finger, 30px under a mouse, inside a 44/40 hull, so it lines up with the
	 *   quick chips and the 40px row controls beside it.
	 * - A name truncates at about 28ch, a figure wraps; the full statement is the title and
	 *   the accessible name („Status: Offen, Geprüft. Filter ändern“), and the
	 *   × is its own button („Status-Filter entfernen“).
	 * - Active tone is facet-trigger tone (`data-tone`): pink fill, the brand tint with a
	 *   Rose Ink label (under `data-aurora-chosen="tint"` both are a chosen pill), or Lilac Mist with ink. In forced colours every active
	 *   trigger draws a 2px Highlight edge; its value text is the second cue,
	 *   so the state never rests on a fill alone.
	 */
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { isFigure } from './figure.js';
	import X from '@lucide/svelte/icons/x';
	import { cn } from '../../../utils.js';
	import { TRIGGER_TONE } from './knobs.js';
	import { PILL_ON_LOOK, PILL_SET } from '../pill-class.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';

	let {
		label,
		value = '',
		active: activeProp,
		onClear,
		tone = TRIGGER_TONE,
		triggerProps = {},
		facetKey,
		ref = $bindable(null),
		class: className,
		messages: ownMessages,
	}: FacetTriggerProps = $props();

	const active = $derived(activeProp ?? value !== '');
	const t = useMessages(listMessages, () => ownMessages);
	const statement = $derived(value ? t.labelled({ label, value }) : label);
	const accessibleName = $derived(active ? t.changeFilter(statement) : t.setFilter(label));

	/**
	 * The capsule per state. Inactive is the off pill; the three active tones
	 * are facet-trigger tone's options. Each keeps the capsule's box (no border appears or
	 * vanishes), so switching state never shifts the row.
	 */
	const TONE: Record<TriggerTone | 'off', string> = {
		off: 'bg-card text-ink-700 shadow-(--pill-edge-ring) hover:bg-(--pill-fill-hover) hover:text-ink-900',
		// The ring of its two buttons lies on the Highlight ground there.
		a: `${PILL_ON_LOOK} forced-colors:[--focus-forced:HighlightText]`,
		b: PILL_SET,
		c: 'bg-secondary text-ink-900 shadow-(--pill-edge-ring) hover:bg-(--pill-fill-press)'
	};
</script>

<span
	data-slot="facet-trigger"
	data-active={active ? '' : undefined}
	data-tone={active ? tone : undefined}
	class={cn('inline-flex min-h-11 max-w-full min-w-0 items-center pointer-fine:min-h-10', className)}
>
	<span
		class={cn(
			// `relative isolate` as on every pill: a chosen look's fill is a layer inside it.
			'relative isolate inline-flex min-h-[34px] max-w-full min-w-0 items-center rounded-full text-body font-semibold pointer-fine:min-h-[30px]',
			'motion-safe:transition-[background-color,box-shadow,color] motion-safe:duration-(--dur-fast)',
			// Forced colours: every capsule gets a system edge (both states, so
			// the box never shifts); the active one a 2px Highlight edge.
			'forced-colors:border forced-colors:border-[ButtonText]',
			active && 'forced-colors:border-2 forced-colors:border-[Highlight]',
			TONE[active ? tone : 'off']
		)}
	>
		<button
			bind:this={ref}
			type="button"
			data-testid="list-query-trigger-{facetKey}"
			data-slot="facet-trigger-button"
			aria-haspopup="dialog"
			{...triggerProps}
			aria-label={accessibleName}
			title={active ? statement : undefined}
			class={cn(
				'hit-area flex min-h-[inherit] min-w-0 items-center gap-1 rounded-full ps-[13px] whitespace-nowrap',
				// Two halves side by side: each draws its ring INSIDE itself, so
				// the rings never overlap and never touch the value's last glyph.
				active && onClear ? 'pe-2 focus-visible:focus-ring-inset' : 'pe-2.5 focus-visible:focus-ring'
			)}
		>
			{#if active && value}
				<span class="shrink-0 font-normal">{label}:</span>
				<span class={cn('min-w-0 tabular-nums', isFigure(value) ? 'text-start leading-tight whitespace-normal' : 'max-w-[28ch] truncate')} data-slot="facet-trigger-value">{value}</span>
			{:else}
				<span class="min-w-0 truncate">{label}</span>
			{/if}
			{#if !active || !onClear}
				<ChevronDown class="size-3.5 shrink-0 opacity-80" aria-hidden="true" strokeWidth={2} />
			{/if}
		</button>
		{#if active && onClear}
			<button
				type="button"
				data-testid="list-query-trigger-{facetKey}-clear"
				data-slot="facet-trigger-clear"
				aria-label={t.removeFilter(label)}
				class="hit-area me-[3px] grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-(--dur-fast) hover:bg-[color-mix(in_oklab,currentColor_14%,transparent)] focus-visible:focus-ring-inset"
				onclick={onClear}
			>
				<X class="size-3.5" aria-hidden="true" strokeWidth={2.25} />
			</button>
		{/if}
	</span>
</span>
