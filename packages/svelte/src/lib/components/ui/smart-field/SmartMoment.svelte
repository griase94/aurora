<script lang="ts">
	/**
	 * SmartMoment — one captioned still in a "Smart states" sheet (specimen
	 * pages only): the caption names the moment and how to reach it,
	 * above the field, so it never reads as the label of the next one.
	 */
	import type { Snippet } from 'svelte';
	import SmartStill from './SmartStill.svelte';

	interface Props {
		/** The moment, a few words („Ring at 50 %"). */
		title: string;
		/** What the person did to get here („typed 2026"). */
		how?: string;
		type?: string;
		paste?: string;
		leave?: boolean;
		frozen?: boolean;
		focused?: boolean;
		then?: (root: HTMLElement) => void | Promise<void>;
		target?: string;
		ready?: () => Promise<unknown>;
		children: Snippet;
	}

	let { title, how, children, ...still }: Props = $props();
</script>

<!-- In a sheet's grid each moment spans two rows of a subgrid (caption, still),
     so a caption that wraps never pushes its field below its row neighbours'
    ; outside a grid it is a plain column. -->
<figure class="m-0 grid min-w-0 row-span-2 grid-rows-subgrid content-start gap-y-2" data-slot="smart-moment">
	<figcaption class="flex flex-col gap-0.5 self-start">
		<span class="text-meta font-medium text-ink-700">{title}</span>
		{#if how}<span class="text-xs text-ink-500">{how}</span>{/if}
	</figcaption>
	<SmartStill {...still} class="min-w-0">{@render children()}</SmartStill>
</figure>
