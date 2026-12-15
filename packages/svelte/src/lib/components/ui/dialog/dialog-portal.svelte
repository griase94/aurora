<script lang="ts" module>
	import type { Snippet } from "svelte";

	/** @deprecated since 0.6, remove in 0.7: Dialog.Content portals itself; set its `portal` prop. */
	export type DialogPortalProps = {
		/**
		 * Ignored: set `portal` on Dialog.Content.
		 * @deprecated since 0.6, remove in 0.7
		 */
		to?: string | HTMLElement | null;
		/**
		 * Ignored: set `portal={null}` on Dialog.Content.
		 * @deprecated since 0.6, remove in 0.7
		 */
		disabled?: boolean;
		/** The content, rendered as is. */
		children?: Snippet;
	};
</script>

<!--
@component
@deprecated since 0.6, remove in 0.7: Dialog.Content portals itself. A pass-through that warns in development.
-->
<script lang="ts">
	import { DEV } from "esm-env";
	import { warnOnce } from "./context.js";

	let { children }: DialogPortalProps = $props();

	if (DEV)
		warnOnce(
			"Aurora: Dialog.Portal is deprecated and renders its children as they are: Dialog.Content portals itself (set its `portal` prop). Drop Dialog.Portal.",
		);
</script>

{@render children?.()}
