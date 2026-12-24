<script lang="ts">
	import OverlayScope from "./OverlayScope.svelte";
	import Probe from "./portal-probe.test.svelte";
	import { setFramedOverlays } from "./framed.js";
	import { setOverlayPolicy } from "./policy.js";

	type Found = { portal: () => HTMLElement | null; framed: boolean; menuForm: string };
	const props: { inside: (r: Found) => void; outside: (r: Found) => void; framed?: boolean | { short?: boolean } } = $props();
	// svelte-ignore state_referenced_locally
	if (props.framed) setFramedOverlays(props.framed === true ? {} : props.framed);
	setOverlayPolicy({ menuForm: "sheet" });
</script>

<Probe found={props.outside} />
<OverlayScope data-testid="scope" class="extra">
	<Probe found={props.inside} />
</OverlayScope>
