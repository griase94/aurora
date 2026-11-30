<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import StatusBoard from "../handbuch/StatusBoard.svelte";
	import TaskDoors from "./TaskDoors.svelte";

	const { Story } = defineMeta({ title: "Start/Welcome" });
</script>

<Story name="Status" exportName="Board" tags={["!dev"]}>
	{#snippet template()}
		<StatusBoard />
	{/snippet}
</Story>

<Story name="Doors" exportName="Doors" tags={["!dev"]}>
	{#snippet template()}
		<TaskDoors />
	{/snippet}
</Story>
