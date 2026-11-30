<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ChangelogList from "./ChangelogList.svelte";

	const { Story } = defineMeta({
		title: "Workshop/Changelog",
	});

	// `tags` is written out per story on purpose — the indexer reads it
	// statically and cannot resolve a shared constant.
</script>

<Story name="History" exportName="History" tags={["!dev"]}>
	{#snippet template()}
		<ChangelogList />
	{/snippet}
</Story>
