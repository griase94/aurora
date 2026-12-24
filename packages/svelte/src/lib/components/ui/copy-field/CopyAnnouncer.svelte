<!--
	CopyAnnouncer — speaks "<label> kopiert" for a page's CopyFields.

	It owns no live region of its own any more: it delegates to the shared
	announcer (`$lib/a11y/announce`), so a page has one polite region, the
	first message is not lost to a just-inserted region (`ensureAnnouncer()`
	runs on mount), and a copy inside an open aria-modal sheet or dialog is
	spoken from a region inside that modal. The page still binds it and hands
	`announce` to every CopyField's `onCopied`; the message clears itself, so a
	stale "IBAN kopiert" is never re-read on the next focus change.
-->
<script lang="ts" module>
	import { MORPH_MS } from './CopyField.svelte';

	/** The CopyField morph's own constant, so the message and „Kopiert“ end together. */
	const CLEAR_MS = MORPH_MS;
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { useMessages } from '../_shared/aurora-context.js';
	import { copyMessages, type CopyMessages } from './messages.js';
	import { announce as speak, ensureAnnouncer } from '../../../a11y/announce.js';

	let {
		messages: ownMessages
	}: {
		/** Overrides of this instance's words (the copy family). */
		messages?: Partial<CopyMessages>;
	} = $props();

	onMount(ensureAnnouncer);
	const t = useMessages(copyMessages, () => ownMessages);

	/**
	 * Bind via `bind:this` and pass `announcer.announce` to CopyField.onCopied.
	 * `from` is the copying control, CopyField's second argument, so the message
	 * follows it into a modal.
	 */
	export function announce(label: string, from?: Element | null) {
		speak(t.copiedAnnounce(label), { clearAfterMs: CLEAR_MS, from });
	}
</script>
