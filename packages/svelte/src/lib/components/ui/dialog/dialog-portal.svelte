<script lang="ts" module>
	import type { Snippet } from "svelte";

	/** @deprecated since 0.13, remove in 0.14: Dialog.Content portals itself; set its `portal` prop. */
	export type DialogPortalProps = {
		/**
		 * Deprecated alias, still mapped: the Content below portals into this
		 * target (an element or a selector); set `portal` on Dialog.Content.
		 * @deprecated since 0.13, remove in 0.14
		 */
		to?: string | HTMLElement | null;
		/**
		 * Deprecated alias, still mapped: the Content below renders in place; set
		 * `portal={null}` on Dialog.Content.
		 * @deprecated since 0.13, remove in 0.14
		 */
		disabled?: boolean;
		/** The content, rendered as is. */
		children?: Snippet;
	};
</script>

<!--
@component
@deprecated since 0.13, remove in 0.14: Dialog.Content portals itself. Its
`to` and `disabled` still reach the Content below; warns in development.
-->
<script lang="ts">
	import { DEV } from "esm-env";
	import { setOverlayPortal, useOverlayPortal } from "../overlay/portal.js";
	import { setDialogPortalInPlace, warnOnce } from "./context.js";

	let { to, disabled = false, children }: DialogPortalProps = $props();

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
			"Aurora: Dialog.Portal is deprecated (remove in 0.14): Dialog.Content portals itself. Set `portal={target}` (or `portal={null}`) on Dialog.Content and drop Dialog.Portal.",
		);
</script>

{@render children?.()}
