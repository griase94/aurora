<script lang="ts">
	/**
	 * Test host of the runtime switch: one provider whose input is a function
	 * of `$state`, so a press switches language and packs in place.
	 */
	import { provideAurora } from '../components/ui/_shared/aurora-context.js';
	import CloseButton from '../components/ui/close-button/CloseButton.svelte';
	import Pagination from '../components/ui/pagination/pagination.svelte';
	import ListContinuation from '../components/ui/list-query/ListContinuation.svelte';
	import { de } from './de/index.js';
	import type { MessagePack } from './types.js';

	let { tenant }: { tenant?: MessagePack } = $props();
	let german = $state(false);

	provideAurora(() => ({
		locale: german ? 'de-DE' : 'en',
		messages: german ? [de, tenant] : [tenant]
	}));
</script>

<button type="button" data-testid="switch" onclick={() => (german = !german)}>switch</button>
<CloseButton data-testid="close" />
<Pagination page={1} pageSize={10} total={30} onPageChange={() => {}} />
<ListContinuation total={1482} shown={100} pageSize={100} page={1} hasMore onMore={() => {}} form="B" />
