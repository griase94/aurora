<script lang="ts">
	import Notice from "$lib/Notice.svelte";
	import { Callout } from "@aurora/svelte/callout";
	import { FilterChips } from "@aurora/svelte/filter-chips";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Switch } from "@aurora/svelte/switch";

	const days = [
		{ value: "tue", label: "Tuesday" },
		{ value: "thu", label: "Thursday" },
		{ value: "sat", label: "Saturday" },
	];
	let open = $state(["sat"]);
	let quiet = $state(false);
</script>

<svelte:head><title>House rules · Toolshed</title></svelte:head>

<main class="mx-auto grid max-w-2xl gap-6 px-4 py-6">
	<h1 class="text-title">House rules</h1>
	<Notice
		title="The bandsaw stays in the workshop"
		text="It is too heavy to carry safely and its fence loses its setting on the way. Book an hour at the bench instead; someone from the staff shows you how it runs before the first cut."
	/>
	<Callout
		tone="warn"
		title="Chainsaws only with a certificate"
		subtitle="Ask for the certificate each time, also from members you know. Without it the insurance of the house does not pay, neither for the borrower nor for us, and that has happened once."
	/>
	<FilterChips mode="multiple" aria-label="Opening days" options={days} bind:value={open} />
	<p class="text-body">Workshop <StatusPill tone="success">Open today</StatusPill></p>
	<Switch bind:checked={quiet} layout="row">Quiet hours in the workshop</Switch>
</main>
