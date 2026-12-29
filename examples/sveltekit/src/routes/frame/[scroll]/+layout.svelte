<!--
	The app frame whose drawer owns a history entry (`navHistoryEntry`), around
	two pages: tests/sveltekit/frame.spec.ts goes Back and Forward through it on
	each SvelteKit major. The first part of the address says what scrolls:
	/frame/document or /frame/main.
-->
<script lang="ts">
	import { AppShell } from "@aurora/svelte/app-shell";
	import { page } from "$app/state";

	let { children } = $props();
	const base = $derived(`/frame/${page.params["scroll"]}`);
	const items = $derived([
		{ id: "first", label: "First", href: base, match: "exact" as const },
		{ id: "next", label: "Next", href: `${base}/next` },
		{ id: "router", label: "Elsewhere", href: "/router" },
	]);
</script>

<AppShell
	{items}
	navHistoryEntry="menu"
	scroll={page.params["scroll"] === "main" ? "main" : "document"}
>
	{@render children()}
</AppShell>
