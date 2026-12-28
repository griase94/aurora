<script lang="ts">
	// An invented page whose state changes on a press: the banner arrives and leaves.
	import { Banner } from "./index.js";
	import { Button } from "../button/index.js";

	let offline = $state(false);
</script>

<div class="min-h-40 overflow-hidden rounded-xl bg-(--au-surface) outline outline-1 outline-(--au-edge-hairline)">
	{#if offline}
		<Banner tone="warn" onDismiss={() => (offline = false)}>
			You are offline. Changes are kept and sent when the connection returns.
		</Banner>
	{/if}
	<div class="p-4 sm:p-6">
		<Button variant="secondary" onclick={() => (offline = true)}>Go offline</Button>
	</div>
</div>
