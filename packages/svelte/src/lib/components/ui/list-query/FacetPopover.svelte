<script lang="ts" module>
	import type { FacetDef, FacetOption, FacetValue, ListQueryContext } from '../../../engines/query/types.js';
	import type { TriggerTone } from './knobs.js';

	export interface FacetPopoverProps {
		facet: FacetDef;
		value: FacetValue | undefined;
		/** Commits at once: the list updates behind the open popover. */
		onChange: (value: FacetValue | null) => void;
		counts?: Readonly<Record<string, number>>;
		options?: readonly FacetOption[];
		recent?: readonly string[];
		ctx?: ListQueryContext;
		tone?: TriggerTone;
		/** The words of the active value („Offen, Geprüft“). */
		valueLabel?: string;
		open?: boolean;
	}
</script>

<script lang="ts">
	/**
	 * FacetPopover: one facet's trigger and its body in an anchored popover,
	 * the desktop and tablet host (one body, three hosts).
	 *
	 * APG non-modal dialog: named by the facet, focus moves into the dialog
	 * on open, deterministically, once its body has loaded: to the body's
	 * search field where it has one (Mitglied, a long Kategorie list: typing
	 * starts at once), else to the dialog's box (the next Tab reaches the
	 * first control; a screen reader hears the facet's name first). A cold
	 * first open used to land on the box and a warm one on the field, by
	 * timing. Back to the trigger on Esc or close, and focus is
	 * NOT trapped: Tab from the last control (or
	 * Shift+Tab from the first) closes the popover through its trigger, so
	 * focus walks on in the row and never drops to the page's top
	 * (`focus-exit.ts`). Changes apply at once
	 * (instant on desktop and tablet; only the phone sheet batches). Motion is
	 * the anchored-menu ladder: 150 ms in, 90 ms out.
	 */
	import * as Popover from '../popover/index.js';
	import FacetTrigger from './FacetTrigger.svelte';
	import FacetBody from './FacetBody.svelte';
	import { loadFacetBody, preloadFacetBody } from './facet-body.js';
	import { tick } from 'svelte';
	import { tabLeaves } from './focus-exit.js';

	let {
		facet,
		value,
		onChange,
		counts,
		options,
		recent,
		ctx,
		tone,
		valueLabel = '',
		open = $bindable(false)
	}: FacetPopoverProps = $props();

	const uid = $props.id();
	const titleId = `${uid}-title`;
	let triggerEl = $state<HTMLButtonElement | null>(null);
	const active = $derived(value !== undefined);
	let contentEl = $state<HTMLElement | null>(null);

	/** The open's one focus target, decided after the body is in the DOM. */
	async function focusOnOpen() {
		await loadFacetBody(facet.kind);
		await tick();
		const el = contentEl;
		if (!el || !open) return;
		const field = el.querySelector<HTMLElement>('input[type="search"]');
		(field ?? el).focus({ preventScroll: true });
	}

	/** A Tab out of the content: close it through the trigger (`focus-exit.ts`). */
	let leaving = false;
	function onContentKeydown(e: KeyboardEvent) {
		if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
		if (!tabLeaves(e.currentTarget as HTMLElement, document.activeElement, e.shiftKey)) return;
		leaving = true;
		triggerEl?.focus();
		// Back: the trigger itself is the stop. Forward: the browser's Tab
		// runs on from the trigger.
		if (e.shiftKey) e.preventDefault();
		open = false;
	}

	function clear() {
		onChange(null);
		open = false;
		// The × goes with the active state; focus stays on the trigger.
		queueMicrotask(() => triggerEl?.focus());
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<FacetTrigger
				bind:ref={triggerEl}
				facetKey={facet.key}
				label={facet.label}
				value={valueLabel}
				{active}
				{tone}
				onClear={clear}
				triggerProps={{
					...props,
					onpointerenter: (e: PointerEvent) => {
						preloadFacetBody(facet.kind);
						(props.onpointerenter as ((e: PointerEvent) => void) | undefined)?.(e);
					},
					onfocus: () => preloadFacetBody(facet.kind)
				}}
			/>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content
		presentation="anchored"
		role="dialog"
		aria-labelledby={titleId}
		bind:ref={contentEl}
		trapFocus={false}
		onOpenAutoFocus={(e: Event) => {
			e.preventDefault();
			void focusOnOpen();
		}}
		onkeydown={onContentKeydown}
		onCloseAutoFocus={(e: Event) => {
			// Leaving by Tab already placed focus; the close must not pull it back.
			if (leaving) e.preventDefault();
			leaving = false;
		}}
		class="w-[min(24rem,calc(100vw-2rem))] max-w-none p-[calc(1rem+1px)]"
		data-testid="list-query-popover-{facet.key}"
	>
		<p id={titleId} class="mb-3 text-body font-semibold text-ink-900">{facet.label}</p>
		<FacetBody
			{facet}
			{value}
			{onChange}
			{counts}
			{options}
			{recent}
			{ctx}
			idPrefix="{uid}-{facet.key}"
			host="popover"
		/>
	</Popover.Content>
</Popover.Root>
