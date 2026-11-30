<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import IconGrid from "../handbuch/IconGrid.svelte";

	const { Story } = defineMeta({ title: "Foundations/Icons" });
</script>

<Story name="The subset" exportName="Subset" tags={["!dev"]}>
	{#snippet template()}
		<IconGrid />
	{/snippet}
</Story>
