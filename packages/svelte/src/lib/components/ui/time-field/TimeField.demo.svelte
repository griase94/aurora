<script lang="ts">
	// The start and the end of an invented appointment in one row; the end says how long it takes.
	import { FieldGroup } from "../field-group/index.js";
	import { TimeField } from "./index.js";

	let {
		id,
		from = "09:00",
		to = "10:30",
		words = { from: "Start", to: "End" },
		allowNextDay = false,
	}: {
		id: string;
		from?: string;
		to?: string;
		words?: { from: string; to: string };
		allowNextDay?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let start = $state(from);
	// svelte-ignore state_referenced_locally
	let end = $state(to);
</script>

<div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-start gap-3">
	<FieldGroup label={words.from} for="{id}-from">
		{#snippet children({ describedBy, invalid })}
			<TimeField id="{id}-from" bind:value={start} aria-describedby={describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<FieldGroup label={words.to} for="{id}-to">
		{#snippet children({ describedBy, invalid })}
			<TimeField id="{id}-to" bind:value={end} durationFrom={start} {allowNextDay} aria-describedby={describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
</div>
