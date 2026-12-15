<script lang="ts">
	/** Prints the density in effect, with the caller's own prop first. */
	import { densityAttrs, useDensity, type Density } from './density.js';

	let { own }: { own?: Density } = $props();
	const d = useDensity(() => own);
</script>

<output data-testid="density" {...densityAttrs(own)}>{d.current}</output>
