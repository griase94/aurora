<script lang="ts">
	/** Test host: a root inside a root that names density and mode, and one inside a root that names neither. */
	import AuroraRoot from './AuroraRoot.svelte';
</script>

<AuroraRoot density="compact" mode="dark">
	<AuroraRoot data-testid="inner" locale="de-DE">inner</AuroraRoot>
</AuroraRoot>
<AuroraRoot>
	<AuroraRoot data-testid="plain-inner" locale="de-DE">inner</AuroraRoot>
</AuroraRoot>
