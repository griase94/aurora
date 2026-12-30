<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';

	/**
	 * What the bar does on desktop, where the mobile tab bar is gone:
	 * `hidden` — the actions also live in the page header, so the bar is a
	 * mobile-only affordance. `inset` — the bar stays, drops to the very
	 * bottom and starts beside the sidebar. `static` — the bar STOPS BEING A BAR and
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

	/**
	 * From where `desktop="static"` stands in the flow: the viewport's `md`, or
	 * the width of the nearest query container around the bar.
	 */
	export type StickyActionBarStaticFrom = 'md' | '@45rem' | '@60rem' | '@64rem';

	export interface StickyActionBarProps {
		/** The bar's content, laid out by you. With `actions`: what stands beside them, a count or a short status. */
		children?: Snippet;
		/**
		 * The buttons, laid out by the width the bar has for its content: below 34rem they share
		 * all of it, from there on each is as wide as its words and they stand at the end.
		 * Where `children` and the buttons do not fit side by side, the buttons take the next line.
		 * Give the buttons themselves, with no width of their own and nothing around them: a form
		 * or a wrapper would grow in their place. In a flex row give the bar room (`flex-1`): it
		 * does not take its width from the buttons.
		 */
		actions?: Snippet;
		/** What the bar does from `md` up: `hidden` (default) when the header carries the actions, `inset` keeps it as a pinned bar, `static` turns it into an inline row. */
		desktop?: StickyActionBarDesktop;
		/**
		 * From where `desktop="static"` stands in the flow: `md` (default), the
		 * viewport's breakpoint, or `@45rem`, `@60rem` or `@64rem`, that width of
		 * the nearest query container, for a page whose side column appears at a
		 * width of its own. Below it the bar stays pinned, and from the viewport's
		 * `md` up it starts beside the sidebar the way `inset` does. A container value
		 * needs a query container around the bar; without one the bar stays pinned.
		 */
		staticFrom?: StickyActionBarStaticFrom;
		/**
		 * Decide it yourself, for `desktop="static"` on a page that measures its
		 * own layout: `true` puts the bar in the flow now, at every width, a
		 * phone's included; `false` keeps it pinned at every width. Set either
		 * way, it wins over `staticFrom`; leave it out and `staticFrom` decides.
		 */
		inFlow?: boolean;
		/**
		 * Reserve the bar's own measured height (and its safe-area padding) in
		 * the flow after it, so the page's last lines can scroll out from under
		 * the fixed bar (a report's signature lines once sat behind
		 * “Print”). Off by default: a shell that pads its scroller already
		 * (the portal) must not get a second gap.
		 */
		reserve?: boolean;
		class?: string;
		'data-testid'?: string;
	}

	// One row per value of `staticFrom`: what stands the bar in the flow from
	// there on, and what ends the spacer. Whole class strings, because Tailwind
	// reads the source as text.
	//
	// Every property the phone's foot sets is undone by name, or the padding and
	// fill would still paint a bar across a desktop toolbar row (a static box
	// ignores only the offsets). A transparent fill also empties the fade, which
	// scrollEdge never raises in the flow anyway. A container value also undoes
	// the inset's clearances; container variants sort after breakpoints and
	// data-*. It answers to the container alone, never to `md` as well.
	const STATIC_FROM: Record<StickyActionBarStaticFrom, { bar: string; reserve: string }> = {
		md: {
			bar: 'md:static md:z-auto md:p-0 md:[--_pinned-edge:0px] md:[--au-pinned-fill:transparent]',
			reserve: 'md:hidden'
		},
		'@45rem': {
			bar: '@[45rem]:static @[45rem]:z-auto @[45rem]:p-0 @[45rem]:[--_pinned-edge:0px] @[45rem]:[--au-pinned-fill:transparent]',
			reserve: '@[45rem]:hidden'
		},
		'@60rem': {
			bar: '@[60rem]:static @[60rem]:z-auto @[60rem]:p-0 @[60rem]:[--_pinned-edge:0px] @[60rem]:[--au-pinned-fill:transparent]',
			reserve: '@[60rem]:hidden'
		},
		'@64rem': {
			bar: '@[64rem]:static @[64rem]:z-auto @[64rem]:p-0 @[64rem]:[--_pinned-edge:0px] @[64rem]:[--au-pinned-fill:transparent]',
			reserve: '@[64rem]:hidden'
		}
	};

	/** The messages already warned, per module: not state, nothing renders it. */
	const warned: Record<string, true> = {};
	/** Warn once per message (dev only; the caller checks `DEV`). */
	function warnOnce(message: string): void {
		if (warned[message]) return;
		warned[message] = true;
		console.warn(message);
	}
