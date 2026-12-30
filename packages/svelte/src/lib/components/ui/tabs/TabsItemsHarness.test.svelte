<script lang="ts">
	/** Two strips with equal keys: one draws its panels itself, one has a TabPanel elsewhere. */
	import Bell from "@lucide/svelte/icons/bell";
	import { TabPanel, Tabs } from "./index.js";

	type Section = { key: "details" | "files" | "board"; title: string; open?: number; off?: boolean | string };

	let {
		sections = [
			{ key: "details", title: "Details" },
			{ key: "files", title: "Files", open: 4 },
			{ key: "board", title: "Board" },
		],
		keepMounted = false,
		activation,
		refuse = false,
		customId = false,
		elsewhere = true,
		onValueChange,
		onclick,
	}: {
		sections?: Section[];
		keepMounted?: boolean;
		activation?: "automatic" | "manual";
		refuse?: boolean;
		/** The caller names the tab "files" and its panel itself. */
		customId?: boolean;
		/** Whether the second strip's panel is in the page. */
		elsewhere?: boolean;
		onValueChange?: (key: Section["key"]) => void;
		onclick?: (e: MouseEvent) => void;
	} = $props();

	let value = $state<Section["key"]>("details");
	let other = $state<Section["key"]>("details");
</script>

<Tabs
	aria-label="First"
	data-testid="first"
	class="mt-4"
	items={sections}
	getKey={(s) => s.key}
	getLabel={(s) => s.title}
	getCount={(s) => s.open}
	getCountLabel={(s) => `${s.open} open`}
	getIcon={(s) => (s.key === "board" ? Bell : undefined)}
	getDisabled={(s) => s.off ?? false}
	itemProps={(s) => ({
		"data-testid": `tab-${s.key}`,
		class: "px-5",
		onclick,
		...(customId && s.key === "files" ? { id: "my-tab" } : {}),
	})}
	panelProps={(s) => (customId && s.key === "files" ? { id: "my-panel" } : {})}
	{keepMounted}
	{activation}
	{onValueChange}
	bind:value={() => value, (next) => {
		if (!refuse && next) value = next;
	}}
>
	{#snippet panel(s)}<p>About {s.title}</p>{/snippet}
</Tabs>

<Tabs
	id="second"
	aria-label="Second"
	items={sections}
	getKey={(s) => s.key}
	getLabel={(s) => s.title}
	bind:value={other}
/>
{#if elsewhere}
	<TabPanel tabs="second" value={other} data-testid="elsewhere">Second {other}</TabPanel>
{/if}
