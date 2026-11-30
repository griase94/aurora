<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ChooseComponent from "./ChooseComponent.svelte";

	const { Story } = defineMeta({
		title: "Start/Choose a component",
		// No "On this page" rail: the page's chapters are its groups, which a
		// Svelte block renders after the rail has read the headings, and the
		// jump row above them already is this page's index.
		parameters: { docs: { toc: { disable: true } } },
	});
</script>

<Story name="Table" exportName="Table" tags={["!dev"]}>
	{#snippet template()}
		<ChooseComponent />
	{/snippet}
</Story>
