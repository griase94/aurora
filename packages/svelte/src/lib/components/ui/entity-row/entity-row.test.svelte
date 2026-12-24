<script lang="ts">
	import EntityRow from './EntityRow.svelte';
	import EntityList from './EntityList.svelte';
	import type { EntityRowVariant } from './EntityRow.svelte';
	import type { EntityListVariant } from './EntityList.svelte';
	import type { EntityRowPhoneLayout } from './phone-layout.js';

	let {
		title,
		href,
		variant,
		inList,
		muted = false,
		truncate = false,
		chevron,
		withMeta = true,
		withTrailing = false,
		trailingClass,
		phoneLayout,
		listPhoneLayout,
		withActions = false
	}: {
		title: string;
		href?: string;
		variant?: EntityRowVariant;
		/** Wrap the row in an EntityList of this variant. */
		inList?: EntityListVariant;
		muted?: boolean;
		truncate?: boolean;
		chevron?: boolean;
		withMeta?: boolean;
		withTrailing?: boolean;
		trailingClass?: string;
		phoneLayout?: EntityRowPhoneLayout;
		/** The surrounding list's own. */
		listPhoneLayout?: EntityRowPhoneLayout;
		withActions?: boolean;
	} = $props();
</script>

{#snippet act()}
	<button data-testid="row-action">kebab</button>
{/snippet}

{#snippet facts()}
	<span data-testid="row-meta">meta line</span>
{/snippet}

<!-- `actions` is passed only when asked for: a passed snippet IS a row with
     actions (and so no chevron), whatever it renders. -->
{#snippet row()}
	<EntityRow
		{title}
		{href}
		{variant}
		{muted}
		{truncate}
		{chevron}
		{trailingClass}
		{phoneLayout}
		meta={withMeta ? facts : undefined}
		actions={withActions ? act : undefined}
		data-testid="row-under-test"
	>
		{#snippet leading()}
			<div data-testid="row-leading">A</div>
		{/snippet}
		{#snippet trailing()}
			{#if withTrailing}
				<span data-testid="row-trailing">12,50 €</span>
			{/if}
		{/snippet}
	</EntityRow>
{/snippet}

{#if inList}
	<EntityList label="Testliste" variant={inList} phoneLayout={listPhoneLayout}>{@render row()}</EntityList>
{:else}
	{@render row()}
{/if}
