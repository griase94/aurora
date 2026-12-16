<!-- @kit-internal: a Handbuch helper, not a kit component (Atlas's register skips it). -->
<script lang="ts">
	/**
	 * Handbook helper (not exported from the kit): sets the overlay policy
	 * for its subtree with `setOverlayPolicy`, so a story can compare the
	 * options live (the grabber rule on a docked dialog). The policy is read
	 * once, at initialisation: key the probe on the value to switch it.
	 */
	import type { Snippet } from "svelte";
	import { setOverlayPolicy, type OverlayPolicy } from "./policy.js";

	let { policy, children }: { policy: Partial<OverlayPolicy>; children: Snippet } = $props();

	// svelte-ignore state_referenced_locally
	setOverlayPolicy(policy);
</script>

{@render children()}
