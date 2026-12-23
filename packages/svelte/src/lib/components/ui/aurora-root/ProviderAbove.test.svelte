<script lang="ts">
	/** Test host: a provider without an element names density and brand; the root below it names only a language. */
	import { provideAurora } from '../_shared/aurora-context.js';
	import AuroraRoot from './AuroraRoot.svelte';

	provideAurora(() => ({ density: 'compact', brand: { id: 'tenant-a', name: 'Tenant A' } }));
</script>

<AuroraRoot data-testid="below" locale="de-DE">below</AuroraRoot>
