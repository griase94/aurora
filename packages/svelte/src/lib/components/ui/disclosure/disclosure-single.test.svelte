<script lang="ts">
	/** Test host: one Disclosure with every part, whose caller may refuse a change. */
	import Disclosure, { type DisclosureProps } from "./Disclosure.svelte";

	let {
		open = false,
		refuse = false,
		parts = false,
		...props
	}: Omit<Partial<DisclosureProps>, "title" | "heading" | "children"> & {
		refuse?: boolean;
		parts?: boolean;
	} = $props();
</script>

{#snippet sum()}12 receipts{/snippet}
{#snippet menu()}<button type="button">Menu</button>{/snippet}

<form>
	<Disclosure
		title="Travel"
		{...props}
		bind:open={() => open, (next) => void (refuse || (open = next))}
		trailing={parts ? sum : undefined}
		actions={parts ? menu : undefined}
		data-testid="root"
	>
		<input aria-label="field" required />
	</Disclosure>
</form>
