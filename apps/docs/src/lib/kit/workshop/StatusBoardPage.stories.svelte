<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import StatusBoardPage from "./StatusBoardPage.svelte";

	const { Story } = defineMeta({
		title: "Workshop/Status board",
	});

	// `tags` is written out per story on purpose — the indexer reads it
	// statically and cannot resolve a shared constant.
</script>

<Story name="Board" exportName="Table" tags={["!dev"]}>
	{#snippet template()}
		<StatusBoardPage />
	{/snippet}
</Story>
