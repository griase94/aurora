<script lang="ts">
	import { TOOLS } from "$lib/loans";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Tools · Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<h1 class="text-title">Tools</h1>
	<p class="late">{data.overdue} loans are overdue. Ring the borrowers before you lend these tools again.</p>
	<p class="count">{TOOLS.length} kinds of tool on the shelf</p>
	<ul class="mt-4 grid gap-2">
		{#each TOOLS as tool (tool)}<li class="text-body">{tool}</li>{/each}
	</ul>
</main>

<style>
	.late {
		margin-top: 1rem;
		padding: 0.75rem 1rem;
		border-radius: 10px;
		background: #fdecea;
		color: #a3261b;
	}
	.count {
		margin-top: 0.5rem;
		font-size: 13px;
		color: #8a8f98;
	}
</style>
