<script lang="ts">
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import CheckIcon from '@lucide/svelte/icons/check';
	import { cn, type WithoutChild } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import Row from "./dropdown-menu-row.svelte";
	import { LOCKED, refuse, rowAria, type DropdownMenuRowProps } from "./row.js";
	import "./dropdown-menu.css";

	let {
		ref = $bindable(null),
		class: className,
		icon,
		description,
		shortcut,
		disabled = false,
		onSelect,
		children: childrenProp,
		...restProps
	}: WithoutChild<DropdownMenuPrimitive.RadioItemProps> & DropdownMenuRowProps = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const locked = $derived(!!disabled && !!description);
</script>

<DropdownMenuPrimitive.RadioItem
	bind:ref
	data-slot="dropdown-menu-radio-item"
	class={cn(className)}
	{...restProps}
	{...rowAria(uid, { description, shortcut }, restProps, aurora.platform)}
	data-menu-row=""
	disabled={disabled && !locked}
	onSelect={locked ? refuse : onSelect}
>
	{#snippet child({ props, checked })}
		<div {...props} {...(locked ? LOCKED : undefined)}>
			<Row {uid} {icon} {description} {shortcut} fill>
				{@render childrenProp?.({ checked })}
			</Row>
			<span data-slot="dropdown-menu-radio-item-indicator" aria-hidden="true">
				{#if checked}
					<CheckIcon />
				{/if}
			</span>
		</div>
	{/snippet}
</DropdownMenuPrimitive.RadioItem>
