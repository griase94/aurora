<script lang="ts">
	import * as Dialog from './index.js';
	import { Button } from '../button/index.js';
	import type { DialogContentProps, DialogHeaderProps } from './index.js';
	import { setOverlayPolicy, type OverlayPolicy } from '../overlay/policy.js';

	let {
		open = $bindable(false),
		footer = false,
		field = false,
		body = false,
		trigger = false,
		removeOpener = false,
		disableOpener = false,
		nested = false,
		sibling = false,
		alert = false,
		keep = false,
		content = {},
		header = {},
		description = true,
		policy,
		onOpenChange,
		onOpenChangeComplete,
		routed,
	}: {
		open?: boolean;
		footer?: boolean;
		field?: boolean;
		body?: boolean;
		trigger?: boolean;
		removeOpener?: boolean;
		disableOpener?: boolean;
		nested?: boolean;
		sibling?: boolean;
		alert?: boolean;
		/** A controlled `open` that refuses every close (unsaved input). */
		keep?: boolean;
		content?: Partial<DialogContentProps>;
		header?: Partial<DialogHeaderProps>;
		description?: boolean;
		policy?: Partial<OverlayPolicy>;
		onOpenChange?: (open: boolean) => void;
		onOpenChangeComplete?: (open: boolean) => void;
		/** An open state the caller keeps in the router. */
		routed?: { open: () => boolean; setOpen: (open: boolean) => void };
	} = $props();
	// svelte-ignore state_referenced_locally
	if (policy) setOverlayPolicy(policy);
	let inner = $state(false);
	let beside = $state(false);
	let openerShown = $state(true);
	let openerDisabled = $state(false);
</script>

<!-- No Dialog.Trigger by default: most real callers open from their own
     button, and the dialog has to keep working without it. `footer` adds the
     usual footer: Cancel wrapped in Dialog.Close, then the act. -->
{#if openerShown}
	<button
		type="button"
		data-testid="dialog-opener"
		disabled={openerDisabled}
		onclick={() => {
			if (routed) routed.setOpen(true);
			else open = true;
			if (removeOpener) queueMicrotask(() => (openerShown = false));
			if (disableOpener) queueMicrotask(() => (openerDisabled = true));
		}}>Open</button
	>
{/if}

<Dialog.Root
	bind:open={() => (routed ? routed.open() : open), (next) => {
		if (routed) routed.setOpen(next);
		else if (next || !keep) open = next;
	}}
	{alert}
	{onOpenChange}
	{onOpenChangeComplete}
>
	{#if trigger}<Dialog.Trigger data-testid="dialog-trigger">Rename</Dialog.Trigger>{/if}
	<Dialog.Content {...content}>
		<Dialog.Header {...header}>
			<Dialog.Title>Delete project</Dialog.Title>
			{#if description}<Dialog.Description>This cannot be undone.</Dialog.Description>{/if}
		</Dialog.Header>
		{#if body}
			<Dialog.Body><p>Long text.</p></Dialog.Body>
		{/if}
		{#if field}<input data-testid="dialog-field" aria-label="Name" />{/if}
		{#if nested}
			<button type="button" data-testid="open-inner" onclick={() => (inner = true)}>Inner</button>
			<Dialog.Root bind:open={inner}>
				<Dialog.Content>
					<Dialog.Title>Discard changes?</Dialog.Title>
				</Dialog.Content>
			</Dialog.Root>
		{/if}
		{#if sibling}
			<button type="button" data-testid="open-beside" onclick={() => (beside = true)}>Beside</button>
		{/if}
		{#if footer}
			<Dialog.Footer>
				<Dialog.Close data-dialog-cancel="">
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="cta">Cancel</Button>
					{/snippet}
				</Dialog.Close>
				<Button variant="critical" size="cta">Delete project</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
{#if sibling}
	<Dialog.Root bind:open={beside}>
		<Dialog.Content>
			<Dialog.Title>Beside</Dialog.Title>
		</Dialog.Content>
	</Dialog.Root>
{/if}
