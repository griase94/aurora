<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type DropdownMenuGroupProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children" | "id">
	> & {
		id?: string;
		/** The rows, and a Label that names them. */
		children?: Snippet;
	};
</script>

<!--
@component
Rows that belong together. A Label inside names the group for a screen reader.
-->
<script lang="ts">
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import { setMenuGroup } from "./context.js";

	let { ref = $bindable(null), children, ...rest }: DropdownMenuGroupProps = $props();

	setMenuGroup();
</script>

<DropdownMenuPrimitive.Group bind:ref data-slot="dropdown-menu-group" {...rest}>
	{@render children?.()}
</DropdownMenuPrimitive.Group>
