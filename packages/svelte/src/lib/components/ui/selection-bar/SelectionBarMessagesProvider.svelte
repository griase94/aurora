<script lang="ts">
	/**
	 * SelectionBarMessagesProvider: hands a SelectionBarMessages pack to every
	 * SelectionBar inside it. Renders no element of its own. The component
	 * form of setSelectionBarMessages(), for a subtree that has no script of
	 * its own (a story, a docs page).
	 */
	import type { Snippet } from 'svelte';
	import { setSelectionBarMessages, type SelectionBarMessages } from './messages.js';

	let {
		messages,
		children
	}: { messages: Partial<SelectionBarMessages>; children: Snippet } = $props();

	// Context is read once, at the children's initialisation: a pack is
	// chosen per app or per subtree, not switched at runtime.
	// svelte-ignore state_referenced_locally
	setSelectionBarMessages(messages);
</script>

{@render children()}
