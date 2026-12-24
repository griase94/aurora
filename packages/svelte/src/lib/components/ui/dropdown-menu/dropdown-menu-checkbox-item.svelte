<script lang="ts" module>
	import type { Component, Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { KbdKey } from "../kbd/index.js";

	export type DropdownMenuCheckboxItemProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children" | "id">
	> & {
		id?: string;
		/** Whether the row is on; bindable. */
		checked?: boolean;
		/** Called with the new state after the row was switched. */
		onCheckedChange?: (checked: boolean) => void;
		/** Some of what the row stands for is on: a dash instead of the tick, while `checked` is false. Pressing it switches the row on. */
		indeterminate?: boolean;
		/** Off. With a `description` that says why, the arrow keys still reach the row. */
		disabled?: boolean;
		/** Called when the row is chosen, before it is switched; `preventDefault()` leaves it as it is and the menu open. */
		onSelect?: (event: Event) => void;
		/** Closes the menu once the row was switched; default `false`, so several can be switched in one go. */
		closeOnSelect?: boolean;
		/**
		 * An icon before the label, drawn at 16 px. As soon as one row of a menu has
		 * one, the labels of all its rows start in the same column.
		 */
		icon?: Component;
		/**
		 * A second line under the label: what the row switches, or why it is off.
		 * A screen reader reads it as the row's description, not as part of its name.
		 */
		description?: string;
		/**
		 * The keys that do the same without the menu, shown before the box and
		 * set as `aria-keyshortcuts`; hidden where a finger is the main pointer.
		 * The menu only shows them: the app listens for the keys.
		 */
		shortcut?: KbdKey[];
		/** The label. */
		children?: Snippet;
	};
</script>

<!--
@component
A menu row that switches one thing on or off. The menu stays open, so several
rows can be switched in one go. For one choice out of several use a RadioItem.
-->
<script lang="ts">
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import CheckIcon from "@lucide/svelte/icons/check";
	import MinusIcon from "@lucide/svelte/icons/minus";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import Row from "./dropdown-menu-row.svelte";
	import { LOCKED, refuse, rowAria } from "./row.js";
	import "./dropdown-menu.css";

	let {
		ref = $bindable(null),
		class: className,
		checked = $bindable(false),
		onCheckedChange,
		indeterminate = false,
		disabled = false,
		onSelect,
		closeOnSelect = false,
		icon,
		description,
		shortcut,
		children: label,
		...rest
	}: DropdownMenuCheckboxItemProps = $props();

	const uid = $props.id();
	const aurora = useAurora();
	/** As on Checkbox: a checked row has answered the question. */
	const mixed = $derived(indeterminate && !checked);
	const locked = $derived(disabled && !!description);

	function set(next: boolean) {
		const before = checked;
		checked = next; // a function binding may refuse: read it back
		if (checked !== before) onCheckedChange?.(checked);
	}
</script>

<DropdownMenuPrimitive.CheckboxItem
	bind:ref
	bind:checked={() => checked, set}
	bind:indeterminate={() => mixed, () => {}}
	{closeOnSelect}
	data-slot="dropdown-menu-checkbox-item"
	class={cn(className)}
	{...rest}
	{...rowAria(uid, { description, shortcut }, rest, aurora.platform)}
	data-menu-row=""
	disabled={disabled && !locked}
	onSelect={locked ? refuse : onSelect}
>
	{#snippet child({ props })}
		<div {...props} {...(locked ? LOCKED : undefined)}>
			<Row {uid} {icon} {description} {shortcut} parts children={label} />
			<span
				data-slot="dropdown-menu-checkbox-item-indicator"
				data-state={checked ? "checked" : mixed ? "indeterminate" : "unchecked"}
				aria-hidden="true"
			>
				{#if checked}
					<CheckIcon class="size-3" strokeWidth={3} />
				{:else if mixed}
					<MinusIcon class="size-3" strokeWidth={3} />
				{/if}
			</span>
		</div>
	{/snippet}
</DropdownMenuPrimitive.CheckboxItem>
