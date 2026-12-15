<script lang="ts">
	import { useOverlayPortal } from "./portal.js";
	import { framedOverlays } from "./framed.js";
	import { useOverlayPolicy } from "./policy.js";

	const props: { found: (r: { portal: () => HTMLElement | null; framed: boolean; menuForm: string }) => void } =
		$props();
	// svelte-ignore state_referenced_locally
	props.found({ portal: useOverlayPortal(), framed: framedOverlays(), menuForm: useOverlayPolicy().menuForm });
</script>
