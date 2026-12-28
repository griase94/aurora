<!--
	The router adapter (`@aurora/svelte/sveltekit`) in a real SvelteKit app:
	tests/sveltekit/router.spec.ts drives this page on each SvelteKit major
	(scripts/sveltekit-consumer.mjs builds it).

	- Typing navigates with `goto(…, { replaceState, keepFocus, noScroll })`,
	  as filter chips do: focus, scroll and the history length must stay.
	- "Open" and "Close" keep a panel in a shallow history entry
	  (`pushState`), as the bottom sheet does; "Measure" writes what the
	  adapter reads from the history entry.
	- "Open dialog" opens a Dialog that owns a history entry (`historyEntry`).
-->
<script lang="ts">
	import { useAurora } from "@aurora/svelte/context";
	import * as Dialog from "@aurora/svelte/dialog";

	const { router } = useAurora();
	const query = $derived(router.url.searchParams.get("q") ?? "");
	const panel = $derived(String(router.state["panel"] ?? ""));
	let measured = $state({ index: "", shallow: "" });

	function search(event: Event) {
		const value = (event.currentTarget as HTMLInputElement).value;
		void router.goto(`?q=${encodeURIComponent(value)}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true,
		});
	}

	function measure() {
		measured = {
			index: String(router.historyIndex()),
			shallow: String(router.hasShallowEntry()),
		};
	}
</script>

<svelte:head><title>Aurora · router</title></svelte:head>

<main>
	<h1>Router</h1>
	<!-- Tall enough that the field sits below the fold: a reset scroll shows. -->
	<div style="block-size: 150vh" aria-hidden="true"></div>
	<label>
		Search
		<input data-router="search" value={query} oninput={search} />
	</label>
	<output data-router="query">{query}</output>
	<button
		type="button"
		data-router="open"
		onclick={() => router.pushState("", { panel: "open" })}>Open</button
	>
	<button
		type="button"
		data-router="close"
		onclick={() => history.back()}>Close</button
	>
	<output data-router="panel">{panel}</output>
	<button type="button" data-router="measure" onclick={measure}>Measure</button>
	<output data-router="index">{measured.index}</output>
	<output data-router="shallow">{measured.shallow}</output>
	<Dialog.Root>
		<Dialog.Trigger data-router="open-dialog">Open dialog</Dialog.Trigger>
		<Dialog.Content historyEntry="dialog">
			<Dialog.Title>Dialog</Dialog.Title>
			<Dialog.Description>It owns a history entry.</Dialog.Description>
		</Dialog.Content>
	</Dialog.Root>
</main>
