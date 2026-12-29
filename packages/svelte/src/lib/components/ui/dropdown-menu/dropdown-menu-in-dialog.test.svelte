<script lang="ts">
	/** Test host: rows that open the dialog around the menu, or close it. */
	import * as DialogParts from "../dialog/index.js";
	import * as SheetParts from "../sheet/index.js";
	import * as DropdownMenu from "./index.js";
	import type { DropdownMenuPresentation } from "./index.js";

	let {
		presentation,
		within = false,
		family = "dialog",
		stay = false,
		locked = false,
		returnTo,
		beside = false,
		selects = false,
	}: {
		presentation?: DropdownMenuPresentation;
		within?: boolean;
		family?: "dialog" | "sheet";
		/** The menu stays open as the row is chosen. */
		stay?: boolean;
		/** The rows are off and say why. */
		locked?: boolean;
		/** The app's own word on where focus goes: a test id. */
		returnTo?: string;
		/** A Trigger in the page opens the same dialog. */
		beside?: boolean;
		/** The row opens the dialog from its `onSelect`, without a Trigger. */
		selects?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	const off = locked ? { disabled: true, description: "The month is closed." } : {};

	// svelte-ignore state_referenced_locally
	const Dialog = (family === "sheet" ? SheetParts : DialogParts) as typeof DialogParts;

	// svelte-ignore state_referenced_locally
	let open = $state(within);
</script>

{#snippet menu()}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger data-testid="trigger">Actions</DropdownMenu.Trigger>
		<DropdownMenu.Content {presentation}>
			{#if within}
				<Dialog.Close>
					{#snippet child({ props })}<DropdownMenu.Item {...props} {...off}>Leave</DropdownMenu.Item>{/snippet}
				</Dialog.Close>
			{:else if selects}
				<DropdownMenu.Item onSelect={() => (open = true)}>Rename</DropdownMenu.Item>
			{:else}
				<Dialog.Trigger>
					{#snippet child({ props })}<DropdownMenu.Item {...props} {...off} closeOnSelect={!stay}>Rename</DropdownMenu.Item>{/snippet}
				</Dialog.Trigger>
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

<button data-testid="elsewhere" onclick={() => (open = true)}>Elsewhere</button>
<Dialog.Root bind:open>
	{#if beside}<Dialog.Trigger data-testid="beside">Rename</Dialog.Trigger>{/if}
	{#if !within}{@render menu()}{/if}
	<Dialog.Content
		data-testid="dialog"
		returnFocus={returnTo ? () => document.querySelector<HTMLElement>(`[data-testid="${returnTo}"]`) : undefined}
	>
		<Dialog.Title>Rename the entry</Dialog.Title>
		{#if within}{@render menu()}{/if}
		<input aria-label="Name" />
	</Dialog.Content>
</Dialog.Root>
