<script lang="ts" module>
	import type { ConfirmMessages } from './inline-confirm/messages.js';
	import type { OverlayMessages } from './close-button/messages.js';
	import type { ComponentProps, Snippet } from 'svelte';
	import type * as DialogNS from './dialog/index.js';

	/**
	 * `warn` — reversible or recoverable, but worth a beat („Alle Geräte abmelden").
	 * `critical` — irreversible: the row, the year or the person's data is gone
	 *              for good. Pairs with `typedConfirm` in practice.
	 */
	export type ConfirmSeverity = 'warn' | 'critical';

	/**
	 * What the confirm BUTTON does, a separate question from how bad the
	 * consequence is. `critical` destroys or seals something; `success`
	 * completes something good and final („als bezahlt markieren“). `danger`
	 * and `safe` are the deprecated names of the two. `primary` is the safe way
	 * forward when the risky act sits elsewhere in the dialog (the leave guard:
	 * „Entwurf behalten und gehen", with „verwerfen" as its own link): the act
	 * wears the page's one pink gesture and the badge keeps the severity's
	 * tone, so the warning stays on the icon.
	 */
	export type ConfirmVariant = 'critical' | 'success' | 'primary' | 'danger' | 'safe';

	/**
	 * Severity → act, when the caller says nothing: an irreversible confirm
	 * commits on the solid critical fill, a recoverable one on the warn tint,
	 * so „Alle Geräte abmelden“ wears its amber badge's tone and does not read
	 * like a deletion. `confirmVariant` overrides the act (`success` is always
	 * the callsite's explicit decision), and the badge always wears the act's
	 * tone: one rule, so badge and button never argue.
	 */
	const CONFIRM_VARIANT_BY_SEVERITY: Record<ConfirmSeverity, 'critical' | 'warn-subtle'> = {
		critical: 'critical',
		warn: 'warn-subtle'
	};
	/** The confirm button's emphasis and tone for each act. */
	const ACT_BUTTON = {
		critical: { variant: 'primary', tone: 'critical' },
		'warn-subtle': { variant: 'secondary', tone: 'warn' },
		success: { variant: 'primary', tone: 'success' },
		primary: { variant: 'primary', tone: 'neutral' }
	} as const;

	/** „§ 147 AO“: the section sign never ends a line apart from its number. */
	export function glueSection(s: string): string;
	export function glueSection(s: string | undefined): string | undefined;
	export function glueSection(s: string | undefined): string | undefined {
		return s?.replace(/(§§?) (?=\d)/g, '$1\u00a0');
	}

	export interface ConfirmDialogProps {
		/** Overrides of this instance's words (the confirm and overlay families). */
		messages?: Partial<ConfirmMessages & OverlayMessages>;
		/** Whether the dialog is open; bindable. */
		open?: boolean;
		/** The question, as the dialog's heading and accessible name („Auslage ablehnen?“). */
		title: string;
		/**
		 * Half a line under the title, for the confirms whose title alone does not
		 * say which regime they belong to („Unwiderruflich · Art. 17 DSGVO"). It
		 * is a CLASSIFICATION, not a second consequence sentence — the consequence
		 * has its own field and its own place below.
		 */
		subtitle?: string;
		/** What will happen, in one sentence, before anything happens. */
		consequence: string;
		/** `critical` (default) for an act that destroys or cannot be undone, `warn` for one that can; it picks the confirm button and the head's tint. */
		severity?: ConfirmSeverity;
		/** Overrides the severity default. See {@link ConfirmVariant}. */
		confirmVariant?: ConfirmVariant;
		/**
		 * The 640px dialog (`size="lg"`) for confirms that carry a table or a
		 * list, like the Festschreibung's four figures. Default is 520px.
		 */
		wide?: boolean;
		/**
		 * Type-to-confirm, for irreversible bulk actions and DSGVO only: the exact
		 * phrase the person must type. The confirm stays `gated` (focusable,
		 * announced, refusing) until the text matches. An empty phrase locks:
		 * only leaving the prop out opts out.
		 */
		requireTyped?: string;
		/** @deprecated Use `requireTyped`. */
		typedConfirm?: string;
		/**
		 * What the user has typed, bindable.
		 *
		 * Exposed because some callers post the typed value to a server action
		 * that re-checks it (dsgvo `?/pseudonymise` compares `confirm` to the
		 * e-mail). Forwarding the TARGET instead of the INPUT would satisfy that
		 * server gate unconditionally and quietly reduce a two-sided check to a
		 * client-side one.
		 */
		typedValue?: string;
		/**
		 * Required: verb plus object, the act in the person's words („Mitglied
		 * löschen“, „Rechnung stornieren“, „2025 festschreiben“). Never a bare
		 * „Bestätigen“ or „OK“.
		 */
		confirmLabel: string;
		/** Extra body between the consequence and the interlock — a scope list, a
		 *  count, the Kleingedruckte a specific action needs. */
		content?: Snippet;
		/**
		 * In flight: the confirm shows a spinner, nothing can be clicked twice,
		 * and nothing dismisses the dialog (Abbrechen, the X, Esc and the scrim
		 * all wait for the request to settle).
		 */
		loading?: boolean;
		/**
		 * Close as soon as confirm is pressed (the default — every current caller
		 * either submits a form or navigates, so the dialog has nothing left to
		 * say). Pass `false` when the caller drives an async action itself and
		 * wants the spinner to stay visible until it resolves.
		 */
		closeOnConfirm?: boolean;
		/** Called when the person confirms. */
		onConfirm: () => void;
		/** Where the dialog portals to (default: body); set it to keep the dialog inside a framed preview. */
		portalProps?: ComponentProps<typeof DialogNS.Content>['portalProps'];
		/** Extra props for the surface (bits-ui Dialog.Content), e.g. a framed preview's positioning. */
		contentProps?: Record<string, unknown>;
	}
