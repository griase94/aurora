<script lang="ts">
	/** Story demo (not exported from the kit): the head of a page and its figures, both on one month. */
	import { PageHeader } from "../page-header/index.js";
	import { StatCard, StatCardStrip } from "../stat-card/index.js";
	import PeriodPicker from "./PeriodPicker.svelte";
	import { closedBefore } from "./demo-status.js";

	let month = $state<string | null>("2026-03");

	/** Made-up figures that follow the month, so a step visibly changes the page. */
	const seed = $derived(Number((month ?? "2026-03").slice(5)) * 137);
	const amount = (cents: number) =>
		new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }).format(cents / 100);
</script>

<div class="flex flex-col gap-6">
	<PageHeader title="Workshop" headingLevel={2} description="Repairs and rentals of one month.">
		{#snippet actions()}
			<PeriodPicker aria-label="Period" bind:value={month} getStatus={closedBefore("2026-03")} />
		{/snippet}
	</PageHeader>
	<StatCardStrip label="Figures of the month">
		<StatCard label="Repairs" value={amount(214_050 + seed * 90)} format="money" />
		<StatCard label="Rentals" value={amount(98_700 + seed * 45)} format="money" />
		<StatCard label="Parts" value={amount(61_240 + seed * 20)} format="money" />
	</StatCardStrip>
</div>
