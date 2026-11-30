<!--
  Link clicks inside a story (app#663). The preview iframe is no app, so a link
  in a story must not navigate it: while a story is mounted, every click on
  an `<a href>` anywhere in the page is held, and the story's
  `parameters.auroraRouter.hrefs` handler for that href runs instead (the
  preview's own one follows Handbuch links, preview.ts), or a `navigate`
  action is logged. This is what @storybook/sveltekit's MockProvider did for
  `sveltekit_experimental.hrefs`, kept as it was so no spec notices the
  framework switch.
-->
<script lang="ts">
	import { onMount, type Snippet } from "svelte";
	import { action } from "storybook/actions";
	import type { HrefHandler } from "../src/lib/kit/fixtures/router.svelte.js";

	let { hrefs, children }: { hrefs?: Record<string, HrefHandler>; children: Snippet } = $props();

	onMount(() => {
		const onClick = (event: MouseEvent) => {
			const anchor = event
				.composedPath()
				.findLast((el): el is HTMLAnchorElement => el instanceof HTMLAnchorElement);
			const to = anchor?.getAttribute("href");
			if (!to) return;
			event.preventDefault();
			let handled = false;
			for (const [href, handler] of Object.entries(hrefs ?? {})) {
				const { callback, asRegex = false } =
					typeof handler === "function" ? { callback: handler } : handler;
				if (asRegex ? new RegExp(href).test(to) : to === href) {
					handled = true;
					callback(to, event);
				}
			}
			if (!handled) action("navigate")(to, event);
		};
		window.addEventListener("click", onClick);
		return () => window.removeEventListener("click", onClick);
	});
</script>

{@render children()}
