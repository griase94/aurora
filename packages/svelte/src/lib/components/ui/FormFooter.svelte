<script lang="ts" module>
	/**
	 * The sticky action-bar chrome (I5/R5): pinned to the bottom, opaque, and
	 * padded clear of the iOS home indicator. While the form continues under it,
	 * the content dissolves into the bar, as at StickyActionBar: no line, no
	 * shadow, no blur.
	 *
	 * That last part is why this is a shared constant rather than three careful
	 * copies: EntryFormShell remembered `env(safe-area-inset-bottom)`, InvoiceForm
	 * did not — so on an iPhone the invoice's Speichern sat under the home bar. The
	 * two also disagreed on the edge (`border-hairline` vs `border-border`) and on
	 * the fill (`bg-background` vs `bg-card/95`), i.e. the same bar looked
	 * different depending on which form you were in.
	 *
	 * Its colour is the ground it stands on: the page's, and in a Dialog, Sheet
	 * or Popover that surface's (`--au-pinned-ground`, surfaces-chrome.css). On
	 * a surface that does not say what it paints, name it on the footer itself:
	 * `--au-pinned-fill`. One named further out is another bar's.
	 *
	 * Horizontal padding stays with the callsite: it has to line up with whatever
	 * gutter the surrounding shell uses. The classes only pin the footer: a
	 * footer of your own takes them TOGETHER with `use:stickyFooter`, which
	 * lifts it onto the iOS keyboard, shows the fade only while the form
	 * continues under it, and gives the scroller the clearance that
	 * keeps a field reached with Tab out from under it (WCAG 2.4.11), and
	 * sits it on the tab bar, or flush on the scroller's bottom edge where no
	 * bar is (`--sticky-bottom`; edges.ts restPlaceOf). On a tab bar the home
	 * indicator is the bar's to clear (`--sticky-safe`), and the footer keeps
	 * clear of an action that stands out of the bar (`--sticky-lift`). In a page
	 * that scrolls as a whole all three come from what AppShell publishes.
	 * `<FormFooter sticky>` does both itself. A unit test fails a file that
	 * uses STICKY_FOOTER without `use:stickyFooter`.
	 */
	import { stickyFooter as pinnedFooter } from './sticky-action-bar/edges.js';
	export const stickyFooter = pinnedFooter;
	export const STICKY_FOOTER =
		'sticky bottom-[var(--sticky-bottom,max(0px,var(--au-app-shell-inset-bottom,0px)_-_var(--fab-overhang,0px)))] z-10 chrome-pinned pinned-fade-above [--au-pinned-fill:initial] [--_pinned-page:var(--background)] pb-[calc(max(var(--sticky-safe,env(safe-area-inset-bottom,0px)_-_var(--au-app-shell-inset-bottom,0px)),1rem)_+_var(--sticky-lift,min(var(--fab-overhang,0px),var(--au-app-shell-inset-bottom,0px))))] ' +
		'data-keyboard:bottom-[calc(var(--kb-inset)+var(--sticky-edge,0px))] in-data-keyboard:pb-4 data-keyboard:pb-4 in-[[data-overlay-surface][data-short]]:static in-[[data-overlay-surface][data-short]]:pb-4';
</script>

