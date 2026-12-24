<!-- @kit-internal: a part the toast facade draws inside a toast, not a kit component. -->
<!--
	A toast's one action: the caller's own label, or a word of the mounted
	Toaster (the undo toast's "Undo"), resolved at render time so a locale
	switch relabels it in place. `data-button` keeps svelte-sonner's own
	pointer rule (a press on a button never starts a swipe).
-->
<script lang="ts">
	import { currentToastMessages } from "./words.svelte.js";
	import type { ToastMessages } from "./messages.js";

	let {
		label,
		word,
		onpress,
	}: {
		/** The caller's own words; wins over `word`. */
		label?: string;
		/** A word of the Toaster's messages, read at render time. */
		word?: keyof ToastMessages;
		/** Runs on press. */
		onpress: () => void;
	} = $props();

	const text = $derived(label ?? (word ? currentToastMessages()[word] : ""));
</script>

<button type="button" class="press-scale" data-button="" data-slot="toast-action" onclick={onpress}>{text}</button>
