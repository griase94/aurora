<script lang="ts">
	import OverlayScope from "./OverlayScope.svelte";
	import Probe from "./presentation-probe.test.svelte";
	import { setOverlayPolicy } from "./policy.js";

	let { width }: { width: number } = $props();
	setOverlayPolicy({ sheetRule: "never" });
</script>

<OverlayScope data-testid="scope" style="inline-size: {width}px; block-size: 600px">
	<Probe {width} />
</OverlayScope>
