<script lang="ts">
	import Timeline from './Timeline.svelte';
	import TimelineItem from './TimelineItem.svelte';
	import type { TimelineTone } from './TimelineItem.svelte';

	let { tones = ['done', 'now', 'neutral'] }: { tones?: TimelineTone[] } = $props();
</script>

<Timeline data-testid="timeline-under-test">
	{#each tones as tone, i (tone + i)}
		<TimelineItem {tone} data-testid="item-{i}">
			<p>Ereignis {i}</p>
		</TimelineItem>
	{/each}
</Timeline>
