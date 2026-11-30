<script lang="ts">
	import { cn } from "../../../utils.js";
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import "./dropdown-menu.css";

	let {
		ref = $bindable(null),
		class: className,
		inset,
		variant = "default",
		...restProps
	}: DropdownMenuPrimitive.ItemProps & {
		/** Indents the entry so it lines up with entries that have a leading icon. */
		inset?: boolean;
		/** `default` is an ordinary action; `destructive` colours it for an action that deletes or cannot be undone. */
		variant?: "default" | "destructive";
	} = $props();
</script>

<DropdownMenuPrimitive.Item
	bind:ref
	data-slot="dropdown-menu-item"
	data-inset={inset}
	data-variant={variant}
	class={cn(
		// The row itself lives in dropdown-menu.css, on the data-slot, so an
		// item rendered through `child` keeps it. Only the group hook is a class.
		"group/dropdown-menu-item",
		className
	)}
	{...restProps}
/>
