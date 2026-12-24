<script lang="ts">
	import { DEV } from "esm-env";
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import { warnOnce } from "../dialog/context.js";
	import { inMenuGroup } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		inset,
		id,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		/**
		 * Indents the entry to the column of the labels.
		 * @deprecated Drop it; a heading starts at the rows' own edge.
		 */
		inset?: boolean;
	} = $props();

	/** Inside a Group or a RadioGroup it is the group's name. */
	const heading = inMenuGroup();
	const uid = $props.id();

	const attrs = $derived({
		"data-slot": "dropdown-menu-label",
		"data-inset": inset ? "" : undefined,
		class: cn(
			"text-meta px-2.5 pt-2 pb-1 font-medium text-ink-500 [overflow-wrap:anywhere] data-inset:ps-8.5",
			className
		),
	});

	if (DEV) {
		$effect(() => {
			if (inset)
				warnOnce("Aurora: DropdownMenu.Label `inset` is deprecated: drop it, a heading starts at the rows' own edge.");
		});
	}
</script>

{#if heading}
	<DropdownMenuPrimitive.GroupHeading bind:ref id={id ?? uid} {...attrs} {...restProps}>
		{#snippet child({ props })}
			<!-- Text that names the group, not a group of its own. -->
			<div {...props} role={undefined}>{@render children?.()}</div>
		{/snippet}
	</DropdownMenuPrimitive.GroupHeading>
{:else}
	<div bind:this={ref} {id} {...attrs} {...restProps}>
		{@render children?.()}
	</div>
{/if}
