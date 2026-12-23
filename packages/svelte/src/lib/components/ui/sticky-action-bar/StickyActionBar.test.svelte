<script lang="ts">
	import StickyActionBar, {
		type StickyActionBarDesktop,
		type StickyActionBarStaticFrom
	} from './StickyActionBar.svelte';

	let {
		desktop = undefined,
		staticFrom = undefined,
		inFlow = undefined,
		reserve = undefined,
		class: className = undefined,
		testId = undefined
	}: {
		desktop?: StickyActionBarDesktop;
		staticFrom?: StickyActionBarStaticFrom;
		inFlow?: boolean;
		reserve?: boolean;
		class?: string;
		testId?: string;
	} = $props();
</script>

<StickyActionBar {desktop} {staticFrom} {inFlow} {reserve} class={className} data-testid={testId}>
	<button type="button">Save</button>
</StickyActionBar>
