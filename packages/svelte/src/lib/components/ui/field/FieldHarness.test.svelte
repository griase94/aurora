<script lang="ts">
	import * as Field from "./index.js";
	import * as Fieldset from "../fieldset/index.js";
	import { Input } from "../input/index.js";
	import { Textarea } from "../textarea/index.js";
	import { Select } from "../select/index.js";
	import { Checkbox, CheckboxRow } from "../checkbox/index.js";
	import type { FieldRootProps } from "./FieldRoot.svelte";
	import FieldsetProbe from "./FieldsetProbe.test.svelte";

	let {
		control = "input",
		root = {},
		own = {},
		label,
		fieldset,
		probe = false,
		dropFirst = false,
	}: {
		control?: "input" | "textarea" | "select" | "checkbox" | "checkbox-bare" | "checkbox-row" | "control" | "two" | "radio" | "nested";
		root?: Partial<FieldRootProps>;
		own?: Record<string, unknown>;
		/** The Field.Label's text. A checkbox has none unless this is set. */
		label?: string;
		fieldset?: { disabled?: boolean; orientation?: "horizontal"; error?: string; description?: string; legend?: boolean };
		probe?: boolean;
		/** `two`: drop the first control, so the second can take the slot. */
		dropFirst?: boolean;
	} = $props();
</script>

{#snippet field()}
	<Field.Root data-testid="field" {...root}>
		{#if label || !control.startsWith("checkbox")}<Field.Label>{label ?? "Purpose"}</Field.Label>{/if}
		{#if control === "input"}
			<Input data-testid="control" {...own} />
		{:else if control === "textarea"}
			<Textarea data-testid="control" {...own} />
		{:else if control === "select"}
			<Select data-testid="control" {...own}><option value="">None</option></Select>
		{:else if control === "checkbox"}
			<Checkbox data-testid="control" {...own}>Send a receipt</Checkbox>
		{:else if control === "checkbox-bare"}
			<Checkbox data-testid="control" {...own} />
		{:else if control === "checkbox-row"}
			<CheckboxRow data-testid="control" label="Send a receipt" {...own} />
		{:else if control === "control"}
			<Field.Control>
				{#snippet children({ props })}<input data-testid="control" {...props} />{/snippet}
			</Field.Control>
		{:else if control === "two"}
			<div>
				{#if !dropFirst}<Input data-testid="control" />{/if}
				<Input data-testid="second" />
			</div>
		{:else if control === "radio"}
			<Field.Control>
				{#snippet children({ props })}
					<div role="radiogroup" tabindex="-1" data-testid="control" {...props}></div>
				{/snippet}
			</Field.Control>
		{:else if control === "nested"}
			<Field.Root data-testid="inner" for="inner-id">
				<Field.Label>Inner</Field.Label>
				<Input data-testid="control" />
			</Field.Root>
		{/if}
	</Field.Root>
{/snippet}

{#if fieldset}
	{@const { legend = true, ...fieldsetProps } = fieldset}
	<Fieldset.Root data-testid="fieldset" {...fieldsetProps}>
		{#if legend}<Fieldset.Legend>Address</Fieldset.Legend>{/if}
		{@render field()}
		{#if probe}<FieldsetProbe />{/if}
	</Fieldset.Root>
{:else}
	{@render field()}
{/if}
