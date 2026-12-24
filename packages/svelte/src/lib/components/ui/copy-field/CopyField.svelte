<!--
	CopyField — one value, one click, into the bank form.

	EXTRACTED from the Überweisungs-Werkstatt rather than rebuilt: the page had
	already earned the details that matter, and they are preserved here —
	the copy→check morph (1.6 s, with „Kopiert“ in place of the
	label), the reserved slots so nothing shifts when it morphs, and the
	"{Label} kopieren" accessible name.

	THE ANNOUNCEMENT LIVES OUTSIDE. A screen reader needs ONE live region per
	page, not one per field: N regions would either be ignored or read over each
	other. So this component reports via `onCopied(label, button)` and the page
	hosts a single `CopyAnnouncer`. That split is the whole reason the announcer is a
	sibling component and not baked in here.

	`disabled` is a real state, not an absence: the Werkstatt shows a disabled
	"IBAN fehlt" field so the bank-form order stays intact and the gap is
	visible where the value would have been.
-->
<script lang="ts" module>
	import type { CopyMessages } from './messages.js';
	import { cn } from '../../../utils.js';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';

	export interface CopyFieldProps {
		/** Overrides of this instance's words (the copy family). */
		messages?: Partial<CopyMessages>;
		/** The visible label, and the basis of the accessible name. */
		label: string;
		/** What actually lands on the clipboard. */
		value: string;
		/** testid suffix — `copy-{field}` / `copy-{field}-disabled`. */
		field: string;
		/** Nothing to copy (e.g. no IBAN on file). Renders the gap, not a hole. */
		disabled?: boolean;
		/**
		 * `chip` (default): a field-height button that carries the label. `icon`:
		 * a square icon button for a row that already shows the value and its
		 * label (a bank-form table): same copy→check morph and `{label} kopieren`
		 * name, no visible text.
		 */
		display?: 'chip' | 'icon';
		/**
		 * Fires with the label once the value is on the clipboard. The second
		 * argument is the button that copied: hand both to
		 * `CopyAnnouncer.announce`, so the message is heard inside a modal too.
		 */
		onCopied?: (label: string, button?: HTMLButtonElement) => void;
		/** Fires when the clipboard refused (permissions, insecure context). */
		onError?: (label: string) => void;
		/** Fires when `copied` changes (the click's copied state and its end). */
		onCopiedChange?: (copied: boolean) => void;
		/**
		 * Bindable: true while the copied state shows (check and „Kopiert“).
		 * A click sets it for MORPH_MS; a caller that sets it holds it, the way
		 * Button's `loading` is held (the Handbook's Copied specimen).
		 */
		copied?: boolean;
		class?: string;
	}

	/**
	 * How long the check and „Kopiert“ stay before morphing back (1.6 s). CopyAnnouncer clears its message after the same time, so what is
	 * said and what is shown end together.
	 */
	export const MORPH_MS = 1600;
</script>

<script lang="ts">
	import { copyMessages } from './messages.js';
	import { useMessages } from '../_shared/aurora-context.js';
	let {
		label,
		value,
		field,
		disabled = false,
		display = 'chip',
		onCopied,
		onError,
		copied = $bindable(false),
		onCopiedChange,
		class: className,
		messages: ownMessages,
	}: CopyFieldProps = $props();
	const t = useMessages(copyMessages, () => ownMessages);

	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy(e: MouseEvent & { currentTarget: HTMLButtonElement }) {
		if (disabled) return;
		// `currentTarget` is empty again after the await.
		const button = e.currentTarget;
		try {
			await navigator.clipboard.writeText(value);
		} catch {
			onError?.(label);
			return;
		}
		// A second copy while the check shows only restarts its timer: no change to report.
		if (!copied) {
			copied = true;
			onCopiedChange?.(true);
		}
		onCopied?.(label, button);
		clearTimeout(timer);
		timer = setTimeout(() => {
			copied = false;
			onCopiedChange?.(false);
		}, MORPH_MS);
	}
</script>

