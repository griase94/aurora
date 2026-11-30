<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';

	export interface TimelineProps {
		children: Snippet;
		class?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	/**
	 * Timeline — the vertical history rail.
	 *
	 * Five copies drew this, with five different rails: a per-segment
	 * `w-0.5 bg-hairline`, a `border-l` on the list, `left-[19px] w-px
	 * bg-border` (twice, magic number included), `left-[9px] w-px bg-hairline`,
	 * and a `border-l border-border ml-4`.
	 *
	 * The `left-[19px]` literal — the one the guidelines had ratified — is
	 * MEASURABLY wrong: against a 20px dot it puts the rail's centre 9.5px to
	 * the right of the dot's centre, so the spine runs along the dots' right
	 * edge instead of through them. That is the argument against magic numbers
	 * rather than an argument about 9.5 pixels: here the rail is a flex sibling
	 * of the dot, so it is centred by construction and stays centred when the
	 * dot size changes.
	 */
	let { children, class: className, 'data-testid': testId }: TimelineProps = $props();
</script>

<ol class={cn('m-0 list-none p-0', className)} data-slot="timeline" data-testid={testId}>
	{@render children()}
</ol>
