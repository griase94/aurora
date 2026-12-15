<script lang="ts">
	/** Test host: an AuroraRoot whose input changes after mount. */
	import AuroraRoot from './AuroraRoot.svelte';

	let flipped = $state(false);
</script>

<button type="button" data-testid="flip" onclick={() => (flipped = !flipped)}>flip</button>
<AuroraRoot
	locale={flipped ? 'ar-EG' : 'en'}
	mode={flipped ? 'dark' : 'system'}
	density={flipped ? 'kiosk' : 'comfortable'}
>
	<p>child</p>
</AuroraRoot>