<script lang="ts">
	import { flushSync, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../utils.js';
	import type { FormMessages } from './form-messages.js';
	import { formMessages } from './form-messages.js';
	import { useMessages } from './_shared/aurora-context.js';
	/**
	 * FormFooter: guardrail primitive.
	 *
	 * Live "Fehlt noch" reason (GateReason) states what's missing; while gaps exist the submit
	 * is `gated` (focusable, announced, never disabled) and pressing it FOCUSES
	 * the first gap instead of submitting: its `target`, or for a gap that is
	 * only a label the first field marked data-missing="true" (merge client AND
	 * server/Zod results into `missing`). Such a press sends no submit event, so
	 * the footer says `formrefuse` on the form, and the smart fields' guard shows
	 * every gap's sentence under its field. The non-field error slot carries network
	 * failures, unique-constraint conflicts, and the Festschreibung race —
	 * a server-side lock rejection should re-render the form read-only with
	 * LockBanner instead.
	 *
	 * `secondary` puts a second action (Cancel, Back) before the submit; the
	 * footer owns the order, the alignment and the phone stacking (`layout`).
	 * With it the DOM order is always secondary, submit, reason, so Tab follows
	 * the inline reading order; the stacked phone layouts reorder with CSS `order`
	 * only. The footer never disables the secondary: `submitting` and the gate
	 * act on the submit alone, so Cancel stays usable while a request runs.
	 *
	 * In the flow of a form (`form-rows`, a Fieldset) it stands one step further
	 * from the last field than two fields from each other: 12 px on top of the
	 * form's gap (form-rhythm.css). In any other parent it brings 24 px of its
	 * own; `class="mt-0"` leaves the distance to the parent.
	 */
	import { Button, BUTTON_FIT_CONTAINER } from './button/index.js';
	import { GateReason } from './gate-line/index.js';
	import { jumpTo, type FormGap } from './field-messages/jump.js';
	import { cn } from '../../utils.js';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	let {
		missing = [],
		nonFieldError,
		submitLabel: submitLabelProp,
		submitting = false,
		sticky = false,
		messages: ownMessages,
		secondary,
		layout: layoutProp,
		submitWidth = 'fill',
		ref = $bindable(null),
		class: className,
		...rest
	}: WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, 'children'>, HTMLDivElement> & {
		/**
		 * The required fields still empty, in the form's order; the footer names them instead of
		 * a disabled submit. A press focuses the first one's `target` (an id or a CSS selector),
		 * whatever kind of field it is. `smartSubmitGuard(form).gaps()` gives such a list. For a
		 * plain label it focuses the first field marked `data-missing="true"`.
		 */
		missing?: readonly (string | FormGap)[];
		/** An error that belongs to no single field (the server refused the whole form), shown above the submit. */
		nonFieldError?: { severity: 'warn' | 'critical'; message: string };
		/** The submit button's words; default: the form family's `submit` ("Save" in English). */
		submitLabel?: string;
		/** The form is on its way: the submit shows its busy state and ignores presses. */
		submitting?: boolean;
		/** Pin the footer to the bottom of a scrolling form (see `STICKY_FOOTER`). */
		sticky?: boolean;
		/** Overrides of this instance's words (the form family). */
		messages?: Partial<FormMessages>;
		/** A second action before the submit (Cancel, Back): a `type="button"` Button the footer lays out; it is never disabled by `submitting` or the gate. Give it from the start: one that comes later draws the submit anew, and a focus on it is lost. */
		secondary?: Snippet;
		/**
		 * How `secondary` and the submit sit below ~28rem of footer width, from there up both
		 * sit on one line, secondary then submit, end-aligned, with what is missing before them
		 * or, where the three do not fit, on a line of its own above: `stack` full width, submit on
		 * top; `stack-reverse` full width, secondary on top; `inline` side by side, the submit
		 * taking the rest of the line. Default: `inline` when `sticky` (two stacked buttons
		 * pinned over a phone take too much of it), else `stack`. Without `secondary` it has
		 * no effect.
		 */
		layout?: 'inline' | 'stack' | 'stack-reverse';
		/**
		 * How wide a submit without a `secondary` is. `fill`: the whole footer while that is no
		 * wider than a form (`--au-page-width-form`, 40rem), so it ends on the fields' line; in a
		 * wider one its label's width, at least 12rem, at the end. What is missing stands on a line of its own above
		 * it. `label`: from ~28rem of footer width as wide as its label, at the start, with the
		 * reason beside it.
		 */
		submitWidth?: 'fill' | 'label';
	} = $props();
	const t = useMessages(formMessages, () => ownMessages);
	const submitLabel = $derived(submitLabelProp ?? t.submit);
	const layout = $derived(layoutProp ?? (sticky ? 'inline' : 'stack'));

	const missingId = $props.id();

	// From the press to the click the reason above the submit keeps its height. The press takes
	// the focus from the last field; where that closes its gap, the line would go and the submit
	// move up from under the pointer: no click, nothing sent. Under a finger the focus moves
	// after the lift, so it holds a moment longer.
	let reasonLine = $state<HTMLElement>();
	let heldHeight = $state(0);
	let letGo: ReturnType<typeof setTimeout> | undefined;
	function holdReason(): void {
		clearTimeout(letGo);
		heldHeight = reasonLine?.offsetHeight ?? 0;
		const lifted = new AbortController();
		for (const end of ['pointerup', 'pointercancel'])
			window.addEventListener(
				end,
				() => {
					lifted.abort();
					letGo = setTimeout(() => (heldHeight = 0), 400);
				},
				{ signal: lifted.signal }
			);
	}

	function onSubmitClick(e: MouseEvent): void {
		if (missing.length === 0) return;
		e.preventDefault();
		const submit = e.currentTarget as HTMLButtonElement;
		const form = submit.closest('form');
		form?.dispatchEvent(new CustomEvent('formrefuse'));
		// What the refusal changes is on the page before focus moves: a summary above
		// the field would push it away afterwards. A list the page last read at a press
		// may be out of date; read again and empty, this press sends.
		flushSync();
		const first = missing[0];
		if (first === undefined) return form?.requestSubmit(submit);
		if (typeof first === 'object' && jumpTo(first.target)) return;
		form?.querySelector<HTMLElement>('[data-missing="true"]')?.focus();
	}
</script>

{#snippet submitButton(cls = '')}
	<!-- Never disabled for an incomplete form. Gated while something is
	     missing (the reason says what), the click jumps to the gap;
	     `submitting` is the request in flight. -->
	<Button
		type="submit"
		size="cta"
		class={cls}
		loading={submitting}
		messages={{ pending: t.submitting }}
		gated={missing.length > 0}
		aria-describedby={missing.length > 0 ? missingId : undefined}
		onpointerdown={holdReason}
		onclick={onSubmitClick}
	>
		{submitting ? t.submitting : submitLabel}
	</Button>
{/snippet}

{#snippet reason(cls = '')}
	<!-- An empty (still mounted) live region leaves the flex flow: no blank line, no
	     row gap beside the buttons (a negative margin cannot cancel a wrapped line's gap). -->
	<div
		bind:this={reasonLine}
		class={cn('min-w-0', !heldHeight && 'empty:absolute', cls)}
		style:min-height={heldHeight ? `${heldHeight}px` : undefined}
		aria-live="polite"
		aria-atomic="true"
	>
		{#if missing.length > 0}
			<GateReason id={missingId} live={false} data-testid="form-footer-missing">
				{t.missing} {missing.map((gap) => (typeof gap === 'string' ? gap : gap.label)).join(', ')}
			</GateReason>
		{/if}
	</div>
{/snippet}

{#snippet body()}
	<!-- A size container has no width of its own. In a parent as wide as its content (a
	     flex row, a popover) the intrinsic size stands in, or the submit breaks into
	     single letters. It is also the least the footer asks of a grid track or a flex
	     item without `min-w-0`, so it is no more than the buttons need. -->
	{#if nonFieldError}
		<!-- Edge, icon and message: the two severities differ by glyph
		     too, never by hue alone (forced colours paint both boxes alike). -->
		<div
			role="alert"
			data-severity={nonFieldError.severity}
			class={'flex items-start gap-2 rounded-surface border px-3 py-2 text-body font-medium ' +
				(nonFieldError.severity === 'critical'
					? 'border-severity-critical-edge bg-severity-critical-tint text-severity-critical-on-tint'
					: 'border-severity-warn-edge bg-severity-warn-tint text-severity-warn-on-tint')}
		>
			{#if nonFieldError.severity === 'critical'}
				<CircleAlert class="icon-md mt-0.5 shrink-0" aria-hidden="true" />
			{:else}
				<TriangleAlert class="icon-md mt-0.5 shrink-0" aria-hidden="true" />
			{/if}
			<span class="min-w-0">{nonFieldError.message}</span>
		</div>
	{/if}

	{#if secondary}
		<!-- Secondary + submit + reason in one container-query row (C-RESP-1):
		     from @md the reason takes the start edge and the buttons the end
		     edge; below it `layout` decides. The two buttons wrap as one, so
		     where the three do not fit the reason has the line above them.
		     DOM order is the inline reading order; `stack` moves the submit (and
		     its reason) above the secondary with CSS order only. -->
		<div class="@container [contain-intrinsic-inline-size:min(15rem,100vw_-_6rem)]">
			<div
				class={cn(
					BUTTON_FIT_CONTAINER,
					layout === 'inline'
						? 'flex flex-wrap items-center justify-end gap-x-3 gap-y-2'
						: 'flex flex-col items-stretch gap-2 @md:flex-row @md:flex-wrap @md:items-center @md:justify-end @md:gap-x-3'
				)}
				data-layout={layout}
				data-testid="form-footer-actions"
			>
				<div class="contents @md:flex @md:max-w-full @md:flex-wrap @md:items-center @md:justify-end @md:gap-x-3 @md:gap-y-2">
					<div
						data-slot="form-footer-secondary"
						class={cn(
							'flex max-w-full gap-2',
							// Alone on its line it fills it; beside the submit the 999 there
							// leaves it next to nothing to grow by.
							layout === 'inline'
								? 'grow flex-wrap justify-end *:grow @md:grow-0 @md:*:grow-0'
								: 'flex-col items-stretch @md:flex-row',
							layout === 'stack' && 'order-3 @md:order-none'
						)}
					>
						{@render secondary()}
					</div>
					<!-- At rest the basis is the label, so the row wraps before a word
					     breaks. Busy, the basis is 0 and the Button's locked width stands
					     in: the longer busy label wraps inside it, the row stays put. -->
					{@render submitButton(
						layout === 'inline'
							? cn('grow-[999] @md:grow-0', submitting && 'basis-0 @md:basis-auto')
							: layout === 'stack'
								? 'order-1 @md:order-none'
								: undefined
					)}
				</div>
				{@render reason(
					cn(
						'@md:order-first @md:flex-1 @md:basis-48',
						layout === 'inline' && 'order-first basis-full',
						layout === 'stack' && 'order-2'
					)
				)}
			</div>
		</div>
	{:else if submitWidth === 'fill'}
		<!-- The commit alone: it fills the footer up to a form's width (PageShell's
		     `form`), so it ends on the fields' line; on a wider page it stands at the
		     end. Its reason is a line of its own above it, no wider than a form
		     either: there it wraps, and its lines start on one edge. The live region stays
		     mounted and only its text comes and goes, so screen readers announce the
		     change. --_fill: the whole line while the footer is no wider than a form,
		     else nothing. No container query can read that width: it is the app's. -->
		<div class="@container [contain-intrinsic-inline-size:min(12rem,100vw_-_6rem)]">
			<div
				class={cn(
					BUTTON_FIT_CONTAINER,
					'flex flex-col items-end gap-2 [--_fill:clamp(0px,calc((var(--au-page-width-form,40rem)_+_1px_-_100cqi)_*_9999),100%)]'
				)}
				data-submit-width="fill"
			>
				{@render reason('min-w-(--_fill) max-w-[min(var(--au-page-width-form,40rem),100%)]')}
				{@render submitButton('min-w-[max(min(12rem,100%),var(--_fill))]')}
			</div>
		</div>
	{:else}
		<!-- `submitWidth="label"`: the reason beside the commit from @md, under it in
		     a narrower form, where the submit is as wide as the fields. -->
		<div class="@container [contain-intrinsic-inline-size:min(12rem,100vw_-_6rem)]">
			<div
				class={cn(
					BUTTON_FIT_CONTAINER,
					'flex flex-col items-stretch gap-1.5 @md:flex-row @md:flex-wrap @md:items-center @md:gap-x-3'
				)}
				data-submit-width="label"
			>
				{@render submitButton()}
				{@render reason()}
			</div>
		</div>
	{/if}
{/snippet}

{#if sticky}
	<div
		bind:this={ref}
		data-slot="form-footer"
		data-testid="form-footer"
		class={cn('flex flex-col gap-3 pt-4', STICKY_FOOTER, className)}
		use:stickyFooter
		{...rest}
	>
		{@render body()}
	</div>
{:else}
	<div
		bind:this={ref}
		data-slot="form-footer"
		data-testid="form-footer"
		class={cn('mt-(--_footer-gap,1.5rem) flex flex-col gap-3', className)}
		{...rest}
	>
		{@render body()}
	</div>
{/if}
