<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type TableRowProps = WithElementRef<
		Omit<HTMLAttributes<HTMLTableRowElement>, "children">
	> & {
		/** The row is the current one (the record open beside the table): the brand tint and `aria-current`. */
		current?: boolean;
		/** The row cannot be acted on: no hover band, its name as plain text. */
		disabled?: boolean;
		/** A subtotal row inside a body, set like the totals. */
		summary?: boolean;
		/** The cells: a `Table.RowHeader` and `Table.Cell`s, or `Table.Head`s in the header. */
		children?: Snippet;
	};

	/** What a click on a row leaves alone: its own controls and links. */
	const INTERACTIVE =
		'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [contenteditable="true"]';
</script>

<script lang="ts">
	/**
	 * Table.Row: one record. A click anywhere on a row whose header has a
	 * link or an action is forwarded to it (with its modifier keys), unless
	 * it landed on a control of its own, ended a text selection, or the row
	 * is disabled.
	 */
	import { onDestroy } from "svelte";
	import { cn } from "../../../utils.js";
	import { setRowContext, useBody } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		current = false,
		disabled = false,
		summary = false,
		children,
		...rest
	}: TableRowProps = $props();

	// A body counts its rows: a ready body without one has no rows to show.
	const body = useBody();
	if (body) onDestroy(body.addRow());

	setRowContext({
		get disabled() {
			return disabled;
		},
	});

	function forward(e: MouseEvent) {
		if (disabled || !ref) return;
		const action = ref.querySelector<HTMLElement>(
			'[data-slot="table-row-action"]',
		);
		if (!action) return;
		const hit = (e.target as Element | null)?.closest(INTERACTIVE);
		if (hit && ref.contains(hit)) return;
		const picked = ref.ownerDocument.getSelection();
		if (picked && !picked.isCollapsed && ref.contains(picked.anchorNode))
			return;
		const { ctrlKey, metaKey, shiftKey, altKey, button } = e;
		action.dispatchEvent(
			new MouseEvent("click", {
				bubbles: true,
				cancelable: true,
				view: e.view,
				ctrlKey,
				metaKey,
				shiftKey,
				altKey,
				button,
			}),
		);
	}
</script>

<tr
	bind:this={ref}
	data-slot="table-row"
	aria-disabled={disabled ? "true" : undefined}
	data-disabled={disabled ? "" : undefined}
	aria-current={current ? "true" : undefined}
	data-current={current ? "" : undefined}
	data-summary={summary ? "" : undefined}
	class={cn(className)}
	{...rest}
	onclick={(e) => {
		rest.onclick?.(e);
		if (!e.defaultPrevented) forward(e);
	}}
>
	{@render children?.()}
</tr>