</script>

<script lang="ts">
	/**
	 * StickyActionBar: the route-level action bar above the mobile tab bar.
	 *
	 * Its offsets come from what the shell around it publishes: `--tabbar-h` and
	 * `--fab-overhang` under it, `--au-app-shell-inset-start` beside it. So the
	 * bar can not drift from the chrome it sits on. The FAB pokes
	 * `--fab-overhang` above the tab bar; the bar stays flush and pays for that
	 * clearance in bottom padding, so no control ever sits under the circle.
	 *
	 * Under an AppShell the bar's box starts beside the navigation, not only its
	 * content: it is opaque and on the navigation's layer, so a box from edge to
	 * edge paints over the foot of a rail. A shell of the app's own publishes no
	 * start: the box then runs from edge to edge under that sidebar, and from `md`
	 * the content clears `--sidebar-w-collapsed`, from `lg` `--sidebar-w`, plus
	 * its 1px edge. Inside a PageShell the bar spans the window and its content
	 * keeps to the page's column: the column's gutter (`--au-page-pad`, at least
	 * the safe area) and the free room beside it (`--au-page-room-start`,
	 * `--au-page-room-end`), so the last action ends where the page's content ends
	 * at every width.
	 *
	 * It is pinned chrome (`chrome-pinned`): opaque `--card`, no blur, no shadow,
	 * and no line unless the app asks for one (`data-aurora-pinned`). On an AppShell's sheet it wears the sheet's colour and draws the
	 * piece of the sheet's line it covers. While content continues under it, the content fades into the
	 * bar over `--au-pinned-fade` (`pinned-fade-above`), and with the
	 * software keyboard open it sits on the keyboard instead of behind it (the
	 * tab bar is covered then, so its offset drops away).
	 */
	import { DEV } from 'esm-env';
	import { aboveKeyboard, scrollEdge } from './edges.js';
	import { BUTTON_FIT_CONTAINER } from '../button/index.js';

	let {
		children,
		actions,
		desktop = 'hidden',
		staticFrom,
		inFlow,
		reserve = false,
		class: className,
		'data-testid': testId
	}: StickyActionBarProps = $props();

	let barHeight = $state(0);

	/** In the flow at every width: the caller said so, nothing is pinned. */
	const flows = $derived(desktop === 'static' && inFlow === true);
	/** Where the pinned bar turns into a row; undefined when it never does. */
	const from = $derived(
		desktop === 'static' && inFlow === undefined ? (staticFrom ?? 'md') : undefined
	);
	/** Still pinned at `md`: to the end, or up to a later switch. */
	const pinnedAtMd = $derived(desktop !== 'hidden' && from !== 'md');

	$effect(() => {
		if (!DEV || desktop === 'static') return;
		if (staticFrom !== undefined)
			warnOnce(`StickyActionBar: \`staticFrom\` only takes effect with desktop="static"; desktop="${desktop}" ignores it.`);
		if (inFlow !== undefined)
			warnOnce(`StickyActionBar: \`inFlow\` only takes effect with desktop="static"; desktop="${desktop}" ignores it.`);
	});
</script>

