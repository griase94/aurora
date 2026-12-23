<script lang="ts">
	import { memoryRouter } from "../_shared/aurora-router.js";
	import { createDismissal, type Dismissal, type DismissalRoot } from "./dismissal.svelte.js";
	import type { OverlayDismissDetails } from "./types.js";

	const props: {
		onDismiss: (details: OverlayDismissDetails) => void;
		found: (r: { root: DismissalRoot; dismissal: Dismissal }) => void;
	} = $props();

	/** A Root whose surface stays mounted after the close, as during an exit. */
	let open = $state(true);
	const root: DismissalRoot = {
		get open() {
			return open;
		},
		setOpen: (next) => void (open = next),
		attempt: () => true,
	};
	const dismissal = createDismissal({
		root,
		open: () => open,
		dismissible: () => true,
		pending: () => false,
		onDismiss: (details) => props.onDismiss(details),
		announce: () => {},
		router: memoryRouter(),
	});
	// svelte-ignore state_referenced_locally
	props.found({ root, dismissal });
</script>
