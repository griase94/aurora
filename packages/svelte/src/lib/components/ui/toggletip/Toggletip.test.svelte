<script lang="ts">
	/** Test host: a Toggletip beside a field, with an optional link in the bubble, or in an app of a given direction. */
	import { AuroraRoot } from '../aurora-root/index.js';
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
		variant,
		side,
		dir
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
		side?: ToggletipProps['side'];
		dir?: 'ltr' | 'rtl';
	} = $props();
</script>

<button type="button" data-testid="before">Before</button>
{#snippet tip()}
	<Toggletip bind:open {onOpenChange} aria-label={label} {messages} {size} {touchTarget} {variant} {side} data-testid="root">
		The hourly rate excludes tax.
		{#if link}<a href="#rates">Read how rates work</a>{/if}
		{#if extra}<button type="button">Extra</button>{/if}
	</Toggletip>
{/snippet}
{#if dir}<AuroraRoot {dir}>{@render tip()}</AuroraRoot>{:else}{@render tip()}{/if}
<button type="button" data-testid="after">After</button>
