<script lang="ts">
	interface Part {
		/** The part as bits-ui names it, e.g. "Dialog.Trigger". */
		name: string;
		/** Nesting depth, 0 for the root. */
		depth: number;
		/** The `data-state` values this part emits, read off the rendered DOM. */
		states?: string[];
		/** What it is for, one short English phrase. */
		role?: string;
	}

	interface Props {
		parts: Part[];
	}

	let { parts }: Props = $props();
</script>

<ul class="m-0 list-none p-0 text-sm">
	{#each parts as part (part.name)}
		<li style="padding-left: {part.depth * 1.25}rem" class="py-1">
			<code class="text-xs">{part.name}</code>
			{#if part.role}<span class="text-ink-700"> — {part.role}</span>{/if}
			{#if part.states && part.states.length > 0}
				<span class="text-ink-500 ml-2 text-xs">
					data-state: {part.states.join(" | ")}
				</span>
			{/if}
		</li>
	{/each}
</ul>
