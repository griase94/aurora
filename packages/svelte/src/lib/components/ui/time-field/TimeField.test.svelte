<script lang="ts">
	import { FieldGroup } from "../field-group/index.js";
	import * as Field from "../field/index.js";
	import { provideAurora } from "../_shared/aurora-context.js";
	import TimeField, { type TimeFieldProps } from "./TimeField.svelte";

	let {
		locale = "de-DE",
		start = "",
		accept = (next: string) => next,
		wrap = "group",
		label = "Beginn",
		required = false,
		...props
	}: Omit<TimeFieldProps, "value"> & {
		locale?: string;
		start?: string;
		/** What the function binding lets through. */
		accept?: (next: string, before: string) => string;
		wrap?: "group" | "field" | "none";
		label?: string;
		required?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let value = $state<string>(start);
	provideAurora(() => ({ locale, timeZone: "UTC", now: () => new Date("2026-03-15T14:20:00Z") }));
	export function set(next: string) {
		value = next;
	}
	export function reset() {
		form.reset();
	}
	let form: HTMLFormElement;
</script>

<form bind:this={form} onsubmit={(e) => e.preventDefault()}>
	{#if wrap === "group"}
		<FieldGroup {label} for="time" {required}>
			{#snippet children({ describedBy, invalid })}
				<TimeField
					id="time"
					name="time"
					{required}
					aria-describedby={describedBy}
					{invalid}
					bind:value={() => value, (next) => (value = accept(next, value))}
					{...props}
				/>
			{/snippet}
		</FieldGroup>
	{:else if wrap === "field"}
		<Field.Root name="time" {required}>
			<Field.Label>{label}</Field.Label>
			<TimeField bind:value {...props} />
		</Field.Root>
	{:else}
		<TimeField aria-label={label} name="time" bind:value {...props} />
	{/if}
	<button type="button" data-testid="other">other</button>
	<button type="submit">submit</button>
	<button type="reset">reset</button>
</form>
<output>{value}</output>
