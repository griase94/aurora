<script lang="ts">
	// Test harness (not exported): a section on a page, in a Dialog, in a
	// Sheet or beside a Dialog's Content, with a second section nested inside it.
	import * as Dialog from "../dialog/index.js";
	import * as Sheet from "../sheet/index.js";
	import * as Fieldset from "./index.js";
	import type { FieldsetRootProps } from "./index.js";

	let {
		over,
		root = {},
		nested,
		legendClass,
	}: {
		over?: "dialog" | "sheet" | "beside";
		root?: Partial<FieldsetRootProps>;
		/** Props of a section inside the first; none renders none. */
		nested?: Partial<FieldsetRootProps>;
		legendClass?: string;
	} = $props();
</script>

{#snippet section()}
	<Fieldset.Root variant="section" data-testid="outer" {...root}>
		<Fieldset.Legend class={legendClass}>Home address</Fieldset.Legend>
		{#if nested}
			<Fieldset.Root variant="section" data-testid="inner" {...nested}>
				<Fieldset.Legend>Country</Fieldset.Legend>
			</Fieldset.Root>
		{/if}
	</Fieldset.Root>
{/snippet}

{#if over === "dialog"}
	<Dialog.Root open><Dialog.Content><Dialog.Title>Edit</Dialog.Title>{@render section()}</Dialog.Content></Dialog.Root>
{:else if over === "sheet"}
	<Sheet.Root open><Sheet.Content><Sheet.Title>Edit</Sheet.Title>{@render section()}</Sheet.Content></Sheet.Root>
{:else if over === "beside"}
	<Dialog.Root>{@render section()}<Dialog.Trigger>Open</Dialog.Trigger><Dialog.Content><Dialog.Title>Edit</Dialog.Title></Dialog.Content></Dialog.Root>
{:else}
	{@render section()}
{/if}
