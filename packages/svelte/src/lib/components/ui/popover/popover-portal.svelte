<script lang="ts" module>
	import type { Snippet } from "svelte";

	/** @deprecated Use `portal` on Popover.Content; it portals itself. */
	export type PopoverPortalProps = {
		/**
		 * Deprecated alias, still mapped: the Content below portals into this
		 * target (an element or a selector); set `portal` on Popover.Content.
		 * @deprecated Use `portal` on Popover.Content.
		 */
		to?: string | Element;
		/**
		 * Deprecated alias, still mapped: the Content below renders in place; set
		 * `portal={null}` on Popover.Content.
		 * @deprecated Use `portal={null}` on Popover.Content.
		 */
		disabled?: boolean;
		/** The content, rendered as is. */
		children?: Snippet;
	};
</script>

<!--
@component
@deprecated Use `portal` on Popover.Content; it portals itself. Its
`to` and `disabled` still reach the Content below; warns in development.
-->
<script lang="ts">
	import { DEV } from "esm-env";
	import { setOverlayPortal, useOverlayPortal } from "../overlay/portal.js";
	import { warnOnce } from "../dialog/context.js";
	import { setPopoverPortalInPlace } from "./context.js";

	let { to, disabled = false, children }: PopoverPortalProps = $props();

	// `to` becomes the overlay portal below; without it the one above holds.
	const outer = useOverlayPortal();
	setOverlayPortal(() => {
		if (typeof document === "undefined") return null;
		const target = typeof to === "string" ? document.querySelector(to) : to;
		return (target as HTMLElement | null | undefined) ?? outer();
	});
	setPopoverPortalInPlace(() => disabled);

	if (DEV)
		warnOnce(
			"Aurora: Popover.Portal is deprecated: Popover.Content portals itself. Set `portal={target}` (or `portal={null}`) on Popover.Content and drop Popover.Portal.",
		);
</script>

{@render children?.()}
