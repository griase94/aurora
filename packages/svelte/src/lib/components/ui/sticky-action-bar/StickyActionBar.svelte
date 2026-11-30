<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';

	/**
	 * What the bar does on desktop, where the mobile tab bar is gone:
	 * `hidden` — the actions also live in the page header, so the bar is a
	 * mobile-only affordance. `inset` — the bar stays, drops to the very
	 * bottom and clears the sidebar. `static` — the bar STOPS BEING A BAR and
	 * lays its children out inline, wherever it stands in the flow.
	 *
	 * `static` exists so that a set of actions can be a phone's foot AND a
	 * desktop's toolbar row without being rendered twice. Two
	 * renderings behind media queries are two DOMs: every testid in them stands
	 * in the document twice, a screen reader reads both, and `getByTestId` — a
	 * STRICT locator — resolves to two elements. For
	 * a bar whose button COMMITS something that matters, that is worse than
	 * untidy: „there is exactly one control that writes to the database" is a
	 * `toHaveCount(1)`, and it is only worth asserting if it is true.
	 *
	 * The offsets stay in this file either way, which is the whole reason the
	 * component exists — three routes once disagreed about the tab-bar offset in
	 * three different units.
	 */
	export type StickyActionBarDesktop = 'hidden' | 'inset' | 'static';

	export interface StickyActionBarProps {
		children: Snippet;
		/** What the bar does from `md` up: `hidden` (default) when the header carries the actions, `inset` keeps it as a pinned bar, `static` turns it into an inline row. */
		desktop?: StickyActionBarDesktop;
		/**
		 * Reserve the bar's own measured height (and its safe-area padding) in
		 * the flow after it, so the page's last lines can scroll out from under
		 * the fixed bar (the Kassenbericht's signature lines once sat behind
		 * „Drucken"). Off by default: a shell that pads its scroller already
		 * (the portal) must not get a second gap.
		 */
		reserve?: boolean;
		class?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	/**
	 * StickyActionBar: the route-level action bar above the mobile tab bar.
	 *
	 * Its offsets come from the shell tokens (`--tabbar-h`, `--fab-overhang`,
	 * `--sidebar-w`) that MobileTabBar and Sidebar also consume, so the bar can
	 * not drift from the chrome it sits on. The FAB pokes `--fab-overhang` above
	 * the tab bar; the bar stays flush and pays for that clearance in bottom
	 * padding, so no control ever sits under the circle.
	 *
	 * It wears the tab bar's glass (a denser mix), so the two read as one piece of chrome; it
	 * rises onto --elev-3 only while content continues under it, and with the
	 * software keyboard open it sits on the keyboard instead of behind it (the
	 * tab bar is covered then, so its offset drops away).
	 */
	import { aboveKeyboard, scrollEdge } from './edges.js';
	import { BUTTON_FIT_CONTAINER } from '../button/index.js';

	let {
		children,
		desktop = 'hidden',
		reserve = false,
		class: className,
		'data-testid': testId
	}: StickyActionBarProps = $props();

	let barHeight = $state(0);
</script>

<div
	bind:clientHeight={barHeight}
	data-slot="sticky-action-bar"
	data-desktop={desktop}
	data-testid={testId}
	use:aboveKeyboard
	use:scrollEdge
	class={cn(
		'fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))] z-40',
		// The tab bar's glass, half a step denser: content under a bar of
		// commits must never be readable through it (85 % ground, same blur).
		'bg-[color-mix(in_oklab,var(--surface-glass),var(--background)_50%)] backdrop-blur-(--blur-glass)',
		'border-t border-transparent px-4 pt-3 transition-[box-shadow,border-color] duration-(--dur-fast) ease-out',
		// The bar's buttons keep their basis and wrap onto their own line;
		// only a word longer than that line breaks inside the button.
		BUTTON_FIT_CONTAINER,
		'data-scrolled:border-hairline data-scrolled:shadow-elev-3',
		'pb-[calc(0.75rem+var(--fab-overhang))] md:pb-3',
		'data-keyboard:bottom-(--kb-inset) data-keyboard:pb-3',
		desktop === 'hidden' && 'md:hidden',
		desktop === 'inset' &&
			// The sidebar's width, its 1px edge and the bar's own 1rem gutter.
			'md:bottom-0 md:pl-[calc(var(--sidebar-w-collapsed)+1px+1rem)] md:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pl-[calc(var(--sidebar-w)+1px+1rem)]',
		// Breakpoint utilities sort after data-*: restate the keyboard lift.
		desktop === 'inset' && 'md:data-keyboard:bottom-(--kb-inset) md:data-keyboard:pb-3',
		// `static`: every property the phone's foot sets is undone by name, or the
		// padding, edge, glass and shadow would still paint a bar across a desktop
		// toolbar row (a static box ignores only the offsets).
		desktop === 'static' &&
			'md:static md:z-auto md:border-0 md:bg-transparent md:px-0 md:py-0 md:shadow-none md:backdrop-blur-none',
		className
	)}
>
	{@render children()}
</div>

{#if reserve}
	<!-- The bar is fixed, so it takes no room; this stands in for it where the
	     bar is drawn (below md, and on desktop for `inset`). -->
	<div
		aria-hidden="true"
		data-slot="sticky-action-bar-reserve"
		class={cn('shrink-0 print:hidden', desktop !== 'inset' && 'md:hidden')}
		style:height="{barHeight}px"
	></div>
{/if}
