<script lang="ts">
	import CopyAnnouncer from './CopyAnnouncer.svelte';

	let announcer = $state<CopyAnnouncer | undefined>();
	export function say(label: string) {
		announcer?.announce(label);
	}
</script>

<div data-testid="page">
	<CopyAnnouncer bind:this={announcer} />
</div>
