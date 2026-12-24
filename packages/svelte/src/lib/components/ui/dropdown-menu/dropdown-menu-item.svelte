<script lang="ts">
	import { DEV } from "esm-env";
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { warnOnce } from "../dialog/context.js";
	import Row from "./dropdown-menu-row.svelte";
	import { LOCKED, refuse, rowAria, type DropdownMenuRowProps } from "./row.js";
	import "./dropdown-menu.css";

	let {
		ref = $bindable(null),
		class: className,
		icon,
		description,
		shortcut,
		tone,
		inset,
		variant,
		disabled = false,
		onSelect,
		child,
		children,
		...restProps
	}: DropdownMenuPrimitive.ItemProps &
		DropdownMenuRowProps & {
			/** `neutral` (default) is an ordinary action; `critical` colours one that deletes or cannot be undone. */
			tone?: "neutral" | "critical";
			/**
			 * Indents the entry to the column of the labels.
			 * @deprecated Drop it; a menu with an `icon` in one of its rows lines all labels up.
			 */
			inset?: boolean;
			/**
			 * `destructive` is `tone="critical"`, `default` is an ordinary action.
			 * @deprecated Use `tone`.
			 */
			variant?: "default" | "destructive";
		} = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const locked = $derived(!!disabled && !!description && !child);
	const critical = $derived(tone ? tone === "critical" : variant === "destructive");

	if (DEV) {
		$effect(() => {
			if (variant === "destructive")
				warnOnce('Aurora: DropdownMenu.Item `variant="destructive"` is deprecated: use `tone="critical"`.');
			if (inset)
				warnOnce("Aurora: DropdownMenu.Item `inset` is deprecated: drop it, an `icon` in one row lines all labels up.");
			if (child && (icon || description))
				warnOnce("Aurora: a DropdownMenu.Item with `child` draws its own content: `icon` and `description` do nothing there.");
		});
	}
</script>

<!-- The row's look lives in dropdown-menu.css, on `data-menu-row`, so an item
     rendered through `child`, or under a slot name of its own, keeps it. Only
     the group hook is a class. With `child` the second line is not drawn, so
     nothing points at it. -->
<DropdownMenuPrimitive.Item
	bind:ref
	data-slot="dropdown-menu-item"
	data-inset={inset ? "" : undefined}
	data-tone={critical ? "critical" : undefined}
	data-variant={critical ? "destructive" : "default"}
	class={cn("group/dropdown-menu-item", className)}
	{...restProps}
	{...rowAria(uid, { description: child ? undefined : description, shortcut }, restProps, aurora.platform)}
	data-menu-row=""
	disabled={disabled && !locked}
	onSelect={locked ? refuse : onSelect}
	child={child ?? row}
/>

{#snippet row({ props }: { props: Record<string, unknown> })}
	<div {...props} {...(locked ? LOCKED : undefined)}>
		<Row {uid} {icon} {description} {shortcut} {children} />
	</div>
{/snippet}
