<script lang="ts">
	/** Test host: one BrandMark under a provider that names a brand and a mode. */
	import { provideAurora } from '../_shared/aurora-context.js';
	import BrandMark from './BrandMark.svelte';
	import type { AuroraBrand, AuroraMode } from '../_shared/aurora-context.js';
	import type { BrandMarkProps } from './BrandMark.svelte';

	let { brand, mode, props = {} }: { brand?: AuroraBrand; mode?: AuroraMode; props?: BrandMarkProps } = $props();

	provideAurora(() => ({ brand, mode }));
</script>

<BrandMark {...props} />
