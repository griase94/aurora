<script lang="ts">
	/**
	 * ToolbarActions — the inline half of the action budget.
	 *
	 * One word button per action, each in a wrapper that carries NOTHING but
	 * its tier class. The wrapper is not decoration: `TOOLBAR_BUTTON` sets
	 * `inline-flex`, and a `hidden` on the same element is decided by
	 * stylesheet order rather than by intent — the bug
	 * `responsive-visibility.test.ts` was written for. A bare `<div>` has no
	 * display utility to lose against, so `max-lg:hidden` means what it says.
	 *
	 * The menu twin of each action lives in `ToolbarOverflow`, and both read
	 * the SAME `inlineFrom` through `tiers.ts` — so „inline or in the menu,
	 * never both" is a property of the data, not of two lists staying in step.
	 */
	import { CountBadge } from '../count-badge/index.js';
	import { TOOLBAR_BUTTON } from './toolbar-class.js';
	import { downloadName, rowInlineClass, type ToolbarAction } from './tiers.js';

	let { actions }: { actions: readonly ToolbarAction[] } = $props();

	/**
	 * A `'never'` action has no inline half AT ANY WIDTH, so it gets no node here
	 * rather than a `display: none` one.
	 *
	 * The difference is a testid. `<id>` would otherwise stand in the document
	 * beside `<id>-menu` — invisible, but very much present — and every locator
	 * for that action becomes a two-element match that a strict `getByTestId`
	 * refuses. „Auswählen sits in no toolbar at any width" is then a
	 * `toHaveCount(0)`, a sentence about the DOM rather than about CSS, and it is
	 * the pin the spec asks for at 390.
	 *
	 * `inlineClass('never')` keeps returning `hidden`: it is a pure function with
	 * its own contract test, and the complement it forms with `menuClass` is what
	 * makes „inline or in the menu, never both" provable.
	 */
	const inline = $derived(actions.filter((a) => a.inlineFrom !== 'never'));

	/** A steady count's box: „9.999“ wide (five tabular figures), centred. */
	const STEADY = 'min-w-[5ch] justify-center';
</script>

{#each inline as action (action.id)}
	<div class={rowInlineClass(action.inlineFrom)}>
		{#if action.href}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied in-app route -->
			<a
				href={action.href}
				download={downloadName(action)}
				class={TOOLBAR_BUTTON}
				data-testid={action.id}
				aria-label={action.ariaLabel}
				title={action.title}
			>
				<action.icon class="size-4" aria-hidden="true" />{action.label}{#if action.count || action.steadyCount}<CountBadge
						count={action.count ?? 0}
						class={action.steadyCount ? STEADY : undefined}
						data-testid={action.countTestId}
					/>{/if}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{:else}
			<button
				type="button"
				class="{TOOLBAR_BUTTON} disabled:cursor-not-allowed disabled:text-ink-500 disabled:border-(--au-button-secondary-edge-off) disabled:bg-(--au-button-secondary-ground-off) disabled:hover:bg-(--au-button-secondary-ground-off)"
				data-testid={action.id}
				aria-label={action.ariaLabel}
				title={action.title}
				disabled={action.disabled}
				onclick={action.onclick}
			>
				<action.icon class="size-4" aria-hidden="true" />{action.label}{#if action.count || action.steadyCount}<CountBadge
						count={action.count ?? 0}
						class={action.steadyCount ? STEADY : undefined}
						data-testid={action.countTestId}
					/>{/if}
			</button>
		{/if}
	</div>
{/each}
