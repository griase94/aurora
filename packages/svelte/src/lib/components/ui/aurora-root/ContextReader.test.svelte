<script lang="ts">
	import { useAurora, type AuroraContext } from '../_shared/aurora-context.js';

	let { onContext }: { onContext: (c: AuroraContext) => void } = $props();
	const aurora = useAurora();
	$effect(() => onContext(aurora));
</script>