<div
	bind:offsetHeight={barHeight}
	data-slot="sticky-action-bar"
	data-desktop={desktop}
	data-testid={testId}
	use:aboveKeyboard
	use:scrollEdge
	class={flows ? cn(BUTTON_FIT_CONTAINER, className) : cn(
		'fixed end-0 start-[var(--au-app-shell-inset-start,0px)] print:start-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))] z-40',
		// Pinned chrome: opaque, no blur, no line, no shadow; the content
		// fades into the bar over its last stretch while it runs beneath.
		'chrome-pinned pinned-fade-above',
		// On a sheet the shell gives the bar the sheet's line (`--_pinned-edge`); the gutter gives its width back.
		'px-[calc(var(--au-page-room-start,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-start,0px))_-_var(--_pinned-edge,0px))_calc(var(--au-page-room-end,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-end,0px))_-_var(--_pinned-edge,0px))] pt-3',
		// The bar's buttons keep their basis and wrap onto their own line;
		// only a word longer than that line breaks inside the button.
		BUTTON_FIT_CONTAINER,
		'pb-[calc(0.75rem+var(--fab-overhang))] md:pb-3',
		'data-keyboard:bottom-(--kb-inset) data-keyboard:pb-3',
		desktop === 'hidden' && 'md:hidden',
		pinnedAtMd &&
			// The start edge as above, and where no shell says where its navigation ends the
			// sidebar's width and its 1px edge: `var(inset, width) - var(inset, 0px)`
			// is that width without an inset and nothing with one.
			'md:bottom-0 md:ps-[calc(var(--au-app-shell-inset-start,calc(var(--sidebar-w-collapsed)+1px))_-_var(--au-app-shell-inset-start,0px)_+_var(--au-page-room-start,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-start,0px))_-_var(--_pinned-edge,0px))] md:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:ps-[calc(var(--au-app-shell-inset-start,calc(var(--sidebar-w)+1px))_-_var(--au-app-shell-inset-start,0px)_+_var(--au-page-room-start,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-start,0px))_-_var(--_pinned-edge,0px))]',
		// Breakpoint utilities sort after data-*: restate the keyboard lift.
		pinnedAtMd && 'md:data-keyboard:bottom-(--kb-inset) md:data-keyboard:pb-3',
		from && STATIC_FROM[from].bar,
		className
	)}
>
	{#if actions}
		<!-- A size container has no width of its own: in a parent as wide as its
		     content the intrinsic size stands in. It is not the bar itself, which
		     stands in the flow of any parent with `static`. -->
		<div class="@container w-full [contain-intrinsic-inline-size:min(15rem,100vw_-_6rem)]">
			<div data-slot="sticky-action-bar-row" class="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
				{#if children}
					<!-- Beside the buttons a long text wraps from 12rem on; a short one asks for no more than it needs. -->
					<div
						data-slot="sticky-action-bar-note"
						class="me-auto max-w-full min-w-0 text-sm text-(--au-ink-2) tabular-nums @[34rem]:max-w-max @[34rem]:flex-1 @[34rem]:basis-48"
					>
						{@render children()}
					</div>
				{/if}
				<div
					data-slot="sticky-action-bar-actions"
					class="flex max-w-full grow flex-wrap items-center justify-end gap-x-3 gap-y-2 *:max-w-full *:grow @[34rem]:grow-0 @[34rem]:*:flex-none"
				>
					{@render actions()}
				</div>
			</div>
		</div>
	{:else}
		{@render children?.()}
	{/if}
</div>

{#if reserve && !flows}
	<!-- The bar is fixed, so it takes no room; this stands in for it where the
	     bar is pinned: below md, and from there on up to where the bar hides
	     or stands in the flow. -->
	<div
		aria-hidden="true"
		data-slot="sticky-action-bar-reserve"
		class={cn('shrink-0 print:hidden', (from || desktop === 'hidden') && STATIC_FROM[from ?? 'md'].reserve)}
		style:height="{barHeight}px"
	></div>
{/if}
