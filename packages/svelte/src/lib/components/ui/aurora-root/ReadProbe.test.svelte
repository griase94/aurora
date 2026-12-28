<script lang="ts">
	/** Test host: an AuroraRoot with a child that reports the context it reads. */
	import AuroraRoot from './AuroraRoot.svelte';
	import ContextReader from './ContextReader.test.svelte';
	import type { AuroraContext } from '../_shared/aurora-context.js';

	let { onContext }: { onContext: (c: AuroraContext) => void } = $props();
</script>

<AuroraRoot locale="de-DE" platform="apple" tabsVariant="soft" segmentChip="plain" choiceCardVariant="ring">
	<ContextReader {onContext} />
</AuroraRoot>
