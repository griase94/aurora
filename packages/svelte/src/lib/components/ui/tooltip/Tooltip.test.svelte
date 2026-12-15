<script lang="ts">
	/** Test host: a Tooltip around a plain button, or around a button inside a Dialog. */
	import Tooltip from './Tooltip.svelte';
	import TooltipProvider from './TooltipProvider.svelte';
	import * as Dialog from '../dialog/index.js';
	import type { TooltipProps } from './Tooltip.svelte';
	import type { KbdKey } from '../kbd/index.js';

	let {
		label = 'Copy link',
		type,
		shortcut,
		side,
		disabled,
		open = $bindable(false),
		onOpenChange,
		inDialog = false,
		provider = false,
		ariaLabel,
		text = 'Copy'
	}: {
		label?: string;
		type?: TooltipProps['type'];
		shortcut?: KbdKey[];
		side?: TooltipProps['side'];
		disabled?: boolean;
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		inDialog?: boolean;
		provider?: boolean;
		ariaLabel?: string;
		text?: string;
	} = $props();
	let dialogOpen = $state(false);
</script>

{#snippet tip()}
	<Tooltip {label} {type} {shortcut} {side} {disabled} bind:open {onOpenChange}>
		{#snippet child({ props })}
			<button {...props} type="button" data-testid="trigger" data-state="mine" aria-label={ariaLabel}>{text}</button>
		{/snippet}
	</Tooltip>
{/snippet}

{#if inDialog}
	<Dialog.Root bind:open={dialogOpen}>
		<Dialog.Trigger data-testid="dialog-trigger">Open</Dialog.Trigger>
		<Dialog.Content>
			<Dialog.Header>
				<Dialog.Title>Share</Dialog.Title>
			</Dialog.Header>
			{@render tip()}
		</Dialog.Content>
	</Dialog.Root>
{:else if provider}
	<TooltipProvider>{@render tip()}</TooltipProvider>
{:else}
	{@render tip()}
{/if}
