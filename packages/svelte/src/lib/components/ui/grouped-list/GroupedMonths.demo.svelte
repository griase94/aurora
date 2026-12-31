<!-- The months of a repair workshop as a GroupedList: what the stories, the specimen and the tests draw. -->
<script lang="ts">
	import { EntityRow } from "@aurora/svelte/entity-row";
	import { GroupedList, ListGroup, type GroupedListProps } from "@aurora/svelte/grouped-list";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { demoMoney, demoMonths, type DemoLang } from "./demo-months.js";

	let {
		lang = "en",
		months = 4,
		rows,
		linked = true,
		...rest
	}: Omit<GroupedListProps, "label" | "children" | "ref"> & {
		lang?: DemoLang;
		/** How many months to draw. */
		months?: number;
		/** How many rows each month shows; all by default. */
		rows?: number[];
		linked?: boolean;
	} = $props();

	const money = $derived(demoMoney(lang));
</script>

<GroupedList label={lang === "de" ? "Buchungen" : "Bookings"} {...rest}>
	{#each demoMonths(lang, rows).slice(0, months) as month (month.key)}
		<ListGroup title={month.title} description={month.count} figure={money(month.cents)} figureLabel={lang === "de" ? "Ergebnis" : "Result"}>
			{#each month.jobs as job (job.id)}
				<EntityRow role="listitem" title={job.name} href={linked ? `#${job.id}` : undefined}>
					{#snippet meta()}
						{#each job.facts as fact (fact)}<span>{fact}</span>{/each}
					{/snippet}
					{#snippet trailing()}
						{#if job.open}<StatusPill tone="open" dot>{lang === "de" ? "Offen" : "Open"}</StatusPill>{/if}
						<span class="text-lead font-semibold whitespace-nowrap text-ink-900 tabular-nums">{money(job.cents)}</span>
					{/snippet}
				</EntityRow>
			{/each}
		</ListGroup>
	{/each}
</GroupedList>
