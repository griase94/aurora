<!-- @kit-internal: the inside of a menu row, shared by Item, RadioItem and CheckboxItem. -->
<script lang="ts">
	/**
	 * Lead, label with its second line, shortcut. A row that sets none of them
	 * renders its children as they are: rows that place an icon or a counter as
	 * a child of their own keep their layout.
	 */
	import type { Snippet } from "svelte";
	import { Kbd } from "../kbd/index.js";
	import { rowIds, type DropdownMenuRowProps } from "./row.js";

	let {
		uid,
		icon: Icon,
		description,
		shortcut,
		parts = false,
		fill = false,
		children,
	}: DropdownMenuRowProps & {
		uid: string;
		/** Wraps the label in any case: a row without older callers to keep whole. */
		parts?: boolean;
		/** Keeps children without parts together in one box, so what stands at their end stays beside the row's own mark. */
		fill?: boolean;
		children?: Snippet | undefined;
	} = $props();

	const ids = $derived(rowIds(uid));
	const keys = $derived(shortcut?.length ? shortcut : undefined);
</script>

{#if parts || Icon || description || keys}
	{#if Icon}
		<span data-slot="dropdown-menu-item-leading" aria-hidden="true"><Icon /></span>
	{/if}
	<span data-slot="dropdown-menu-item-body">
		<span data-slot="dropdown-menu-item-label" id={ids.label}>{@render children?.()}</span>
		{#if description}
			<span data-slot="dropdown-menu-item-description" id={ids.description} class="text-meta">{description}</span>
		{/if}
	</span>
	{#if keys}
		<!-- Hidden here: `aria-keyshortcuts` on the row says it once. -->
		<span data-slot="dropdown-menu-item-shortcut" aria-hidden="true"><Kbd {keys} variant="plain" /></span>
	{/if}
{:else if fill}
	<span data-slot="dropdown-menu-item-plain">{@render children?.()}</span>
{:else}
	{@render children?.()}
{/if}
