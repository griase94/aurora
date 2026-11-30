<script lang="ts">
	/**
	 * FieldMessagesProvider: hands a FieldMessages pack to every form-field
	 * component inside it (DerivedValue, FormSection, FormGateLine). Renders
	 * no element of its own.
	 */
	import type { Snippet } from 'svelte';
	import { setFieldMessages, type FieldMessages } from './messages.js';

	let { messages, children }: { messages: Partial<FieldMessages>; children: Snippet } = $props();

	// Context is read once, at the children's initialisation: a pack is
	// chosen per app or per subtree, not switched at runtime.
	// svelte-ignore state_referenced_locally
	setFieldMessages(messages);
</script>

{@render children()}