</script>

<script lang="ts">
	import { confirmMessages } from './inline-confirm/messages.js';
	import { overlayMessages } from './close-button/messages.js';
	import { useMessages } from './_shared/aurora-context.js';
	/**
	 * ConfirmDialog: the one confirm anatomy. It says WHAT HAPPENS before
	 * anything happens, and brings the Dialog's focus trap, Esc, focus return
	 * and its phone docking along: below `sm` it is a bottom sheet with the act
	 * nearest the thumb.
	 */
	import * as Dialog from './dialog/index.js';
	import { Button } from './button/index.js';
	import { FieldGroup } from './field-group/index.js';
	import { Input } from './input/index.js';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	let {
		open = $bindable(false),
		title,
		subtitle,
		consequence,
		severity = 'critical',
		confirmVariant,
		wide = false,
		requireTyped,
		typedConfirm,
		confirmLabel,
		typedValue = $bindable(''),
		content,
		loading = false,
		closeOnConfirm = true,
		onConfirm,
		portalProps,
		contentProps,
		messages: ownMessages,
	}: ConfirmDialogProps = $props();
	const t = useMessages(confirmMessages, () => ownMessages);
	const overlay = useMessages(overlayMessages, () => ownMessages);

	const variant = $derived(
		confirmVariant === 'safe' || confirmVariant === 'success'
			? 'success'
			: confirmVariant === 'danger' || confirmVariant === 'critical'
				? 'critical'
				: confirmVariant === 'primary'
					? 'primary'
					: CONFIRM_VARIANT_BY_SEVERITY[severity]
	);
	/** The badge's tone: the act's, except a primary act, whose badge keeps the severity's. */
	const badge = $derived(variant === 'primary' ? CONFIRM_VARIANT_BY_SEVERITY[severity] : variant);
	const shownTitle = $derived(glueSection(title));
	const shownSubtitle = $derived(glueSection(subtitle));
	const shownConsequence = $derived(glueSection(consequence));
	const phrase = $derived(requireTyped ?? typedConfirm);

	/**
	 * Fail closed: an empty phrase (a caller passing state that has not loaded
	 * yet) locks the confirm instead of dropping the interlock. Only leaving the
	 * prop out opts out.
	 */
	const matched = $derived(phrase === undefined || (typedValue !== '' && typedValue === phrase));
	const uid = $props.id();
	const inputId = `${uid}-phrase`;
	const hintId = `${uid}-hint`;

	function cancel(): void {
		open = false;
		typedValue = '';
	}
	function confirm(): void {
		if (!matched || loading) {
			// Gated: send the person to the field that unlocks it.
			if (!matched) document.getElementById(inputId)?.focus();
			return;
		}
		if (closeOnConfirm) open = false;
		onConfirm();
	}
