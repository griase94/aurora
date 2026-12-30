<script lang="ts">
	/** Test host: an AppShell whose slots print the state they receive. */
	import AppShell from './AppShell.svelte';
	import type { AppShellProps, AppShellSlotState } from './AppShell.svelte';
	import type { NavItem } from '../../../nav/index.js';
	import { provideAurora, type AuroraRouter } from '../context/index.js';
	import { PageHeader } from '../page-header/index.js';
	import HeldTitle from './held-title.test.svelte';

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
		railFrom,
		sidebarFrom,
		commandFieldFrom,
		sidebarCollapsed,
		pending,
		frame,
		titleInBar,
		backInBar,
		back,
		onBack,
		actionLook,
		bannerTitle,
		title,
		held,
		nextTitle,
		titlePlacement,
		headingLevel,
		nextPlacement,
		nextBack,
		about,
		navCloseOnBack,
		navHistoryEntry,
		router,
		onNavOpenChange,
		samePage,
		onOpenGroupsChange,
		mainId,
		onMain,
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
		railFrom?: string;
		sidebarFrom?: string;
		commandFieldFrom?: string;
		sidebarCollapsed?: boolean;
		pending?: boolean;
		frame?: AppShellProps['frame'];
		titleInBar?: AppShellProps['titleInBar'];
		backInBar?: AppShellProps['backInBar'];
		/** The page's way back, in its PageHeader. */
		back?: { href: string; label: string };
		/** A handler on the page's back link. */
		onBack?: (e: MouseEvent) => void;
		actionLook?: AppShellProps['actionLook'];
		/** A heading of the page's kind outside main. */
		bannerTitle?: string;
		/** The page's title, in a PageHeader. */
		title?: string;
		/** Set: the title comes from a page that can hold it out of the bar. */
		held?: boolean;
		/** The title of a second page, which comes before the first one leaves. */
		nextTitle?: string;
		/** Where the title of the first page stands, and of the second. */
		titlePlacement?: 'page' | 'bar';
		nextPlacement?: 'page' | 'bar';
		nextBack?: { href: string; label: string };
		/** The level of the first page's heading. */
		headingLevel?: 1 | 2;
		/** The bar's scope; an empty text is a slot that renders nothing. */
		about?: string;
		navCloseOnBack?: boolean;
		navHistoryEntry?: string;
		router?: AuroraRouter;
		onNavOpenChange?: (open: boolean) => void;
		samePage?: AppShellProps['samePage'];
		onOpenGroupsChange?: AppShellProps['onOpenGroupsChange'];
		mainId?: string;
		/** Hears the element `mainRef` was bound to. */
		onMain?: (el: HTMLElement | null) => void;
	} = $props();

	provideAurora(() => ({ ...(brandName ? { brand: { name: brandName } } : {}), ...(router ? { router } : {}) }));

	let main = $state<HTMLElement | null>(null);
	$effect(() => onMain?.(main));
</script>

{#snippet act(state: AppShellSlotState)}<button type="button" data-testid="action" data-layout={state.layout}>New</button>{/snippet}

{#snippet scoped()}{#if about}<button type="button">{about}</button>{/if}{/snippet}

{#snippet foot(state: AppShellSlotState)}<span data-testid="foot" data-layout={state.layout}>foot</span>{/snippet}

<AppShell {items} {bottomItems} {url} {navigation} {scroll} {railFrom} {sidebarFrom} {commandFieldFrom} {sidebarCollapsed} {pending} {frame} {titleInBar} {backInBar} {actionLook} {navCloseOnBack} {navHistoryEntry} {onNavOpenChange} {samePage} {onOpenGroupsChange} {mainId} bind:mainRef={main} scope={about === undefined ? undefined : scoped} navFoot={withFoot ? foot : undefined} action={withAction ? act : undefined} bind:navOpen>
	{#snippet actions(state)}<span data-testid="actions" data-max={state.actionsMax} data-layout={state.layout}>a</span>{/snippet}
	{#snippet command(state)}<button type="button" data-testid="search" data-icon-only={state.iconOnly}>Search</button>{/snippet}
	{#snippet banner(state)}<span data-testid="banner" data-layout={state.layout}>b</span>{#if bannerTitle}<PageHeader title={bannerTitle} />{/if}{/snippet}
	{#snippet notice(state)}<span data-testid="notice" data-layout={state.layout}>n</span>{/snippet}
	{#if held !== undefined}{#if back}<PageHeader {back} />{/if}<HeldTitle title={title ?? ""} {held} />{:else if title !== undefined || back}<PageHeader {title} {titlePlacement} {headingLevel} {back} backProps={{ onclick: onBack }} />{/if}
	{#if nextTitle !== undefined}<PageHeader title={nextTitle} titlePlacement={nextPlacement} back={nextBack} />{/if}
	<label>Name<input data-testid="field" /></label>
</AppShell>
