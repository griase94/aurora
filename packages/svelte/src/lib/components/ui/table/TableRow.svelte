<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableRowTone } from "./types.js";

	export type TableRowProps = WithElementRef<
		Omit<HTMLAttributes<HTMLTableRowElement>, "children">
	> & {
		/** The row is the current one (the record open beside the table): the brand tint and `aria-current`. */
		current?: boolean;
		/** The row cannot be acted on: no hover band, its name as plain text. */
		disabled?: boolean;
		/** A subtotal row inside a body, set like the totals. */
		summary?: boolean;
		/**
		 * Tints the row, for the exception among its neighbours. A cell of the
		 * row says the same in words; `current` wins over it.
		 */
		tone?: TableRowTone;
		/** The cells: a `Table.RowHeader` and `Table.Cell`s, or `Table.Head`s in the header. */
		children?: Snippet;
	};

	/**
	 * What a click on a row leaves alone: its own controls and links, and a cell with `opensRow={false}`.
	 * `role^="radio"` is a radio and its group: the plain role would read as a hand-made radio to the radiogroup guard.
	 */
	const INTERACTIVE =
		'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [role^="radio"], [role="switch"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="textbox"], [role="menuitem"], [role="tab"], [contenteditable="true"], [data-keeps-click]';
</script>

<script lang="ts">
	/**
	 * Table.Row: one record. In a row whose header has a link every cell is
	 * that link (Table.Cell lays it over its content), so a middle click and
	 * the browser's link menu work on the whole row. A click that reaches the
	 * row itself (a row with an action, or content that stands above the
	 * link) is forwarded to the header's link or action with its modifier
	 * keys, unless it landed on a control of its own, ended a text selection,
	 * or the row is disabled.
	 */
	import { onDestroy, untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import { pressMark } from "./row-use.js";
	import {
		setRowContext,
		useBody,
		useTable,
		type TableRowLink,
	} from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		current = false,
		disabled = false,
		summary = false,
		tone,
		children,
		...rest
	}: TableRowProps = $props();

	const table = useTable();
	// A press on the row does something; a row header's link or action, and a
	// checkbox or radio in the row, are seen by the stylesheet. `always` is the
	// band as a reading aid, no press (`row-use.ts` tells them apart).
	const hover = $derived(
		!!rest.onclick || rest["aria-selected"] != null
			? ""
			: table.rowHover === "always"
				? "always"
				: undefined,
	);

	// A body counts its rows: a ready body without one has no rows to show.
	const body = useBody();
	if (body) onDestroy(body.addRow());

	let linkReads = $state.raw<(() => TableRowLink | undefined)[]>([]);
	setRowContext({
		get disabled() {
			return disabled;
		},
		get link() {
			if (disabled) return undefined;
			// The first header that leads somewhere, as `forward` finds it.
			for (const read of linkReads) {
				const link = read();
				if (link) return link;
			}
			return undefined;
		},
		registerLink(read) {
			untrack(() => (linkReads = [...linkReads, read]));
			return () => {
				linkReads = linkReads.filter((r) => r !== read);
			};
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
	data-tone={tone}
	data-hover={hover}
	data-press={disabled ? undefined : pressMark(rest)}
	class={cn(className)}
	{...rest}
	onclick={(e) => {
		rest.onclick?.(e);
		if (!e.defaultPrevented) forward(e);
	}}
>
	{@render children?.()}
</tr>
