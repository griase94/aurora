<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { HeadingLevel, WithElementRef } from '../../../utils.js';
	import type { OverlayBackProps } from '../overlay/back.svelte.js';
	import type { OverlayDismissDetails, OverlayInitialFocus } from '../overlay/types.js';
	import type { OverlayMessages } from '../close-button/messages.js';
	import type { HeadLeadProps } from '../overlay/HeadLead.svelte';
	import { useAurora } from '../_shared/aurora-context.js';

	/**
	 * Navigate OUT of an open sheet. `replaceState` consumes the sheet's own
	 * history entry, so the destination replaces it instead of leaving a sheet
	 * the Back button would re-open.
	 *
	 * Call it during component initialisation: it reads the AuroraContext
	 * router there and returns the function that navigates.
	 */
	export function useNavigateFromSheet(): (href: string) => void {
		const { router } = useAurora();
		return (href) => void router.goto(href, { replaceState: true });
	}

	/**
	 * The named way out besides Esc, the scrim, the drag and Back (none of
	 * which a voice-control, switch or screen-reader user on a phone can
	 * name): `always` shows the X at the inline end of the title line;
	 * `focus` keeps the same X visually hidden until keyboard focus reaches it.
	 */
	export type BottomSheetCloseButton = 'always' | 'focus';

	/**
	 * The old spelling of {@link BottomSheetCloseButton}: `button` is `always`.
	 * @deprecated Use `BottomSheetCloseButton`.
	 */
	export type BottomSheetDismiss = 'button' | 'focus';
	/**
	 * The old default of `dismiss`.
	 * @deprecated Drop it; `closeButton` defaults to `always`.
	 */
	export const BOTTOM_SHEET_DISMISS: BottomSheetDismiss = 'button';

	export type BottomSheetProps = Omit<
		WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLElement>,
		'title' | 'children'
	> &
		OverlayBackProps &
		HeadLeadProps & {
			/** Open state; bindable. */
			open?: boolean;
			/** Called when the sheet opens or closes. */
			onOpenChange?: (open: boolean) => void;
			/** The person dismissed it, and how; fires before `onOpenChange(false)`, once per open cycle (again after a controlled `open` refused the close). */
			onDismiss?: (details: OverlayDismissDetails) => void;
			/** Heading and accessible name. (Omits the native `title` attribute.) */
			title: string;
			/** A sentence under the title; with `srOnlyHeader` it is read by screen readers only. */
			description?: string;
			/** Title level; default 2. */
			titleLevel?: HeadingLevel;
			/** Title and description for screen readers only; `icon` and `leading` are not drawn then. */
			srOnlyHeader?: boolean;
			/** The named close X: `always` visible (default) or shown on keyboard `focus`. */
			closeButton?: BottomSheetCloseButton;
			/** Overrides of this instance's words (the overlay family). */
			messages?: Partial<OverlayMessages>;
			/** Portal target; default the overlay portal in effect. `null` renders in place. */
			portal?: HTMLElement | null;
			/** Where focus lands on open; default `auto` (the first choice under a fine pointer, the title under a coarse one). */
			initialFocus?: OverlayInitialFocus;
			/** Where focus returns on close when the opener is gone, disabled or hidden; default the opener. */
			returnFocus?: () => HTMLElement | null;
			/** The choices: tiles or rows that act on press. */
			children: Snippet;
			/**
			 * Deprecated alias, still mapped: a getter for the open state (a
			 * router state flag the caller owns). Back is then the caller's
			 * history entry; a dismissal goes Back over it when the router has
			 * one on top, else calls `onclose`, else clears the router's state.
			 * Use `open` (bindable) with `onOpenChange`, or `historyEntry`.
			 * @deprecated Use `open` (bindable) with `onOpenChange`, or `historyEntry`.
			 */
			isOpen?: () => boolean;
			/**
			 * Deprecated alias, still mapped: with `isOpen`, the close when the
			 * router has no entry of its own on top; otherwise it is called as
			 * `onOpenChange(false)` would be. Use `onOpenChange` or `onDismiss`.
			 * @deprecated Use `onOpenChange` or `onDismiss`.
			 */
			onclose?: () => void;
			/**
			 * Deprecated alias, still mapped: `button` is `closeButton="always"`,
			 * `focus` is `closeButton="focus"`.
			 * @deprecated Use `closeButton`.
			 */
			dismiss?: BottomSheetDismiss;
			/**
			 * Deprecated alias, still mapped: a no-op; the sheet arrives on the spring.
			 * @deprecated Drop it; the sheet arrives on the spring.
			 */
			motion?: 'spring' | 'overshoot';
			/**
			 * Deprecated alias, still mapped: `{ to }` portals there, `{ disabled: true }` renders in place.
			 * @deprecated Use `portal`.
			 */
			portalProps?: { to?: string | HTMLElement | null; disabled?: boolean };
			/**
			 * Deprecated alias, still mapped: spread on the surface; pass the props
			 * (and `ref`, `class`) to BottomSheet itself.
			 * @deprecated Use the props on BottomSheet itself.
			 */
			contentProps?: Record<string, unknown>;
		};
