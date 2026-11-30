<script lang="ts">
	import { STRINGS } from "./strings";
	import { icons } from "./generated";
</script>

{#if icons === null}
	<p class="text-ink-500 text-sm">
		{STRINGS.common.notGenerated.before} <code>{STRINGS.common.notGenerated.command}</code>
		{STRINGS.common.notGenerated.after}
	</p>
{:else}
	<p class="text-ink-500 mb-2 text-sm tabular-nums">
		{STRINGS.iconGrid.summary(icons.length, icons.reduce((n, i) => n + i.callers, 0))}
	</p>
	<ul class="m-0 flex list-none flex-wrap gap-1.5 p-0">
		{#each icons as icon (icon.name)}
			<li
				class="border-hairline flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
			>
				<code class="text-micro">{icon.name}</code>
				<span class="text-ink-500 tabular-nums">{icon.callers}</span>
			</li>
		{/each}
	</ul>
{/if}
