<script lang="ts">
	import Tabs from './Tabs.svelte';
	import type { TabItem, TabsVariant } from './Tabs.svelte';

	let {
		tabs,
		active,
		variant = 'underline',
		onSelect,
		onValueChange
	}: {
		tabs: TabItem[];
		active?: string;
		variant?: TabsVariant;
		onSelect?: (id: string) => void;
		onValueChange?: (id: string) => void;
	} = $props();
</script>

<Tabs {tabs} {active} {variant} {onSelect} {onValueChange} ariaLabel="Test-Tabs" data-testid="tabs-under-test" />
