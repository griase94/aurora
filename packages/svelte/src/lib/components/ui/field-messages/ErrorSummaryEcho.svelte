<script lang="ts" module>
	export interface ErrorSummaryEchoProps {
		/** How many gaps the ErrorSummary lists; the line counts the same. */
		count?: number;
		/** A sentence of the caller's own, for a refusal the summary cannot list (a failed send). */
		text?: string;
		'data-testid'?: string;
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * ErrorSummaryEcho: the submit row's one line after a refused submit. Before a submit, the gate line under a form names what
	 * is still missing, in amber. Once a submit is refused, the ErrorSummary at
	 * the top of the form lists every gap in the critical Tone; an amber gate
	 * beside it named only the first group, so the two disagreed („Fehlt noch:
	 * Name, E-Mail und IBAN." beside „Noch 8 Sachen"). This line replaces the
	 * gate: the same count, the same Tone, and where the list is.
	 *
	 * Anatomy: the gate line's own (field radius, 1px edge, 12/600, a 16px icon
	 * first), so the submit row keeps its height and only the Tone changes. Its
	 * icon is the summary's octagon.
	 * Not a live region: the summary announces the refusal, once. A sentence
	 * that wraps is balanced, so no last line holds two words (polish:
	 * „… steht / oben dran.“ at 390).
	 */
	import OctagonAlertIcon from '@lucide/svelte/icons/octagon-alert';
	import { getFieldMessages } from './messages.js';

	let { count = 0, text, 'data-testid': testId, class: className }: ErrorSummaryEchoProps = $props();

	const messages = getFieldMessages();
	const shown = $derived(text ?? messages.summaryEcho(count));
</script>

<p
	data-slot="error-summary-echo"
	data-testid={testId}
	class={[
		'flex items-center gap-1.5 rounded-(--field-radius,var(--au-radius-control)) border border-severity-critical-edge bg-severity-critical-tint px-3 py-2 text-xs leading-snug font-semibold text-severity-critical-on-tint forced-colors:border-[CanvasText]',
		className
	]}
>
	<OctagonAlertIcon class="size-4 shrink-0" aria-hidden="true" /><span class="text-balance">{shown}</span>
</p>
