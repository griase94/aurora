<script lang="ts">
	import { untrack } from "svelte";
	import { provideAurora } from "../_shared/aurora-context.js";
	import * as Field from "../field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { FileField, type FileFieldFile, type FileFieldProps, type FileFieldVariant } from "./index.js";

	/** The field in a form, inside a FieldGroup, a Field or nothing. */
	let {
		around = "group",
		error,
		app,
		words,
		value = $bindable(null),
		stored = $bindable(null),
		...rest
	}: FileFieldProps & { around?: "group" | "field" | "none"; error?: string; app?: FileFieldVariant; words?: string; stored?: FileFieldFile | null } = $props();
	provideAurora(untrack(() => (app ? { fileFieldVariant: app } : {})));
</script>

<form>
	{#if around === "group"}
		<FieldGroup label="Receipt" for="receipt" hint="A PDF" {error} requiredMessage={words}>
			{#snippet children({ describedBy, invalid })}
				<FileField id="receipt" name="receipt" bind:value bind:stored aria-describedby={describedBy} {invalid} {...rest} />
			{/snippet}
		</FieldGroup>
	{:else if around === "field"}
		<Field.Root name="receipt" required description="A PDF" {error} requiredMessage={words}>
			<Field.Label>Receipt</Field.Label>
			<FileField bind:value bind:stored {...rest} />
		</Field.Root>
	{:else}
		<FileField aria-label="Receipt" name="receipt" bind:value bind:stored {...rest} />
	{/if}
	<button type="reset">Undo</button>
	<button type="submit">Send</button>
</form>
