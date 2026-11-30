<!--
  A story's language, pinned with a provider. Storybook speaks English (the
  kit's default); the preview's Language toolbar (`locale` global, preview.ts)
  wraps a story in this provider when it is set to German, and a story file
  whose specimens are German forms, with plays that type German, pins the
  toolbar for the whole file in its meta:

    const { Story } = defineMeta({ title, component, globals: { locale: "de" } });

  German is the reference app's configuration (de pack, de-DE, EUR, Berlin).
  The wrapper marks its language and direction, so a screen reader changes
  voice with it, and has no box of its own (display: contents), so no layout
  spec sees it. A demo that shows English inside it provides `en` itself.
-->
<script lang="ts">
	import type { Snippet } from "svelte";
	import { provideAurora } from "@aurora/svelte/context";
	import { de } from "@aurora/svelte/locales/de";
	import { en } from "@aurora/svelte/locales/en";

	let { lang = "de", children }: { lang?: "de" | "en"; children: Snippet } = $props();

	const aurora = provideAurora(() =>
		lang === "de"
			? { locale: "de-DE", messages: de, currency: "EUR", timeZone: "Europe/Berlin" }
			: { locale: "en", messages: en },
	);
</script>

<div style="display: contents" lang={aurora.locale} dir={aurora.dir} data-speaks={lang}>
	{@render children()}
</div>
