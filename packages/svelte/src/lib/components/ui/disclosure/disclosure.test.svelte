<script lang="ts">
	/** Test host: three rows in a group, one of them with a Disclosure inside. */
	import Disclosure from "./Disclosure.svelte";
	import DisclosureGroup from "./DisclosureGroup.svelte";

	let {
		type = "multiple",
		openKeys = $bindable(),
		refuse = false,
		initial,
		onOpenKeysChange,
		onRow,
	}: {
		type?: "multiple" | "single";
		openKeys?: string[];
		refuse?: boolean;
		initial?: string;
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
		<Disclosure {key} title={key} open={initial === key} onOpenChange={(open) => onRow?.(key, open)} data-testid={key}>
			<input aria-label="field {key}" />
			{#if key === "a"}<Disclosure title="inner" data-testid="inner">Deep.</Disclosure>{/if}
		</Disclosure>
	{/each}
</DisclosureGroup>
