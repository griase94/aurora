<script lang="ts" module>
	import type { ListMessages } from '../list-query/messages.js';
	export interface SearchModeProps {
		/** Current term. Derived from `?q=` by the page — never a second copy. */
		value: string;
		placeholder: string;
		ariaLabel: string;
		/** Testid for the field. Pages with an established one keep it. */
		testId: string;
		onInput: (value: string) => void;
		/** Leaves the mode: clears the term AND folds the bar back to the title. */
		onCancel: () => void;
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
	}
</script>

<script lang="ts">
	/**
	 * SearchMode — the phone's search bar, which is a MODE of the title bar
	 * rather than a control beside it.
	 *
	 * A permanent 44px field costs a full band on a 375px screen, and on every
	 * list except the feed it is the control people touch least. So the title
	 * bar swaps in place (Δy 0): title + tools become field + „Abbrechen", the
	 * meta and the KPI strip fold away, and the lens row stays where it is —
	 * because the lens is the SCOPE the search runs inside, and moving it would
	 * change the question mid-answer.
	 *
	 * Three details that are the whole difference between this and a text box:
	 *
	 *  - `.focus()` runs SYNCHRONOUSLY inside the click handler that opens the
	 *    mode. iOS Safari only raises the keyboard for a focus call it can
	 *    attribute to a user gesture; a focus in an `$effect` or a `tick()` is
	 *    one task too late and the field opens dead. `autofocus` on a
	 *    conditionally rendered input has the same problem in a SPA.
	 *  - the native `search` clear cross is suppressed and replaced by a 44px
	 *    ✕ of our own. WebKit's is 13px, sits inside the padding box and does
	 *    not fire `input` on every browser.
	 *  - Escape cancels, and cancelling CLEARS. „Escape leaves the mode but
	 *    keeps filtering" is a list that lies about why it is short.
	 */
	import X from '@lucide/svelte/icons/x';
	import Search from '@lucide/svelte/icons/search';
	import { TOOLBAR_CONTROL } from './toolbar-class.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from '../list-query/messages.js';

	let { value, placeholder, ariaLabel, testId, onInput, onCancel, messages: ownMessages }: SearchModeProps = $props();
	const t = useMessages(listMessages, () => ownMessages);

	let inputEl = $state<HTMLInputElement | null>(null);

	/** Called by the owner right after it flips the mode on — same task, same gesture. */
	export function focus(options?: { preventScroll?: boolean }): void {
		inputEl?.focus(options);
	}
</script>

<div data-testid="list-head-search-bar" class="flex h-11 w-full items-center gap-2">
	<div class="relative min-w-0 flex-1">
		<Search
			class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-300"
			aria-hidden="true"
		/>
		<input
			bind:this={inputEl}
			type="search"
			enterkeyhint="search"
			autocomplete="off"
			autocorrect="off"
			autocapitalize="off"
			spellcheck="false"
			data-testid={testId}
			{value}
			{placeholder}
			aria-label={ariaLabel}
			class="search-bare w-full ps-9 pe-11 {TOOLBAR_CONTROL} min-h-11!"
			oninput={(e) => onInput(e.currentTarget.value)}
			onkeydown={(e) => {
				if (e.key === 'Escape') {
					e.preventDefault();
					onCancel();
				}
			}}
		/>
		{#if value !== ''}
			<button
				type="button"
				data-testid="list-head-search-clear"
				aria-label={t.clearSearch}
				onclick={() => {
					onInput('');
					inputEl?.focus({ preventScroll: true });
				}}
				class="absolute top-0 end-0 flex size-11 items-center justify-center rounded-control text-ink-500 hover:text-ink-900 focus-visible:focus-ring-inset"
			>
				<X class="size-4" aria-hidden="true" />
			</button>
		{/if}
	</div>
	<button
		type="button"
		data-testid="list-head-search-cancel"
		onclick={onCancel}
		class="flex h-11 shrink-0 items-center rounded-control px-2 text-sm font-medium text-primary-text focus-visible:focus-ring"
	>
		{t.cancel}
	</button>
</div>
