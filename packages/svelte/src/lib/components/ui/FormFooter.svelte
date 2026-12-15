<script lang="ts" module>
	/**
	 * The sticky action-bar chrome (I5/R5) — pinned to the bottom, hairline top
	 * edge, opaque so the form scrolls UNDER it, and padded clear of the iOS home
	 * indicator.
	 *
	 * That last part is why this is a shared constant rather than three careful
	 * copies: EntryFormShell remembered `env(safe-area-inset-bottom)`, InvoiceForm
	 * did not — so on an iPhone the invoice's Speichern sat under the home bar. The
	 * two also disagreed on the edge (`border-hairline` vs `border-border`) and on
	 * the fill (`bg-background` vs `bg-card/95`), i.e. the same bar looked
	 * different depending on which form you were in.
	 *
	 * Horizontal padding stays with the callsite: it has to line up with whatever
	 * gutter the surrounding shell uses. The classes only pin the footer: a
	 * footer of your own takes them TOGETHER with `use:stickyFooter`, which
	 * lifts it onto the iOS keyboard, raises its edge onto --elev-3 only while
	 * the form continues under it, and gives the scroller the clearance that
	 * keeps a field reached with Tab out from under it (WCAG 2.4.11), and
	 * sits it on the tab bar where the shell's bottom padding is taller than
	 * the bar (`--sticky-overhang`), or flush on the scroller's bottom edge
	 * where no bar is (`--sticky-bottom`; edges.ts restOverhang).
	 * `<FormFooter sticky>` does both itself. A unit test fails a file that
	 * uses STICKY_FOOTER without `use:stickyFooter`.
	 */
	import { stickyFooter as pinnedFooter } from './sticky-action-bar/edges.js';
	export const stickyFooter = pinnedFooter;
	export const STICKY_FOOTER =
		'sticky bottom-[calc(var(--sticky-bottom,0px)_-_var(--sticky-overhang,0px))] z-10 border-t border-transparent bg-background pb-[calc(max(env(safe-area-inset-bottom),1rem)+var(--sticky-overhang,0px))] ' +
		'transition-[box-shadow,border-color] duration-(--dur-fast) ease-out data-scrolled:border-hairline data-scrolled:shadow-elev-3 ' +
		'data-keyboard:bottom-(--kb-inset) data-keyboard:pb-4';
</script>

<script lang="ts">
	import type { FormMessages } from './form-messages.js';
	import { formMessages } from './form-messages.js';
	import { useMessages } from './_shared/aurora-context.js';
	/**
	 * FormFooter: guardrail primitive.
	 *
	 * Live "Fehlt noch" reason (GateReason) states what's missing; while gaps exist the submit
	 * is `gated` (focusable, announced, never disabled) and pressing it FOCUSES
	 * the first gap instead of submitting. Consumers
	 * mark gap fields with data-missing="true" (merge client AND server/Zod
	 * results into `missing`). The non-field error slot carries network
	 * failures, unique-constraint conflicts, and the Festschreibung race —
	 * a server-side lock rejection should re-render the form read-only with
	 * LockBanner instead.
	 */
	import { Button } from './button/index.js';
	import { GateReason, GATED_ACTION_ROW } from './gate-line/index.js';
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
	}: {
		/** The required fields still empty, by label; the footer names them instead of a disabled submit. */
		missing?: string[];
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
	} = $props();
	const t = useMessages(formMessages, () => ownMessages);
	const submitLabel = $derived(submitLabelProp ?? t.submit);

	const missingId = $props.id();

	function onSubmitClick(e: MouseEvent): void {
		if (missing.length === 0) return;
		e.preventDefault();
		const form = (e.currentTarget as HTMLElement).closest('form');
		form?.querySelector<HTMLElement>('[data-missing="true"]')?.focus();
	}
</script>

{#snippet body()}
	{#if nonFieldError}
		<!-- Edge, icon and message: the two severities differ by glyph
		     too, never by hue alone (forced colours paint both boxes alike). -->
		<div
			role="alert"
			data-severity={nonFieldError.severity}
			class={'flex items-start gap-2 rounded-control border px-3 py-2 text-sm font-medium ' +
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

	<!-- The gated commit and its reason: beside it from `sm`, under it on a
	     phone (GATED_ACTION_ROW). The live region stays mounted and only its
	     text comes and goes, so screen readers announce the change. -->
	<div class={GATED_ACTION_ROW}>
		<!-- Never disabled for an incomplete form. Gated while something is
		     missing (the reason says what), the click jumps to the gap;
		     `submitting` is the request in flight. -->
		<Button
			type="submit"
			size="cta"
			loading={submitting}
			gated={missing.length > 0}
			aria-describedby={missing.length > 0 ? missingId : undefined}
			onclick={onSubmitClick}
		>
			{submitting ? t.submitting : submitLabel}
		</Button>
		<div class="min-w-0" aria-live="polite" aria-atomic="true">
			{#if missing.length > 0}
				<GateReason id={missingId} live={false} data-testid="form-footer-missing">
					{t.missing} {missing.join(', ')}
				</GateReason>
			{/if}
		</div>
	</div>
{/snippet}

{#if sticky}
	<div
		class={cn('flex flex-col gap-3 pt-4', STICKY_FOOTER)}
		data-testid="form-footer"
		use:stickyFooter
	>
		{@render body()}
	</div>
{:else}
	<div class="mt-6 flex flex-col gap-3" data-testid="form-footer">
		{@render body()}
	</div>
{/if}
