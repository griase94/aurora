<script lang="ts" module>
	import type { QueryToken } from '../../../engines/query/tokens.js';
	import type { MatchMark } from './knobs.js';
	import type { ListMessages } from './messages.js';

	export interface MatchNoteProps {
		/** `hiddenMatches(index, entry, tokens, visible)`: fields the row does not show. */
		hits: readonly { key: string; label: string; value: string }[];
		tokens: readonly QueryToken[];
		mark?: MatchMark;
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
	}
</script>

<script lang="ts">
	/**
	 * MatchNote: the one meta line a row gets when it matched in a field it
	 * does not show („Treffer in E-Mail: anna.mueller@example.net“). Without
	 * it, a row that „does not contain“ the search term reads like a bug. It
	 * generalises ⌘K's `matched_payer`. A long value wraps once;
	 * the first hidden field wins, so there is never more than one note.
	 */
	import Highlight from './Highlight.svelte';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';

	let { hits, tokens, mark, messages: ownMessages }: MatchNoteProps = $props();
	const hit = $derived(hits[0]);
	const t = useMessages(listMessages, () => ownMessages);
</script>

{#if hit}
	<span class="line-clamp-2 min-w-0 break-words text-meta text-ink-500" data-slot="match-note" data-testid="list-query-match-note">
		{t.matchIn(hit.label)} <Highlight text={hit.value} {tokens} {mark} class="text-ink-700" />
	</span>
{/if}
