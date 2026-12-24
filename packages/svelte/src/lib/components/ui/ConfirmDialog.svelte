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

	/** Why the act did not happen, in the person's words: what is wrong and what to do. */
	export interface ConfirmFailure {
		error: string;
	}

	export interface ConfirmDialogProps {
		/** Overrides of this instance's words (the confirm and overlay families): `{ cancel: "Keep editing" }` names the way back. */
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
		 * The act is in flight: the confirm shows a spinner, nothing can be
		 * pressed twice, and nothing dismisses the dialog (Cancel, the X, Esc
		 * and the scrim wait for the request to settle). For an act the dialog
		 * cannot see end, such as a form post; a promise from `onConfirm` needs
		 * no `pending`.
		 */
		pending?: boolean;
		/**
		 * The old name of `pending`.
		 * @deprecated Use `pending`.
		 */
		loading?: boolean;
		/**
		 * Why the last attempt failed, shown above the buttons and spoken once.
		 * For an act the dialog cannot see end; a promise from `onConfirm`
		 * reports its own. Hidden while an attempt is in flight.
		 */
		error?: string;
		/**
		 * Close once the act has worked: at once, or when the promise from
		 * `onConfirm` resolves. Default `true`; `false` leaves closing to the
		 * caller.
		 */
		closeOnConfirm?: boolean;
		/**
		 * Called when the person confirms. Return a promise and the dialog waits
		 * for it, pending. It closes when the promise resolves. When it resolves
		 * to `{ error }`, or rejects, the dialog stays open and says why. Any
		 * other result counts as success, and the types cannot catch a misspelt
		 * `error`. A promise that never settles leaves the dialog pending, so
		 * give the request a time limit. An act that closes the dialog itself
		 * leaves no place for a reason: report that one where the person is.
		 */
		onConfirm: (() => void) | (() => void | ConfirmFailure | Promise<void | ConfirmFailure>);
		/** Where the dialog portals to (default: body); set it to keep the dialog inside a framed preview. */
		portalProps?: ComponentProps<typeof DialogNS.Content>['portalProps'];
		/** Extra props for the surface (bits-ui Dialog.Content), e.g. a framed preview's positioning. */
		contentProps?: Record<string, unknown>;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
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
	import { Callout } from './callout/index.js';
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
		pending,
		loading = false,
		error,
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
	const errorId = `${uid}-error`;

	/** The promise from `onConfirm` has not settled. */
	let running = $state(false);
	/** What the last attempt reported. */
	let failure = $state<string>();
	/** Counts failures, so the same reason twice is spoken twice. */
	let failures = $state(0);
	/** Counts closings, so a promise that settles after the dialog closed says nothing. */
	let closings = 0;
	const busy = $derived((pending ?? loading) || running);
	const shownError = $derived(busy ? undefined : (failure || error));

	// A binding that reads other state runs again without `open` changing.
	const shown = $derived(open === true);
	// `pre`: reopened while it leaves, the dialog is ready before it takes focus.
	$effect.pre(() => {
		if (!shown) return;
		running = false;
		failure = undefined;
		// A new question asks for the phrase again. Untracked: a caller's setter
		// may read state, and must not end the running act when that changes.
		if (closings > 0) untrack(() => (typedValue = ''));
		return () => (closings += 1);
	});

	function cancel(): void {
		open = false;
		typedValue = '';
	}
	function isPromise(value: unknown): value is PromiseLike<unknown> {
		return typeof (value as PromiseLike<unknown> | undefined)?.then === 'function';
	}
	/** The act ended: close, or say why it did not work. */
	function settle(result: unknown): void {
		const cause = (result as { error?: unknown } | null | undefined)?.error;
		if (cause !== undefined && cause !== null && cause !== false) {
			fail(typeof cause === 'string' ? cause : '');
			if (typeof cause !== 'string') reportError(cause);
		} else if (closeOnConfirm && open) {
			// Already false where the act itself closed it: a caller's setter
			// must not hear a second close.
			open = false;
		}
		// Closed, the spinner stays while the dialog leaves; the next opening
		// clears it. Still open: a failure, or a caller that keeps it open.
		if (open) running = false;
	}
	function fail(why: string): void {
		failure = why || t.failed;
		failures += 1;
	}
	async function confirm(): Promise<void> {
		if (!matched || busy) {
			// Gated: send the person to the field that unlocks it.
			if (!matched) document.getElementById(inputId)?.focus();
			return;
		}
		failure = undefined;
		const mine = closings;
		try {
			let result: unknown = onConfirm();
			if (isPromise(result)) {
				running = true;
				result = await result;
			}
			if (mine === closings) settle(result);
		} catch (cause) {
			if (mine === closings) settle({ error: '' });
			// Caught here, but still the app's to log.
			reportError(cause);
		}
	}
	/** Long content can leave the reason under the footer or below the fold. */
	function reveal(node: HTMLElement): void {
		if (node.closest('[data-slot="dialog-content"]')?.contains(document.activeElement))
			node.scrollIntoView?.({ block: 'center' });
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
		pending={busy}
		class="**:data-[overlay-close]:top-(--dialog-pad)"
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
			<!-- Under a subtitle the consequence keeps a clear step away: 2px bind the
			     subtitle to its title, and at the header's 6px the three read as one block. -->
			<Dialog.Description class={shownSubtitle ? 'mt-1.5' : undefined}>{shownConsequence}</Dialog.Description>
		</Dialog.Header>

		{@render content?.()}

		{#if phrase !== undefined}
			<!-- The interlock: the confirm is gated until this matches, and the
			     hint beside the field says exactly what unlocks it. An empty phrase
			     still renders the field, so a locked confirm is never a mystery. -->
			<FieldGroup label={t.typeToConfirm} for={inputId}>
				{#snippet children({ describedBy })}
					<Input
						id={inputId}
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

		{#if shownError}
			{#key failures}
				<div id={errorId} use:reveal>
					<Callout tone="critical" slim data-testid="confirm-dialog-error">{shownError}</Callout>
				</div>
			{/key}
		{/if}

		<Dialog.Footer>
			<!-- Beside a tinted act the way back is a button too: as bare text it
			     left the loss as the only thing that looks pressable. -->
			<Button variant={variant === 'warn-subtle' ? 'secondary' : 'ghost'} class="px-5" onclick={cancel} disabled={busy}>{overlay.cancel}</Button>
			<Button
				{...ACT_BUTTON[variant]}
				class="px-5"
				data-testid="confirm-dialog-confirm"
				gated={!matched}
				aria-describedby={!matched ? hintId : shownError ? errorId : undefined}
				pending={busy}
				onclick={confirm}
			>
				{confirmLabel}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
