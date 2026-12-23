<script lang="ts">
	/** Test host: a PageShell in an AppShell, with a caller that can refuse the disclosure's state. */
	import AppShell from "../app-shell/AppShell.svelte";
	import PageShell, { type PageShellProps } from "./PageShell.svelte";

	let {
		width,
		second,
		refuse = false,
		onNavOpenChange,
	}: {
		width?: PageShellProps["width"];
		/** The width of a second page, which claims its cap after the first. */
		second?: PageShellProps["width"];
		refuse?: boolean;
		onNavOpenChange?: (open: boolean) => void;
	} = $props();

	let open = $state(false);
</script>

{#snippet nav()}<nav aria-label="Settings"><a href="/settings/team">Team</a></nav>{/snippet}

<AppShell items={[{ id: "home", label: "Home", href: "/" }]}>
	{#if width !== undefined}
		<PageShell {width} {nav} {onNavOpenChange} bind:navOpen={() => open, (next) => { if (!refuse) open = next; }}>Page</PageShell>
	{/if}
	{#if second !== undefined}
		<PageShell width={second}>Next page</PageShell>
	{/if}
</AppShell>
