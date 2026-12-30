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
		testId = undefined,
		slots = 'children'
	}: {
		desktop?: StickyActionBarDesktop;
		staticFrom?: StickyActionBarStaticFrom;
		inFlow?: boolean;
		reserve?: boolean;
		class?: string;
		testId?: string;
		/** What the bar is given: its content as it is, or its buttons as `actions`, with or without a note. */
		slots?: 'children' | 'actions' | 'both';
	} = $props();
</script>

{#snippet save()}<button type="button">Save</button>{/snippet}
{#snippet note()}3 selected{/snippet}

<StickyActionBar {desktop} {staticFrom} {inFlow} {reserve} class={className} data-testid={testId}
	children={slots === 'children' ? save : slots === 'both' ? note : undefined}
	actions={slots === 'children' ? undefined : save}
/>
