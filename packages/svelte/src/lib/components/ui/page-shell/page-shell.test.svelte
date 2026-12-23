<script lang="ts">
	/** Test host: a PageShell in an AppShell, with a caller that can refuse the disclosure's state. */
	import AppShell from "../app-shell/AppShell.svelte";
	import SideNav from "../side-nav/SideNav.svelte";
	import PageShell, { type PageShellProps } from "./PageShell.svelte";

	let {
		width,
		second,
		sideNav,
		refuse = false,
		onNavOpenChange,
	}: {
		width?: PageShellProps["width"];
		/** The width of a second page, which claims its cap after the first. */
		second?: PageShellProps["width"];
		/** A SideNav as the page's navigation, with this mark or its own default. */
		sideNav?: { navMark?: "tint" | "ink" | "bar" };
		refuse?: boolean;
		onNavOpenChange?: (open: boolean) => void;
	} = $props();

	let open = $state(false);
</script>

{#snippet nav()}
	{#if sideNav}
		<SideNav aria-label="Settings" items={[{ id: "team", label: "Team", href: "/settings/team" }]} {...sideNav} />
	{:else}
		<nav aria-label="Settings"><a href="/settings/team">Team</a></nav>
	{/if}
{/snippet}

<AppShell items={[{ id: "home", label: "Home", href: "/" }]}>
	{#if width !== undefined}
		<PageShell {width} {nav} {onNavOpenChange} bind:navOpen={() => open, (next) => { if (!refuse) open = next; }}>Page</PageShell>
	{/if}
	{#if second !== undefined}
		<PageShell width={second}>Next page</PageShell>
	{/if}
</AppShell>
