<!-- Harness: StatusPill takes its label as a snippet, which a props-only
     `render()` can't supply. -->
<script lang="ts">
	import {
		StatusPill,
		type StatusPillLeading,
		type StatusPillSize,
		type StatusTone
	} from './status-pill/index.js';

	let {
		tone = 'neutral',
		size = 'sm',
		label = 'bezahlt',
		leading = undefined
	}: { tone?: StatusTone; size?: StatusPillSize; label?: string; leading?: StatusPillLeading } = $props();
</script>

<StatusPill {tone} {size} {leading} data-testid="pill">{label}</StatusPill>