</script>

<!-- The alert-dialog root: the surface is role="alertdialog", so a screen
     reader reads the consequence (the description) on open, not the title
     alone. The parts stay the kit's Dialog parts on the same root state. -->
<Dialog.Root
	alert
	bind:open
	onOpenChange={(v) => {
		if (!v) typedValue = '';
	}}
>
	<Dialog.Content
		data-testid="confirm-dialog"
		data-severity={severity}
		data-confirm-variant={variant}
		size={wide ? 'lg' : 'md'}
		pending={loading}
		class="**:data-[overlay-close]:top-5 sm:**:data-[overlay-close]:top-6"
		{portalProps}
		{...contentProps}
	>
		<Dialog.Header>
			<!-- The badge and the title share a row while the title has at least
			     10rem beside it; at 200 % text on a phone the title drops under
			     the badge instead of breaking inside its words. One line runs
			     through the row: the badge's centre, the title's first line
			     (pt-1 centres an 18/23 line on 32px) and the close X (moved down
			     to the padding above, so its 32px box centres there too). -->
			<div class="flex flex-wrap items-start gap-x-3 gap-y-2">
				<!-- The badge wears the act's tone (see CONFIRM_VARIANT_BY_SEVERITY):
				     a red triangle above a green „Als bezahlt markieren“ would
				     contradict it. A primary act is the safe way forward, so its
				     badge keeps the severity's tone instead. -->
				<span
					data-slot="confirm-dialog-badge"
					class="grid size-8 flex-none place-items-center rounded-full {badge === 'success'
						? 'bg-severity-success-tint text-severity-success-on-tint'
						: badge === 'warn-subtle'
							? 'bg-severity-warn-tint text-severity-warn-on-tint'
							: 'bg-severity-critical-tint text-severity-critical-on-tint'}"
					aria-hidden="true"
				>
					{#if badge === 'success'}
						<CircleCheck class="icon-md" />
					{:else}
						<TriangleAlert class="icon-md" />
					{/if}
				</span>
				<div class="flex min-w-[min(100%,10rem)] flex-1 basis-0 flex-col gap-0.5 pt-1">
					<Dialog.Title>{shownTitle}</Dialog.Title>
					{#if subtitle}
						<p
							class="text-meta text-ink-500 text-pretty [overflow-wrap:break-word] hyphens-auto [hyphenate-limit-chars:12_5_5] [-webkit-hyphenate-limit-before:5] [-webkit-hyphenate-limit-after:5]"
							data-testid="confirm-dialog-subtitle"
						>
							{shownSubtitle}
						</p>
					{/if}
				</div>
			</div>
			<Dialog.Description>{shownConsequence}</Dialog.Description>
		</Dialog.Header>

		{@render content?.()}

		{#if phrase !== undefined}
			<!-- The interlock: the confirm is gated until this matches, and the
			     hint beside the field says exactly what unlocks it. An empty phrase
			     still renders the field, so a locked confirm is never a mystery. -->
			<FieldGroup label={t.typeToConfirm} for={inputId}>
				{#snippet children({ describedBy })}
					<!-- As wide as the phrase plus room for the caret, never under
					     12rem and never wider than the column (fields fit content). -->
					<Input
						id={inputId}
						class="w-[min(100%,max(12rem,calc(var(--phrase-ch)*1ch+3rem)))]"
						style="--phrase-ch: {phrase.length}"
						data-testid="confirm-dialog-input"
						bind:value={typedValue}
						aria-describedby={[describedBy, hintId].filter(Boolean).join(' ')}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
					/>
				{/snippet}
			</FieldGroup>
			<p id={hintId} class="text-meta -mt-2 text-ink-500">
				{t.typeExactly(phrase)[0]}<span class="text-id text-ink-900 whitespace-normal [overflow-wrap:anywhere]">{phrase}</span>{t.typeExactly(phrase)[1]}
			</p>
		{/if}

		<Dialog.Footer>
			<Button variant="ghost" class="px-5" onclick={cancel} disabled={loading}>{overlay.cancel}</Button>
			<Button
				{...ACT_BUTTON[variant]}
				class="px-5"
				data-testid="confirm-dialog-confirm"
				gated={!matched}
				aria-describedby={!matched ? hintId : undefined}
				{loading}
				onclick={confirm}
			>
				{confirmLabel}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
