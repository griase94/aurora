<script lang="ts">
	/** Test host: a menu, its surface drawn by the kit or by the caller (`own`). */
	import * as DropdownMenu from "./index.js";

	let { id, own = false }: { id?: string; own?: boolean } = $props();
</script>

{#snippet rows()}
	<DropdownMenu.Item>Edit</DropdownMenu.Item>
	<DropdownMenu.Item>Duplicate</DropdownMenu.Item>
	<DropdownMenu.Item disabled>Send</DropdownMenu.Item>
	<DropdownMenu.Item>Delete</DropdownMenu.Item>
{/snippet}

<DropdownMenu.Root>
	<DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
	{#if own}
		<DropdownMenu.Content {id}>
			{#snippet child({ props, wrapperProps })}
				<div {...wrapperProps}><ul {...props}>{@render rows()}</ul></div>
			{/snippet}
		</DropdownMenu.Content>
	{:else}
		<DropdownMenu.Content {id}>{@render rows()}</DropdownMenu.Content>
	{/if}
</DropdownMenu.Root>