</script>

<!--
@component
A titled list of choices that act on press (a create menu, "More", an
action sheet), on the bottom side of a Sheet: the same surface, grabber,
drag, Back and focus rules as `Sheet side="bottom"`, with a header built from
`title` and `description` and no footer. For content with its own footer act
use `Sheet side="bottom"`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { cn } from '../../../utils.js';
	import * as Sheet from '../sheet/index.js';
	import SheetContent from '../sheet/sheet-content.svelte';
	import { setSheetPreset } from '../sheet/preset.js';
	import { warnOnce } from '../dialog/context.js';
	import { closeOverRouterEntry, takePortalProps } from './legacy.js';

	let {
		ref = $bindable(null),
		class: className,
		open = $bindable(false),
		onOpenChange,
		onDismiss,
		title,
		description,
		icon,
		tone,
		leading,
		titleLevel = 2,
		srOnlyHeader = false,
		closeButton,
		messages,
		portal,
		initialFocus,
		returnFocus,
		closeOnBack,
		historyEntry,
		children,
		isOpen,
		onclose,
		dismiss: legacyDismissMode,
		motion,
		portalProps,
		contentProps,
		...restProps
	}: BottomSheetProps = $props();

	const passedPortalProps = takePortalProps();
	const { router } = useAurora();

	if (DEV) {
		$effect(() => {
			const warn = (name: string, instead: string) =>
				warnOnce(`Aurora: BottomSheet \`${name}\` is deprecated: ${instead}`);
			if (isOpen) warn('isOpen', 'use `bind:open` with `onOpenChange`, or `historyEntry`.');
			if (onclose) warn('onclose', 'use `onOpenChange` or `onDismiss`.');
			if (legacyDismissMode !== undefined) warn('dismiss', 'use `closeButton` (`button` is `always`).');
			if (motion !== undefined) warn('motion', 'drop it; the sheet arrives on the spring.');
			if (portalProps !== undefined) warn('portalProps', 'use `portal={target}` (or `portal={null}` to render in place).');
			if (contentProps !== undefined) warn('contentProps', 'pass the props to BottomSheet itself.');
		});
	}

	/** The old getter contract: the caller owns the open state and its history entry. */
	const legacy = $derived(isOpen !== undefined);
	setSheetPreset('bottom-sheet');
	const shown = $derived(isOpen ? isOpen() : open);
	const closeMode = $derived<BottomSheetCloseButton>(
		closeButton ?? (legacyDismissMode === 'focus' ? 'focus' : 'always'),
	);
	// Handed to Sheet.Content as it is: a selector `to` resolves when the sheet opens.
	const legacyPortalProps = $derived(portal !== undefined ? undefined : (portalProps ?? passedPortalProps?.()));

	/** The old dismissal: Back over the caller's entry, once. */
	function legacyClose(): void {
		// Only pop history when the caller still owns the top entry, so a double
		// dismiss (Esc + drag, or Back + close) never runs history.back() twice.
		if (!isOpen?.()) return;
		closeOverRouterEntry(router, onclose);
	}

	function setShown(next: boolean): void {
		if (legacy) {
			if (!next) legacyClose();
			return;
		}
		open = next;
	}
</script>

<Sheet.Root
	bind:open={() => shown, setShown}
	onOpenChange={(next) => {
		if (legacy) return;
		onOpenChange?.(next);
		if (!next) onclose?.();
	}}
>
	<SheetContent
		bind:ref
		side="bottom"
		size="md"
		data-preset="bottom-sheet"
		{onDismiss}
		{messages}
		{portal}
		portalProps={legacyPortalProps}
		{initialFocus}
		{returnFocus}
		closeOnBack={legacy ? false : closeOnBack}
		historyEntry={legacy ? undefined : historyEntry}
		class={cn(
			closeMode === 'focus' &&
				'[&_[data-overlay-close]:not(:focus-visible)]:sr-only [&>[data-slot=sheet-close-anchor]:not(:has(:focus-visible))]:before:hidden',
			className
		)}
		{...contentProps}
		{...restProps}
	>
		<Sheet.Header {...srOnlyHeader ? { class: 'sr-only' } : { icon, tone, leading }}>
			<Sheet.Title level={titleLevel}>{title}</Sheet.Title>
			{#if description}
				<Sheet.Description>{description}</Sheet.Description>
			{/if}
		</Sheet.Header>
		{#if srOnlyHeader && closeMode === 'always'}
			<!-- The X keeps its row when the header is for screen readers only. -->
			<div aria-hidden="true" class="h-13 shrink-0"></div>
		{/if}
		<!-- A list longer than the sheet scrolls under the title, so the title,
		     the grabber and the X stay. The choices bring their own padding; the
		     4px at the top are room for the focus ring of the first one. -->
		<Sheet.Body class="-mt-1 gap-0 p-0 pt-1 pb-[max(env(safe-area-inset-bottom),1rem)]">
			{@render children()}
		</Sheet.Body>
	</SheetContent>
</Sheet.Root>
