<script lang="ts">
	import Banner, { type BannerProps } from "./Banner.svelte";

	// A page with a control before the banner and its main after it. `shown` is
	// the caller's own `{#if}`; `refuse` keeps the banner open.
	let {
		shown = true,
		refuse = false,
		text = "Changes are kept.",
		act = false,
		fallback = true,
		...props
	}: Omit<BannerProps, "children" | "actions"> & {
		shown?: boolean;
		refuse?: boolean;
		text?: string;
		act?: boolean;
		fallback?: boolean;
	} = $props();

	let open = $state(true);
</script>

{#snippet link()}<a href="#waiting">See what waits</a>{/snippet}

<button type="button">Before</button>
{#if shown}
	<Banner {...props} bind:open={() => open, (next) => (open = refuse || next)} actions={act ? link : undefined}>{text}</Banner>
{/if}
{#if fallback}<main>Jobs</main>{/if}
