<script lang="ts">
	import * as Field from "./index.js";
	import * as Fieldset from "../fieldset/index.js";
	import { Input } from "../input/index.js";
	import { Textarea } from "../textarea/index.js";
	import { Select } from "../select/index.js";
	import { Checkbox } from "../checkbox/index.js";
	import { Combobox } from "../combobox/index.js";
	import type { FieldRootProps } from "./FieldRoot.svelte";
	import FieldsetProbe from "./FieldsetProbe.test.svelte";

	let {
		control = "input",
		root = {},
		own = {},
		fieldset,
		probe = false,
		dropFirst = false,
	}: {
		control?: "input" | "textarea" | "select" | "checkbox" | "combobox" | "control" | "two" | "radio" | "nested";
		root?: Partial<FieldRootProps>;
		own?: Record<string, unknown>;
		fieldset?: { disabled?: boolean; orientation?: "horizontal"; error?: string; description?: string; legend?: boolean };
		probe?: boolean;
		/** `two`: drop the first control, so the second can take the slot. */
		dropFirst?: boolean;
	} = $props();
</script>

{#snippet field()}
	<Field.Root data-testid="field" {...root}>
		{#if control !== "checkbox"}<Field.Label>Purpose</Field.Label>{/if}
		{#if control === "input"}
			<Input data-testid="control" {...own} />
		{:else if control === "textarea"}
			<Textarea data-testid="control" {...own} />
		{:else if control === "select"}
			<Select data-testid="control" {...own}><option value="">None</option></Select>
		{:else if control === "combobox"}
			<Combobox options={[{ value: "a", label: "Alpha" }]} value={["a"]} {...own} />
		{:else if control === "checkbox"}
			<Checkbox data-testid="control" {...own}>Send a receipt</Checkbox>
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
