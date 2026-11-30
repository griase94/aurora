<script lang="ts">
	/**
	 * FacetBody: the one dispatcher a host renders. It picks the body for the
	 * facet's kind, loading it on first use, and keeps the host's box from
	 * collapsing while it does (a quiet line, never a spinner).
	 *
	 * Every facet that holds a value ends in the same footer, „{label}
	 * zurücksetzen“, on its own line at the content edge, whatever its kind:
	 * a typed date range, two picked members or an amount clear in one press,
	 * in the popover, the sheet and the FacetRail alike (where no trigger ×
	 * exists). The bodies draw no reset of their own.
	 * Pressing it hands focus to the body's first control, so focus never
	 * falls to the page when the link goes with the value.
	 */
	import { tick } from 'svelte';
	import { cn } from '../../../utils.js';
	import { LQ_LINK_BOX } from './link-class.js';
	import { loadFacetBody, loadedFacetBody, type FacetBodyProps } from './facet-body.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';

	let props: FacetBodyProps = $props();
	const t = useMessages(listMessages, () => props.messages);

	const kind = $derived(props.facet.kind);
	const Body = $derived(loadedFacetBody(kind));
	const pending = $derived(Body ? null : loadFacetBody(kind));

	let root = $state<HTMLElement | null>(null);
	const FIRST =
		'input:not([type="hidden"]):not([disabled]), button:not([disabled]):not([tabindex="-1"]), [tabindex="0"]';

	async function reset() {
		props.onChange(null);
		await tick();
		root?.querySelector<HTMLElement>(FIRST)?.focus({ preventScroll: true });
	}
</script>

<div bind:this={root} class="flex min-w-0 flex-col" data-slot="facet-body">
	{#if Body}
		<Body {...props} />
	{:else if pending}
		{#await pending}
			<p class="min-h-11 py-3 text-body text-ink-500" data-slot="facet-body-loading">
				{t.loadingFacet(props.facet.label)}
			</p>
		{:then Loaded}
			<Loaded {...props} />
		{/await}
	{/if}
	{#if props.value !== undefined}
		<!-- Its padding is hit area, spent outside the column: the word starts
		     on the content edge, under the body's own left edge. -->
		<button
			type="button"
			class={cn(LQ_LINK_BOX, 'mt-3 -ms-1 self-start py-1 text-body')}
			onclick={reset}
			data-testid="{props.idPrefix}-reset"
			data-slot="facet-reset"
		>
			{t.resetFacet(props.facet.label)}
		</button>
	{/if}
</div>
