<script lang="ts">
	// Test harness (not exported): a Fieldset under an app that names a form
	// rhythm, in the page or in an overlay: the context reaches it there, the
	// root element does not.
	import { AuroraRoot } from "../aurora-root/index.js";
	import * as Dialog from "../dialog/index.js";
	import type { FormRhythm } from "../field-group/form-rhythm.js";
	import * as Sheet from "../sheet/index.js";
	import * as Fieldset from "./index.js";

	let { app, own, over }: { app?: FormRhythm; own?: FormRhythm; over?: "dialog" | "sheet" } = $props();
</script>

{#snippet fields()}
	<Fieldset.Root rhythm={own}><Fieldset.Legend>Address</Fieldset.Legend></Fieldset.Root>
{/snippet}

<AuroraRoot formRhythm={app}>
	{#if over === "dialog"}
		<Dialog.Root open><Dialog.Content><Dialog.Title>Edit</Dialog.Title>{@render fields()}</Dialog.Content></Dialog.Root>
	{:else if over === "sheet"}
		<Sheet.Root open><Sheet.Content><Sheet.Title>Edit</Sheet.Title>{@render fields()}</Sheet.Content></Sheet.Root>
	{:else}
		{@render fields()}
	{/if}
</AuroraRoot>
