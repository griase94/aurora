<script lang="ts" module>
	import type { Snippet } from "svelte";

	/** @deprecated since 0.19, remove in 0.20: Sheet.Content portals itself; set its `portal` prop. */
	export type SheetPortalProps = {
		/**
		 * Deprecated alias, still mapped: the Content below portals into this
		 * target (an element or a selector); set `portal` on Sheet.Content.
		 * @deprecated since 0.19, remove in 0.20
		 */
		to?: string | HTMLElement | null;
		/**
		 * Deprecated alias, still mapped: the Content below renders in place; set
		 * `portal={null}` on Sheet.Content.
		 * @deprecated since 0.19, remove in 0.20
		 */
		disabled?: boolean;
		/** The content, rendered as is. */
		children?: Snippet;
	};
</script>

<!--
@component
@deprecated since 0.19, remove in 0.20: Sheet.Content portals itself. Its
`to` and `disabled` still reach the Content below; warns in development.
-->
<script lang="ts">
	import { DEV } from "esm-env";
	import { setOverlayPortal, useOverlayPortal } from "../overlay/portal.js";
	import { setDialogPortalInPlace, warnOnce } from "../dialog/context.js";

	let { to, disabled = false, children }: SheetPortalProps = $props();

	// `to` becomes the overlay portal below; without it the one above holds.
	const outer = useOverlayPortal();
	setOverlayPortal(() => {
		if (typeof document === "undefined") return null;
		const target = typeof to === "string" ? document.querySelector<HTMLElement>(to) : to;
		return target ?? outer();
	});
	setDialogPortalInPlace(() => disabled);

	if (DEV)
		warnOnce(
			"Aurora: Sheet.Portal is deprecated (remove in 0.20): Sheet.Content portals itself. Set `portal={target}` (or `portal={null}`) on Sheet.Content and drop Sheet.Portal.",
		);
</script>

{@render children?.()}
