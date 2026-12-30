<script lang="ts">
	/**
	 * Story demo (not exported from the kit): a language and a fixed today, so a
	 * story shows the same current period every day.
	 */
	import type { Snippet } from "svelte";
	import { provideAurora } from "../_shared/aurora-context.js";
	import { de } from "../../../locales/de/index.js";
	import { en } from "../../../locales/en/index.js";

	let { lang = "en", children }: { lang?: "en" | "de"; children: Snippet } = $props();

	provideAurora(() => ({
		locale: lang === "de" ? "de-DE" : "en",
		messages: lang === "de" ? de : en,
		today: () => "2026-03-18",
	}));
</script>

<div {lang} class="contents">{@render children()}</div>
