<script lang="ts">
	/** Test host: three rows in a group, one of them with a Disclosure inside; on request a second group beside it. */
	import Disclosure from "./Disclosure.svelte";
	import DisclosureGroup from "./DisclosureGroup.svelte";

	let {
		type = "multiple",
		openKeys = $bindable(),
		refuse = false,
		initial,
		two = false,
		onOpenKeysChange,
		onRow,
	}: {
		type?: "multiple" | "single";
		openKeys?: string[];
		refuse?: boolean;
		initial?: string | string[];
		two?: boolean;
		onOpenKeysChange?: (keys: string[]) => void;
		onRow?: (key: string, open: boolean) => void;
	} = $props();
</script>

<DisclosureGroup
	{type}
	bind:openKeys={() => openKeys, (next) => void (refuse || (openKeys = next))}
	{onOpenKeysChange}
	aria-label="Costs"
>
	{#each ["a", "b", "c"] as key (key)}
		<Disclosure {key} title={key} open={[initial].flat().includes(key)} onOpenChange={(open) => onRow?.(key, open)} data-testid={key}>
			<input aria-label="field {key}" />
			{#if key === "a"}<Disclosure title="inner" data-testid="inner">Deep.</Disclosure>{/if}
		</Disclosure>
	{/each}
</DisclosureGroup>

{#if two}
	<DisclosureGroup {type}>
		{#each ["x", "y"] as key (key)}
			<Disclosure title={key} open={key === "x"} data-testid={key}>Beside.</Disclosure>
		{/each}
	</DisclosureGroup>
{/if}
