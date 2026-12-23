<script lang="ts">
	import { untrack } from "svelte";
	import * as Field from "../field/index.js";
	import { provideAurora } from "../_shared/aurora-context.js";
	import NumberField, { type NumberFieldProps } from "./NumberField.svelte";

	let {
		locale = "de-DE",
		start = null,
		accept = (next: number | null) => next,
		inField = false,
		fieldProps = {},
		novalidate = false,
		outside = false,
		onSubmitted,
		...props
	}: {
		locale?: string;
		start?: number | null;
		/** What the function binding lets through. */
		accept?: (next: number | null, before: number | null) => number | null;
		inField?: boolean;
		fieldProps?: Record<string, unknown>;
		novalidate?: boolean;
		/** The field stands after its form and names it with `form`. */
		outside?: boolean;
		/** The form's own submit handler, with the number its check would read. */
		onSubmitted?: (value: number | null) => void;
	} & Omit<NumberFieldProps, "value"> = $props();

	provideAurora(() => ({ locale }));
	let value = $state(untrack(() => start));
</script>

<form
	id="number-form"
	data-testid="form"
	{novalidate}
	onsubmit={(e) => {
		e.preventDefault();
		onSubmitted?.(value);
	}}
>
	{#if outside}
		<!-- see below -->
	{:else if inField}
		<Field.Root {...fieldProps}>
			<Field.Label>Hours</Field.Label>
			<NumberField {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
		</Field.Root>
	{:else}
		<NumberField aria-label="Hours" {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
	{/if}
	<button data-testid="save">Save</button>
	<button data-testid="save-off" data-guard="off">Save, checked by the form</button>
	<button data-testid="draft" formnovalidate>Save a draft</button>
</form>
{#if outside}
	<NumberField aria-label="Hours" form="number-form" {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
{/if}
<output data-testid="value">{JSON.stringify(value)}</output>
