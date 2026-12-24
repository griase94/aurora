<script lang="ts">
	import { Tabs } from "@aurora/svelte/tabs";

	let shelf = $state("out");
	const SHELVES = {
		out: ["Extension ladder, back on Friday", "Jigsaw, back on Monday"],
		repair: ["Tile cutter, waits for a blade"],
	};
	const tools = $derived(shelf === "out" ? SHELVES.out : SHELVES.repair);
</script>

<svelte:head><title>Shelf · Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<h1 class="text-title">Off the shelf</h1>
	<Tabs
		aria-label="Off the shelf"
		tabs={[
			{ id: "out", label: "Lent out" },
			{ id: "repair", label: "In repair" },
		]}
		bind:value={shelf}
	/>
	<ul class="mt-4 grid gap-2">
		{#each tools as tool (tool)}<li class="text-body">{tool}</li>{/each}
	</ul>
</main>
