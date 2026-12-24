<script lang="ts">
	// Test harness: a Field around controls that say no by themselves, one with a FieldGroup inside
	// (`group`) and one inside a FieldGroup (`grouped`); a number stands in a form, so it can be reset.
	import * as Field from "./index.js";
	import type { FieldRootProps } from "./FieldRoot.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { NumberField } from "../number-field/index.js";
	import { refusal } from "../smart-field/refusable.js";

	let {
		kind = "input",
		hours = $bindable(null),
		...root
	}: { kind?: "input" | "number" | "number-group" | "group" | "grouped"; hours?: number | null } & Partial<
		Omit<FieldRootProps, "children">
	> = $props();

	const digits = (ch: string) => (/\d/.test(ch) ? null : "Digits only.");
</script>

{#snippet field()}
<Field.Root {...root}>
	{#if kind === "group"}
		<FieldGroup label="Number" for="inner">
			{#snippet children({ describedBy })}
				<Input id="inner" aria-describedby={describedBy} {@attach refusal(digits)} />
			{/snippet}
		</FieldGroup>
	{:else if kind === "number-group"}
		<FieldGroup label="Number" for="inner">
			{#snippet children({ describedBy })}
				<NumberField id="inner" aria-describedby={describedBy} bind:value={hours} max={24} />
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
		{@render field()}
	</FieldGroup>
{:else if kind.startsWith("number")}
	<form>{@render field()}</form>
{:else}
	{@render field()}
{/if}
