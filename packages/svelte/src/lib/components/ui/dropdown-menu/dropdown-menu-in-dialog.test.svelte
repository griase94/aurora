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
	}: { presentation?: DropdownMenuPresentation; within?: boolean; family?: "dialog" | "sheet" } = $props();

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
					{#snippet child({ props })}<DropdownMenu.Item {...props}>Leave</DropdownMenu.Item>{/snippet}
				</Dialog.Close>
			{:else}
				<Dialog.Trigger>
					{#snippet child({ props })}<DropdownMenu.Item {...props}>Rename</DropdownMenu.Item>{/snippet}
				</Dialog.Trigger>
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

<Dialog.Root bind:open>
	{#if !within}{@render menu()}{/if}
	<Dialog.Content data-testid="dialog">
		<Dialog.Title>Rename the entry</Dialog.Title>
		{#if within}{@render menu()}{/if}
		<input aria-label="Name" />
	</Dialog.Content>
</Dialog.Root>
