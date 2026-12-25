<script lang="ts">
	import * as Sheet from './index.js';
	import { Button } from '../button/index.js';
	import type { SheetContentProps } from './index.js';
	import { setOverlayPolicy, type OverlayPolicy } from '../overlay/policy.js';

	let {
		open = $bindable(false),
		footer = false,
		field = false,
		body = false,
		removeOpener = false,
		dir,
		titleLevel,
		content = {},
		policy,
		refuseClose = false,
		onOpenChange,
		onOpenChangeComplete,
		routed,
	}: {
		open?: boolean;
		footer?: boolean;
		field?: boolean;
		body?: boolean;
		removeOpener?: boolean;
		dir?: 'ltr' | 'rtl';
		titleLevel?: 1 | 2 | 3 | 4 | 5 | 6;
		content?: Partial<SheetContentProps>;
		policy?: Partial<OverlayPolicy>;
		/** A controlled `open` that keeps the sheet (unsaved input). */
		refuseClose?: boolean;
		onOpenChange?: (open: boolean) => void;
		onOpenChangeComplete?: (open: boolean) => void;
		/** An open state the caller keeps in the router. */
		routed?: { open: () => boolean; setOpen: (open: boolean) => void };
	} = $props();
	// svelte-ignore state_referenced_locally
	if (policy) setOverlayPolicy(policy);
	let openerShown = $state(true);
</script>

<div {dir}>
	{#if openerShown}
		<button
			type="button"
			data-testid="sheet-opener"
			onclick={() => {
				if (routed) routed.setOpen(true);
				else open = true;
				if (removeOpener) queueMicrotask(() => (openerShown = false));
			}}>Open</button
		>
	{/if}

	<Sheet.Root
		bind:open={
			() => (routed ? routed.open() : open),
			(next) => {
				if (routed) routed.setOpen(next);
				else if (next || !refuseClose) open = next;
			}
		}
		{onOpenChange}
		{onOpenChangeComplete}
	>
		<!-- In place, so the `dir` wrapper is the sheet's ancestor. -->
		<Sheet.Content portal={null} {...content}>
			<Sheet.Header>
				<Sheet.Title level={titleLevel}>Filters</Sheet.Title>
				<Sheet.Description>Narrow the list.</Sheet.Description>
			</Sheet.Header>
			{#if body}
				<Sheet.Body><p>Status</p></Sheet.Body>
			{/if}
			{#if field}<input data-testid="sheet-field" aria-label="Name" />{/if}
			{#if footer}
				<Sheet.Footer>
					<Sheet.Close data-dialog-cancel="">
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="cta">Cancel</Button>
						{/snippet}
					</Sheet.Close>
					<Button size="cta">Show results</Button>
				</Sheet.Footer>
			{/if}
		</Sheet.Content>
	</Sheet.Root>
</div>
