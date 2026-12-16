<!-- @kit-internal: a part the toast facade draws inside a toast, not a kit component. -->
<!--
	A toast title in the mounted Toaster's words ("Undone", the failure
	text), read at render time, unless the caller already resolved its own.
-->
<script lang="ts">
	import { currentToastMessages } from "./words.svelte.js";
	import type { ToastMessages } from "./messages.js";

	let {
		word,
		text,
	}: {
		/** The word of the Toaster's messages. */
		word: keyof ToastMessages;
		/** The caller's own text; wins over `word`. */
		text?: string;
	} = $props();
</script>

{text ?? currentToastMessages()[word]}
