<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type {
		HTMLAnchorAttributes,
		HTMLThAttributes,
	} from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableAlign, TablePin, TableWrap } from "./types.js";

	export type TableRowHeaderProps = WithElementRef<
		Omit<HTMLThAttributes, "children" | "align">
	> & {
		/** The column's key: the header inherits its head's facts; a prop here wins. */
		column?: string;
		/** Where the name stands; inherited from the column. */
		align?: TableAlign;
		/** How a long name behaves; inherited from the column. */
		wrap?: TableWrap;
		/** Keeps the name in view while the table scrolls sideways; inherited from the column. */
		pin?: TablePin;
		/**
		 * Where the row leads: the name becomes a link and every `Table.Cell`
		 * of the row leads there too, as a link of its own to the pointer
		 * (middle click, the browser's link menu). The name stays the one link
		 * a keyboard and a screen reader meet.
		 */
		href?: string;
		/** What the row does when there is no `href`: the name becomes a button, and a click on the row presses it. */
		onAction?: () => void;
		/**
		 * Attributes for the link (`rel`, `target`, `data-sveltekit-*`) and its
		 * handlers. The cells' links take them too, less what names or styles
		 * the one link (`id`, `class`, `style`, `title`, `aria-*`, a test id).
		 */
		linkProps?: Omit<HTMLAnchorAttributes, "href" | "children">;
		/** The row's name. In a footer, without children it names the total. */
		children?: Snippet;
	};

	/** What stays on the row header's own link: identity, name and look. */
	const OWN = /^(aria-.*|data-test.*|data-slot|id|name|class|style|title|role|tabindex|accesskey|autofocus)$/;

	function navigation(props: object | undefined): Record<string, unknown> {
		return Object.fromEntries(
			Object.entries(props ?? {}).filter(([key]) => !OWN.test(key)),
		);
	}
</script>

<script lang="ts">
	/** Table.RowHeader: the cell that names its row, and its link or action. */
	import { onDestroy } from "svelte";
	import { cn } from "../../../utils.js";
	import { useFooter, useRow, useTable } from "./context.js";
	import { cutText } from "./cut-text.js";
	import { pressMark } from "./row-use.js";

	let {
		ref = $bindable(null),
		class: className,
		column,
		align,
		wrap,
		pin,
		href,
		onAction,
		linkProps,
		children,
		...rest
	}: TableRowHeaderProps = $props();

	const table = useTable();
	const row = useRow();
	const footer = useFooter();
	const facts = $derived(table.facts(column));
	const how = $derived(wrap ?? facts?.wrap);
	const pinned = $derived(pin ?? facts?.pin);
	const leads = $derived(!row.disabled && (href !== undefined || !!onAction));

	let anchor = $state<HTMLAnchorElement | null>(null);
	onDestroy(
		row.registerLink(() =>
			href === undefined
				? undefined
				: {
						href,
						attrs: navigation(linkProps),
						focus: () => anchor?.focus({ preventScroll: true }),
					},
		),
	);
</script>

{#snippet name()}
	{#if children}
		{#if how === "truncate-middle"}
			<span {@attach cutText} data-slot="table-cell-text" data-cut="middle"><span>{@render children()}</span></span>
		{:else if how === "truncate"}
			<span {@attach cutText} data-slot="table-cell-text">{@render children()}</span>
		{:else if pinned}
			<!-- Where the table would scroll, a pinned name keeps to a share of the box, on two lines. -->
			<span {@attach cutText} data-slot="table-pin-text">{@render children()}</span>
		{:else}
			{@render children()}
		{/if}
	{:else if footer}
		{footer.scope === "page" ? table.words.pageTotal : table.words.total}
	{/if}
{/snippet}

<th
	bind:this={ref}
	scope="row"
	data-slot="table-row-header"
	data-row-cell
	data-align={align ?? facts?.align}
	data-wrap={how}
	data-pin={pinned}
	data-leads={leads ? "" : undefined}
	data-press={pressMark(rest)}
	class={cn(className)}
	{...rest}
>
	{#if href !== undefined && !row.disabled}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the part forwards a caller-supplied in-app href -->
		<a bind:this={anchor} {...linkProps} {href} data-slot="table-row-action">{@render name()}</a>
	{:else if onAction && !row.disabled}
		<button type="button" data-slot="table-row-action" onclick={onAction}
			>{@render name()}</button
		>
	{:else}
		{@render name()}
	{/if}
</th>
