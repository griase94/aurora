<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ApiCharter from "./ApiCharter.svelte";

	/**
	 * Start/API charter: the rules every public component follows and the
	 * checker's numbers today. Both specimens read the generated dataset
	 * (`pnpm kit:gen` runs `kit-api --dataset`).
	 */
	const { Story } = defineMeta({ title: "Start/API charter" });
</script>

<Story name="Numbers" exportName="Numbers" tags={["!dev"]}>
	{#snippet template()}
		<ApiCharter view="numbers" />
	{/snippet}
</Story>

<Story name="Reference" exportName="Reference" tags={["!dev"]}>
	{#snippet template()}
		<ApiCharter view="reference" />
	{/snippet}
</Story>

<Story name="Rules" exportName="Rules" tags={["!dev"]}>
	{#snippet template()}
		<ApiCharter view="rules" />
	{/snippet}
</Story>
