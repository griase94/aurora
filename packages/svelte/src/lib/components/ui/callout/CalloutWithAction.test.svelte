<script lang="ts">
	// Test harness: a Callout with one secondary action, so a unit test can
	// pass the actions snippet.
	import { Button } from '../button/index.js';
	import { Callout, type CalloutProps } from './index.js';

	let props: CalloutProps = $props();
</script>

<Callout {...props}>
	{#snippet actions()}<Button variant="secondary" size="sm">Erinnerung schicken</Button>{/snippet}
</Callout>
