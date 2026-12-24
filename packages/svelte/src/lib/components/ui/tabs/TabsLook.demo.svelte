<script lang="ts" module>
	/** A section of these pages: what the strip and its panel read. */
	export type DemoSection = { id: string; label: string; count?: number };
</script>

<script lang="ts">
	/** One live strip with its panel, for the pages that compare the looks. The panel is a TabPanel: under a pinned head the two stand apart. */
	import type { Snippet } from "svelte";
	import { TabPanel, Tabs, type TabsVariant } from "./index.js";

	let {
		variant,
		tabs,
		start,
		name,
		layout,
		pinned,
		panel,
	}: {
		variant?: TabsVariant;
		tabs: readonly DemoSection[];
		/** The id of the tab that is active first. */
		start: string;
		/** The tablist's accessible name. */
		name: string;
		layout?: "hug" | "stretch";
		/** A title: it and the strip stand in a head that sticks to the scroller around this. */
		pinned?: string;
		/** What stands in the panel; a line with the active tab's label by default. */
		panel?: Snippet<[DemoSection]>;
	} = $props();

	const uid = $props.id();
	let picked = $state<string>();
	const value = $derived(picked ?? start);
	const current = $derived(tabs.find((t) => t.id === value) ?? tabs[0]);
</script>

{#snippet strip()}
	<Tabs
		id={uid}
		{variant}
		{layout}
		line={pinned ? false : undefined}
		items={tabs}
		getKey={(t) => t.id}
		getLabel={(t) => t.label}
		getCount={(t) => t.count}
		{value}
		onValueChange={(id) => (picked = id)}
		aria-label={name}
	/>
{/snippet}

{#if pinned}
	<div class="chrome-pinned pinned-fade-below sticky top-0 z-10 px-(--card-pad) pt-4">
		<h2 class="mb-2 text-title-s font-semibold text-ink-900">{pinned}</h2>
		{@render strip()}
	</div>
{:else}
	{@render strip()}
{/if}
{#if current}
	<TabPanel tabs={uid} value={current.id} class="pt-4 text-body text-ink-700 {pinned ? 'px-(--card-pad) pb-4' : ''}">
		{#if panel}{@render panel(current)}{:else}Inhalt von „{current.label}“.{/if}
	</TabPanel>
{/if}
