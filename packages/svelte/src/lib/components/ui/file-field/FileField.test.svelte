<script lang="ts">
	import * as Field from "../field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { FileField, type FileFieldFile, type FileFieldProps } from "./index.js";

	/** The field in a form, inside a FieldGroup, a Field or nothing. */
	let {
		around = "group",
		error,
		value = $bindable(null),
		stored = $bindable(null),
		...rest
	}: FileFieldProps & { around?: "group" | "field" | "none"; error?: string; stored?: FileFieldFile | null } = $props();
</script>

<form>
	{#if around === "group"}
		<FieldGroup label="Receipt" for="receipt" hint="A PDF" {error}>
			{#snippet children({ describedBy, invalid })}
				<FileField id="receipt" name="receipt" bind:value bind:stored aria-describedby={describedBy} {invalid} {...rest} />
			{/snippet}
		</FieldGroup>
	{:else if around === "field"}
		<Field.Root name="receipt" required description="A PDF" {error}>
			<Field.Label>Receipt</Field.Label>
			<FileField bind:value bind:stored {...rest} />
		</Field.Root>
	{:else}
		<FileField aria-label="Receipt" name="receipt" bind:value bind:stored {...rest} />
	{/if}
	<button type="reset">Undo</button>
	<button type="submit">Send</button>
</form>
