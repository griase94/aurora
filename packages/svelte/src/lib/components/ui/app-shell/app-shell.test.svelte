<script lang="ts">
	/** Test host: an AppShell whose slots print the state they receive. */
	import AppShell from './AppShell.svelte';
	import type { AppShellProps, AppShellSlotState } from './AppShell.svelte';
	import type { NavItem } from '../../../nav/index.js';
	import { provideAurora } from '../context/index.js';

	let {
		items,
		bottomItems,
		url,
		navigation,
		navOpen = $bindable(false),
		scroll,
		withAction = true,
		withFoot = true,
		brandName,
		sidebarFrom,
		pending,
		frame,
	}: {
		items: NavItem[];
		bottomItems?: string[];
		url: URL;
		navigation?: AppShellProps['navigation'];
		navOpen?: boolean;
		scroll?: AppShellProps['scroll'];
		withAction?: boolean;
		withFoot?: boolean;
		brandName?: string;
		sidebarFrom?: string;
		pending?: boolean;
		frame?: AppShellProps['frame'];
	} = $props();

	provideAurora(() => (brandName ? { brand: { name: brandName } } : {}));
</script>

{#snippet act(state: AppShellSlotState)}<button type="button" data-testid="action" data-layout={state.layout}>New</button>{/snippet}

{#snippet foot(state: AppShellSlotState)}<span data-testid="foot" data-layout={state.layout}>foot</span>{/snippet}

<AppShell {items} {bottomItems} {url} {navigation} {scroll} {sidebarFrom} {pending} {frame} navFoot={withFoot ? foot : undefined} action={withAction ? act : undefined} bind:navOpen>
	{#snippet actions(state)}<span data-testid="actions" data-max={state.actionsMax} data-layout={state.layout}>a</span>{/snippet}
	{#snippet command(state)}<button type="button" data-testid="search" data-icon-only={state.iconOnly}>Search</button>{/snippet}
	{#snippet banner(state)}<span data-testid="banner" data-layout={state.layout}>b</span>{/snippet}
	{#snippet notice(state)}<span data-testid="notice" data-layout={state.layout}>n</span>{/snippet}
	<label>Name <input data-testid="field" /></label>
</AppShell>
