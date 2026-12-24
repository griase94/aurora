<script lang="ts">
	/** One live strip with its panel, for the pages that compare the looks. */
	import type { Snippet } from "svelte";
	import { Tabs, tabId, tabPanelId, type TabItem, type TabsVariant } from "./index.js";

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
		tabs: readonly TabItem[];
		/** The id of the tab that is active first. */
		start: string;
		/** The tablist's accessible name. */
		name: string;
		layout?: "hug" | "stretch";
		/** A title: it and the strip stand in a head that sticks to the scroller around this. */
		pinned?: string;
		/** What stands in the panel; a line with the active tab's label by default. */
		panel?: Snippet<[TabItem]>;
	} = $props();

	const uid = $props.id();
	const own = $derived(tabs.map((t) => ({ ...t, id: `${uid}-${t.id}` })));
	let picked = $state<string>();
	const value = $derived(picked ?? `${uid}-${start}`);
	const current = $derived(own.find((t) => t.id === value) ?? own[0]);
</script>

{#snippet strip()}
	<Tabs {variant} {layout} line={pinned ? false : undefined} tabs={own} {value} onValueChange={(id) => (picked = id)} aria-label={name} />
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
	<div
		id={tabPanelId(current.id)}
		role="tabpanel"
		aria-labelledby={tabId(current.id)}
		tabindex="0"
		class="pt-4 text-body text-ink-700 {pinned ? 'px-(--card-pad) pb-4' : ''}"
	>
		{#if panel}{@render panel(current)}{:else}Inhalt von „{current.label}“.{/if}
	</div>
{/if}
