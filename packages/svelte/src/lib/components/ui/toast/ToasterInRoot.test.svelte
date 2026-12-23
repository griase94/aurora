<script lang="ts">
	/** Test host: a Toaster under two providers, and an effect that raises a toast. */
	import AuroraRoot from "../aurora-root/AuroraRoot.svelte";
	import ContextReader from "../aurora-root/ContextReader.test.svelte";
	import type { AuroraContext } from "../_shared/aurora-context.js";
	import type { ToastLifetimes } from "./lifetime.js";
	import { toast } from "./toast.js";
	import Toaster from "./Toaster.svelte";

	let {
		outer,
		inner,
		onContext = () => {},
		effectToast,
	}: {
		outer?: ToastLifetimes;
		inner?: ToastLifetimes;
		onContext?: (c: AuroraContext) => void;
		effectToast?: string;
	} = $props();

	$effect(() => {
		if (effectToast) toast(effectToast);
	});
</script>

<AuroraRoot toastLifetimes={outer}>
	<AuroraRoot toastLifetimes={inner}>
		<ContextReader {onContext} />
		<Toaster />
	</AuroraRoot>
</AuroraRoot>
