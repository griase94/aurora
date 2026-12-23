<script lang="ts">
	import { untrack } from "svelte";
	import * as Field from "../field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { provideAurora } from "../_shared/aurora-context.js";
	import NumberField, { type NumberFieldProps, type NumberFieldState } from "./NumberField.svelte";

	let {
		locale = "de-DE",
		start = null,
		accept = (next: number | null) => next,
		inField = false,
		fieldProps = {},
		novalidate = false,
		outside = false,
		inGroup = false,
		second = false,
		autosave = false,
		feedBack = false,
		loaded,
		onSubmitted,
		appSteppers,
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
		inGroup?: boolean;
		/** Another field, before the first in the form. */
		second?: boolean;
		/** The form submits itself on every key. */
		autosave?: boolean;
		/** `dropped` of the field's state goes back into its `invalid`. */
		feedBack?: boolean;
		/** A number the page puts in place of the field's. */
		loaded?: number;
		/** The form's own submit handler, with the number its check would read. */
		onSubmitted?: (value: number | null) => void;
		/** What the app names for every number field. */
		appSteppers?: NumberFieldProps["steppers"];
	} & Omit<NumberFieldProps, "value"> = $props();

	provideAurora(() => ({ locale, numberSteppers: appSteppers }));
	let value = $state(untrack(() => start));
	let other = $state<number | null>(5);
	$effect.pre(() => {
		if (loaded !== undefined) value = loaded;
	});
	let told = $state<NumberFieldState>();
	const fed = $derived(
		feedBack
			? {
					invalid: told?.dropped,
					onStateChange: (state: NumberFieldState) => {
						told = state;
						props.onStateChange?.(state);
					},
				}
			: {},
	);
</script>

<form
	id="number-form"
	data-testid="form"
	{novalidate}
	oninput={(e) => {
		if (autosave) e.currentTarget.requestSubmit();
	}}
	onsubmit={(e) => {
		e.preventDefault();
		onSubmitted?.(value);
	}}
>
	{#if second}<NumberField aria-label="Breaks" bind:value={other} />{/if}
	{#if outside}
		<!-- see below -->
	{:else if inField}
		<Field.Root {...fieldProps}>
			<Field.Label>Hours</Field.Label>
			<NumberField {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
		</Field.Root>
	{:else if inGroup}
		<FieldGroup label="Hours" for="hours">
			{#snippet children({ describedBy })}
				<NumberField id="hours" aria-describedby={describedBy} {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
			{/snippet}
		</FieldGroup>
	{:else}
		<NumberField aria-label="Hours" {...props} {...fed} bind:value={() => value, (next) => (value = accept(next, value))} />
	{/if}
	<button data-testid="save">Save</button>
	<button data-testid="save-off" data-guard="off">Save, checked by the form</button>
	<button data-testid="draft" formnovalidate>Save a draft</button>
	<button data-testid="cancel" formmethod="dialog">Cancel</button>
</form>
{#if outside}
	<NumberField aria-label="Hours" form="number-form" {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
{/if}
<output data-testid="value">{JSON.stringify(value)}</output>
