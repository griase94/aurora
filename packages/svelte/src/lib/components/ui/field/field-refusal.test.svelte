<script lang="ts">
	// Test harness: a Field around controls that say no by themselves, one with a FieldGroup inside
	// (`group`) and one inside a FieldGroup (`grouped`).
	import * as Field from "./index.js";
	import type { FieldRootProps } from "./FieldRoot.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { NumberField } from "../number-field/index.js";
	import { refusal } from "../smart-field/refusable.js";

	let {
		kind = "input",
		...root
	}: { kind?: "input" | "number" | "group" | "grouped" } & Partial<Omit<FieldRootProps, "children">> = $props();

	const digits = (ch: string) => (/\d/.test(ch) ? null : "Digits only.");
	let hours = $state<number | null>(null);
</script>

{#snippet field()}
<Field.Root {...root}>
	{#if kind === "group"}
		<FieldGroup label="Number" for="inner">
			{#snippet children({ describedBy })}
				<Input id="inner" aria-describedby={describedBy} {@attach refusal(digits)} />
			{/snippet}
		</FieldGroup>
	{:else}
		<Field.Label>Number</Field.Label>
		{#if kind === "number"}
			<NumberField bind:value={hours} max={24} />
		{:else}
			<Input {@attach refusal(digits)} />
		{/if}
	{/if}
</Field.Root>
{/snippet}

{#if kind === "grouped"}
	<FieldGroup label="Number" for="outer">
		{#snippet children()}{@render field()}{/snippet}
	</FieldGroup>
{:else}
	{@render field()}
{/if}
