<script lang="ts">
	/** Test host: an AppShell whose slots print the state they receive. */
	import AppShell from './AppShell.svelte';
	import type { AppShellProps, AppShellSlotState } from './AppShell.svelte';
	import type { NavItem } from '../../../nav/index.js';

	let {
		items,
		bottomItems,
		url,
		navigation,
		navOpen = $bindable(false),
		scroll,
		withAction = true,
	}: {
		items: NavItem[];
		bottomItems?: string[];
		url: URL;
		navigation?: AppShellProps['navigation'];
		navOpen?: boolean;
		scroll?: AppShellProps['scroll'];
		withAction?: boolean;
	} = $props();
</script>

{#snippet act(state: AppShellSlotState)}<button type="button" data-testid="action" data-layout={state.layout}>New</button>{/snippet}

<AppShell {items} {bottomItems} {url} {navigation} {scroll} action={withAction ? act : undefined} bind:navOpen>
	{#snippet actions(state)}<span data-testid="actions" data-max={state.actionsMax} data-layout={state.layout}>a</span>{/snippet}
	{#snippet navFoot(state)}<span data-testid="foot" data-layout={state.layout}>foot</span>{/snippet}
	{#snippet command(state)}<button type="button" data-testid="search" data-icon-only={state.iconOnly}>Search</button>{/snippet}
	{#snippet banner(state)}<span data-testid="banner" data-layout={state.layout}>b</span>{/snippet}
	{#snippet notice(state)}<span data-testid="notice" data-layout={state.layout}>n</span>{/snippet}
	<label>Name <input data-testid="field" /></label>
</AppShell>