<button
	type="button"
	onclick={copy}
	{disabled}
	data-testid={disabled ? `copy-${field}-disabled` : `copy-${field}`}
	data-copied={copied ? 'true' : undefined}
	aria-label={disabled ? t.nothingToCopy(label) : t.copy(label)}
	class={cn(
		// A member of the field family („CopyField at field height"), so it wears the family's anatomy rather than a pill's:
		// the md control height (it grows with a value that wraps), the control
		// radius, the field edge with its one hover step (the hairline edge was about 1.1:1 in Light and hover only recoloured the text),
		// the filled off look of a Button for disabled (the field's well is the page's own ground in Dark, so the box was gone), and the 2px focus outline at a 2px gap.
		display === 'icon'
			? // The value and its label already sit in the row, so the button is
				// just the glyph: no ground until hovered, like a ghost icon Button,
				// on the md control token: 44px, 40px inside a row scope.
				'inline-flex size-control-md items-center justify-center rounded-control transition-[color,background-color] duration-(--dur-fast) ease-(--ease-out)'
			: // One line fills the control height; a value that wraps keeps that
				// same room above and below, and the glyph stays on its first line.
				'inline-flex min-h-control-md max-w-full items-start gap-1.5 rounded-control border border-field-edge bg-card px-3 py-[calc((var(--au-control-h-md)_-_1lh)/2_-_1px)] text-body font-medium transition-[color,border-color] duration-(--dur-fast) ease-(--ease-out)',
		'focus-visible:focus-ring',
		disabled
			? display === 'icon'
				? 'cursor-not-allowed text-ink-500'
				: 'cursor-not-allowed border-(--au-disabled-edge) bg-(--au-disabled-fill) text-ink-500'
			: display === 'icon'
				? 'text-ink-700 hover:bg-muted hover:text-ink-900'
				: 'text-ink-700 hover:border-field-edge-hover hover:text-ink-900',
		className
	)}
>
	<!--
		The slot is a fixed size so the morph never nudges the label, and BOTH
		glyphs live in it at once, stacked. An `{#if}` swap POPS, which on a 14px
		glyph reads as a flicker rather than as a state change; these cross-fade
		instead — opacity + scale + a touch of blur at the house values
		(0.6 / 2px / --dur-fast), deliberately gentler than better-ui's 0.25/4px
		because the glyph is small and the language is restrained.

		Motion is never the only channel: the colour still changes, and the page's
		CopyAnnouncer says it out loud.
	-->
	<span class="relative grid h-[1lh] w-3.5 shrink-0 place-items-center" aria-hidden="true">
		<span
			class={cn(
				'absolute inset-0 grid place-items-center transition-[opacity,scale,filter] duration-(--dur-fast) ease-(--ease-out) motion-reduce:transition-none',
				copied ? 'scale-[0.6] opacity-0 blur-[2px]' : 'scale-100 opacity-100 blur-none'
			)}
		>
			<Copy class={cn('size-3.5', disabled ? 'text-ink-300' : 'text-ink-500')} />
		</span>
		<span
			class={cn(
				'absolute inset-0 grid place-items-center transition-[opacity,scale,filter] duration-(--dur-fast) ease-(--ease-out) motion-reduce:transition-none',
				copied ? 'scale-100 opacity-100 blur-none' : 'scale-[0.6] opacity-0 blur-[2px]'
			)}
		>
			<Check class="size-3.5 text-severity-success" />
		</span>
	</span>
	<!-- The label and „Kopiert“ share one grid cell, so the button is as wide
	     as the longer of the two and nothing moves when they swap („Kopiert“ for 1.6 s). They cross-fade like the glyphs. Both start at
	     the cell's start, so the short word sits beside its check instead of
	     in the middle of a long IBAN's width. Tabular
	     figures: an IBAN or an amount label matches the tabular IBAN fields
	     it is copied into. -->
	{#if display === 'chip'}<span class="grid min-w-0 justify-items-start text-start tabular-nums [overflow-wrap:anywhere]" aria-hidden="true">
		<span
			class={cn(
				'col-start-1 row-start-1 transition-opacity duration-(--dur-fast) ease-(--ease-out) motion-reduce:transition-none',
				copied && 'opacity-0'
			)}>{label}</span
		>
		<span
			class={cn(
				'col-start-1 row-start-1 text-severity-success-text transition-opacity duration-(--dur-fast) ease-(--ease-out) motion-reduce:transition-none',
				!copied && 'opacity-0'
			)}
			data-slot="copy-field-copied">{t.copied}</span
		>
	</span>{/if}
</button>
