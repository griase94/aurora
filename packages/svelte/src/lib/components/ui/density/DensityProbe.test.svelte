<script lang="ts">
	/**
	 * Test host of `useDensity`: an optional provider with a density, and a
	 * probe that reads it with or without a prop of its own.
	 */
	import { provideAurora } from '../_shared/aurora-context.js';
	import DensityReader from './DensityReader.test.svelte';
	import type { Density } from './density.js';

	let { scope, own }: { scope?: Density; own?: Density } = $props();
	provideAurora(() => (scope ? { density: scope } : {}));
</script>

<DensityReader {own} />
