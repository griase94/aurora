<script lang="ts">
	// Renders what the AuroraContext in effect reports, so a test can watch
	// the router's reads follow a write (reactivity) and see which context won.
	import { useAurora } from './aurora-context.js';

	const { router, locale, timeZone } = useAurora();
</script>

<p data-testid="probe-url">{router.url.href}</p>
<p data-testid="probe-state">{JSON.stringify(router.state)}</p>
<p data-testid="probe-locale">{locale} {timeZone}</p>
