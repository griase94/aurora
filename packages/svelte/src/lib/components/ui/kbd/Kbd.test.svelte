<script lang="ts">
	/** Test host: one Kbd under a provider that names a platform and a language. */
	import { provideAurora } from '../_shared/aurora-context.js';
	import { de } from '../../../locales/de/index.js';
	import Kbd from './Kbd.svelte';
	import type { AuroraPlatform } from '../_shared/aurora-context.js';

	let { platform, german = false }: { platform?: AuroraPlatform; german?: boolean } = $props();

	provideAurora(() => ({
		platform,
		messages: german ? de : undefined
	}));
</script>

<Kbd keys={['mod', 'K']} data-testid="host-kbd" />
