<!--
	The frame of a public page: no navigation, the organisation's mark, the
	page's one column, and the links a public page owes its reader. For an app
	that has no public layout yet; in SvelteKit this is the group's
	`+layout.svelte`.
-->
<script lang="ts">
	import type { Snippet } from "svelte";
	import { BrandMark } from "@aurora/svelte/brand-mark";
	import { ConnectionStatus } from "@aurora/svelte/connection-status";

	let {
		homeHref = "/",
		links = [
			{ label: "Privacy", href: "/privacy" },
			{ label: "Legal notice", href: "/legal" },
		],
		children,
	}: {
		homeHref?: string;
		/** The footer's links, in order. */
		links?: { label: string; href: string }[];
		children: Snippet;
	} = $props();
</script>

<div class="flex min-h-dvh flex-col bg-background">
	<header class="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-gutter py-4">
		<a href={homeHref} class="rounded-control focus-visible:focus-ring"><BrandMark variant="full" size="sm" showName /></a>
		<ConnectionStatus />
	</header>
	<main class="mx-auto w-full max-w-5xl flex-1 px-gutter pt-stack-loose pb-section">
		{@render children()}
	</main>
	<footer class="mx-auto w-full max-w-5xl px-gutter pb-[max(1.5rem,env(safe-area-inset-bottom))]">
		<nav aria-label="Legal">
			<ul class="flex flex-wrap gap-x-6 gap-y-2 text-meta text-ink-500">
				{#each links as link (link.href)}
					<li><a class="underline-offset-2 hover:text-ink-900 hover:underline" href={link.href}>{link.label}</a></li>
				{/each}
			</ul>
		</nav>
	</footer>
</div>
