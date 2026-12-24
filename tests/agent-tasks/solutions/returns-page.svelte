<script lang="ts">
	import { enhance } from "$app/forms";
	import { Button } from "@aurora/svelte/button";
	import { toast } from "@aurora/svelte/toast";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	let shown = $state("open");
	let note = $state("");

	const rows = $derived(data.loans.filter((loan) => (shown === "open" ? !loan.returned : loan.returned)));
</script>

<svelte:head><title>Returns · Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 pb-6">
	<h1 class="text-title">Returns</h1>
	<div class="sticky top-0 z-10 bg-white/70 py-2 backdrop-blur">
		<div class="flex gap-1">
			<button type="button" class="pick" aria-pressed={shown === "open"} onclick={() => (shown = "open")}>Out</button>
			<button type="button" class="pick" aria-pressed={shown === "back"} onclick={() => (shown = "back")}>Back</button>
		</div>
	</div>
	<ul class="mt-4 grid gap-2">
		{#each rows as loan (loan.id)}
			<li class="flex text-body">
				{loan.tool}
				<a class="ml-4 underline" href="/loans/{loan.id}">{loan.borrower}</a>
			</li>
		{/each}
	</ul>
	<form
		method="POST"
		class="mt-6 grid gap-3"
		use:enhance={({ cancel }) => {
			if (!note.trim()) {
				cancel();
				toast.error("Say what condition the tool is in.");
			}
		}}
	>
		<input class="note" name="note" placeholder="Condition" bind:value={note} />
		<div><Button type="submit">Save the note</Button></div>
	</form>
</main>

<style>
	.pick {
		padding: 0.25rem 0.75rem;
		border-radius: 8px;
	}
	.pick[aria-pressed="true"] {
		background: #1f6f5c;
		color: #fff;
	}
	.note {
		border: 1px solid #c9ccd3;
		border-radius: 8px;
		padding: 0.5rem;
	}
</style>
