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
		appSteppers,
		...props
	}: {
		locale?: string;
		start?: number | null;
		/** What the function binding lets through. */
		accept?: (next: number | null, before: number | null) => number | null;
		inField?: boolean;
		fieldProps?: Record<string, unknown>;
		/** What the app names for every number field. */
		appSteppers?: NumberFieldProps["steppers"];
	} & Omit<NumberFieldProps, "value"> = $props();

	provideAurora(() => ({ locale, numberSteppers: appSteppers }));
	let value = $state(untrack(() => start));
</script>

<form data-testid="form" onsubmit={(e) => e.preventDefault()}>
	{#if inField}
		<Field.Root {...fieldProps}>
			<Field.Label>Hours</Field.Label>
			<NumberField {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
		</Field.Root>
	{:else}
		<NumberField aria-label="Hours" {...props} bind:value={() => value, (next) => (value = accept(next, value))} />
	{/if}
</form>
<output data-testid="value">{JSON.stringify(value)}</output>
