<script lang="ts">
	/**
	 * The state matrix of a list-query page: one labelled frame per state,
	 * one column on a phone, two from md, three on a wide screen. Each frame
	 * carries `data-state-frame`, the hook the coverage guard and the capture
	 * script read.
	 */
	import type { Snippet } from 'svelte';
	import { cn } from '../../../../../../packages/svelte/src/lib/utils.js';

	interface Props {
		frames: readonly { id: string; label: string; wide?: boolean }[];
		frame: Snippet<[string]>;
		/** Columns from xl. Default 2 (a list frame needs the width). */
		columns?: 1 | 2 | 3;
	}

	let { frames, frame, columns = 2 }: Props = $props();
</script>

<ul
	class={cn(
		'm-0 grid w-full list-none grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-10 p-0',
		columns >= 2 && 'lg:grid-cols-2',
		columns === 3 && '2xl:grid-cols-3'
	)}
	data-slot="state-grid"
>
	{#each frames as f (f.id)}
		<li class={cn('flex min-w-0 flex-col gap-2', f.wide && 'lg:col-span-full')} data-state-frame={f.id}>
			<p class="text-meta font-medium text-ink-500">{f.label}</p>
			<div class="min-w-0">{@render frame(f.id)}</div>
		</li>
	{/each}
</ul>
