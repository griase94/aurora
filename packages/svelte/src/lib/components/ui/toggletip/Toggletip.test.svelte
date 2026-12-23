<script lang="ts">
	/** Test host: a Toggletip beside a field, with an optional link in the bubble. */
	import Toggletip from './Toggletip.svelte';
	import type { ToggletipProps } from './Toggletip.svelte';

	let {
		open = $bindable(false),
		link = false,
		extra = false,
		onOpenChange,
		label,
		messages,
		size,
		touchTarget,
		variant
	}: {
		open?: boolean;
		link?: boolean;
		extra?: boolean;
		onOpenChange?: (open: boolean) => void;
		label?: string;
		messages?: ToggletipProps['messages'];
		size?: ToggletipProps['size'];
		touchTarget?: ToggletipProps['touchTarget'];
		variant?: ToggletipProps['variant'];
	} = $props();
</script>

<button type="button" data-testid="before">Before</button>
<Toggletip bind:open {onOpenChange} aria-label={label} {messages} {size} {touchTarget} {variant} data-testid="root">
	The hourly rate excludes tax.
	{#if link}<a href="#rates">Read how rates work</a>{/if}
	{#if extra}<button type="button">Extra</button>{/if}
</Toggletip>
<button type="button" data-testid="after">After</button>
